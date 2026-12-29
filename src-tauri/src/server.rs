// Local overlay server. Each connection gets its own thread so one idle socket
// cannot stall the others.
use crate::{palette, AppSettings, GiftPosition, Signal, Signals};
use serde::Serialize;
use std::{
    fs::File,
    io::{self, BufRead, BufReader, Read, Seek, SeekFrom, Write},
    net::{TcpListener, TcpStream},
    path::{Path, PathBuf},
    sync::{Arc, Mutex},
    thread,
    time::Duration,
};
use tauri::{AppHandle, Manager};

const PORT: u16 = 8766;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct OverlayState<'a> {
    overlay_visible: bool,
    animations: bool,
    red_color: String,
    blue_color: String,
    panel_opacity: f32,
    overlay_scale: f32,
    gift_scale: f32,
    gift_positions: &'a std::collections::HashMap<String, GiftPosition>,
    round_seconds: u32,
    red_team_name: &'a str,
    blue_team_name: &'a str,
    red_gifts: Vec<String>,
    blue_gifts: Vec<String>,
    tikfinity_url: &'a str,
    round_command: &'a Signal,
    actions: &'a [crate::GiftAction],
    test_action: &'a Signal,
}

struct Server {
    root: PathBuf,
    gifts: PathBuf,
    media: PathBuf,
    settings: Arc<Mutex<AppSettings>>,
    signals: Arc<Mutex<Signals>>,
}

pub fn start(
    app: &AppHandle,
    settings: Arc<Mutex<AppSettings>>,
    signals: Arc<Mutex<Signals>>,
    media: PathBuf,
) -> Result<(), String> {
    let bundled = app
        .path()
        .resource_dir()
        .map_err(|error| error.to_string())?
        .join("team-war-overlay");
    let (root, gifts) = if bundled.join("overlay.html").is_file() {
        let gifts = bundled.join("assets").join("gifts");
        (bundled, gifts)
    } else {
        // Tauri dev mode serves the checked-in files without a bundle copy.
        let source = Path::new(env!("CARGO_MANIFEST_DIR"))
            .parent()
            .ok_or("Could not locate the project root")?;
        let gifts = source.join("public").join("assets").join("gifts");
        (source.to_path_buf(), gifts)
    };
    let listener = TcpListener::bind(("127.0.0.1", PORT)).map_err(|error| {
        format!("Overlays are offline: port {PORT} is not available ({error}). Close the app using it and restart Team War.")
    })?;
    let server = Arc::new(Server {
        root,
        gifts,
        media,
        settings,
        signals,
    });
    thread::Builder::new()
        .name("team-war-overlay-server".to_string())
        .spawn(move || {
            for stream in listener.incoming().flatten() {
                let server = Arc::clone(&server);
                thread::spawn(move || {
                    let _ = server.handle(stream);
                });
            }
        })
        .map_err(|error| error.to_string())?;
    Ok(())
}

pub fn is_media_name(name: &str) -> bool {
    let Some((stem, extension)) = name.split_once('.') else {
        return false;
    };
    !stem.is_empty()
        && stem.bytes().all(|byte| byte.is_ascii_alphanumeric())
        && matches!(extension, "mp4" | "webm")
}

fn gift_names(files: &[String]) -> Vec<String> {
    let all: serde_json::Value =
        serde_json::from_str(include_str!("../../shared/gifts.json")).expect("gifts.json");
    files
        .iter()
        .filter_map(|file| {
            all.as_array()?
                .iter()
                .find(|gift| gift["file"] == file.as_str())?["name"]
                .as_str()
                .map(str::to_string)
        })
        .collect()
}

// "bytes=a-b", "bytes=a-" or "bytes=-n" as an inclusive range inside the file.
fn parse_range(value: &str, length: u64) -> Option<(u64, u64)> {
    let (start, end) = value.strip_prefix("bytes=")?.split_once('-')?;
    let last = length.checked_sub(1)?;
    let (start, end) = if start.is_empty() {
        (length.saturating_sub(end.parse().ok()?), last)
    } else {
        let end = if end.is_empty() {
            last
        } else {
            end.parse::<u64>().ok()?.min(last)
        };
        (start.parse().ok()?, end)
    };
    (start <= end).then_some((start, end))
}

fn empty(stream: &mut TcpStream, status: &str) -> io::Result<()> {
    write!(
        stream,
        "HTTP/1.1 {status}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"
    )
}

impl Server {
    fn file(&self, path: &str) -> Option<(PathBuf, &'static str)> {
        const HTML: &str = "text/html; charset=utf-8";
        match path {
            "/" | "/overlay.html" => Some((self.root.join("overlay.html"), HTML)),
            "/actions.html" => Some((self.root.join("actions.html"), HTML)),
            "/teamwar-core.js" => Some((
                self.root.join("teamwar-core.js"),
                "text/javascript; charset=utf-8",
            )),
            "/shared/gifts.json" => Some((
                self.root.join("shared").join("gifts.json"),
                "application/json",
            )),
            _ => {
                if let Some(name) = path.strip_prefix("/media/") {
                    let kind = if name.ends_with(".webm") {
                        "video/webm"
                    } else {
                        "video/mp4"
                    };
                    return is_media_name(name).then(|| (self.media.join(name), kind));
                }
                let name = path.strip_prefix("/assets/gifts/")?;
                if name.contains(['/', '\\']) || !name.ends_with(".png") {
                    return None;
                }
                Some((self.gifts.join(name), "image/png"))
            }
        }
    }

    fn state_json(&self) -> io::Result<Vec<u8>> {
        let poisoned = || io::Error::other("overlay state lock was poisoned");
        let settings = self.settings.lock().map_err(|_| poisoned())?;
        let signals = self.signals.lock().map_err(|_| poisoned())?;
        let (_, red_color, blue_color) = palette(settings.palette);
        serde_json::to_vec(&OverlayState {
            overlay_visible: settings.overlay_visible,
            animations: settings.animations,
            red_color,
            blue_color,
            panel_opacity: settings.panel_opacity,
            overlay_scale: settings.overlay_scale,
            gift_scale: settings.gift_scale,
            gift_positions: &settings.gift_positions,
            round_seconds: [0, 60, 180, 300, 600][settings.round_length.min(4) as usize],
            red_team_name: &settings.red_team_name,
            blue_team_name: &settings.blue_team_name,
            red_gifts: gift_names(&settings.red_gifts),
            blue_gifts: gift_names(&settings.blue_gifts),
            tikfinity_url: &settings.tikfinity,
            round_command: &signals.round,
            actions: &settings.actions,
            test_action: &signals.test,
        })
        .map_err(io::Error::other)
    }

    fn handle(&self, mut stream: TcpStream) -> io::Result<()> {
        stream.set_read_timeout(Some(Duration::from_secs(5)))?;
        stream.set_write_timeout(Some(Duration::from_secs(30)))?;
        let mut request_line = String::new();
        let mut range = None;
        {
            let mut reader = BufReader::new((&mut stream).take(16 * 1024));
            reader.read_line(&mut request_line)?;
            let mut header = String::new();
            loop {
                header.clear();
                if reader.read_line(&mut header)? == 0 || header.trim().is_empty() {
                    break;
                }
                if let Some((key, value)) = header.split_once(':') {
                    if key.eq_ignore_ascii_case("range") {
                        range = Some(value.trim().to_string());
                    }
                }
            }
        }
        let mut parts = request_line.split_whitespace();
        let method = parts.next().unwrap_or("");
        let target = parts.next().unwrap_or("/");
        let path = target.split('?').next().unwrap_or("/");

        if method != "GET" && method != "HEAD" {
            return empty(&mut stream, "405 Method Not Allowed");
        }

        if path == "/__teamwar/state" {
            let body = self.state_json()?;
            write!(
                stream,
                "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n",
                body.len()
            )?;
            if method == "GET" {
                stream.write_all(&body)?;
            }
            return Ok(());
        }

        let Some((file_path, content_type)) = self.file(path) else {
            return empty(&mut stream, "404 Not Found");
        };
        let Ok(mut file) = File::open(file_path) else {
            return empty(&mut stream, "404 Not Found");
        };
        let length = file.metadata()?.len();
        let part = range.and_then(|value| parse_range(&value, length));
        let (status, start, size, content_range) = match part {
            Some((start, end)) => (
                "206 Partial Content",
                start,
                end - start + 1,
                format!("Content-Range: bytes {start}-{end}/{length}\r\n"),
            ),
            None => ("200 OK", 0, length, String::new()),
        };
        write!(
            stream,
            "HTTP/1.1 {status}\r\nContent-Type: {content_type}\r\nContent-Length: {size}\r\n{content_range}Accept-Ranges: bytes\r\nCache-Control: no-cache\r\nConnection: close\r\n\r\n"
        )?;
        if method == "GET" {
            file.seek(SeekFrom::Start(start))?;
            io::copy(&mut file.take(size), &mut stream)?;
        }
        Ok(())
    }
}

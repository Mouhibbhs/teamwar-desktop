use serde::{Deserialize, Serialize};
use std::{
    fs,
    io::{BufRead, BufReader, Write},
    net::{TcpListener, TcpStream},
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
    thread,
};
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, State, WindowEvent,
};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, ShortcutState};

const PALETTE_ACCENTS: [&str; 10] = [
    "#00D9FF", "#9E4FFF", "#FF2647", "#14E68F", "#FFAD14", "#94E0FF", "#FF428C", "#8CFF26",
    "#FF804D", "#669EFA",
];
const PALETTE_REDS: [&str; 10] = [
    "#F5335C", "#FA4075", "#FF294A", "#F53D61", "#F5335C", "#FA3B61", "#FF3D63", "#FA4061",
    "#F04D63", "#F04D63",
];
const PALETTE_BLUES: [&str; 10] = [
    "#1AC2F5", "#6B6BFF", "#2EA1F0", "#1AC2F5", "#1FBDED", "#217AFA", "#2EB8F5", "#1AB8F0",
    "#57B8F2", "#57B8F2",
];
const HOTKEYS: [&str; 3] = ["F8", "F9", "F10"];
const OVERLAY_PORT: u16 = 8766;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct OverlaySyncState {
    overlay_visible: bool,
    round_active: bool,
    red_color: String,
    blue_color: String,
    panel_opacity: f32,
    overlay_scale: f32,
    gift_scale: f32,
    round_seconds: u32,
    red_team_name: String,
    blue_team_name: String,
    red_gifts: Vec<String>,
    blue_gifts: Vec<String>,
    tikfinity_url: String,
}

struct OverlayFiles {
    root: PathBuf,
    gifts: PathBuf,
}

fn overlay_files(app: &AppHandle) -> Result<OverlayFiles, String> {
    let bundled_root = app
        .path()
        .resource_dir()
        .map_err(|error| error.to_string())?
        .join("team-war-overlay");
    if bundled_root.join("overlay.html").is_file() {
        return Ok(OverlayFiles {
            gifts: bundled_root.join("assets").join("gifts"),
            root: bundled_root,
        });
    }

    // Tauri dev mode serves the same checked-in overlay files without a bundle copy.
    let source_root = Path::new(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .ok_or_else(|| "Could not locate the project root".to_string())?;
    Ok(OverlayFiles {
        root: source_root.to_path_buf(),
        gifts: source_root.join("public").join("assets").join("gifts"),
    })
}

fn requested_overlay_file(target: &str, files: &OverlayFiles) -> Option<(PathBuf, &'static str)> {
    let path = target.split('?').next().unwrap_or("/");
    match path {
        "/" | "/overlay.html" => {
            Some((files.root.join("overlay.html"), "text/html; charset=utf-8"))
        }
        "/teamwar-core.js" => Some((
            files.root.join("teamwar-core.js"),
            "text/javascript; charset=utf-8",
        )),
        _ => {
            let name = path.strip_prefix("/assets/gifts/")?;
            if name.is_empty()
                || name.contains('/')
                || name.contains('\\')
                || !name.ends_with(".png")
            {
                return None;
            }
            Some((files.gifts.join(name), "image/png"))
        }
    }
}

fn gift_display_name(file: &str) -> String {
    let name = match file {
        "rose.png" => "Rose",
        "money-gun.png" => "Money Gun",
        "whale-diving.png" => "Whale",
        "hand-heart.png" => "Hand Heart",
        "cap.png" => "Cap",
        "ice-cream-cone.png" => "Ice Cream Cone",
        "galaxy.png" => "Galaxy",
        "leon-the-kitten.png" => "Leon the Kitten",
        "pink-cowboy.png" => "Cowboy Hat",
        "disco-top-hat.png" => "Disco Top Hat",
        "finger-heart.png" => "Finger Heart",
        "doughnut.png" => "Doughnut",
        "hand-hearts.png" => "Hand Hearts",
        "confetti.png" => "Confetti",
        "corgi.png" => "Corgi",
        "tiktok.png" => "TikTok",
        "shield.png" => "Shield",
        "heart-me.png" => "Heart Me",
        _ => return file.trim_end_matches(".png").replace('-', " "),
    };
    name.to_string()
}

fn overlay_sync_state(settings: &AppSettings) -> OverlaySyncState {
    OverlaySyncState {
        overlay_visible: settings.overlay_visible,
        round_active: settings.round_active,
        red_color: PALETTE_REDS[settings.palette].to_string(),
        blue_color: PALETTE_BLUES[settings.palette].to_string(),
        panel_opacity: settings.panel_opacity,
        overlay_scale: settings.overlay_scale,
        gift_scale: settings.gift_scale,
        round_seconds: [0, 60, 180, 300, 600][settings.round_length as usize],
        red_team_name: settings.red_team_name.clone(),
        blue_team_name: settings.blue_team_name.clone(),
        red_gifts: settings
            .red_gifts
            .iter()
            .map(|file| gift_display_name(file))
            .collect(),
        blue_gifts: settings
            .blue_gifts
            .iter()
            .map(|file| gift_display_name(file))
            .collect(),
        tikfinity_url: settings.tikfinity.clone(),
    }
}

fn handle_overlay_request(
    mut stream: TcpStream,
    files: &OverlayFiles,
    settings: &Arc<Mutex<AppSettings>>,
) -> std::io::Result<()> {
    let (method, target) = {
        let mut reader = BufReader::new(&mut stream);
        let mut request_line = String::new();
        reader.read_line(&mut request_line)?;
        let mut parts = request_line.split_whitespace();
        let method = parts.next().unwrap_or("").to_string();
        let target = parts.next().unwrap_or("/").to_string();
        let mut header = String::new();
        loop {
            header.clear();
            if reader.read_line(&mut header)? == 0 || header == "\r\n" || header == "\n" {
                break;
            }
        }
        (method, target)
    };

    if method != "GET" && method != "HEAD" {
        stream.write_all(
            b"HTTP/1.1 405 Method Not Allowed\r\nAllow: GET, HEAD\r\nContent-Length: 0\r\nConnection: close\r\n\r\n",
        )?;
        return Ok(());
    }

    if target.split('?').next() == Some("/__teamwar/state") {
        let state = settings
            .lock()
            .map_err(|_| std::io::Error::other("overlay state lock was poisoned"))?;
        let body =
            serde_json::to_vec(&overlay_sync_state(&state)).map_err(std::io::Error::other)?;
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

    let Some((path, content_type)) = requested_overlay_file(&target, files) else {
        stream.write_all(
            b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n",
        )?;
        return Ok(());
    };
    let Ok(contents) = fs::read(path) else {
        stream.write_all(
            b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n",
        )?;
        return Ok(());
    };
    write!(
        stream,
        "HTTP/1.1 200 OK\r\nContent-Type: {content_type}\r\nContent-Length: {}\r\nCache-Control: no-cache\r\nConnection: close\r\n\r\n",
        contents.len()
    )?;
    if method == "GET" {
        stream.write_all(&contents)?;
    }
    Ok(())
}

fn start_overlay_server(app: &AppHandle, settings: Arc<Mutex<AppSettings>>) -> Result<(), String> {
    let files = overlay_files(app)?;
    let listener = TcpListener::bind(("127.0.0.1", OVERLAY_PORT)).map_err(|error| {
        format!("Could not start the overlay server on port {OVERLAY_PORT}: {error}")
    })?;
    thread::Builder::new()
        .name("team-war-overlay-server".to_string())
        .spawn(move || {
            for stream in listener.incoming().flatten() {
                let _ = handle_overlay_request(stream, &files, &settings);
            }
        })
        .map_err(|error| error.to_string())?;
    Ok(())
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct AppSettings {
    pub palette: usize,
    pub custom_color: bool,
    pub accent: String,
    pub original_color: String,
    pub panel_opacity: f32,
    pub animation_speed: f32,
    pub animations: bool,
    pub hotkeys: bool,
    pub overlay_visible: bool,
    pub round_active: bool,
    pub overlay_scale: f32,
    pub gift_scale: f32,
    pub round_length: u8,
    pub render_mode: u8,
    pub red_team_name: String,
    pub blue_team_name: String,
    pub streamer: String,
    pub tikfinity: String,
    pub red_gifts: Vec<String>,
    pub blue_gifts: Vec<String>,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            palette: 0,
            custom_color: false,
            accent: PALETTE_ACCENTS[0].to_string(),
            original_color: PALETTE_ACCENTS[0].to_string(),
            panel_opacity: 0.74,
            animation_speed: 1.2,
            animations: true,
            hotkeys: true,
            overlay_visible: true,
            round_active: false,
            overlay_scale: 1.0,
            gift_scale: 1.0,
            round_length: 0,
            render_mode: 0,
            red_team_name: "PUNISHERS".to_string(),
            blue_team_name: "HELPERS".to_string(),
            streamer: "Your TikTok username".to_string(),
            tikfinity: "ws://localhost:21213/".to_string(),
            red_gifts: vec![
                "rose.png".to_string(),
                "money-gun.png".to_string(),
                "whale-diving.png".to_string(),
                "hand-heart.png".to_string(),
                "cap.png".to_string(),
            ],
            blue_gifts: vec![
                "ice-cream-cone.png".to_string(),
                "galaxy.png".to_string(),
                "leon-the-kitten.png".to_string(),
                "pink-cowboy.png".to_string(),
                "disco-top-hat.png".to_string(),
            ],
        }
    }
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HotkeyStatus {
    pub enabled: bool,
    pub registered: Vec<String>,
    pub unavailable: Vec<String>,
    pub message: String,
}

impl Default for HotkeyStatus {
    fn default() -> Self {
        Self {
            enabled: false,
            registered: Vec::new(),
            unavailable: Vec::new(),
            message: "Shortcuts are being checked".to_string(),
        }
    }
}

struct RuntimeState {
    settings: Arc<Mutex<AppSettings>>,
    hotkey_status: Mutex<HotkeyStatus>,
    is_quitting: AtomicBool,
    settings_path: PathBuf,
}

impl RuntimeState {
    fn new(settings: AppSettings, settings_path: PathBuf) -> Self {
        Self {
            hotkey_status: Mutex::new(HotkeyStatus {
                enabled: settings.hotkeys,
                registered: Vec::new(),
                unavailable: Vec::new(),
                message: if settings.hotkeys {
                    "Global shortcuts are being registered".to_string()
                } else {
                    "System shortcuts are off".to_string()
                },
            }),
            settings: Arc::new(Mutex::new(settings)),
            is_quitting: AtomicBool::new(false),
            settings_path,
        }
    }
}

fn settings_paths() -> Result<(PathBuf, PathBuf), String> {
    let app_data = std::env::var_os("APPDATA")
        .map(PathBuf::from)
        .ok_or_else(|| "Windows APPDATA directory is not available".to_string())?;
    let folder = app_data.join("TeamWarDesktop");
    Ok((folder.join("settings.json"), folder.join("settings.ini")))
}

fn normalize_settings(mut settings: AppSettings) -> AppSettings {
    settings.palette = settings.palette.min(PALETTE_ACCENTS.len() - 1);
    settings.panel_opacity = settings.panel_opacity.clamp(0.65, 0.82);
    settings.animation_speed = settings.animation_speed.clamp(0.1, 2.0);
    settings.overlay_scale = settings.overlay_scale.clamp(0.7, 2.2);
    settings.gift_scale = settings.gift_scale.clamp(0.6, 1.5);
    settings.round_length = settings.round_length.min(4);
    settings.render_mode = settings.render_mode.min(2);
    if !valid_hex_color(&settings.accent) {
        settings.accent = PALETTE_ACCENTS[settings.palette].to_string();
    }
    if !valid_hex_color(&settings.original_color) {
        settings.original_color = settings.accent.clone();
    }
    if !settings.custom_color {
        settings.accent = PALETTE_ACCENTS[settings.palette].to_string();
    }
    settings
}

fn valid_hex_color(value: &str) -> bool {
    let clean = value.strip_prefix('#').unwrap_or(value);
    clean.len() == 6 && clean.bytes().all(|byte| byte.is_ascii_hexdigit())
}

fn parse_bool(value: &str, fallback: bool) -> bool {
    match value.trim().to_ascii_lowercase().as_str() {
        "1" | "true" => true,
        "0" | "false" => false,
        _ => fallback,
    }
}

fn rgb_component(value: Option<&String>, fallback: u8) -> u8 {
    value
        .and_then(|raw| raw.trim().parse::<f32>().ok())
        .filter(|number| number.is_finite())
        .map(|number| (number.clamp(0.0, 1.0) * 255.0).round() as u8)
        .unwrap_or(fallback)
}

fn color_from_ini(values: &std::collections::HashMap<String, String>, palette: usize) -> String {
    let fallback = PALETTE_ACCENTS[palette];
    let clean = fallback.trim_start_matches('#');
    let fallback_rgb = (
        u8::from_str_radix(&clean[0..2], 16).unwrap_or(0),
        u8::from_str_radix(&clean[2..4], 16).unwrap_or(0),
        u8::from_str_radix(&clean[4..6], 16).unwrap_or(0),
    );
    let red = rgb_component(values.get("accent_r"), fallback_rgb.0);
    let green = rgb_component(values.get("accent_g"), fallback_rgb.1);
    let blue = rgb_component(values.get("accent_b"), fallback_rgb.2);
    format!("#{red:02X}{green:02X}{blue:02X}")
}

fn parse_ini(contents: &str) -> AppSettings {
    let mut values = std::collections::HashMap::<String, String>::new();
    for line in contents.lines() {
        if let Some((key, value)) = line.split_once('=') {
            values.insert(key.trim().to_string(), value.trim().to_string());
        }
    }
    let mut settings = AppSettings::default();
    settings.palette = values
        .get("palette")
        .and_then(|value| value.parse::<usize>().ok())
        .unwrap_or(0)
        .min(PALETTE_ACCENTS.len() - 1);
    settings.custom_color = values
        .get("custom_color")
        .map(|value| parse_bool(value, false))
        .unwrap_or(false);
    settings.accent = color_from_ini(&values, settings.palette);
    settings.original_color = if settings.custom_color {
        settings.accent.clone()
    } else {
        PALETTE_ACCENTS[settings.palette].to_string()
    };
    if let Some(value) = values
        .get("panel_opacity")
        .and_then(|v| v.parse::<f32>().ok())
    {
        settings.panel_opacity = value;
    }
    if let Some(value) = values
        .get("animation_speed")
        .and_then(|v| v.parse::<f32>().ok())
    {
        settings.animation_speed = value;
    }
    if let Some(value) = values.get("animations") {
        settings.animations = parse_bool(value, settings.animations);
    }
    if let Some(value) = values.get("hotkeys") {
        settings.hotkeys = parse_bool(value, settings.hotkeys);
    }
    if let Some(value) = values
        .get("overlay_scale")
        .and_then(|v| v.parse::<f32>().ok())
    {
        settings.overlay_scale = value;
    }
    if let Some(value) = values.get("gift_scale").and_then(|v| v.parse::<f32>().ok()) {
        settings.gift_scale = value;
    }
    if let Some(value) = values
        .get("round_length")
        .and_then(|v| v.parse::<u8>().ok())
    {
        settings.round_length = value;
    }
    if let Some(value) = values.get("render_mode").and_then(|v| v.parse::<u8>().ok()) {
        settings.render_mode = value;
    }
    if let Some(value) = values.get("streamer") {
        settings.streamer = value.clone();
    }
    if let Some(value) = values.get("red_team_name") {
        settings.red_team_name = value.clone();
    }
    if let Some(value) = values.get("blue_team_name") {
        settings.blue_team_name = value.clone();
    }
    if let Some(value) = values.get("tikfinity") {
        settings.tikfinity = value.clone();
    }
    if let Some(value) = values.get("red_gifts") {
        settings.red_gifts = value
            .split(',')
            .map(str::trim)
            .filter(|item| !item.is_empty())
            .map(str::to_string)
            .collect();
    }
    if let Some(value) = values.get("blue_gifts") {
        settings.blue_gifts = value
            .split(',')
            .map(str::trim)
            .filter(|item| !item.is_empty())
            .map(str::to_string)
            .collect();
    }
    normalize_settings(settings)
}

fn save_settings_file(path: &Path, settings: &AppSettings) -> Result<(), String> {
    if let Some(folder) = path.parent() {
        fs::create_dir_all(folder).map_err(|error| error.to_string())?;
    }
    let temporary = path.with_extension("json.tmp");
    let json = serde_json::to_vec_pretty(settings).map_err(|error| error.to_string())?;
    fs::write(&temporary, json).map_err(|error| error.to_string())?;
    if path.exists() {
        fs::remove_file(path).map_err(|error| error.to_string())?;
    }
    fs::rename(temporary, path).map_err(|error| error.to_string())
}

fn load_or_migrate_settings() -> Result<(AppSettings, PathBuf), String> {
    let (json_path, ini_path) = settings_paths()?;
    if let Some(folder) = json_path.parent() {
        fs::create_dir_all(folder).map_err(|error| error.to_string())?;
    }
    if json_path.exists() {
        let contents = fs::read_to_string(&json_path).map_err(|error| error.to_string())?;
        let settings =
            serde_json::from_str::<AppSettings>(&contents).map_err(|error| error.to_string())?;
        return Ok((normalize_settings(settings), json_path));
    }
    let settings = if ini_path.exists() {
        let backup_path = ini_path.with_extension("ini.backup");
        if !backup_path.exists() {
            let _ = fs::copy(&ini_path, &backup_path);
        }
        let contents = fs::read_to_string(&ini_path).map_err(|error| error.to_string())?;
        parse_ini(&contents)
    } else {
        AppSettings::default()
    };
    save_settings_file(&json_path, &settings)?;
    Ok((settings, json_path))
}

fn current_settings(state: &RuntimeState) -> AppSettings {
    state
        .settings
        .lock()
        .map(|settings| settings.clone())
        .unwrap_or_default()
}

fn persist_runtime_state(state: &RuntimeState) {
    let settings = current_settings(state);
    let _ = save_settings_file(&state.settings_path, &settings);
}

fn configure_hotkeys(app: &AppHandle, enabled: bool) -> HotkeyStatus {
    let shortcuts = app.global_shortcut();
    for key in HOTKEYS {
        let _ = shortcuts.unregister(key);
    }
    if !enabled {
        return HotkeyStatus {
            enabled: false,
            registered: Vec::new(),
            unavailable: Vec::new(),
            message: "System shortcuts are off".to_string(),
        };
    }
    let mut registered = Vec::new();
    let mut unavailable = Vec::new();
    for key in HOTKEYS {
        match shortcuts.register(key) {
            Ok(()) => registered.push(key.to_string()),
            Err(_) => unavailable.push(key.to_string()),
        }
    }
    let message = if unavailable.is_empty() {
        "F8, F9 and F10 are active system-wide".to_string()
    } else if registered.is_empty() {
        "Shortcuts unavailable: another app may own these keys".to_string()
    } else {
        format!("Some shortcuts are unavailable: {}", unavailable.join(", "))
    };
    HotkeyStatus {
        enabled: true,
        registered,
        unavailable,
        message,
    }
}

#[tauri::command]
fn load_settings(state: State<'_, RuntimeState>) -> AppSettings {
    current_settings(&state)
}

#[tauri::command]
fn save_settings(settings: AppSettings, state: State<'_, RuntimeState>) -> Result<(), String> {
    let settings = normalize_settings(settings);
    {
        let mut current = state.settings.lock().map_err(|error| error.to_string())?;
        *current = settings.clone();
    }
    save_settings_file(&state.settings_path, &settings)
}

#[tauri::command]
fn get_hotkey_status(state: State<'_, RuntimeState>) -> HotkeyStatus {
    state
        .hotkey_status
        .lock()
        .map(|status| status.clone())
        .unwrap_or_default()
}

#[tauri::command]
fn set_hotkeys_enabled(
    enabled: bool,
    app: AppHandle,
    state: State<'_, RuntimeState>,
) -> Result<HotkeyStatus, String> {
    let status = configure_hotkeys(&app, enabled);
    {
        let mut settings = state.settings.lock().map_err(|error| error.to_string())?;
        settings.hotkeys = enabled;
        save_settings_file(&state.settings_path, &settings)?;
    }
    {
        let mut current = state
            .hotkey_status
            .lock()
            .map_err(|error| error.to_string())?;
        *current = status.clone();
    }
    Ok(status)
}

fn restore_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

pub fn run() {
    tauri::Builder::default()
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, shortcut, event| {
                    if event.state() != ShortcutState::Pressed {
                        return;
                    }
                    let key = match shortcut.key {
                        Code::F8 => Some("f8"),
                        Code::F9 => Some("f9"),
                        Code::F10 => Some("f10"),
                        _ => None,
                    };
                    if let Some(key) = key {
                        let _ = app.emit("hotkey", key);
                    }
                })
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            load_settings,
            save_settings,
            get_hotkey_status,
            set_hotkeys_enabled
        ])
        .setup(|app| {
            let (settings, settings_path) =
                load_or_migrate_settings().map_err(|error| std::io::Error::other(error))?;
            let runtime = RuntimeState::new(settings.clone(), settings_path);
            let live_settings = Arc::clone(&runtime.settings);
            app.manage(runtime);
            if let Err(error) = start_overlay_server(app.handle(), live_settings) {
                eprintln!("Overlay server was not started: {error}");
            }
            if settings.hotkeys {
                let status = configure_hotkeys(app.handle(), true);
                if let Some(state) = app.try_state::<RuntimeState>() {
                    if let Ok(mut current) = state.hotkey_status.lock() {
                        *current = status;
                    }
                }
            }

            let open = MenuItem::with_id(app, "open", "Open Team War", true, None::<&str>)?;
            let separator = PredefinedMenuItem::separator(app)?;
            let exit = MenuItem::with_id(app, "exit", "Exit Team War", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open, &separator, &exit])?;
            let tray_bitmap = image::load_from_memory(include_bytes!("../icons/tray.png"))
                .map_err(std::io::Error::other)?
                .to_rgba8();
            let (tray_width, tray_height) = tray_bitmap.dimensions();
            let tray_icon =
                tauri::image::Image::new_owned(tray_bitmap.into_raw(), tray_width, tray_height);
            TrayIconBuilder::new()
                .icon(tray_icon)
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id().as_ref() {
                    "open" => restore_window(app),
                    "exit" => {
                        if let Some(state) = app.try_state::<RuntimeState>() {
                            state.is_quitting.store(true, Ordering::SeqCst);
                            persist_runtime_state(&state);
                        }
                        let _ = app.global_shortcut().unregister_all();
                        app.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| match event {
                    TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    }
                    | TrayIconEvent::DoubleClick {
                        button: MouseButton::Left,
                        ..
                    } => restore_window(tray.app_handle()),
                    _ => {}
                })
                .build(app)?;
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                if let Some(state) = window.app_handle().try_state::<RuntimeState>() {
                    if !state.is_quitting.load(Ordering::SeqCst) {
                        persist_runtime_state(&state);
                        let _ = window.hide();
                    }
                } else {
                    let _ = window.hide();
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running Team War Desktop");
}

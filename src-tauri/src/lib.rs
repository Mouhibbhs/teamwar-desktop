use serde::{Deserialize, Serialize};
use std::{
    collections::HashMap,
    fs,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, State, WindowEvent,
};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, ShortcutState};

const HOTKEYS: [&str; 3] = ["F8", "F9", "F10"];

mod server;

const PALETTE_COUNT: usize = 10;

fn palette(index: usize) -> (String, String, String) {
    let all: serde_json::Value =
        serde_json::from_str(include_str!("../../shared/palettes.json")).expect("palettes.json");
    let color = |key: &str| all[index][key].as_str().unwrap_or("#00D9FF").to_string();
    (color("accent"), color("red"), color("blue"))
}

fn coins() -> String {
    "coins".to_string()
}

fn default_thank_you_message() -> String {
    "Thank you, {user}!".to_string()
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GiftAction {
    pub id: String,
    pub name: String,
    #[serde(default = "coins")]
    pub trigger: String,
    #[serde(alias = "minCoins")]
    pub amount: u32,
    pub file: String,
    pub volume: f32,
    #[serde(default = "default_thank_you_message")]
    pub thank_you_message: String,
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GiftPosition {
    pub x: f32,
    pub y: f32,
}

#[derive(Clone, Default, Serialize)]
pub struct Signal {
    pub id: u64,
    pub action: String,
}

impl Signal {
    // Time based, so an overlay never mistakes a command after an app restart for an old one.
    fn send(&mut self, action: String) {
        let now = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|time| time.as_millis() as u64)
            .unwrap_or(0);
        self.id = now.max(self.id + 1);
        self.action = action;
    }
}

#[derive(Default)]
pub struct Signals {
    pub round: Signal,
    pub test: Signal,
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
    pub gift_positions: HashMap<String, GiftPosition>,
    pub round_length: u8,
    pub red_team_name: String,
    pub blue_team_name: String,
    pub streamer: String,
    pub tikfinity: String,
    pub red_gifts: Vec<String>,
    pub blue_gifts: Vec<String>,
    pub actions: Vec<GiftAction>,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            actions: Vec::new(),
            palette: 0,
            custom_color: false,
            accent: palette(0).0,
            original_color: palette(0).0,
            panel_opacity: 0.74,
            animation_speed: 1.2,
            animations: true,
            hotkeys: true,
            overlay_visible: true,
            round_active: false,
            overlay_scale: 1.0,
            gift_scale: 1.0,
            gift_positions: HashMap::new(),
            round_length: 0,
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
    signals: Arc<Mutex<Signals>>,
    server_error: Mutex<Option<String>>,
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
            signals: Arc::default(),
            server_error: Mutex::new(None),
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
    settings.palette = settings.palette.min(PALETTE_COUNT - 1);
    settings.panel_opacity = settings.panel_opacity.clamp(0.65, 0.82);
    settings.animation_speed = settings.animation_speed.clamp(0.1, 2.0);
    settings.overlay_scale = settings.overlay_scale.clamp(0.7, 2.2);
    settings.gift_scale = settings.gift_scale.clamp(0.5, 2.0);
    settings.gift_positions.retain(|key, position| {
        (key.starts_with("red:") || key.starts_with("blue:"))
            && position.x.is_finite()
            && position.y.is_finite()
    });
    for position in settings.gift_positions.values_mut() {
        position.x = position.x.clamp(0.0, 1.0);
        position.y = position.y.clamp(0.0, 1.0);
    }
    settings.round_length = settings.round_length.min(4);
    settings.actions.retain(|action| server::is_media_name(&action.file));
    for action in &mut settings.actions {
        action.amount = action.amount.max(1);
        action.volume = action.volume.clamp(0.0, 1.0);
        action.thank_you_message = action.thank_you_message.chars().take(180).collect();
    }
    if !valid_hex_color(&settings.accent) {
        settings.accent = palette(settings.palette).0;
    }
    if !valid_hex_color(&settings.original_color) {
        settings.original_color = settings.accent.clone();
    }
    if !settings.custom_color {
        settings.accent = palette(settings.palette).0;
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
    let fallback = self::palette(palette).0;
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
        .min(PALETTE_COUNT - 1);
    settings.custom_color = values
        .get("custom_color")
        .map(|value| parse_bool(value, false))
        .unwrap_or(false);
    settings.accent = color_from_ini(&values, settings.palette);
    settings.original_color = if settings.custom_color {
        settings.accent.clone()
    } else {
        palette(settings.palette).0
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
    fs::rename(temporary, path).map_err(|error| error.to_string())
}

fn load_or_migrate_settings() -> Result<(AppSettings, PathBuf), String> {
    let (json_path, ini_path) = settings_paths()?;
    if let Some(folder) = json_path.parent() {
        fs::create_dir_all(folder).map_err(|error| error.to_string())?;
    }
    if json_path.exists() {
        let contents = fs::read(&json_path).map_err(|error| error.to_string())?;
        match serde_json::from_slice::<AppSettings>(&contents) {
            Ok(settings) => return Ok((normalize_settings(settings), json_path)),
            // Keep the broken file for recovery and start with defaults.
            Err(_) => {
                fs::rename(&json_path, json_path.with_extension("json.broken"))
                    .map_err(|error| error.to_string())?;
                let settings = AppSettings::default();
                save_settings_file(&json_path, &settings)?;
                return Ok((settings, json_path));
            }
        }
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

#[tauri::command]
fn round_command(action: String, state: State<'_, RuntimeState>) -> Result<(), String> {
    let mut signals = state.signals.lock().map_err(|error| error.to_string())?;
    signals.round.send(action);
    Ok(())
}

#[tauri::command]
fn test_action(id: String, state: State<'_, RuntimeState>) -> Result<(), String> {
    let mut signals = state.signals.lock().map_err(|error| error.to_string())?;
    signals.test.send(id);
    Ok(())
}

#[tauri::command]
fn get_server_error(state: State<'_, RuntimeState>) -> Option<String> {
    state.server_error.lock().ok().and_then(|error| error.clone())
}

#[derive(Serialize)]
struct ImportedVideo {
    file: String,
    name: String,
}

fn media_folder(state: &RuntimeState) -> PathBuf {
    state.settings_path.with_file_name("media")
}

// Async so the blocking file dialog stays off the main thread.
#[tauri::command]
async fn import_video(
    app: AppHandle,
    state: State<'_, RuntimeState>,
) -> Result<Option<ImportedVideo>, String> {
    let Some(picked) = app
        .dialog()
        .file()
        .add_filter("Video", &["mp4", "webm"])
        .blocking_pick_file()
    else {
        return Ok(None);
    };
    let source = picked.into_path().map_err(|error| error.to_string())?;
    let extension = source
        .extension()
        .and_then(|value| value.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|error| error.to_string())?
        .as_millis();
    let file = format!("{stamp}.{extension}");
    if !server::is_media_name(&file) {
        return Err("Choose an MP4 or WebM video".to_string());
    }
    let folder = media_folder(&state);
    fs::create_dir_all(&folder).map_err(|error| error.to_string())?;
    fs::copy(&source, folder.join(&file)).map_err(|error| error.to_string())?;
    let name = source
        .file_stem()
        .map(|value| value.to_string_lossy().into_owned())
        .unwrap_or_else(|| file.clone());
    Ok(Some(ImportedVideo { file, name }))
}

#[tauri::command]
fn delete_video(file: String, state: State<'_, RuntimeState>) -> Result<(), String> {
    if !server::is_media_name(&file) {
        return Err("Unknown video".to_string());
    }
    fs::remove_file(media_folder(&state).join(file)).map_err(|error| error.to_string())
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
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| restore_window(app)))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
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
            set_hotkeys_enabled,
            round_command,
            test_action,
            get_server_error,
            import_video,
            delete_video
        ])
        .setup(|app| {
            let (settings, settings_path) =
                load_or_migrate_settings().map_err(|error| std::io::Error::other(error))?;
            let runtime = RuntimeState::new(settings.clone(), settings_path);
            let live_settings = Arc::clone(&runtime.settings);
            let signals = Arc::clone(&runtime.signals);
            let media = media_folder(&runtime);
            app.manage(runtime);
            if let Err(error) = server::start(app.handle(), live_settings, signals, media) {
                if let Some(state) = app.try_state::<RuntimeState>() {
                    if let Ok(mut current) = state.server_error.lock() {
                        *current = Some(error);
                    }
                }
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

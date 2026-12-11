use std::sync::{Arc, Mutex};
use std::time::Duration;
use tauri::{Emitter, Manager, PhysicalPosition, Position, State, WebviewWindow};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

#[derive(Clone, Copy, Debug)]
struct IslandHitbox {
    x: f64,
    y: f64,
    width: f64,
    height: f64,
}

impl Default for IslandHitbox {
    fn default() -> Self {
        Self {
            x: 170.0,
            y: 6.0,
            width: 240.0,
            height: 52.0,
        }
    }
}

struct HitboxState(Arc<Mutex<IslandHitbox>>);

#[tauri::command]
fn get_app_version(app: tauri::AppHandle) -> String {
    app.package_info().version.to_string()
}

#[tauri::command]
fn set_click_through(window: WebviewWindow, ignore: bool) -> Result<(), String> {
    window
        .set_ignore_cursor_events(ignore)
        .map_err(|err| err.to_string())
}

#[tauri::command]
fn update_island_hitbox(
    state: State<'_, HitboxState>,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
) {
    if let Ok(mut box_guard) = state.0.lock() {
        *box_guard = IslandHitbox {
            x,
            y,
            width,
            height,
        };
    }
}

fn position_island_top_center(window: &WebviewWindow) {
    if let Ok(Some(monitor)) = window.primary_monitor() {
        let monitor_size = monitor.size();
        let monitor_pos = monitor.position();
        if let Ok(win_size) = window.outer_size() {
            let target_x =
                monitor_pos.x + ((monitor_size.width as i32 - win_size.width as i32) / 2);
            let target_y = monitor_pos.y;
            let _ = window.set_position(Position::Physical(PhysicalPosition::new(
                target_x, target_y,
            )));
        }
    }
}

fn spawn_click_through_watcher(window: WebviewWindow, hitbox: Arc<Mutex<IslandHitbox>>) {
    std::thread::spawn(move || {
        let mut last_ignored = false;

        loop {
            std::thread::sleep(Duration::from_millis(40));

            let scale = window.scale_factor().unwrap_or(1.0);
            let Ok(cursor) = window.cursor_position() else {
                continue;
            };
            let Ok(win_pos) = window.outer_position() else {
                continue;
            };

            let rel_x = (cursor.x - win_pos.x as f64) / scale;
            let rel_y = (cursor.y - win_pos.y as f64) / scale;

            let rect = hitbox
                .lock()
                .map(|g| *g)
                .unwrap_or_default();

            let pad = 6.0;
            let inside = rel_x >= (rect.x - pad)
                && rel_x <= (rect.x + rect.width + pad)
                && rel_y >= (rect.y - pad)
                && rel_y <= (rect.y + rect.height + pad);

            let should_ignore = !inside;
            if should_ignore != last_ignored {
                if window.set_ignore_cursor_events(should_ignore).is_ok() {
                    last_ignored = should_ignore;
                }
            }
        }
    });
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let hitbox_arc = Arc::new(Mutex::new(IslandHitbox::default()));
    let watcher_hitbox = Arc::clone(&hitbox_arc);

    tauri::Builder::default()
        .manage(HitboxState(hitbox_arc))
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec!["--hidden"]),
        ))
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_sql::Builder::default().build())
        .setup(move |app| {
            if let Some(island) = app.get_webview_window("main") {
                position_island_top_center(&island);
                spawn_click_through_watcher(island, watcher_hitbox);
            }

            let shortcut = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::Space);
            let handle = app.handle().clone();
            let _ = app
                .global_shortcut()
                .on_shortcut(shortcut, move |_app, _shortcut, event| {
                    if event.state == ShortcutState::Pressed {
                        let _ = handle.emit("island:toggle", ());
                    }
                });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_app_version,
            set_click_through,
            update_island_hitbox
        ])
        .run(tauri::generate_context!())
        .expect("erro ao executar o aplicativo Sexta-Feira");
}

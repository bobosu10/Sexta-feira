use std::sync::{Arc, Mutex};
use std::time::Duration;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{
    AppHandle, Emitter, Manager, PhysicalPosition, Position, State, Theme, WebviewUrl,
    WebviewWindow, WebviewWindowBuilder,
};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};
use tauri_plugin_sql::{Migration, MigrationKind};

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
            x: 158.0,
            y: 8.0,
            width: 264.0,
            height: 48.0,
        }
    }
}

struct HitboxState(Arc<Mutex<IslandHitbox>>);

#[tauri::command]
fn get_app_version(app: AppHandle) -> String {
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

fn open_or_focus_hub(app: &AppHandle, tab: Option<&str>) -> Result<(), String> {
    let safe_tab = match tab {
        Some("inicio") | Some("treinos") | Some("agenda") | Some("financeiro")
        | Some("configuracoes") => tab.unwrap(),
        _ => "inicio",
    };

    if let Some(existing) = app.get_webview_window("hub") {
        let _ = existing.unminimize();
        let _ = existing.show();
        let _ = existing.set_focus();
        let _ = existing.emit("hub:navigate", safe_tab);
        return Ok(());
    }

    let url = format!("index.html?window=hub&tab={safe_tab}");
    let hub_window = WebviewWindowBuilder::new(app, "hub", WebviewUrl::App(url.into()))
        .title("Sexta-Feira — Hub")
        .inner_size(1240.0, 800.0)
        .min_inner_size(960.0, 640.0)
        .maximized(true)
        .resizable(true)
        .decorations(true)
        .theme(Some(Theme::Dark))
        .center()
        .build()
        .map_err(|err| err.to_string())?;

    let _ = hub_window.set_focus();
    Ok(())
}

#[tauri::command]
fn open_hub_window(app: AppHandle, tab: Option<String>) -> Result<(), String> {
    open_or_focus_hub(&app, tab.as_deref())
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

            let rect = hitbox.lock().map(|g| *g).unwrap_or_default();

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

fn build_migrations() -> Vec<Migration> {
    vec![Migration {
        version: 1,
        description: "cria_esquema_inicial_sexta_feira",
        sql: r#"
            CREATE TABLE IF NOT EXISTS app_settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS workout_plans (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                type TEXT NOT NULL CHECK(type IN ('gym', 'running')),
                notes TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS workout_exercises (
                id TEXT PRIMARY KEY,
                plan_id TEXT NOT NULL,
                name TEXT NOT NULL,
                sets INTEGER NOT NULL DEFAULT 3,
                reps TEXT NOT NULL DEFAULT '10-12',
                weight_kg REAL,
                rest_seconds INTEGER NOT NULL DEFAULT 60,
                sort_order INTEGER NOT NULL DEFAULT 0,
                FOREIGN KEY (plan_id) REFERENCES workout_plans(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS workout_logs (
                id TEXT PRIMARY KEY,
                plan_id TEXT,
                type TEXT NOT NULL CHECK(type IN ('gym', 'running')),
                title TEXT NOT NULL,
                duration_minutes INTEGER,
                distance_km REAL,
                pace_sec_per_km INTEGER,
                notes TEXT,
                performed_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS agenda_events (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                description TEXT,
                category TEXT NOT NULL DEFAULT 'pessoal',
                color TEXT NOT NULL DEFAULT '#8B5CF6',
                start_at TEXT NOT NULL,
                end_at TEXT,
                is_task INTEGER NOT NULL DEFAULT 0,
                completed INTEGER NOT NULL DEFAULT 0,
                remind_before_min INTEGER NOT NULL DEFAULT 10,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS finance_transactions (
                id TEXT PRIMARY KEY,
                kind TEXT NOT NULL CHECK(kind IN ('income', 'expense')),
                category TEXT NOT NULL,
                description TEXT NOT NULL,
                amount REAL NOT NULL,
                date TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS finance_investments (
                id TEXT PRIMARY KEY,
                symbol TEXT NOT NULL,
                name TEXT NOT NULL,
                asset_class TEXT NOT NULL,
                quantity REAL NOT NULL,
                avg_price REAL NOT NULL,
                current_price REAL NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS finance_goals (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                target_amount REAL NOT NULL,
                current_amount REAL NOT NULL DEFAULT 0,
                deadline TEXT,
                created_at TEXT NOT NULL
            );
        "#,
        kind: MigrationKind::Up,
    }]
}

fn setup_system_tray(app: &tauri::App) -> tauri::Result<()> {
    let toggle_island = MenuItem::with_id(
        app,
        "tray_toggle_island",
        "Expandir / Recolher Ilha",
        true,
        None::<&str>,
    )?;
    let open_hub = MenuItem::with_id(
        app,
        "tray_open_hub",
        "Abrir Hub em Tela Cheia",
        true,
        None::<&str>,
    )?;
    let sep1 = PredefinedMenuItem::separator(app)?;
    let tab_treinos = MenuItem::with_id(app, "tray_tab_treinos", "Treinos", true, None::<&str>)?;
    let tab_agenda = MenuItem::with_id(app, "tray_tab_agenda", "Agenda", true, None::<&str>)?;
    let tab_financeiro =
        MenuItem::with_id(app, "tray_tab_financeiro", "Financeiro", true, None::<&str>)?;
    let tab_config = MenuItem::with_id(
        app,
        "tray_tab_config",
        "Configurações",
        true,
        None::<&str>,
    )?;
    let sep2 = PredefinedMenuItem::separator(app)?;
    let quit = MenuItem::with_id(app, "tray_quit", "Sair do Sexta-Feira", true, None::<&str>)?;

    let menu = Menu::with_items(
        app,
        &[
            &toggle_island,
            &open_hub,
            &sep1,
            &tab_treinos,
            &tab_agenda,
            &tab_financeiro,
            &tab_config,
            &sep2,
            &quit,
        ],
    )?;

    let mut builder = TrayIconBuilder::with_id("sexta_feira_tray")
        .menu(&menu)
        .tooltip("Sexta-Feira — Assistente Pessoal")
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "tray_toggle_island" => {
                let _ = app.emit("island:toggle", ());
            }
            "tray_open_hub" => {
                let _ = open_or_focus_hub(app, Some("inicio"));
            }
            "tray_tab_treinos" => {
                let _ = open_or_focus_hub(app, Some("treinos"));
            }
            "tray_tab_agenda" => {
                let _ = open_or_focus_hub(app, Some("agenda"));
            }
            "tray_tab_financeiro" => {
                let _ = open_or_focus_hub(app, Some("financeiro"));
            }
            "tray_tab_config" => {
                let _ = open_or_focus_hub(app, Some("configuracoes"));
            }
            "tray_quit" => {
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                let _ = tray.app_handle().emit("island:toggle", ());
            }
        });

    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }

    builder.build(app)?;
    Ok(())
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
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:sexta_feira.db", build_migrations())
                .build(),
        )
        .setup(move |app| {
            if let Some(island) = app.get_webview_window("main") {
                position_island_top_center(&island);
                spawn_click_through_watcher(island, watcher_hitbox);
            }

            let _ = setup_system_tray(app);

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
            update_island_hitbox,
            open_hub_window
        ])
        .run(tauri::generate_context!())
        .expect("erro ao executar o aplicativo Sexta-Feira");
}

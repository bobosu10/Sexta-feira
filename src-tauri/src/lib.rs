mod autostart;
mod email;
mod spotify;
mod vault;

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{
    AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, Position, Size, State,
    WebviewWindow,
};
#[cfg(not(windows))]
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};
use tauri_plugin_sql::{Migration, MigrationKind};

#[cfg(windows)]
use windows::Win32::{
    Foundation::HWND,
    System::Threading::{AttachThreadInput, GetCurrentThreadId},
    UI::{
        Input::KeyboardAndMouse::{
            RegisterHotKey, HOT_KEY_MODIFIERS, MOD_ALT, MOD_CONTROL, MOD_NOREPEAT, MOD_SHIFT,
            VK_SPACE,
        },
        WindowsAndMessaging::{
            AllowSetForegroundWindow, BringWindowToTop, GetForegroundWindow, GetMessageW,
            GetWindowLongW, GetWindowThreadProcessId, SetForegroundWindow, SetWindowPos,
            ShowWindow, ASFW_ANY, GWL_EXSTYLE, HWND_BOTTOM, HWND_NOTOPMOST, HWND_TOPMOST, MSG,
            SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SWP_NOZORDER, SWP_SHOWWINDOW, SW_SHOW,
            WM_HOTKEY, WS_EX_TOPMOST,
        },
    },
};

#[derive(Clone, Copy, Debug, PartialEq)]
struct IslandHitbox {
    x: f64,
    y: f64,
    width: f64,
    height: f64,
}

const ISLAND_WINDOW_WIDTH: f64 = 640.0;
const ISLAND_DEFAULT_WIDTH: f64 = 264.0;
const ISLAND_DEFAULT_TOP: f64 = 0.0;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
struct HubFullscreenBounds {
    x: i32,
    y: i32,
    width: u32,
    height: u32,
}

fn compute_hub_fullscreen_bounds(
    mon_x: i32,
    mon_y: i32,
    mon_w: u32,
    mon_h: u32,
) -> HubFullscreenBounds {
    HubFullscreenBounds {
        x: mon_x,
        y: mon_y,
        width: mon_w.max(960),
        height: mon_h.max(600),
    }
}

fn resolve_island_layer_flags(on_top: bool) -> (bool, bool) {
    // Retorna (always_on_top, always_on_bottom) garantindo exclusao mutua
    if on_top {
        (true, false)
    } else {
        (false, true)
    }
}

impl Default for IslandHitbox {
    fn default() -> Self {
        Self {
            x: (ISLAND_WINDOW_WIDTH - ISLAND_DEFAULT_WIDTH) / 2.0,
            y: ISLAND_DEFAULT_TOP,
            width: ISLAND_DEFAULT_WIDTH,
            height: 48.0,
        }
    }
}

struct HitboxState(Arc<Mutex<IslandHitbox>>);

struct ClickThroughState(Arc<AtomicBool>);

struct HubExpandedState(Arc<AtomicBool>);

struct ActiveShortcutState(Arc<Mutex<String>>);

#[cfg(windows)]
fn windows_hotkey_candidates() -> Vec<(HOT_KEY_MODIFIERS, u32, &'static str)> {
    vec![
        (
            MOD_CONTROL | MOD_SHIFT | MOD_NOREPEAT,
            VK_SPACE.0 as u32,
            "Ctrl+Shift+Espaço",
        ),
        (
            MOD_CONTROL | MOD_ALT | MOD_NOREPEAT,
            VK_SPACE.0 as u32,
            "Ctrl+Alt+Espaço",
        ),
        (
            MOD_ALT | MOD_SHIFT | MOD_NOREPEAT,
            VK_SPACE.0 as u32,
            "Alt+Shift+Espaço",
        ),
    ]
}

#[cfg(not(windows))]
fn shortcut_candidates() -> Vec<(Shortcut, &'static str)> {
    vec![
        (
            Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::Space),
            "Ctrl+Shift+Espaço",
        ),
        (
            Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::Space),
            "Ctrl+Alt+Espaço",
        ),
        (
            Shortcut::new(Some(Modifiers::ALT | Modifiers::SHIFT), Code::Space),
            "Alt+Shift+Espaço",
        ),
    ]
}

fn normalize_hub_tab(tab: Option<&str>) -> &'static str {
    match tab {
        Some("inicio") => "inicio",
        Some("treinos") => "treinos",
        Some("agenda") => "agenda",
        Some("financeiro") => "financeiro",
        Some("spotify") => "spotify",
        Some("whatsapp") => "whatsapp",
        Some("email") => "email",
        Some("configuracoes") => "configuracoes",
        _ => "inicio",
    }
}

fn is_cursor_inside_hitbox(
    cursor_x: f64,
    cursor_y: f64,
    win_x: i32,
    win_y: i32,
    scale: f64,
    rect: IslandHitbox,
    pad: f64,
) -> bool {
    let safe_scale = if scale > 0.0 { scale } else { 1.0 };
    let rel_x = (cursor_x - win_x as f64) / safe_scale;
    let rel_y = (cursor_y - win_y as f64) / safe_scale;

    rel_x >= (rect.x - pad)
        && rel_x <= (rect.x + rect.width + pad)
        && rel_y >= (rect.y - pad)
        && rel_y <= (rect.y + rect.height + pad)
}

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
fn get_active_shortcut(state: State<'_, ActiveShortcutState>) -> String {
    state
        .0
        .lock()
        .map(|s| s.clone())
        .unwrap_or_else(|_| "Ctrl+Shift+Espaço".to_string())
}

#[cfg(windows)]
fn is_window_foreground(window: &WebviewWindow) -> bool {
    let Ok(raw_hwnd) = window.hwnd() else {
        return false;
    };
    let hwnd = HWND(raw_hwnd.0);
    unsafe { GetForegroundWindow() == hwnd }
}

#[cfg(not(windows))]
fn is_window_foreground(window: &WebviewWindow) -> bool {
    window.is_focused().unwrap_or(false)
}

#[cfg(windows)]
fn is_island_front_and_focused(window: &WebviewWindow) -> bool {
    let Ok(raw_hwnd) = window.hwnd() else {
        return false;
    };
    let hwnd = HWND(raw_hwnd.0);
    unsafe {
        let fg = GetForegroundWindow();
        let ex_style = GetWindowLongW(hwnd, GWL_EXSTYLE);
        let is_topmost = (ex_style & (WS_EX_TOPMOST.0 as i32)) != 0;
        fg == hwnd && is_topmost
    }
}

#[cfg(not(windows))]
fn is_island_front_and_focused(window: &WebviewWindow) -> bool {
    window.is_focused().unwrap_or(false)
}

/// Traz a janela da Ilha expandida em modo Hub para frente em camada NORMAL (não-TOPMOST),
/// permitindo que o usuário troque livremente para Opera, navegador ou qualquer outro aplicativo.
#[cfg(windows)]
fn apply_hub_normal_foreground_native(
    window: &WebviewWindow,
    click_through_flag: &Arc<AtomicBool>,
) -> Result<(), String> {
    let raw_hwnd = window.hwnd().map_err(|err| err.to_string())?;
    let hwnd = HWND(raw_hwnd.0);

    if window.set_ignore_cursor_events(false).is_ok() {
        click_through_flag.store(false, Ordering::SeqCst);
    }
    let _ = window.unminimize();
    let _ = window.show();
    let _ = window.set_always_on_top(false);

    unsafe {
        let _ = AllowSetForegroundWindow(ASFW_ANY);
        let _ = ShowWindow(hwnd, SW_SHOW);
        // Remove TOPMOST explicitamente para que outros apps (Opera, VS Code, etc.) possam ir para frente
        let _ = SetWindowPos(
            hwnd,
            Some(HWND_NOTOPMOST),
            0,
            0,
            0,
            0,
            SWP_NOMOVE | SWP_NOSIZE | SWP_SHOWWINDOW,
        );

        let fg_hwnd = GetForegroundWindow();
        let current_tid = GetCurrentThreadId();
        let fg_tid = if !fg_hwnd.0.is_null() {
            GetWindowThreadProcessId(fg_hwnd, None)
        } else {
            0
        };
        let attached = fg_tid != 0
            && fg_tid != current_tid
            && AttachThreadInput(fg_tid, current_tid, true).as_bool();

        let _ = BringWindowToTop(hwnd);
        let _ = SetForegroundWindow(hwnd);

        if attached {
            let _ = AttachThreadInput(fg_tid, current_tid, false);
        }
    }

    let _ = window.set_focus();
    Ok(())
}

#[cfg(not(windows))]
fn apply_hub_normal_foreground_native(
    window: &WebviewWindow,
    click_through_flag: &Arc<AtomicBool>,
) -> Result<(), String> {
    if window.set_ignore_cursor_events(false).is_ok() {
        click_through_flag.store(false, Ordering::SeqCst);
    }
    let _ = window.set_always_on_bottom(false);
    let _ = window.set_always_on_top(false);
    let _ = window.show();
    let _ = window.set_focus();
    Ok(())
}

#[cfg(windows)]
fn apply_island_layer_native(
    window: &WebviewWindow,
    click_through_flag: &Arc<AtomicBool>,
    on_top: bool,
    focus: bool,
) -> Result<(), String> {
    let raw_hwnd = window.hwnd().map_err(|err| err.to_string())?;
    let hwnd = HWND(raw_hwnd.0);

    if on_top {
        if window.set_ignore_cursor_events(false).is_ok() {
            click_through_flag.store(false, Ordering::SeqCst);
        }
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_always_on_top(true);

        unsafe {
            let _ = AllowSetForegroundWindow(ASFW_ANY);
            let _ = ShowWindow(hwnd, SW_SHOW);
            let _ = SetWindowPos(
                hwnd,
                Some(HWND_TOPMOST),
                0,
                0,
                0,
                0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_SHOWWINDOW,
            );

            if focus {
                let fg_hwnd = GetForegroundWindow();
                let current_tid = GetCurrentThreadId();
                let fg_tid = if !fg_hwnd.0.is_null() {
                    GetWindowThreadProcessId(fg_hwnd, None)
                } else {
                    0
                };
                let attached = fg_tid != 0
                    && fg_tid != current_tid
                    && AttachThreadInput(fg_tid, current_tid, true).as_bool();

                let _ = BringWindowToTop(hwnd);
                let _ = SetForegroundWindow(hwnd);

                if attached {
                    let _ = AttachThreadInput(fg_tid, current_tid, false);
                }
            }
        }

        if focus {
            let _ = window.set_focus();
        }
    } else {
        let _ = window.set_always_on_top(false);
        unsafe {
            let _ = SetWindowPos(
                hwnd,
                Some(HWND_NOTOPMOST),
                0,
                0,
                0,
                0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
            );
            let _ = SetWindowPos(
                hwnd,
                Some(HWND_BOTTOM),
                0,
                0,
                0,
                0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
            );
        }
    }

    Ok(())
}

#[cfg(not(windows))]
fn apply_island_layer_native(
    window: &WebviewWindow,
    click_through_flag: &Arc<AtomicBool>,
    on_top: bool,
    focus: bool,
) -> Result<(), String> {
    let (always_on_top, always_on_bottom) = resolve_island_layer_flags(on_top);
    if always_on_top {
        if window.set_ignore_cursor_events(false).is_ok() {
            click_through_flag.store(false, Ordering::SeqCst);
        }
        let _ = window.set_always_on_bottom(false);
        window
            .set_always_on_top(true)
            .map_err(|err| err.to_string())?;
        let _ = window.show();
        if focus {
            let _ = window.set_focus();
        }
    } else {
        window
            .set_always_on_top(false)
            .map_err(|err| err.to_string())?;
        let _ = window.set_always_on_bottom(always_on_bottom);
    }
    Ok(())
}

fn summon_or_dismiss_island(app: &AppHandle, click_through_flag: &Arc<AtomicBool>) {
    let app_for_main = app.clone();
    let click_flag = Arc::clone(click_through_flag);
    let _ = app.run_on_main_thread(move || {
        if let Some(hub_state) = app_for_main.try_state::<HubExpandedState>() {
            if hub_state.0.load(Ordering::SeqCst) {
                if let Some(island) = app_for_main.get_webview_window("main") {
                    if is_window_foreground(&island) {
                        let _ = app_for_main.emit("hub:collapse-request", ());
                    } else {
                        let _ = apply_hub_normal_foreground_native(&island, &click_flag);
                    }
                }
                return;
            }
        }
        if let Some(island) = app_for_main.get_webview_window("main") {
            let already_front = is_island_front_and_focused(&island);
            if already_front {
                let _ = app_for_main.emit("island:summon", false);
                let _ = apply_island_layer_native(&island, &click_flag, false, false);
            } else {
                let _ = apply_island_layer_native(&island, &click_flag, true, true);
                let _ = app_for_main.emit("island:summon", true);
            }
        }
    });
}

#[tauri::command]
fn set_island_layer(
    window: WebviewWindow,
    click_state: State<'_, ClickThroughState>,
    hub_state: State<'_, HubExpandedState>,
    on_top: bool,
    focus: bool,
) -> Result<(), String> {
    // Enquanto o Hub está expandido em tela cheia na Ilha, nunca altera a camada da janela
    // (evita tanto rebaixar o Hub quanto reativar TOPMOST sobre outros apps como o Opera)
    if hub_state.0.load(Ordering::SeqCst) {
        return Ok(());
    }
    let (always_on_top, _) = resolve_island_layer_flags(on_top);
    apply_island_layer_native(&window, &click_state.0, always_on_top, focus)
}

#[tauri::command]
fn update_island_hitbox(
    state: State<'_, HitboxState>,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
) {
    if width <= 0.0 || height <= 0.0 {
        return;
    }
    if let Ok(mut box_guard) = state.0.lock() {
        *box_guard = IslandHitbox {
            x,
            y,
            width,
            height,
        };
    }
}

/// Move e redimensiona a janela atomicamente em um único frame do compositor DWM no Windows,
/// evitando qualquer deslocamento ou flash de 1 frame entre set_size e set_position.
#[cfg(windows)]
fn set_window_rect_atomic(window: &WebviewWindow, x: i32, y: i32, width: i32, height: i32) {
    if let Ok(raw_hwnd) = window.hwnd() {
        let hwnd = HWND(raw_hwnd.0);
        unsafe {
            let _ = SetWindowPos(
                hwnd,
                None,
                x,
                y,
                width.max(1),
                height.max(1),
                SWP_NOZORDER | SWP_NOACTIVATE,
            );
        }
        return;
    }
    let _ = window.set_position(Position::Physical(PhysicalPosition::new(x, y)));
    let _ = window.set_size(Size::Physical(PhysicalSize::new(
        width.max(1) as u32,
        height.max(1) as u32,
    )));
}

#[cfg(not(windows))]
fn set_window_rect_atomic(window: &WebviewWindow, x: i32, y: i32, width: i32, height: i32) {
    let _ = window.set_position(Position::Physical(PhysicalPosition::new(x, y)));
    let _ = window.set_size(Size::Physical(PhysicalSize::new(
        width.max(1) as u32,
        height.max(1) as u32,
    )));
}

/// Mantém a janela transparente `main` exatamente na área útil (`work_area`) do monitor,
/// evitando redimensionamentos DWM entre Ilha e Hub (zero glitch/stretch de swapchain).
/// Quando fora do Hub, o `click-through` garante que 100% dos cliques fora da pílula passem direto.
fn sync_island_work_area_bounds(
    window: &WebviewWindow,
    hitbox: Option<&Arc<Mutex<IslandHitbox>>>,
) -> (f64, f64) {
    let monitor = window
        .current_monitor()
        .ok()
        .flatten()
        .or_else(|| window.primary_monitor().ok().flatten());
    let scale = window.scale_factor().unwrap_or(1.0).max(0.5);

    if let Some(mon) = monitor {
        let work = mon.work_area();
        let bounds = compute_hub_fullscreen_bounds(
            work.position.x,
            work.position.y,
            work.size.width,
            work.size.height,
        );
        let logical_w = (bounds.width as f64 / scale).round();
        let logical_h = (bounds.height as f64 / scale).round();

        let already_matches = window
            .outer_position()
            .ok()
            .zip(window.outer_size().ok())
            .map(|(pos, size)| {
                (pos.x - bounds.x).abs() <= 2
                    && (pos.y - bounds.y).abs() <= 2
                    && (size.width as i32 - bounds.width as i32).abs() <= 2
                    && (size.height as i32 - bounds.height as i32).abs() <= 2
            })
            .unwrap_or(false);

        if !already_matches {
            set_window_rect_atomic(
                window,
                bounds.x,
                bounds.y,
                bounds.width as i32,
                bounds.height as i32,
            );
        }

        if let Some(hb_arc) = hitbox {
            if let Ok(mut guard) = hb_arc.lock() {
                guard.x = ((logical_w - 264.0) / 2.0).max(0.0);
                guard.y = 0.0;
                guard.width = 264.0;
                guard.height = 56.0;
            }
        }

        return (logical_w, logical_h);
    }

    (1280.0, 720.0)
}

/// Expande o Hub dentro da própria janela transparente da Ilha (`main`, skipTaskbar=true, decorations=false)
/// sem redimensionar a superfície DWM (zero flash) e em camada normal (não-TOPMOST).
fn open_or_focus_hub(app: &AppHandle, tab: Option<&str>) -> Result<(), String> {
    let safe_tab = normalize_hub_tab(tab);
    let app_for_main = app.clone();

    app.run_on_main_thread(move || {
        let Some(island) = app_for_main.get_webview_window("main") else {
            return;
        };

        if let Some(hub_state) = app_for_main.try_state::<HubExpandedState>() {
            hub_state.0.store(true, Ordering::SeqCst);
        }

        let _ = island.set_skip_taskbar(true);
        let _ = island.set_ignore_cursor_events(false);
        if let Some(click_state) = app_for_main.try_state::<ClickThroughState>() {
            click_state.0.store(false, Ordering::SeqCst);
        }

        let (logical_w, logical_h) = sync_island_work_area_bounds(&island, None);

        if let Some(click_state) = app_for_main.try_state::<ClickThroughState>() {
            let _ = apply_hub_normal_foreground_native(&island, &click_state.0);
        } else {
            let _ = island.set_always_on_top(false);
            let _ = island.show();
            let _ = island.set_focus();
        }

        let _ = app_for_main.emit(
            "hub:expand",
            serde_json::json!({
                "tab": safe_tab,
                "width": logical_w,
                "height": logical_h,
            }),
        );
        let _ = app_for_main.emit("hub:navigate", safe_tab);
    })
    .map_err(|err| err.to_string())
}

fn collapse_hub_back_to_island(app: &AppHandle) -> Result<(), String> {
    let app_for_main = app.clone();
    app.run_on_main_thread(move || {
        if let Some(hub_state) = app_for_main.try_state::<HubExpandedState>() {
            hub_state.0.store(false, Ordering::SeqCst);
        }
        if let Some(island) = app_for_main.get_webview_window("main") {
            let _ = island.set_skip_taskbar(true);
            // Reativa click-through imediatamente sem redimensionar a janela (zero salto de layout ou pulso na pílula)
            if let Some(click_state) = app_for_main.try_state::<ClickThroughState>() {
                if island.set_ignore_cursor_events(true).is_ok() {
                    click_state.0.store(true, Ordering::SeqCst);
                }
                let _ = apply_island_layer_native(&island, &click_state.0, false, false);
            } else {
                let _ = island.set_ignore_cursor_events(true);
            }
        }
        let _ = app_for_main.emit("island:hub-returned", ());
    })
    .map_err(|err| err.to_string())
}

// IMPORTANTE: async fn evita deadlock do WebView2 na thread principal do Windows
#[tauri::command]
async fn open_hub_window(app: AppHandle, tab: Option<String>) -> Result<(), String> {
    open_or_focus_hub(&app, tab.as_deref())
}

#[tauri::command]
async fn close_hub_to_island(app: AppHandle) -> Result<(), String> {
    collapse_hub_back_to_island(&app)
}

fn spawn_click_through_watcher(
    window: WebviewWindow,
    hitbox: Arc<Mutex<IslandHitbox>>,
    click_through_flag: Arc<AtomicBool>,
    hub_expanded_flag: Arc<AtomicBool>,
) {
    std::thread::spawn(move || {
        loop {
            std::thread::sleep(Duration::from_millis(35));

            // Quando o Hub está expandido em tela cheia na Ilha, toda a tela deve receber cliques
            if hub_expanded_flag.load(Ordering::SeqCst) {
                if click_through_flag.load(Ordering::SeqCst)
                    && window.set_ignore_cursor_events(false).is_ok()
                {
                    click_through_flag.store(false, Ordering::SeqCst);
                }
                continue;
            }

            let scale = window.scale_factor().unwrap_or(1.0);
            let Ok(cursor) = window.cursor_position() else {
                continue;
            };
            let Ok(win_pos) = window.outer_position() else {
                continue;
            };

            let rect = hitbox.lock().map(|g| *g).unwrap_or_default();
            let inside = is_cursor_inside_hitbox(
                cursor.x,
                cursor.y,
                win_pos.x,
                win_pos.y,
                scale,
                rect,
                10.0,
            );

            let should_ignore = !inside;
            let current_ignored = click_through_flag.load(Ordering::SeqCst);
            if should_ignore != current_ignored {
                if window.set_ignore_cursor_events(should_ignore).is_ok() {
                    click_through_flag.store(should_ignore, Ordering::SeqCst);
                }
            }
        }
    });
}

#[cfg(windows)]
fn spawn_windows_hotkey_listener(
    app: AppHandle,
    click_through_flag: Arc<AtomicBool>,
    active_shortcut: Arc<Mutex<String>>,
) {
    // Executa 100% em background sem bloquear a thread principal de startup do WebView2
    std::thread::spawn(move || {
        const HOTKEY_ID: i32 = 0x5E7A;
        let mut chosen = "Ctrl+Shift+Espaço".to_string();
        let mut registered = false;

        for (mods, vk, label) in windows_hotkey_candidates() {
            let ok = unsafe { RegisterHotKey(None, HOTKEY_ID, mods, vk).is_ok() };
            if ok {
                chosen = label.to_string();
                registered = true;
                break;
            }
        }

        if let Ok(mut guard) = active_shortcut.lock() {
            *guard = chosen;
        }
        if !registered {
            return;
        }

        let mut msg = MSG::default();
        while unsafe { GetMessageW(&mut msg, None, 0, 0).as_bool() } {
            if msg.message == WM_HOTKEY && msg.wParam.0 as i32 == HOTKEY_ID {
                summon_or_dismiss_island(&app, &click_through_flag);
            }
        }
    });
}

fn build_migrations() -> Vec<Migration> {
    vec![
        Migration {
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
        },
        Migration {
            version: 2,
            description: "expande_treinos_corrida_e_cargas",
            sql: r#"
            ALTER TABLE workout_logs ADD COLUMN run_subtype TEXT;
            ALTER TABLE workout_logs ADD COLUMN duration_seconds INTEGER;
            ALTER TABLE workout_logs ADD COLUMN total_volume_kg REAL;

            CREATE TABLE IF NOT EXISTS workout_exercise_logs (
                id TEXT PRIMARY KEY,
                log_id TEXT NOT NULL,
                exercise_name TEXT NOT NULL,
                sets INTEGER NOT NULL DEFAULT 3,
                reps TEXT NOT NULL DEFAULT '10',
                weight_kg REAL NOT NULL DEFAULT 0,
                performed_at TEXT NOT NULL,
                FOREIGN KEY (log_id) REFERENCES workout_logs(id) ON DELETE CASCADE
            );
        "#,
            kind: MigrationKind::Up,
        },
        Migration {
            version: 3,
            description: "adiciona_recorrencia_e_alertas_agenda",
            sql: r#"
            ALTER TABLE agenda_events ADD COLUMN recurrence TEXT NOT NULL DEFAULT 'none';
            ALTER TABLE agenda_events ADD COLUMN recurrence_days TEXT;
            ALTER TABLE agenda_events ADD COLUMN last_reminded_occurrence TEXT;
        "#,
            kind: MigrationKind::Up,
        },
        Migration {
            version: 4,
            description: "adiciona_orcamento_e_evolucao_patrimonial",
            sql: r#"
            CREATE TABLE IF NOT EXISTS finance_budgets (
                category TEXT PRIMARY KEY,
                monthly_limit REAL NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS finance_snapshots (
                month TEXT PRIMARY KEY,
                invested_total REAL NOT NULL DEFAULT 0,
                cash_balance REAL NOT NULL DEFAULT 0,
                net_worth REAL NOT NULL DEFAULT 0,
                updated_at TEXT NOT NULL
            );
        "#,
            kind: MigrationKind::Up,
        },
        Migration {
            version: 5,
            description: "create_whatsapp_tables",
            sql: r#"
            CREATE TABLE IF NOT EXISTS whatsapp_contacts (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                phone TEXT NOT NULL,
                notes TEXT NOT NULL DEFAULT '',
                favorite INTEGER NOT NULL DEFAULT 0,
                last_message_at TEXT,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS whatsapp_messages (
                id TEXT PRIMARY KEY,
                contact_id TEXT,
                contact_name TEXT NOT NULL,
                phone TEXT NOT NULL,
                direction TEXT NOT NULL DEFAULT 'outgoing',
                body TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'opened',
                created_at TEXT NOT NULL
            );
        "#,
            kind: MigrationKind::Up,
        },
        Migration {
            version: 6,
            description: "create_ai_chat_messages_table",
            sql: r#"
            CREATE TABLE IF NOT EXISTS ai_chat_messages (
                id TEXT PRIMARY KEY,
                role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
                content TEXT NOT NULL,
                provider TEXT NOT NULL DEFAULT 'no-ai',
                model TEXT NOT NULL DEFAULT '',
                executed_tools TEXT NOT NULL DEFAULT '[]',
                created_at TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_ai_chat_messages_created_at
                ON ai_chat_messages (created_at);
        "#,
            kind: MigrationKind::Up,
        },
        Migration {
            version: 7,
            description: "adiciona_contas_e_mensagens_email",
            sql: r#"
            CREATE TABLE IF NOT EXISTS email_accounts (
                id TEXT PRIMARY KEY,
                provider TEXT NOT NULL,
                auth_mode TEXT NOT NULL,
                email_address TEXT NOT NULL,
                display_name TEXT NOT NULL DEFAULT '',
                imap_host TEXT NOT NULL DEFAULT '',
                imap_port INTEGER NOT NULL DEFAULT 993,
                smtp_host TEXT NOT NULL DEFAULT '',
                smtp_port INTEGER NOT NULL DEFAULT 587,
                client_id TEXT NOT NULL DEFAULT '',
                last_sync_at TEXT,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS email_messages (
                id TEXT PRIMARY KEY,
                account_id TEXT NOT NULL,
                remote_id TEXT NOT NULL,
                sender_name TEXT NOT NULL,
                sender_email TEXT NOT NULL,
                subject TEXT NOT NULL,
                snippet TEXT NOT NULL DEFAULT '',
                body_text TEXT NOT NULL DEFAULT '',
                received_at TEXT NOT NULL,
                is_read INTEGER NOT NULL DEFAULT 0,
                is_important INTEGER NOT NULL DEFAULT 0,
                folder TEXT NOT NULL DEFAULT 'INBOX',
                FOREIGN KEY (account_id) REFERENCES email_accounts(id) ON DELETE CASCADE
            );
            CREATE INDEX IF NOT EXISTS idx_email_messages_received_at
                ON email_messages (received_at DESC);
            CREATE INDEX IF NOT EXISTS idx_email_messages_account_read
                ON email_messages (account_id, is_read);
        "#,
            kind: MigrationKind::Up,
        },
        Migration {
            version: 8,
            description: "adiciona_autenticacao_e_sessao_persistente",
            sql: r#"
            CREATE TABLE IF NOT EXISTS auth_users (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                password_salt TEXT NOT NULL,
                recovery_hash TEXT NOT NULL,
                recovery_salt TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS auth_sessions (
                token TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                is_active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL,
                last_seen_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES auth_users(id) ON DELETE CASCADE
            );
            CREATE INDEX IF NOT EXISTS idx_auth_sessions_active
                ON auth_sessions (is_active, last_seen_at DESC);
        "#,
            kind: MigrationKind::Up,
        },
        Migration {
            version: 9,
            description: "adiciona_cartoes_metas_avancadas_e_bancos",
            sql: r#"
            ALTER TABLE finance_transactions ADD COLUMN status TEXT NOT NULL DEFAULT 'paid';
            ALTER TABLE finance_transactions ADD COLUMN card_id TEXT;
            ALTER TABLE finance_transactions ADD COLUMN invoice_month TEXT;
            ALTER TABLE finance_transactions ADD COLUMN bank_account_id TEXT;
            ALTER TABLE finance_transactions ADD COLUMN external_hash TEXT;

            ALTER TABLE finance_goals ADD COLUMN category TEXT NOT NULL DEFAULT 'personalizada';
            ALTER TABLE finance_goals ADD COLUMN accent_color TEXT NOT NULL DEFAULT '#8B5CF6';
            ALTER TABLE finance_goals ADD COLUMN notes TEXT NOT NULL DEFAULT '';

            CREATE TABLE IF NOT EXISTS finance_goal_contributions (
                id TEXT PRIMARY KEY,
                goal_id TEXT NOT NULL,
                amount REAL NOT NULL,
                note TEXT NOT NULL DEFAULT '',
                contributed_at TEXT NOT NULL,
                FOREIGN KEY (goal_id) REFERENCES finance_goals(id) ON DELETE CASCADE
            );
            CREATE INDEX IF NOT EXISTS idx_finance_goal_contrib_goal_id
                ON finance_goal_contributions (goal_id, contributed_at DESC);

            CREATE TABLE IF NOT EXISTS finance_cards (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                holder_name TEXT NOT NULL DEFAULT '',
                brand TEXT NOT NULL DEFAULT 'mastercard',
                issuer TEXT NOT NULL DEFAULT 'nubank',
                last4 TEXT NOT NULL DEFAULT '0000',
                credit_limit REAL NOT NULL DEFAULT 0,
                closing_day INTEGER NOT NULL DEFAULT 1,
                due_day INTEGER NOT NULL DEFAULT 10,
                theme TEXT NOT NULL DEFAULT 'nubank_purple',
                is_business INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS finance_bank_accounts (
                id TEXT PRIMARY KEY,
                provider TEXT NOT NULL DEFAULT 'manual_import',
                institution_name TEXT NOT NULL,
                account_name TEXT NOT NULL,
                account_type TEXT NOT NULL DEFAULT 'checking',
                balance REAL NOT NULL DEFAULT 0,
                currency TEXT NOT NULL DEFAULT 'BRL',
                external_item_id TEXT,
                external_account_id TEXT,
                last_sync_at TEXT,
                created_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_finance_tx_external_hash
                ON finance_transactions (external_hash);
            CREATE INDEX IF NOT EXISTS idx_finance_tx_card_invoice
                ON finance_transactions (card_id, invoice_month);
        "#,
            kind: MigrationKind::Up,
        },
        Migration {
            version: 10,
            description: "adiciona_convidados_email_agenda",
            sql: r#"
            ALTER TABLE agenda_events ADD COLUMN attendees_emails TEXT NOT NULL DEFAULT '';
        "#,
            kind: MigrationKind::Up,
        },
    ]
}

fn spawn_open_hub(app: &AppHandle, tab: &'static str) {
    let app_handle = app.clone();
    tauri::async_runtime::spawn(async move {
        let _ = open_or_focus_hub(&app_handle, Some(tab));
    });
}

fn setup_system_tray(
    app: &tauri::App,
    shortcut_label: &str,
    click_through_flag: Arc<AtomicBool>,
) -> tauri::Result<()> {
    setup_system_tray_with_handle(app.handle(), shortcut_label, click_through_flag)
}

fn setup_system_tray_with_handle(
    app: &AppHandle,
    shortcut_label: &str,
    click_through_flag: Arc<AtomicBool>,
) -> tauri::Result<()> {
    let toggle_label = format!("Chamar Sexta-Feira ({shortcut_label})");
    let toggle_island = MenuItem::with_id(
        app,
        "tray_toggle_island",
        &toggle_label,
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
    let tab_spotify = MenuItem::with_id(app, "tray_tab_spotify", "Spotify", true, None::<&str>)?;
    let tab_whatsapp = MenuItem::with_id(app, "tray_tab_whatsapp", "WhatsApp", true, None::<&str>)?;
    let tab_email = MenuItem::with_id(app, "tray_tab_email", "E-mail", true, None::<&str>)?;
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
            &tab_spotify,
            &tab_whatsapp,
            &tab_email,
            &tab_config,
            &sep2,
            &quit,
        ],
    )?;

    let click_for_menu = Arc::clone(&click_through_flag);
    let click_for_tray = Arc::clone(&click_through_flag);
    let mut builder = TrayIconBuilder::with_id("sexta_feira_tray")
        .menu(&menu)
        .tooltip("Sexta-Feira — Assistente Pessoal")
        .show_menu_on_left_click(false)
        .on_menu_event(move |app, event| match event.id.as_ref() {
            "tray_toggle_island" => summon_or_dismiss_island(app, &click_for_menu),
            "tray_open_hub" => spawn_open_hub(app, "inicio"),
            "tray_tab_treinos" => spawn_open_hub(app, "treinos"),
            "tray_tab_agenda" => spawn_open_hub(app, "agenda"),
            "tray_tab_financeiro" => spawn_open_hub(app, "financeiro"),
            "tray_tab_spotify" => spawn_open_hub(app, "spotify"),
            "tray_tab_whatsapp" => spawn_open_hub(app, "whatsapp"),
            "tray_tab_email" => spawn_open_hub(app, "email"),
            "tray_tab_config" => spawn_open_hub(app, "configuracoes"),
            "tray_quit" => {
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(move |tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                summon_or_dismiss_island(tray.app_handle(), &click_for_tray);
            }
        });

    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }

    builder.build(app)?;
    Ok(())
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct GowaStartResult {
    started: bool,
    installed: bool,
    message: String,
}

fn gowa_install_dir() -> Result<std::path::PathBuf, String> {
    let base = std::env::var("LOCALAPPDATA")
        .or_else(|_| std::env::var("HOME"))
        .map_err(|_| "Não foi possível determinar a pasta local de dados do usuário.".to_string())?;
    Ok(std::path::PathBuf::from(base).join("Sexta-Feira").join("gowa"))
}

fn validate_gowa_port(port: u16) -> Result<u16, String> {
    if port < 1024 {
        return Err("Porta do gateway GOWA deve ser uma porta local não privilegiada (1024–65535).".into());
    }
    Ok(port)
}

fn validate_gowa_binary_path(raw: &str) -> Result<std::path::PathBuf, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err("Caminho do binário GOWA vazio.".into());
    }
    if trimmed.chars().any(|c| c.is_control() || matches!(c, '"' | '|' | '&' | ';' | '<' | '>')) {
        return Err("Caminho do binário GOWA contém caracteres inválidos.".into());
    }
    let path = std::path::PathBuf::from(trimmed);
    if path
        .components()
        .any(|c| matches!(c, std::path::Component::ParentDir))
    {
        return Err("Caminho do binário GOWA não pode conter travessia de diretório ('..').".into());
    }
    let file_name = path
        .file_name()
        .and_then(|n| n.to_str())
        .map(|s| s.to_ascii_lowercase())
        .unwrap_or_default();
    let allowed = matches!(
        file_name.as_str(),
        "gowa.exe" | "whatsapp.exe" | "gowa" | "whatsapp"
    );
    if !allowed {
        return Err(
            "Binário não permitido: informe apenas o executável oficial do GOWA (gowa.exe / whatsapp.exe)."
                .into(),
        );
    }
    Ok(path)
}

fn find_gowa_binary(custom_path: Option<&str>) -> Result<Option<std::path::PathBuf>, String> {
    if let Some(raw) = custom_path {
        let trimmed = raw.trim();
        if !trimmed.is_empty() {
            let p = validate_gowa_binary_path(trimmed)?;
            if p.is_file() {
                return Ok(Some(p));
            }
            return Ok(None);
        }
    }

    if let Ok(install_dir) = gowa_install_dir() {
        for name in ["gowa.exe", "whatsapp.exe", "gowa", "whatsapp"] {
            let candidate = install_dir.join(name);
            if candidate.is_file() {
                return Ok(Some(candidate));
            }
        }
        if let Ok(entries) = std::fs::read_dir(&install_dir) {
            for entry in entries.flatten() {
                let path = entry.path();
                if path.is_file()
                    && path
                        .extension()
                        .and_then(|e| e.to_str())
                        .map(|e| e.eq_ignore_ascii_case("exe"))
                        .unwrap_or(false)
                {
                    return Ok(Some(path));
                }
            }
        }
    }

    if let Ok(cwd) = std::env::current_dir() {
        for name in ["gowa.exe", "gowa", "whatsapp.exe"] {
            let candidate = cwd.join(name);
            if candidate.is_file() {
                return Ok(Some(candidate));
            }
        }
    }

    Ok(None)
}

#[tauri::command]
async fn start_gowa_gateway(
    binary_path: Option<String>,
    port: Option<u16>,
) -> Result<GowaStartResult, String> {
    let target_port = validate_gowa_port(port.unwrap_or(3000))?;

    tauri::async_runtime::spawn_blocking(move || {
        // Se a porta local já está respondendo, evita duplicar o processo GOWA
        if std::net::TcpStream::connect(("127.0.0.1", target_port)).is_ok() {
            return Ok(GowaStartResult {
                started: true,
                installed: true,
                message: format!("Gateway GOWA já está ativo na porta {target_port}."),
            });
        }

        let resolved = find_gowa_binary(binary_path.as_deref())?;
        let work_dir = resolved
            .as_ref()
            .and_then(|p| p.parent().map(|d| d.to_path_buf()))
            .or_else(|| gowa_install_dir().ok());

        let program: std::ffi::OsString = match resolved {
            Some(path) => path.into_os_string(),
            None => std::ffi::OsString::from("gowa"),
        };

        // GOWA v10 exige bind loopback (127.0.0.1) quando não há Basic Auth e origens CORS explícitas
        const ALLOWED_ORIGINS: &str =
            "http://localhost:1420,http://127.0.0.1:1420,http://tauri.localhost,https://tauri.localhost";

        let log_path = work_dir.as_ref().map(|d| d.join("gowa-last.log"));
        if let Some(dir) = &work_dir {
            let _ = std::fs::create_dir_all(dir);
        }

        let stderr_stdio = log_path
            .as_ref()
            .and_then(|p| std::fs::File::create(p).ok())
            .map(std::process::Stdio::from)
            .unwrap_or_else(std::process::Stdio::null);

        let mut cmd = std::process::Command::new(&program);
        cmd.env("APP_HOST", "127.0.0.1")
            .env("APP_CORS_ALLOWED_ORIGINS", ALLOWED_ORIGINS)
            .args([
                "rest",
                &format!("--port={target_port}"),
                &format!("--trusted-origins={ALLOWED_ORIGINS}"),
                "--ui-auto-update=false",
            ])
            .stdin(std::process::Stdio::null())
            .stdout(std::process::Stdio::null())
            .stderr(stderr_stdio);

        if let Some(dir) = &work_dir {
            cmd.current_dir(dir);
        }

        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x0800_0000;
            cmd.creation_flags(CREATE_NO_WINDOW);
        }

        match cmd.spawn() {
            Ok(mut child) => {
                // Aguarda até 8s pela porta local responder (ou processo encerrar com erro)
                let deadline = std::time::Instant::now() + Duration::from_secs(8);
                let mut ready = false;
                while std::time::Instant::now() < deadline {
                    if std::net::TcpStream::connect(("127.0.0.1", target_port)).is_ok() {
                        ready = true;
                        break;
                    }
                    if let Ok(Some(exit_status)) = child.try_wait() {
                        let log_tail = log_path
                            .as_ref()
                            .and_then(|p| std::fs::read_to_string(p).ok())
                            .map(|content| {
                                content
                                    .lines()
                                    .rev()
                                    .find(|l| !l.trim().is_empty())
                                    .unwrap_or("")
                                    .trim()
                                    .chars()
                                    .take(180)
                                    .collect::<String>()
                            })
                            .unwrap_or_default();

                        let detail = if log_tail.is_empty() {
                            format!("O processo GOWA encerrou inesperadamente (código {exit_status}).")
                        } else {
                            format!(
                                "O processo GOWA encerrou inesperadamente (código {exit_status}): {log_tail}"
                            )
                        };

                        return Ok(GowaStartResult {
                            started: false,
                            installed: true,
                            message: detail,
                        });
                    }
                    std::thread::sleep(Duration::from_millis(200));
                }

                Ok(GowaStartResult {
                    started: ready,
                    installed: true,
                    message: if ready {
                        format!("Gateway GOWA iniciado localmente em 127.0.0.1:{target_port}.")
                    } else {
                        format!("GOWA iniciado, mas a porta {target_port} ainda não respondeu. Tente clicar em Conectar novamente em alguns segundos.")
                    },
                })
            }
            Err(err) if err.kind() == std::io::ErrorKind::NotFound => Ok(GowaStartResult {
                started: false,
                installed: false,
                message: "Binário GOWA não encontrado neste PC. Clique em 'Instalar GOWA automaticamente' para baixar e configurar em 1 clique.".into(),
            }),
            Err(err) => Ok(GowaStartResult {
                started: false,
                installed: true,
                message: format!("Não foi possível iniciar o GOWA: {err}"),
            }),
        }
    })
    .await
    .map_err(|e| format!("Erro interno ao iniciar GOWA: {e}"))?
}

#[tauri::command]
async fn install_gowa_gateway() -> Result<GowaStartResult, String> {
    #[cfg(not(windows))]
    {
        return Ok(GowaStartResult {
            started: false,
            installed: false,
            message: "Instalação automática do binário Windows está disponível apenas no Windows.".into(),
        });
    }

    #[cfg(windows)]
    {
        tauri::async_runtime::spawn_blocking(move || {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x0800_0000;

            let install_dir = gowa_install_dir()?;
            std::fs::create_dir_all(&install_dir)
                .map_err(|e| format!("Não foi possível criar pasta de instalação do GOWA: {e}"))?;

            let dir_str = install_dir.to_string_lossy().replace('\'', "''");
            let ps_script = format!(
                r#"
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$dir = '{dir_str}'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$headers = @{{ 'User-Agent' = 'Sexta-Feira-Assistant' }}
$release = Invoke-RestMethod -Uri 'https://api.github.com/repos/aldinokemal/go-whatsapp-web-multidevice/releases/latest' -Headers $headers -TimeoutSec 25
$asset = $release.assets | Where-Object {{ $_.name -match 'windows' -and $_.name -match 'amd64' -and $_.name -match '\.zip$' }} | Select-Object -First 1
if (-not $asset) {{
  $asset = $release.assets | Where-Object {{ $_.name -match 'windows' -and $_.name -match '\.zip$' }} | Select-Object -First 1
}}
if (-not $asset) {{
  throw 'Pacote Windows do GOWA não encontrado na última release do GitHub.'
}}
$zipPath = Join-Path $dir 'gowa_download.zip'
Invoke-WebRequest -Uri $asset.browser_download_url -OutFile $zipPath -Headers $headers -TimeoutSec 60
Expand-Archive -Path $zipPath -DestinationPath $dir -Force
Remove-Item -Path $zipPath -Force -ErrorAction SilentlyContinue
$exe = Get-ChildItem -Path $dir -Recurse -Filter '*.exe' | Sort-Object Length -Descending | Select-Object -First 1
if (-not $exe) {{
  throw 'Executável .exe não encontrado após extrair o pacote GOWA.'
}}
$targetExe = Join-Path $dir 'gowa.exe'
if ($exe.FullName -ne $targetExe) {{
  Copy-Item -Path $exe.FullName -Destination $targetExe -Force
}}
Write-Output $targetExe
"#
            );

            let output = std::process::Command::new("powershell")
                .args(["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", &ps_script])
                .creation_flags(CREATE_NO_WINDOW)
                .output()
                .map_err(|e| format!("Falha ao acionar PowerShell para baixar o GOWA: {e}"))?;

            if !output.status.success() {
                let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
                return Err(if stderr.is_empty() {
                    "Falha ao baixar e extrair o GOWA do GitHub.".into()
                } else {
                    format!("Falha ao instalar GOWA: {stderr}")
                });
            }

            Ok(GowaStartResult {
                started: false,
                installed: true,
                message: format!(
                    "GOWA instalado com sucesso em {}!",
                    install_dir.join("gowa.exe").display()
                ),
            })
        })
        .await
        .map_err(|e| format!("Erro interno na instalação do GOWA: {e}"))?
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let hitbox_arc = Arc::new(Mutex::new(IslandHitbox::default()));
    let watcher_hitbox = Arc::clone(&hitbox_arc);
    let click_through_arc = Arc::new(AtomicBool::new(false));
    let watcher_click = Arc::clone(&click_through_arc);
    let hotkey_click = Arc::clone(&click_through_arc);
    let tray_click = Arc::clone(&click_through_arc);
    let hub_expanded_arc = Arc::new(AtomicBool::new(false));
    let watcher_hub = Arc::clone(&hub_expanded_arc);
    let blur_hub = Arc::clone(&hub_expanded_arc);
    let active_shortcut_arc = Arc::new(Mutex::new("Ctrl+Shift+Espaço".to_string()));
    let setup_shortcut_arc = Arc::clone(&active_shortcut_arc);

    tauri::Builder::default()
        .manage(HitboxState(hitbox_arc))
        .manage(ClickThroughState(click_through_arc))
        .manage(HubExpandedState(hub_expanded_arc))
        .manage(ActiveShortcutState(active_shortcut_arc))
        .manage(spotify::SpotifyOAuthCancelState(Arc::new(AtomicBool::new(
            false,
        ))))
        .manage(email::EmailOAuthCancelState(Arc::new(AtomicBool::new(
            false,
        ))))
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
            // Auto-reparo de Registro em thread separada para nunca atrasar a abertura da janela
            std::thread::spawn(|| {
                autostart::repair_autostart_on_boot();
            });

            let launched_from_autostart = std::env::args().any(|arg| {
                arg.eq_ignore_ascii_case("--autostart") || arg.eq_ignore_ascii_case("--hidden")
            });

            if let Some(island) = app.get_webview_window("main") {
                let _ = island.set_shadow(false);
                let _ = island.set_skip_taskbar(true);
                sync_island_work_area_bounds(&island, Some(&watcher_hitbox));
                if island.set_ignore_cursor_events(true).is_ok() {
                    watcher_click.store(true, Ordering::SeqCst);
                }

                // No boot frio do Windows, o monitor/shell pode ainda estar estabilizando:
                // resincroniza a área útil após 1.5s e 4s para garantir centralização exata.
                if launched_from_autostart {
                    let island_boot = island.clone();
                    let hitbox_boot = Arc::clone(&watcher_hitbox);
                    tauri::async_runtime::spawn(async move {
                        for delay_ms in [1500_u64, 2500_u64] {
                            std::thread::sleep(Duration::from_millis(delay_ms));
                            sync_island_work_area_bounds(&island_boot, Some(&hitbox_boot));
                        }
                    });
                }

                // Notifica o frontend ao perder foco (clicar fora da Ilha fecha o modo chat automaticamente;
                // ignorado enquanto o Hub estiver expandido em tela cheia)
                let blur_handle = island.clone();
                let blur_hub_flag = Arc::clone(&blur_hub);
                island.on_window_event(move |event| {
                    if let tauri::WindowEvent::Focused(false) = event {
                        if !blur_hub_flag.load(Ordering::SeqCst) {
                            let _ = blur_handle.emit("island:blur", ());
                        }
                    }
                });

                spawn_click_through_watcher(island, watcher_hitbox, watcher_click, watcher_hub);
            }

            // No Windows usa thread dedicada Win32 RegisterHotKey + GetMessageW sem bloquear o startup
            #[cfg(windows)]
            let registered_label = {
                spawn_windows_hotkey_listener(
                    app.handle().clone(),
                    hotkey_click,
                    Arc::clone(&setup_shortcut_arc),
                );
                "Ctrl+Shift+Espaço".to_string()
            };

            #[cfg(not(windows))]
            let registered_label = {
                let mut label_chosen = "Ctrl+Shift+Espaço".to_string();
                for (candidate, label) in shortcut_candidates() {
                    let handle_summon = app.handle().clone();
                    let click_flag = Arc::clone(&hotkey_click);
                    let result =
                        app.global_shortcut()
                            .on_shortcut(candidate, move |_app, _shortcut, event| {
                                if event.state == ShortcutState::Pressed {
                                    summon_or_dismiss_island(&handle_summon, &click_flag);
                                }
                            });
                    if result.is_ok() {
                        label_chosen = label.to_string();
                        break;
                    }
                }
                if let Ok(mut guard) = setup_shortcut_arc.lock() {
                    *guard = label_chosen.clone();
                }
                label_chosen
            };

            if setup_system_tray(app, &registered_label, Arc::clone(&tray_click)).is_err() {
                // No boot frio do Windows, o Explorer/Shell pode ainda não estar pronto para registrar o ícone da bandeja.
                let retry_app = app.handle().clone();
                let retry_label = registered_label.clone();
                let retry_click = Arc::clone(&tray_click);
                tauri::async_runtime::spawn(async move {
                    for delay_ms in [2000_u64, 4000_u64, 6000_u64] {
                        std::thread::sleep(Duration::from_millis(delay_ms));
                        if retry_app.tray_by_id("sexta_feira_tray").is_some() {
                            break;
                        }
                        if setup_system_tray_with_handle(
                            &retry_app,
                            &retry_label,
                            Arc::clone(&retry_click),
                        )
                        .is_ok()
                        {
                            break;
                        }
                    }
                });
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_app_version,
            get_active_shortcut,
            set_click_through,
            set_island_layer,
            update_island_hitbox,
            open_hub_window,
            close_hub_to_island,
            autostart::get_autostart_status,
            autostart::set_autostart_enabled,
            email::email_oauth_listen,
            email::email_oauth_cancel,
            email::email_imap_fetch,
            email::email_imap_mark_read,
            email::email_smtp_send,
            spotify::spotify_smtc_status,
            spotify::spotify_smtc_control,
            spotify::spotify_smtc_seek,
            spotify::spotify_audio_peak,
            spotify::spotify_audio_set_volume,
            spotify::spotify_audio_set_mute,
            spotify::spotify_oauth_listen,
            spotify::spotify_oauth_cancel,
            spotify::openrouter_oauth_listen,
            spotify::open_external_url,
            vault::vault_protect_secret,
            vault::vault_unprotect_secret,
            vault::vault_status,
            start_gowa_gateway,
            install_gowa_gateway
        ])
        .run(tauri::generate_context!())
        .expect("erro ao executar o aplicativo Sexta-Feira");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalizes_known_and_unknown_hub_tabs() {
        assert_eq!(normalize_hub_tab(Some("inicio")), "inicio");
        assert_eq!(normalize_hub_tab(Some("treinos")), "treinos");
        assert_eq!(normalize_hub_tab(Some("agenda")), "agenda");
        assert_eq!(normalize_hub_tab(Some("financeiro")), "financeiro");
        assert_eq!(normalize_hub_tab(Some("spotify")), "spotify");
        assert_eq!(normalize_hub_tab(Some("whatsapp")), "whatsapp");
        assert_eq!(normalize_hub_tab(Some("email")), "email");
        assert_eq!(normalize_hub_tab(Some("configuracoes")), "configuracoes");
        assert_eq!(normalize_hub_tab(Some("invalida")), "inicio");
        assert_eq!(normalize_hub_tab(None), "inicio");
    }

    #[test]
    fn hitbox_handles_inside_outside_and_dpi_scaling() {
        let rect = IslandHitbox {
            x: 100.0,
            y: 8.0,
            width: 260.0,
            height: 48.0,
        };

        // 100% DPI: ponto central dentro da pilula
        assert!(is_cursor_inside_hitbox(220.0, 30.0, 0, 0, 1.0, rect, 10.0));
        // Fora da pilula
        assert!(!is_cursor_inside_hitbox(20.0, 30.0, 0, 0, 1.0, rect, 10.0));
        assert!(!is_cursor_inside_hitbox(220.0, 120.0, 0, 0, 1.0, rect, 10.0));

        // 150% DPI com janela deslocada em x=500
        assert!(is_cursor_inside_hitbox(
            500.0 + 200.0 * 1.5,
            25.0 * 1.5,
            500,
            0,
            1.5,
            rect,
            10.0
        ));
    }

    #[test]
    fn default_hitbox_is_centered_within_island_window() {
        let rect = IslandHitbox::default();
        assert_eq!(rect.x, 188.0);
        assert_eq!(rect.y, 0.0);
        assert_eq!(rect.width, 264.0);
        assert_eq!(rect.height, 48.0);
        assert_eq!(rect.x * 2.0 + rect.width, ISLAND_WINDOW_WIDTH);
    }

    #[test]
    fn shortcut_candidates_prioritize_non_win_key_combos() {
        #[cfg(windows)]
        {
            let candidates = windows_hotkey_candidates();
            assert_eq!(candidates.len(), 3);
            assert_eq!(candidates[0].2, "Ctrl+Shift+Espaço");
            assert_eq!(candidates[1].2, "Ctrl+Alt+Espaço");
            assert_eq!(candidates[2].2, "Alt+Shift+Espaço");
        }
        #[cfg(not(windows))]
        {
            let candidates = shortcut_candidates();
            assert_eq!(candidates.len(), 3);
            assert_eq!(candidates[0].1, "Ctrl+Shift+Espaço");
        }
    }

    #[test]
    fn computes_hub_fullscreen_bounds_from_monitor_work_area() {
        let b = compute_hub_fullscreen_bounds(0, 0, 1920, 1040);
        assert_eq!(
            b,
            HubFullscreenBounds {
                x: 0,
                y: 0,
                width: 1920,
                height: 1040
            }
        );
        // Garante limites mínimos seguros em monitores ou ambientes pequenos
        let small = compute_hub_fullscreen_bounds(1920, 0, 640, 480);
        assert_eq!(small.x, 1920);
        assert_eq!(small.width, 960);
        assert_eq!(small.height, 600);
    }

    #[test]
    fn resolves_mutually_exclusive_island_layer_flags() {
        assert_eq!(resolve_island_layer_flags(true), (true, false));
        assert_eq!(resolve_island_layer_flags(false), (false, true));
    }

    #[test]
    fn validates_gowa_binary_path_and_port_against_injection() {
        assert!(validate_gowa_binary_path("C:\\Tools\\gowa.exe").is_ok());
        assert!(validate_gowa_binary_path("C:\\Tools\\whatsapp.exe").is_ok());
        assert!(validate_gowa_binary_path("C:\\Windows\\System32\\cmd.exe").is_err());
        assert!(validate_gowa_binary_path("C:\\Tools\\..\\gowa.exe").is_err());
        assert!(validate_gowa_binary_path("gowa.exe & calc.exe").is_err());
        assert!(validate_gowa_port(3000).is_ok());
        assert!(validate_gowa_port(80).is_err());
        assert!(validate_gowa_port(0).is_err());
    }

    #[test]
    fn migrations_include_all_core_tables() {
        let migrations = build_migrations();
        assert_eq!(migrations.len(), 10);
        let sql_v1 = migrations[0].sql;
        for table in [
            "app_settings",
            "workout_plans",
            "workout_exercises",
            "workout_logs",
            "agenda_events",
            "finance_transactions",
            "finance_investments",
            "finance_goals",
        ] {
            assert!(sql_v1.contains(table), "Tabela ausente na migracao v1: {table}");
        }

        let sql_v2 = migrations[1].sql;
        for token in [
            "run_subtype",
            "duration_seconds",
            "total_volume_kg",
            "workout_exercise_logs",
        ] {
            assert!(sql_v2.contains(token), "Estrutura ausente na migracao v2: {token}");
        }

        let sql_v3 = migrations[2].sql;
        for token in [
            "recurrence",
            "recurrence_days",
            "last_reminded_occurrence",
        ] {
            assert!(sql_v3.contains(token), "Estrutura ausente na migracao v3: {token}");
        }

        let sql_v4 = migrations[3].sql;
        for table in ["finance_budgets", "finance_snapshots"] {
            assert!(sql_v4.contains(table), "Tabela ausente na migracao v4: {table}");
        }

        let sql_v5 = migrations[4].sql;
        for table in ["whatsapp_contacts", "whatsapp_messages"] {
            assert!(sql_v5.contains(table), "Tabela ausente na migracao v5: {table}");
        }

        let sql_v6 = migrations[5].sql;
        assert!(
            sql_v6.contains("ai_chat_messages"),
            "Tabela ausente na migracao v6: ai_chat_messages"
        );

        let sql_v7 = migrations[6].sql;
        for table in ["email_accounts", "email_messages"] {
            assert!(sql_v7.contains(table), "Tabela ausente na migracao v7: {table}");
        }

        let sql_v8 = migrations[7].sql;
        for table in ["auth_users", "auth_sessions"] {
            assert!(sql_v8.contains(table), "Tabela ausente na migracao v8: {table}");
        }

        let sql_v9 = migrations[8].sql;
        for token in [
            "finance_cards",
            "finance_goal_contributions",
            "finance_bank_accounts",
            "invoice_month",
            "external_hash",
            "accent_color",
        ] {
            assert!(sql_v9.contains(token), "Estrutura ausente na migracao v9: {token}");
        }

        let sql_v10 = migrations[9].sql;
        assert!(
            sql_v10.contains("attendees_emails"),
            "Estrutura ausente na migracao v10: attendees_emails"
        );
    }
}

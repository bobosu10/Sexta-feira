use serde::{Deserialize, Serialize};
use std::io::{Read, Write};
use std::net::TcpListener;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant};
use tauri::State;

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SmtcStatus {
    pub available: bool,
    pub is_spotify: bool,
    pub source_app: String,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub is_playing: bool,
    pub playback_status: String,
    pub thumbnail_data_url: Option<String>,
    pub position_ms: Option<u64>,
    pub duration_ms: Option<u64>,
}

impl Default for SmtcStatus {
    fn default() -> Self {
        Self {
            available: false,
            is_spotify: false,
            source_app: String::new(),
            title: String::new(),
            artist: String::new(),
            album: String::new(),
            is_playing: false,
            playback_status: "stopped".to_string(),
            thumbnail_data_url: None,
            position_ms: None,
            duration_ms: None,
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct OAuthCallbackResult {
    pub code: String,
    pub state: String,
}

pub struct SpotifyOAuthCancelState(pub Arc<AtomicBool>);

pub fn is_spotify_aumid(aumid: &str) -> bool {
    aumid.to_ascii_lowercase().contains("spotify")
}

pub fn encode_base64(bytes: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
    let mut i = 0;
    while i < bytes.len() {
        let b0 = bytes[i];
        let b1 = if i + 1 < bytes.len() { bytes[i + 1] } else { 0 };
        let b2 = if i + 2 < bytes.len() { bytes[i + 2] } else { 0 };

        out.push(TABLE[(b0 >> 2) as usize] as char);
        out.push(TABLE[(((b0 & 0x03) << 4) | (b1 >> 4)) as usize] as char);

        if i + 1 < bytes.len() {
            out.push(TABLE[(((b1 & 0x0F) << 2) | (b2 >> 6)) as usize] as char);
        } else {
            out.push('=');
        }

        if i + 2 < bytes.len() {
            out.push(TABLE[(b2 & 0x3F) as usize] as char);
        } else {
            out.push('=');
        }

        i += 3;
    }
    out
}

pub fn url_decode_component(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        match bytes[i] {
            b'+' => {
                out.push(b' ');
                i += 1;
            }
            b'%' if i + 2 < bytes.len() => {
                if let (Some(h), Some(l)) = (
                    (bytes[i + 1] as char).to_digit(16),
                    (bytes[i + 2] as char).to_digit(16),
                ) {
                    out.push(((h << 4) | l) as u8);
                    i += 3;
                } else {
                    out.push(bytes[i]);
                    i += 1;
                }
            }
            other => {
                out.push(other);
                i += 1;
            }
        }
    }
    String::from_utf8_lossy(&out).into_owned()
}

pub fn parse_oauth_callback_request(
    request: &str,
    expected_state: &str,
) -> Result<OAuthCallbackResult, String> {
    let first_line = request.lines().next().unwrap_or("");
    let mut parts = first_line.split_whitespace();
    let _method = parts.next().unwrap_or("");
    let target = parts.next().unwrap_or("");

    let query = match target.split_once('?') {
        Some((_, q)) => q,
        None => return Err("Callback do Spotify recebido sem parâmetros de autorização.".into()),
    };

    let mut code: Option<String> = None;
    let mut state: Option<String> = None;
    let mut error: Option<String> = None;
    let mut error_description: Option<String> = None;

    for pair in query.split('&') {
        if pair.is_empty() {
            continue;
        }
        let (raw_k, raw_v) = pair.split_once('=').unwrap_or((pair, ""));
        let key = url_decode_component(raw_k);
        let value = url_decode_component(raw_v);
        match key.as_str() {
            "code" => code = Some(value),
            "state" => state = Some(value),
            "error" => error = Some(value),
            "error_description" => error_description = Some(value),
            _ => {}
        }
    }

    if let Some(err) = error {
        let detail = error_description
            .filter(|d| !d.is_empty())
            .unwrap_or_else(|| err.clone());
        return Err(format!("Autorização do Spotify negada ou cancelada ({detail})."));
    }

    let returned_state = state.unwrap_or_default();
    if returned_state != expected_state {
        return Err("Falha de validação de segurança (state OAuth divergente).".into());
    }

    let auth_code = code.unwrap_or_default();
    if auth_code.trim().is_empty() {
        return Err("Código de autorização do Spotify ausente no callback.".into());
    }

    Ok(OAuthCallbackResult {
        code: auth_code,
        state: returned_state,
    })
}

pub fn validate_external_url(url: &str) -> Result<(), String> {
    let trimmed = url.trim();
    if trimmed.starts_with("https://")
        || trimmed.starts_with("http://127.0.0.1")
        || trimmed.starts_with("spotify:")
    {
        Ok(())
    } else {
        Err("URL externa não permitida (apenas https:// ou spotify:).".into())
    }
}

#[cfg(windows)]
mod win_smtc {
    use super::{encode_base64, is_spotify_aumid, SmtcStatus};
    use windows::Media::Control::{
        GlobalSystemMediaTransportControlsSession,
        GlobalSystemMediaTransportControlsSessionManager,
        GlobalSystemMediaTransportControlsSessionPlaybackStatus,
    };
    use windows::Storage::Streams::{DataReader, IRandomAccessStreamReference};
    use windows::Win32::System::Com::{CoInitializeEx, COINIT_MULTITHREADED};

    fn ensure_com() {
        unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        }
    }

    fn pick_session(
        manager: &GlobalSystemMediaTransportControlsSessionManager,
    ) -> Option<(GlobalSystemMediaTransportControlsSession, String, bool)> {
        if let Ok(sessions) = manager.GetSessions() {
            if let Ok(count) = sessions.Size() {
                for idx in 0..count {
                    if let Ok(session) = sessions.GetAt(idx) {
                        let aumid = session
                            .SourceAppUserModelId()
                            .map(|s| s.to_string_lossy())
                            .unwrap_or_default();
                        if is_spotify_aumid(&aumid) {
                            return Some((session, aumid, true));
                        }
                    }
                }
            }
        }

        if let Ok(current) = manager.GetCurrentSession() {
            let aumid = current
                .SourceAppUserModelId()
                .map(|s| s.to_string_lossy())
                .unwrap_or_default();
            let spotify = is_spotify_aumid(&aumid);
            return Some((current, aumid, spotify));
        }

        None
    }

    fn read_thumbnail_data_url(thumb_ref: &IRandomAccessStreamReference) -> Option<String> {
        let stream = thumb_ref.OpenReadAsync().ok()?.join().ok()?;
        let size = stream.Size().ok()?;
        if size == 0 || size > 2_500_000 {
            return None;
        }
        let mime_raw = stream
            .ContentType()
            .map(|s| s.to_string_lossy())
            .unwrap_or_else(|_| "image/png".to_string());
        let mime = if mime_raw.starts_with("image/") {
            mime_raw
        } else {
            "image/png".to_string()
        };

        let reader = DataReader::CreateDataReader(&stream).ok()?;
        let loaded = reader.LoadAsync(size as u32).ok()?.join().ok()? as usize;
        if loaded == 0 {
            return None;
        }
        let mut bytes = vec![0u8; loaded];
        reader.ReadBytes(&mut bytes).ok()?;
        let encoded = encode_base64(&bytes);
        Some(format!("data:{mime};base64,{encoded}"))
    }

    pub fn read_status() -> Result<SmtcStatus, String> {
        ensure_com();
        let manager = GlobalSystemMediaTransportControlsSessionManager::RequestAsync()
            .map_err(|e| format!("SMTC indisponível: {e}"))?
            .join()
            .map_err(|e| format!("Falha ao acessar sessões de mídia do Windows: {e}"))?;

        let Some((session, source_app, is_spotify)) = pick_session(&manager) else {
            return Ok(SmtcStatus::default());
        };

        let (playback_status, is_playing) = match session
            .GetPlaybackInfo()
            .and_then(|info| info.PlaybackStatus())
        {
            Ok(GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing) => {
                ("playing".to_string(), true)
            }
            Ok(GlobalSystemMediaTransportControlsSessionPlaybackStatus::Paused) => {
                ("paused".to_string(), false)
            }
            Ok(GlobalSystemMediaTransportControlsSessionPlaybackStatus::Stopped) => {
                ("stopped".to_string(), false)
            }
            Ok(GlobalSystemMediaTransportControlsSessionPlaybackStatus::Changing) => {
                ("changing".to_string(), false)
            }
            Ok(GlobalSystemMediaTransportControlsSessionPlaybackStatus::Opened) => {
                ("opened".to_string(), false)
            }
            _ => ("unknown".to_string(), false),
        };

        let (title, artist, album, thumbnail_data_url) = match session
            .TryGetMediaPropertiesAsync()
            .and_then(|op| op.join())
        {
            Ok(props) => {
                let title = props
                    .Title()
                    .map(|s| s.to_string_lossy())
                    .unwrap_or_default();
                let artist = props
                    .Artist()
                    .map(|s| s.to_string_lossy())
                    .unwrap_or_default();
                let album = props
                    .AlbumTitle()
                    .map(|s| s.to_string_lossy())
                    .unwrap_or_default();
                let thumb = props
                    .Thumbnail()
                    .ok()
                    .and_then(|t| read_thumbnail_data_url(&t));
                (title, artist, album, thumb)
            }
            Err(_) => (String::new(), String::new(), String::new(), None),
        };

        let (position_ms, duration_ms) = match session.GetTimelineProperties() {
            Ok(tl) => {
                let pos = tl.Position().ok().map(|t| (t.Duration.max(0) as u64) / 10_000);
                let end = tl.EndTime().ok().map(|t| (t.Duration.max(0) as u64) / 10_000);
                let dur = end.filter(|d| *d > 0);
                (pos, dur)
            }
            Err(_) => (None, None),
        };

        Ok(SmtcStatus {
            available: !title.trim().is_empty() || is_spotify,
            is_spotify,
            source_app,
            title,
            artist,
            album,
            is_playing,
            playback_status,
            thumbnail_data_url,
            position_ms,
            duration_ms,
        })
    }

    pub fn send_control(action: &str) -> Result<bool, String> {
        ensure_com();
        let manager = GlobalSystemMediaTransportControlsSessionManager::RequestAsync()
            .map_err(|e| format!("SMTC indisponível: {e}"))?
            .join()
            .map_err(|e| format!("Falha ao acessar sessões de mídia do Windows: {e}"))?;

        let Some((session, _, _)) = pick_session(&manager) else {
            return Err("Nenhuma sessão de mídia ativa encontrada no Windows. Abra o Spotify primeiro.".into());
        };

        let ok = match action {
            "play" => session
                .TryPlayAsync()
                .and_then(|op| op.join())
                .map_err(|e| e.to_string())?,
            "pause" => session
                .TryPauseAsync()
                .and_then(|op| op.join())
                .map_err(|e| e.to_string())?,
            "toggle" => session
                .TryTogglePlayPauseAsync()
                .and_then(|op| op.join())
                .map_err(|e| e.to_string())?,
            "next" => session
                .TrySkipNextAsync()
                .and_then(|op| op.join())
                .map_err(|e| e.to_string())?,
            "previous" => session
                .TrySkipPreviousAsync()
                .and_then(|op| op.join())
                .map_err(|e| e.to_string())?,
            _ => return Err(format!("Ação SMTC desconhecida: {action}")),
        };

        Ok(ok)
    }
}

#[cfg(not(windows))]
mod win_smtc {
    use super::SmtcStatus;

    pub fn read_status() -> Result<SmtcStatus, String> {
        Ok(SmtcStatus::default())
    }

    pub fn send_control(_action: &str) -> Result<bool, String> {
        Err("Controle SMTC nativo está disponível apenas no Windows.".into())
    }
}

#[tauri::command]
pub async fn spotify_smtc_status() -> Result<SmtcStatus, String> {
    tauri::async_runtime::spawn_blocking(win_smtc::read_status)
        .await
        .map_err(|e| format!("Erro interno na tarefa SMTC: {e}"))?
}

#[tauri::command]
pub async fn spotify_smtc_control(action: String) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || win_smtc::send_control(&action))
        .await
        .map_err(|e| format!("Erro interno ao controlar mídia: {e}"))?
}

#[tauri::command]
pub fn spotify_oauth_cancel(cancel_state: State<'_, SpotifyOAuthCancelState>) {
    cancel_state.0.store(true, Ordering::SeqCst);
}

#[tauri::command]
pub async fn spotify_oauth_listen(
    cancel_state: State<'_, SpotifyOAuthCancelState>,
    port: u16,
    expected_state: String,
    timeout_secs: Option<u64>,
) -> Result<OAuthCallbackResult, String> {
    let cancel_flag = Arc::clone(&cancel_state.0);
    cancel_flag.store(false, Ordering::SeqCst);
    let max_wait = Duration::from_secs(timeout_secs.unwrap_or(180).clamp(15, 300));

    tauri::async_runtime::spawn_blocking(move || {
        let listener = TcpListener::bind(("127.0.0.1", port)).map_err(|e| {
            format!("Não foi possível abrir a porta local 127.0.0.1:{port} para o login do Spotify ({e}).")
        })?;
        listener
            .set_nonblocking(true)
            .map_err(|e| format!("Erro ao configurar listener OAuth: {e}"))?;

        let started = Instant::now();

        loop {
            if cancel_flag.load(Ordering::SeqCst) {
                return Err("Login do Spotify cancelado pelo usuário.".into());
            }
            if started.elapsed() >= max_wait {
                return Err("Tempo limite esgotado aguardando confirmação do Spotify no navegador.".into());
            }

            match listener.accept() {
                Ok((mut stream, _)) => {
                    let _ = stream.set_read_timeout(Some(Duration::from_secs(3)));
                    let mut buf = [0u8; 4096];
                    let bytes_read = stream.read(&mut buf).unwrap_or(0);
                    let request = String::from_utf8_lossy(&buf[..bytes_read]).into_owned();

                    // Ignora requisicoes secundarias do navegador (ex: /favicon.ico)
                    let first_line = request.lines().next().unwrap_or("");
                    if first_line.contains("/favicon.ico") {
                        let _ = stream.write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
                        let _ = stream.flush();
                        continue;
                    }

                    let parsed = parse_oauth_callback_request(&request, &expected_state);
                    let (status_line, title, body) = match &parsed {
                        Ok(_) => (
                            "HTTP/1.1 200 OK",
                            "Spotify conectado ao Sexta-Feira!",
                            "Autenticação concluída com sucesso. Você já pode fechar esta aba e voltar para o Sexta-Feira.",
                        ),
                        Err(err) => (
                            "HTTP/1.1 400 Bad Request",
                            "Não foi possível concluir a conexão",
                            err.as_str(),
                        ),
                    };

                    let html = format!(
                        r#"<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Sexta-Feira · Spotify</title><style>body{{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#09090D;color:#F4F4F8;font-family:system-ui,-apple-system,sans-serif}}.card{{max-width:420px;padding:28px 30px;border-radius:20px;background:#12121B;border:1px solid rgba(29,185,84,.35);box-shadow:0 20px 50px rgba(0,0,0,.5);text-align:center}}h1{{font-size:18px;margin:0 0 10px;color:#1DB954}}p{{font-size:14px;line-height:1.5;margin:0;color:#C8C8D8}}</style></head><body><div class="card"><h1>{title}</h1><p>{body}</p></div></body></html>"#
                    );
                    let response = format!(
                        "{status_line}\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{html}",
                        html.len()
                    );
                    let _ = stream.write_all(response.as_bytes());
                    let _ = stream.flush();

                    return parsed;
                }
                Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                    std::thread::sleep(Duration::from_millis(50));
                }
                Err(e) => {
                    return Err(format!("Erro ao receber callback do Spotify: {e}"));
                }
            }
        }
    })
    .await
    .map_err(|e| format!("Erro interno no servidor OAuth local: {e}"))?
}

#[tauri::command]
pub fn open_external_url(url: String) -> Result<(), String> {
    validate_external_url(&url)?;

    #[cfg(windows)]
    {
        use std::ffi::OsStr;
        use std::os::windows::ffi::OsStrExt;
        use windows::core::PCWSTR;
        use windows::Win32::UI::Shell::ShellExecuteW;
        use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

        let op: Vec<u16> = OsStr::new("open").encode_wide().chain(Some(0)).collect();
        let target: Vec<u16> = OsStr::new(&url).encode_wide().chain(Some(0)).collect();
        let result = unsafe {
            ShellExecuteW(
                None,
                PCWSTR(op.as_ptr()),
                PCWSTR(target.as_ptr()),
                PCWSTR::null(),
                PCWSTR::null(),
                SW_SHOWNORMAL,
            )
        };
        if (result.0 as isize) <= 32 {
            return Err("Não foi possível abrir o navegador padrão do Windows.".into());
        }
        Ok(())
    }

    #[cfg(not(windows))]
    {
        #[cfg(target_os = "macos")]
        let cmd = "open";
        #[cfg(not(target_os = "macos"))]
        let cmd = "xdg-open";

        std::process::Command::new(cmd)
            .arg(&url)
            .spawn()
            .map_err(|e| format!("Não foi possível abrir a URL externa: {e}"))?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_spotify_aumid_case_insensitively() {
        assert!(is_spotify_aumid("Spotify.exe"));
        assert!(is_spotify_aumid("SpotifyAB.SpotifyMusic_zpdnekdrzrea0!Spotify"));
        assert!(!is_spotify_aumid("msedge.exe"));
        assert!(!is_spotify_aumid("chrome.exe"));
    }

    #[test]
    fn encodes_base64_correctly() {
        assert_eq!(encode_base64(b""), "");
        assert_eq!(encode_base64(b"f"), "Zg==");
        assert_eq!(encode_base64(b"fo"), "Zm8=");
        assert_eq!(encode_base64(b"foo"), "Zm9v");
        assert_eq!(encode_base64(b"Sexta-Feira"), "U2V4dGEtRmVpcmE=");
    }

    #[test]
    fn parses_valid_and_invalid_oauth_callbacks() {
        let req = "GET /callback?code=AQB_test123&state=nonce-42 HTTP/1.1\r\nHost: 127.0.0.1:43821\r\n\r\n";
        let ok = parse_oauth_callback_request(req, "nonce-42").expect("callback valido");
        assert_eq!(ok.code, "AQB_test123");
        assert_eq!(ok.state, "nonce-42");

        let bad_state = parse_oauth_callback_request(req, "outro-nonce");
        assert!(bad_state.is_err());

        let denied = "GET /callback?error=access_denied&state=nonce-42 HTTP/1.1\r\n";
        let denied_err = parse_oauth_callback_request(denied, "nonce-42").unwrap_err();
        assert!(denied_err.contains("access_denied"));
    }

    #[test]
    fn validates_external_url_protocols() {
        assert!(validate_external_url("https://accounts.spotify.com/authorize").is_ok());
        assert!(validate_external_url("spotify:track:123").is_ok());
        assert!(validate_external_url("http://127.0.0.1:43821/callback").is_ok());
        assert!(validate_external_url("file:///C:/Windows/cmd.exe").is_err());
        assert!(validate_external_url("javascript:alert(1)").is_err());
    }
}

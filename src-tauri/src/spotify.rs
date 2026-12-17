use serde::{Deserialize, Serialize};
use std::io::{Read, Write};
use std::net::TcpListener;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tauri::State;

/// Diferenca entre 1601-01-01 (epoca Windows FILETIME/WinRT DateTime) e 1970-01-01 em ticks de 100ns
const WINDOWS_EPOCH_OFFSET_100NS: i64 = 116_444_736_000_000_000;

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
    pub volume_percent: Option<u8>,
    pub is_muted: Option<bool>,
    pub audio_peak: Option<f32>,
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
            volume_percent: None,
            is_muted: None,
            audio_peak: None,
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

pub fn current_windows_ticks_100ns() -> i64 {
    let since_unix = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default();
    let unix_100ns = (since_unix.as_secs() as i64)
        .saturating_mul(10_000_000)
        .saturating_add((since_unix.subsec_nanos() / 100) as i64);
    unix_100ns.saturating_add(WINDOWS_EPOCH_OFFSET_100NS)
}

/// Interpola a posicao real da musica somando o tempo decorrido desde LastUpdatedTime do SMTC
/// enquanto a faixa estiver tocando, eliminando o atraso tipico de 5-15s do SMTC no Windows.
pub fn interpolate_smtc_position_ms(
    base_pos_ms: u64,
    duration_ms: Option<u64>,
    last_updated_100ns: i64,
    now_100ns: i64,
    is_playing: bool,
) -> u64 {
    let mut pos = base_pos_ms;
    if is_playing && last_updated_100ns > 0 && now_100ns > last_updated_100ns {
        let elapsed_ms = ((now_100ns - last_updated_100ns) / 10_000) as u64;
        // Limite de seguranca contra relogio desajustado (maximo 30 minutos de extrapolacao)
        if elapsed_ms < 1_800_000 {
            pos = pos.saturating_add(elapsed_ms);
        }
    }
    if let Some(dur) = duration_ms {
        if dur > 0 {
            return pos.min(dur);
        }
    }
    pos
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
        return Err(format!(
            "Autorização do Spotify negada ou cancelada ({detail})."
        ));
    }

    let returned_state = state.unwrap_or_default();
    if !expected_state.is_empty() && returned_state != expected_state {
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

pub fn escape_html(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    for ch in input.chars() {
        match ch {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&#39;"),
            _ => out.push(ch),
        }
    }
    out
}

pub fn validate_external_url(url: &str) -> Result<(), String> {
    let trimmed = url.trim();
    if trimmed.is_empty() || trimmed.len() > 2048 {
        return Err("URL externa vazia ou longa demais.".into());
    }
    if trimmed
        .chars()
        .any(|c| c.is_control() || matches!(c, '"' | '<' | '>' | '`' | ' '))
    {
        return Err("URL externa contém caracteres inválidos.".into());
    }

    if let Some(rest) = trimmed.strip_prefix("https://") {
        let authority = rest.split(['/', '?', '#']).next().unwrap_or("");
        if authority.is_empty() || authority.contains('@') {
            return Err("URL https:// com host inválido ou credenciais embutidas.".into());
        }
        return Ok(());
    }

    if let Some(rest) = trimmed.strip_prefix("http://127.0.0.1") {
        // Evita bypass como http://127.0.0.1.attacker.com
        if rest.is_empty() || rest.starts_with(':') || rest.starts_with('/') {
            return Ok(());
        }
        return Err("Host loopback inválido na URL externa.".into());
    }

    if trimmed.starts_with("spotify:") || trimmed.starts_with("whatsapp://") {
        return Ok(());
    }

    Err("URL externa não permitida (apenas https://, http://127.0.0.1, spotify: ou whatsapp://).".into())
}

#[cfg(windows)]
mod win_smtc {
    use super::{
        current_windows_ticks_100ns, encode_base64, interpolate_smtc_position_ms, is_spotify_aumid,
        SmtcStatus,
    };
    use windows::core::Interface;
    use windows::Media::Control::{
        GlobalSystemMediaTransportControlsSession,
        GlobalSystemMediaTransportControlsSessionManager,
        GlobalSystemMediaTransportControlsSessionPlaybackStatus,
    };
    use windows::Storage::Streams::{DataReader, IRandomAccessStreamReference};
    use windows::Win32::Media::Audio::Endpoints::IAudioMeterInformation;
    use windows::Win32::Media::Audio::{
        eConsole, eRender, AudioSessionStateActive, IAudioSessionControl2, IAudioSessionManager2,
        IMMDeviceEnumerator, ISimpleAudioVolume, MMDeviceEnumerator,
    };
    use windows::Win32::System::Com::{
        CoCreateInstance, CoInitializeEx, CoTaskMemFree, CLSCTX_ALL, COINIT_MULTITHREADED,
    };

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

    /// Le volume (0..100), estado de mudo e pico de audio (0.0..1.0) da sessao WASAPI do Spotify
    /// (ou da sessao ativa de midia caso o Spotify esteja no navegador).
    fn read_wasapi_audio_metrics() -> (Option<u8>, Option<bool>, Option<f32>) {
        ensure_com();
        unsafe {
            let Ok(enumerator) =
                CoCreateInstance::<_, IMMDeviceEnumerator>(&MMDeviceEnumerator, None, CLSCTX_ALL)
            else {
                return (None, None, None);
            };
            let Ok(device) = enumerator.GetDefaultAudioEndpoint(eRender, eConsole) else {
                return (None, None, None);
            };
            let Ok(manager) = device.Activate::<IAudioSessionManager2>(CLSCTX_ALL, None) else {
                return (None, None, None);
            };
            let Ok(session_enum) = manager.GetSessionEnumerator() else {
                return (None, None, None);
            };
            let Ok(count) = session_enum.GetCount() else {
                return (None, None, None);
            };

            let mut spotify_vol: Option<u8> = None;
            let mut spotify_mute: Option<bool> = None;
            let mut spotify_peak: Option<f32> = None;

            let mut active_vol: Option<u8> = None;
            let mut active_mute: Option<bool> = None;
            let mut active_peak: Option<f32> = None;

            for i in 0..count {
                let Ok(ctrl) = session_enum.GetSession(i) else {
                    continue;
                };
                let Ok(ctrl2) = ctrl.cast::<IAudioSessionControl2>() else {
                    continue;
                };

                let session_id = match ctrl2.GetSessionIdentifier() {
                    Ok(pwstr) => {
                        let s = pwstr.to_string().unwrap_or_default();
                        CoTaskMemFree(Some(pwstr.as_ptr() as *const _));
                        s
                    }
                    Err(_) => String::new(),
                };

                let is_spotify = is_spotify_aumid(&session_id);
                let is_active = ctrl.GetState().ok() == Some(AudioSessionStateActive);

                if !is_spotify && !is_active {
                    continue;
                }

                let (vol_pct, muted) = match ctrl.cast::<ISimpleAudioVolume>() {
                    Ok(simple_vol) => {
                        let v = simple_vol
                            .GetMasterVolume()
                            .ok()
                            .map(|f| (f.clamp(0.0, 1.0) * 100.0).round() as u8);
                        let m = simple_vol.GetMute().ok().map(|b| b.as_bool());
                        (v, m)
                    }
                    Err(_) => (None, None),
                };

                let peak = ctrl
                    .cast::<IAudioMeterInformation>()
                    .ok()
                    .and_then(|meter| meter.GetPeakValue().ok())
                    .map(|p| p.clamp(0.0, 1.0));

                if is_spotify {
                    if spotify_vol.is_none() {
                        spotify_vol = vol_pct;
                    }
                    if spotify_mute.is_none() {
                        spotify_mute = muted;
                    }
                    if let Some(p) = peak {
                        spotify_peak = Some(spotify_peak.map_or(p, |prev| prev.max(p)));
                    }
                } else if is_active {
                    if active_vol.is_none() {
                        active_vol = vol_pct;
                    }
                    if active_mute.is_none() {
                        active_mute = muted;
                    }
                    if let Some(p) = peak {
                        active_peak = Some(active_peak.map_or(p, |prev| prev.max(p)));
                    }
                }
            }

            (
                spotify_vol.or(active_vol),
                spotify_mute.or(active_mute),
                spotify_peak.or(active_peak),
            )
        }
    }

    pub fn read_audio_peak() -> f32 {
        let (_, _, peak) = read_wasapi_audio_metrics();
        peak.unwrap_or(0.0)
    }

    pub fn set_wasapi_volume(volume_percent: u8) -> Result<u8, String> {
        ensure_com();
        let clamped = volume_percent.min(100);
        let scalar = (clamped as f32) / 100.0;

        unsafe {
            let enumerator: IMMDeviceEnumerator =
                CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
                    .map_err(|e| format!("WASAPI indisponível: {e}"))?;
            let device = enumerator
                .GetDefaultAudioEndpoint(eRender, eConsole)
                .map_err(|e| format!("Dispositivo de áudio padrão indisponível: {e}"))?;
            let manager: IAudioSessionManager2 = device
                .Activate(CLSCTX_ALL, None)
                .map_err(|e| format!("Gerenciador de sessões de áudio indisponível: {e}"))?;
            let session_enum = manager
                .GetSessionEnumerator()
                .map_err(|e| format!("Erro ao listar sessões de áudio: {e}"))?;
            let count = session_enum.GetCount().unwrap_or(0);

            let mut applied_spotify = false;
            let mut fallback_active: Vec<ISimpleAudioVolume> = Vec::new();

            for i in 0..count {
                let Ok(ctrl) = session_enum.GetSession(i) else {
                    continue;
                };
                let Ok(ctrl2) = ctrl.cast::<IAudioSessionControl2>() else {
                    continue;
                };
                let session_id = match ctrl2.GetSessionIdentifier() {
                    Ok(pwstr) => {
                        let s = pwstr.to_string().unwrap_or_default();
                        CoTaskMemFree(Some(pwstr.as_ptr() as *const _));
                        s
                    }
                    Err(_) => String::new(),
                };
                let Ok(simple_vol) = ctrl.cast::<ISimpleAudioVolume>() else {
                    continue;
                };

                if is_spotify_aumid(&session_id) {
                    let _ = simple_vol.SetMasterVolume(scalar, std::ptr::null());
                    if clamped > 0 {
                        let _ = simple_vol.SetMute(false, std::ptr::null());
                    }
                    applied_spotify = true;
                } else if ctrl.GetState().ok() == Some(AudioSessionStateActive) {
                    fallback_active.push(simple_vol);
                }
            }

            if !applied_spotify {
                if fallback_active.is_empty() {
                    return Err(
                        "Nenhuma sessão de áudio ativa do Spotify encontrada no Windows.".into(),
                    );
                }
                for simple_vol in fallback_active {
                    let _ = simple_vol.SetMasterVolume(scalar, std::ptr::null());
                    if clamped > 0 {
                        let _ = simple_vol.SetMute(false, std::ptr::null());
                    }
                }
            }
        }

        Ok(clamped)
    }

    pub fn set_wasapi_mute(muted: bool) -> Result<bool, String> {
        ensure_com();
        unsafe {
            let enumerator: IMMDeviceEnumerator =
                CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
                    .map_err(|e| format!("WASAPI indisponível: {e}"))?;
            let device = enumerator
                .GetDefaultAudioEndpoint(eRender, eConsole)
                .map_err(|e| format!("Dispositivo de áudio padrão indisponível: {e}"))?;
            let manager: IAudioSessionManager2 = device
                .Activate(CLSCTX_ALL, None)
                .map_err(|e| format!("Gerenciador de sessões de áudio indisponível: {e}"))?;
            let session_enum = manager
                .GetSessionEnumerator()
                .map_err(|e| format!("Erro ao listar sessões de áudio: {e}"))?;
            let count = session_enum.GetCount().unwrap_or(0);

            let mut applied_spotify = false;
            let mut fallback_active: Vec<ISimpleAudioVolume> = Vec::new();

            for i in 0..count {
                let Ok(ctrl) = session_enum.GetSession(i) else {
                    continue;
                };
                let Ok(ctrl2) = ctrl.cast::<IAudioSessionControl2>() else {
                    continue;
                };
                let session_id = match ctrl2.GetSessionIdentifier() {
                    Ok(pwstr) => {
                        let s = pwstr.to_string().unwrap_or_default();
                        CoTaskMemFree(Some(pwstr.as_ptr() as *const _));
                        s
                    }
                    Err(_) => String::new(),
                };
                let Ok(simple_vol) = ctrl.cast::<ISimpleAudioVolume>() else {
                    continue;
                };

                if is_spotify_aumid(&session_id) {
                    let _ = simple_vol.SetMute(muted, std::ptr::null());
                    applied_spotify = true;
                } else if ctrl.GetState().ok() == Some(AudioSessionStateActive) {
                    fallback_active.push(simple_vol);
                }
            }

            if !applied_spotify {
                if fallback_active.is_empty() {
                    return Err(
                        "Nenhuma sessão de áudio ativa do Spotify encontrada no Windows.".into(),
                    );
                }
                for simple_vol in fallback_active {
                    let _ = simple_vol.SetMute(muted, std::ptr::null());
                }
            }
        }

        Ok(muted)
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
                let base_pos = tl
                    .Position()
                    .ok()
                    .map(|t| (t.Duration.max(0) as u64) / 10_000);
                let end = tl
                    .EndTime()
                    .ok()
                    .map(|t| (t.Duration.max(0) as u64) / 10_000);
                let dur = end.filter(|d| *d > 0);
                let last_updated_100ns = tl
                    .LastUpdatedTime()
                    .ok()
                    .map(|dt| dt.UniversalTime)
                    .unwrap_or(0);
                let interpolated = base_pos.map(|p| {
                    interpolate_smtc_position_ms(
                        p,
                        dur,
                        last_updated_100ns,
                        current_windows_ticks_100ns(),
                        is_playing,
                    )
                });
                (interpolated, dur)
            }
            Err(_) => (None, None),
        };

        let (volume_percent, is_muted, audio_peak) = read_wasapi_audio_metrics();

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
            volume_percent,
            is_muted,
            audio_peak,
        })
    }

    pub fn send_control(action: &str) -> Result<bool, String> {
        ensure_com();
        let manager = GlobalSystemMediaTransportControlsSessionManager::RequestAsync()
            .map_err(|e| format!("SMTC indisponível: {e}"))?
            .join()
            .map_err(|e| format!("Falha ao acessar sessões de mídia do Windows: {e}"))?;

        let Some((session, _, _)) = pick_session(&manager) else {
            return Err(
                "Nenhuma sessão de mídia ativa encontrada no Windows. Abra o Spotify primeiro."
                    .into(),
            );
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

    pub fn seek_position(position_ms: u64) -> Result<bool, String> {
        ensure_com();
        let manager = GlobalSystemMediaTransportControlsSessionManager::RequestAsync()
            .map_err(|e| format!("SMTC indisponível: {e}"))?
            .join()
            .map_err(|e| format!("Falha ao acessar sessões de mídia do Windows: {e}"))?;

        let Some((session, _, _)) = pick_session(&manager) else {
            return Err("Nenhuma sessão de mídia ativa encontrada no Windows.".into());
        };

        let ticks = (position_ms as i64).saturating_mul(10_000);
        session
            .TryChangePlaybackPositionAsync(ticks)
            .and_then(|op| op.join())
            .map_err(|e| format!("Não foi possível avançar a música via Windows SMTC: {e}"))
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

    pub fn seek_position(_position_ms: u64) -> Result<bool, String> {
        Err("Seek SMTC nativo está disponível apenas no Windows.".into())
    }

    pub fn read_audio_peak() -> f32 {
        0.0
    }

    pub fn set_wasapi_volume(_volume_percent: u8) -> Result<u8, String> {
        Err("Controle de volume WASAPI está disponível apenas no Windows.".into())
    }

    pub fn set_wasapi_mute(_muted: bool) -> Result<bool, String> {
        Err("Controle de mudo WASAPI está disponível apenas no Windows.".into())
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
pub async fn spotify_smtc_seek(position_ms: u64) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || win_smtc::seek_position(position_ms))
        .await
        .map_err(|e| format!("Erro interno ao alterar posição da música: {e}"))?
}

#[tauri::command]
pub async fn spotify_audio_peak() -> Result<f32, String> {
    tauri::async_runtime::spawn_blocking(win_smtc::read_audio_peak)
        .await
        .map_err(|e| format!("Erro interno ao ler nível de áudio: {e}"))
}

#[tauri::command]
pub async fn spotify_audio_set_volume(volume_percent: u8) -> Result<u8, String> {
    tauri::async_runtime::spawn_blocking(move || win_smtc::set_wasapi_volume(volume_percent))
        .await
        .map_err(|e| format!("Erro interno ao ajustar volume do Spotify: {e}"))?
}

#[tauri::command]
pub async fn spotify_audio_set_mute(muted: bool) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || win_smtc::set_wasapi_mute(muted))
        .await
        .map_err(|e| format!("Erro interno ao silenciar Spotify: {e}"))?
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
                return Err(
                    "Tempo limite esgotado aguardando confirmação do Spotify no navegador.".into(),
                );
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
                        let _ = stream.write_all(
                            b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n",
                        );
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

                    let safe_title = escape_html(title);
                    let safe_body = escape_html(body);
                    let html = format!(
                        r#"<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Sexta-Feira · Spotify</title><style>body{{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#09090D;color:#F4F4F8;font-family:system-ui,-apple-system,sans-serif}}.card{{max-width:420px;padding:28px 30px;border-radius:20px;background:#12121B;border:1px solid rgba(29,185,84,.35);box-shadow:0 20px 50px rgba(0,0,0,.5);text-align:center}}h1{{font-size:18px;margin:0 0 10px;color:#1DB954}}p{{font-size:14px;line-height:1.5;margin:0;color:#C8C8D8}}</style></head><body><div class="card"><h1>{safe_title}</h1><p>{safe_body}</p></div></body></html>"#
                    );
                    let response = format!(
                        "{status_line}\r\nContent-Type: text/html; charset=utf-8\r\nX-Content-Type-Options: nosniff\r\nContent-Security-Policy: default-src 'none'; style-src 'unsafe-inline'\r\nCache-Control: no-store\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{html}",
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
pub async fn openrouter_oauth_listen(
    cancel_state: State<'_, SpotifyOAuthCancelState>,
    port: u16,
    timeout_secs: Option<u64>,
) -> Result<OAuthCallbackResult, String> {
    let cancel_flag = Arc::clone(&cancel_state.0);
    cancel_flag.store(false, Ordering::SeqCst);
    let max_wait = Duration::from_secs(timeout_secs.unwrap_or(180).clamp(15, 300));

    tauri::async_runtime::spawn_blocking(move || {
        let listener = TcpListener::bind(("127.0.0.1", port)).map_err(|e| {
            format!("Não foi possível abrir a porta local 127.0.0.1:{port} para o login do OpenRouter ({e}).")
        })?;
        listener
            .set_nonblocking(true)
            .map_err(|e| format!("Erro ao configurar listener OAuth: {e}"))?;

        let started = Instant::now();

        loop {
            if cancel_flag.load(Ordering::SeqCst) {
                return Err("Login do OpenRouter cancelado pelo usuário.".into());
            }
            if started.elapsed() >= max_wait {
                return Err(
                    "Tempo limite esgotado aguardando confirmação do OpenRouter no navegador."
                        .into(),
                );
            }

            match listener.accept() {
                Ok((mut stream, _)) => {
                    let _ = stream.set_read_timeout(Some(Duration::from_secs(3)));
                    let mut buf = [0u8; 4096];
                    let bytes_read = stream.read(&mut buf).unwrap_or(0);
                    let request = String::from_utf8_lossy(&buf[..bytes_read]).into_owned();

                    let first_line = request.lines().next().unwrap_or("");
                    if first_line.contains("/favicon.ico") {
                        let _ = stream.write_all(
                            b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n",
                        );
                        let _ = stream.flush();
                        continue;
                    }

                    let parsed = parse_oauth_callback_request(&request, "");
                    let (status_line, title, body) = match &parsed {
                        Ok(_) => (
                            "HTTP/1.1 200 OK",
                            "OpenRouter conectado à Sexta-Feira!",
                            "Autenticação concluída com sucesso. Você já pode fechar esta aba e voltar para a Sexta-Feira.",
                        ),
                        Err(err) => (
                            "HTTP/1.1 400 Bad Request",
                            "Não foi possível concluir a conexão",
                            err.as_str(),
                        ),
                    };

                    let safe_title = escape_html(title);
                    let safe_body = escape_html(body);
                    let html = format!(
                        r#"<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Sexta-Feira · OpenRouter</title><style>body{{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#09090D;color:#F4F4F8;font-family:system-ui,-apple-system,sans-serif}}.card{{max-width:420px;padding:28px 30px;border-radius:20px;background:#12121B;border:1px solid rgba(139,92,246,.42);box-shadow:0 20px 50px rgba(0,0,0,.5);text-align:center}}h1{{font-size:18px;margin:0 0 10px;color:#A78BFA}}p{{font-size:14px;line-height:1.5;margin:0;color:#C8C8D8}}</style></head><body><div class="card"><h1>{safe_title}</h1><p>{safe_body}</p></div></body></html>"#
                    );
                    let response = format!(
                        "{status_line}\r\nContent-Type: text/html; charset=utf-8\r\nX-Content-Type-Options: nosniff\r\nContent-Security-Policy: default-src 'none'; style-src 'unsafe-inline'\r\nCache-Control: no-store\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{html}",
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
                    return Err(format!("Erro ao receber callback do OpenRouter: {e}"));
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
    fn interpolates_smtc_timeline_eliminating_lag_when_playing() {
        let t0 = 133_000_000_000_000_000i64;
        // 8.5 segundos depois (85_000_000 ticks de 100ns)
        let t1 = t0 + 85_000_000;

        // Tocando: soma 8500ms aos 60000ms reportados
        assert_eq!(
            interpolate_smtc_position_ms(60_000, Some(240_000), t0, t1, true),
            68_500
        );
        // Pausado: mantem exatamente 60000ms
        assert_eq!(
            interpolate_smtc_position_ms(60_000, Some(240_000), t0, t1, false),
            60_000
        );
        // Nunca ultrapassa a duracao total da faixa
        assert_eq!(
            interpolate_smtc_position_ms(236_000, Some(240_000), t0, t1, true),
            240_000
        );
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
        assert!(validate_external_url("whatsapp://send?phone=5511999998888&text=Oi").is_ok());
        assert!(validate_external_url("http://127.0.0.1:43821/callback").is_ok());
        assert!(validate_external_url("file:///C:/Windows/cmd.exe").is_err());
        assert!(validate_external_url("javascript:alert(1)").is_err());
        assert!(validate_external_url("http://127.0.0.1.evil.com/steal").is_err());
        assert!(validate_external_url("https://user:pass@evil.com/").is_err());
        assert!(validate_external_url("https://example.com/\r\ninjected").is_err());
    }

    #[test]
    fn escapes_html_in_oauth_responses() {
        assert_eq!(
            escape_html("<script>alert('xss')</script>"),
            "&lt;script&gt;alert(&#39;xss&#39;)&lt;/script&gt;"
        );
    }
}

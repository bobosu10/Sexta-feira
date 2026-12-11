use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter, State};

#[cfg(windows)]
use windows::{
    core::{HSTRING, HRESULT},
    Foundation::{TimeSpan, TypedEventHandler},
    Globalization::Language,
    Media::SpeechRecognition::{
        SpeechRecognitionHypothesisGeneratedEventArgs, SpeechRecognitionResult,
        SpeechRecognitionResultStatus, SpeechRecognizer,
    },
    Win32::System::WinRT::{RoInitialize, RoUninitialize, RO_INIT_MULTITHREADED},
};
#[cfg(windows)]
use windows_future::IAsyncOperation;

#[derive(Default)]
pub struct VoiceState {
    #[cfg(windows)]
    active_op: Arc<Mutex<Option<IAsyncOperation<SpeechRecognitionResult>>>>,
    #[cfg(not(windows))]
    active_op: Arc<Mutex<bool>>,
}

#[cfg(windows)]
pub fn map_speech_hresult(code: i32) -> String {
    // 0x80045509 = SPERR_SPEECH_PRIVACY_POLICY_NOT_ACCEPTED
    const PRIVACY_NOT_ACCEPTED: i32 = 0x80045509_u32 as i32;
    // 0x8004550A / 0x80070005 = Acesso ao microfone negado
    const MIC_ACCESS_DENIED: i32 = 0x80070005_u32 as i32;
    // 0x80045514 = Audio capture device not found
    const NO_CAPTURE_DEVICE: i32 = 0x80045514_u32 as i32;

    match code {
        PRIVACY_NOT_ACCEPTED => {
            "Ative o Reconhecimento de Fala em Configurações do Windows → Privacidade e segurança → Fala.".to_string()
        }
        MIC_ACCESS_DENIED => {
            "Permissão de microfone negada no Windows (Configurações → Privacidade → Microfone).".to_string()
        }
        NO_CAPTURE_DEVICE => {
            "Nenhum microfone ativo foi detectado no Windows.".to_string()
        }
        _ => format!("Não foi possível reconhecer a voz (código 0x{:08X}).", code as u32),
    }
}

#[cfg(not(windows))]
#[allow(dead_code)]
pub fn map_speech_hresult(code: i32) -> String {
    format!("Erro de voz (0x{:08X}).", code as u32)
}

#[cfg(windows)]
fn run_windows_recognition(
    app: AppHandle,
    active_slot: Arc<Mutex<Option<IAsyncOperation<SpeechRecognitionResult>>>>,
) -> Result<String, String> {
    // Inicializa WinRT na thread trabalhadora (ignora S_FALSE / RPC_E_CHANGED_MODE)
    let ro_init = unsafe { RoInitialize(RO_INIT_MULTITHREADED) };
    let should_uninit = ro_init.is_ok();

    let outcome = (|| -> Result<String, String> {
        let recognizer = Language::CreateLanguage(&HSTRING::from("pt-BR"))
            .and_then(|lang| SpeechRecognizer::Create(&lang))
            .or_else(|_| SpeechRecognizer::new())
            .map_err(|err| map_speech_hresult(err.code().0))?;

        if let Ok(timeouts) = recognizer.Timeouts() {
            // 100-nanosecond ticks: 6s silencio inicial, 1.2s fim de fala, 15s max
            let _ = timeouts.SetInitialSilenceTimeout(TimeSpan {
                Duration: 60_000_000,
            });
            let _ = timeouts.SetEndSilenceTimeout(TimeSpan {
                Duration: 12_000_000,
            });
            let _ = timeouts.SetBabbleTimeout(TimeSpan {
                Duration: 150_000_000,
            });
        }

        let compile_op = recognizer
            .CompileConstraintsAsync()
            .map_err(|err| map_speech_hresult(err.code().0))?;
        let _compile_res = compile_op
            .join()
            .map_err(|err| map_speech_hresult(err.code().0))?;

        // Emite transcricao parcial ao vivo enquanto o usuario fala
        let app_for_hyp = app.clone();
        let hyp_handler = TypedEventHandler::<
            SpeechRecognizer,
            SpeechRecognitionHypothesisGeneratedEventArgs,
        >::new(move |_, args| {
            if let Some(args) = args.as_ref() {
                if let Ok(hyp) = args.Hypothesis() {
                    if let Ok(text) = hyp.Text() {
                        let s = text.to_string();
                        if !s.trim().is_empty() {
                            let _ = app_for_hyp.emit("voice:interim", s);
                        }
                    }
                }
            }
            Ok(())
        });
        let hyp_token = recognizer.HypothesisGenerated(&hyp_handler).ok();

        let rec_op = recognizer
            .RecognizeAsync()
            .map_err(|err| map_speech_hresult(err.code().0))?;

        if let Ok(mut guard) = active_slot.lock() {
            *guard = Some(rec_op.clone());
        }

        let join_res = rec_op.join();

        if let Ok(mut guard) = active_slot.lock() {
            *guard = None;
        }
        if let Some(token) = hyp_token {
            let _ = recognizer.RemoveHypothesisGenerated(token);
        }
        let _ = recognizer.Close();

        match join_res {
            Ok(result) => {
                let status = result
                    .Status()
                    .unwrap_or(SpeechRecognitionResultStatus::Unknown);
                match status {
                    SpeechRecognitionResultStatus::Success => {
                        Ok(result.Text().map(|t| t.to_string()).unwrap_or_default())
                    }
                    SpeechRecognitionResultStatus::UserCanceled
                    | SpeechRecognitionResultStatus::TimeoutExceeded
                    | SpeechRecognitionResultStatus::PauseLimitExceeded => Ok(String::new()),
                    SpeechRecognitionResultStatus::MicrophoneUnavailable => {
                        Err("Microfone indisponível ou em uso por outro aplicativo.".to_string())
                    }
                    SpeechRecognitionResultStatus::NetworkFailure => {
                        Err("Falha de rede no reconhecimento de fala do Windows. Verifique sua conexão.".to_string())
                    }
                    _ => Ok(String::new()),
                }
            }
            Err(err) => {
                // Cancelamento explicito pelo usuario (E_ABORT = 0x80004004) nao e erro
                const E_ABORT: HRESULT = HRESULT(0x80004004_u32 as i32);
                if err.code() == E_ABORT {
                    Ok(String::new())
                } else {
                    Err(map_speech_hresult(err.code().0))
                }
            }
        }
    })();

    if should_uninit {
        unsafe { RoUninitialize() };
    }

    outcome
}

#[tauri::command]
pub async fn start_native_voice_recognition(
    app: AppHandle,
    state: State<'_, VoiceState>,
) -> Result<String, String> {
    #[cfg(windows)]
    {
        // Cancela sessao anterior se ainda houver uma ativa
        if let Ok(mut guard) = state.active_op.lock() {
            if let Some(prev) = guard.take() {
                let _ = prev.Cancel();
            }
        }

        let slot = Arc::clone(&state.active_op);
        tauri::async_runtime::spawn_blocking(move || run_windows_recognition(app, slot))
            .await
            .map_err(|err| format!("Falha interna ao iniciar microfone: {err}"))?
    }

    #[cfg(not(windows))]
    {
        let _ = (app, state);
        Err("Reconhecimento nativo disponível apenas no Windows.".to_string())
    }
}

#[tauri::command]
pub fn stop_native_voice_recognition(state: State<'_, VoiceState>) -> Result<(), String> {
    #[cfg(windows)]
    {
        if let Ok(mut guard) = state.active_op.lock() {
            if let Some(op) = guard.take() {
                let _ = op.Cancel();
            }
        }
    }
    #[cfg(not(windows))]
    {
        let _ = state;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn maps_windows_speech_privacy_and_permission_errors_clearly() {
        let privacy = map_speech_hresult(0x80045509_u32 as i32);
        assert!(privacy.contains("Privacidade"));

        let mic_denied = map_speech_hresult(0x80070005_u32 as i32);
        assert!(mic_denied.contains("Permissão de microfone"));

        let no_mic = map_speech_hresult(0x80045514_u32 as i32);
        assert!(no_mic.contains("Nenhum microfone"));
    }
}

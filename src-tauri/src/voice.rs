#[cfg(windows)]
use windows::Win32::UI::Input::KeyboardAndMouse::{
    SendInput, INPUT, INPUT_0, INPUT_KEYBOARD, KEYBDINPUT, KEYEVENTF_KEYUP, VK_H, VK_LWIN,
};

#[cfg(windows)]
fn build_win_h_inputs() -> [INPUT; 4] {
    let make_key = |vk, flags| INPUT {
        r#type: INPUT_KEYBOARD,
        Anonymous: INPUT_0 {
            ki: KEYBDINPUT {
                wVk: vk,
                wScan: 0,
                dwFlags: flags,
                time: 0,
                dwExtraInfo: 0,
            },
        },
    };

    [
        make_key(VK_LWIN, Default::default()),
        make_key(VK_H, Default::default()),
        make_key(VK_H, KEYEVENTF_KEYUP),
        make_key(VK_LWIN, KEYEVENTF_KEYUP),
    ]
}

/// Aciona a Digitação por Voz nativa do Windows 11 (Win + H) diretamente no campo focado da Ilha,
/// evitando restrições de Package Identity (0x800455A0) e erro "network" do WebView2.
#[tauri::command]
pub async fn trigger_windows_voice_typing() -> Result<(), String> {
    #[cfg(windows)]
    {
        // Aguarda um instante para garantir que o cursor de texto esteja focado no input da Ilha
        tauri::async_runtime::spawn_blocking(|| {
            std::thread::sleep(std::time::Duration::from_millis(65));
            let inputs = build_win_h_inputs();
            let sent = unsafe { SendInput(&inputs, std::mem::size_of::<INPUT>() as i32) };
            if sent != inputs.len() as u32 {
                return Err(format!(
                    "Não foi possível acionar a Digitação por Voz do Windows ({sent}/4 eventos)."
                ));
            }
            Ok(())
        })
        .await
        .map_err(|err| format!("Falha ao acionar microfone nativo: {err}"))?
    }

    #[cfg(not(windows))]
    {
        Err("Digitação por Voz nativa disponível apenas no Windows.".to_string())
    }
}

#[cfg(test)]
mod tests {
    #[cfg(windows)]
    #[test]
    fn builds_four_input_events_for_win_plus_h_shortcut() {
        use super::*;
        let inputs = build_win_h_inputs();
        assert_eq!(inputs.len(), 4);
        unsafe {
            assert_eq!(inputs[0].Anonymous.ki.wVk, VK_LWIN);
            assert_eq!(inputs[1].Anonymous.ki.wVk, VK_H);
            assert_eq!(inputs[2].Anonymous.ki.wVk, VK_H);
            assert_eq!(inputs[2].Anonymous.ki.dwFlags, KEYEVENTF_KEYUP);
            assert_eq!(inputs[3].Anonymous.ki.wVk, VK_LWIN);
            assert_eq!(inputs[3].Anonymous.ki.dwFlags, KEYEVENTF_KEYUP);
        }
    }
}

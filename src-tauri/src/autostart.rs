use serde::Serialize;
use std::path::{Path, PathBuf};

pub const AUTOSTART_VALUE_NAME: &str = "Sexta-Feira";
pub const AUTOSTART_ARG: &str = "--autostart";

#[derive(Clone, Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AutostartStatus {
    pub enabled: bool,
    pub target_path: Option<String>,
    pub is_dev_target: bool,
    pub needs_repair: bool,
    pub disabled_by_task_manager: bool,
    pub message: Option<String>,
}

/// Remove o prefixo verbatim `\\?\` do Windows para manter o comando do Registro limpo.
pub fn strip_windows_verbatim_prefix(path: &Path) -> PathBuf {
    let raw = path.to_string_lossy();
    if let Some(stripped) = raw.strip_prefix(r"\\?\") {
        PathBuf::from(stripped)
    } else {
        path.to_path_buf()
    }
}

/// Detecta se o executável é um binário de desenvolvimento (`target/debug/...`),
/// que depende do servidor Vite (`localhost:1420`) e falha ao abrir no boot do Windows.
pub fn is_dev_executable_path(path: &Path) -> bool {
    let normalized = path.to_string_lossy().replace('\\', "/").to_lowercase();
    normalized.contains("/target/debug/")
}

/// Extrai o caminho do executável de uma linha de comando gravada no Registro do Windows.
pub fn parse_registered_exe_path(command_line: &str) -> Option<String> {
    let trimmed = command_line.trim();
    if trimmed.is_empty() {
        return None;
    }

    if let Some(rest) = trimmed.strip_prefix('"') {
        let end = rest.find('"')?;
        let candidate = rest[..end].trim();
        return if candidate.is_empty() {
            None
        } else {
            Some(candidate.to_string())
        };
    }

    let lower = trimmed.to_lowercase();
    if let Some(exe_idx) = lower.find(".exe") {
        return Some(trimmed[..exe_idx + 4].trim().to_string());
    }

    trimmed
        .split_whitespace()
        .next()
        .map(|part| part.to_string())
}

/// Monta a linha de comando com aspas seguras para a chave Run do Windows.
pub fn format_run_command(exe_path: &Path) -> String {
    let clean = strip_windows_verbatim_prefix(exe_path);
    format!("\"{}\" {}", clean.display(), AUTOSTART_ARG)
}

/// Dado o caminho do binário atual, retorna a lista ordenada de candidatos standalone
/// (executável de produção/release que já embute o frontend e não depende do Vite).
pub fn candidate_standalone_paths(current_exe: &Path) -> Vec<PathBuf> {
    let clean_current = strip_windows_verbatim_prefix(current_exe);
    let mut candidates = Vec::new();

    if !is_dev_executable_path(&clean_current) {
        candidates.push(clean_current.clone());
    }

    // Se estamos rodando em `<repo>/src-tauri/target/debug/sexta-feira.exe`,
    // prioriza `<repo>/src-tauri/target/release/sexta-feira.exe`.
    if let Some(debug_dir) = clean_current.parent() {
        if let Some(target_dir) = debug_dir.parent() {
            if let Some(file_name) = clean_current.file_name() {
                candidates.push(target_dir.join("release").join(file_name));
            }
            candidates.push(target_dir.join("release").join("sexta-feira.exe"));
        }
    }

    if let Ok(local_app_data) = std::env::var("LOCALAPPDATA") {
        let base = PathBuf::from(local_app_data);
        candidates.push(base.join("Sexta-Feira").join("sexta-feira.exe"));
        candidates.push(
            base.join("Programs")
                .join("Sexta-Feira")
                .join("sexta-feira.exe"),
        );
    }

    if let Ok(program_files) = std::env::var("ProgramFiles") {
        candidates.push(
            PathBuf::from(program_files)
                .join("Sexta-Feira")
                .join("sexta-feira.exe"),
        );
    }

    // Remove duplicatas preservando a ordem de prioridade
    let mut unique = Vec::new();
    for path in candidates {
        if !unique
            .iter()
            .any(|existing: &PathBuf| existing.to_string_lossy().eq_ignore_ascii_case(&path.to_string_lossy()))
        {
            unique.push(path);
        }
    }
    unique
}

pub fn find_standalone_executable(current_exe: &Path) -> Option<PathBuf> {
    candidate_standalone_paths(current_exe)
        .into_iter()
        .find(|p| p.is_file() && !is_dev_executable_path(p))
}

#[cfg(windows)]
mod platform {
    use super::*;
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use windows::core::PCWSTR;
    use windows::Win32::Foundation::{ERROR_ACCESS_DENIED, ERROR_FILE_NOT_FOUND, ERROR_SUCCESS};
    use windows::Win32::System::Registry::{
        RegCloseKey, RegCreateKeyExW, RegDeleteValueW, RegOpenKeyExW, RegQueryValueExW,
        RegSetValueExW, HKEY, HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE, KEY_QUERY_VALUE,
        KEY_SET_VALUE, REG_BINARY, REG_OPTION_NON_VOLATILE, REG_SZ, REG_VALUE_TYPE,
    };

    const RUN_SUBKEY: &str = r"SOFTWARE\Microsoft\Windows\CurrentVersion\Run";
    const STARTUP_APPROVED_SUBKEY: &str =
        r"SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run";
    const STARTUP_APPROVED_ENABLED: [u8; 12] = [
        0x02, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
    ];

    fn to_wide(s: &str) -> Vec<u16> {
        OsStr::new(s).encode_wide().chain(Some(0)).collect()
    }

    fn read_reg_string(root: HKEY, subkey: &str, value_name: &str) -> Result<Option<String>, String> {
        let subkey_w = to_wide(subkey);
        let value_w = to_wide(value_name);
        let mut hkey = HKEY::default();

        let open_res = unsafe {
            RegOpenKeyExW(
                root,
                PCWSTR(subkey_w.as_ptr()),
                Some(0),
                KEY_QUERY_VALUE,
                &mut hkey,
            )
        };
        if open_res == ERROR_FILE_NOT_FOUND {
            return Ok(None);
        }
        if open_res != ERROR_SUCCESS {
            return Err(format!("Falha ao abrir Registro do Windows ({:?}).", open_res));
        }

        let mut value_type = REG_VALUE_TYPE::default();
        let mut byte_len: u32 = 0;
        let query_len = unsafe {
            RegQueryValueExW(
                hkey,
                PCWSTR(value_w.as_ptr()),
                None,
                Some(&mut value_type),
                None,
                Some(&mut byte_len),
            )
        };
        if query_len == ERROR_FILE_NOT_FOUND {
            unsafe {
                let _ = RegCloseKey(hkey);
            }
            return Ok(None);
        }
        if query_len != ERROR_SUCCESS || byte_len == 0 {
            unsafe {
                let _ = RegCloseKey(hkey);
            }
            return Ok(None);
        }

        let mut buffer = vec![0u8; byte_len as usize];
        let query_data = unsafe {
            RegQueryValueExW(
                hkey,
                PCWSTR(value_w.as_ptr()),
                None,
                Some(&mut value_type),
                Some(buffer.as_mut_ptr()),
                Some(&mut byte_len),
            )
        };
        unsafe {
            let _ = RegCloseKey(hkey);
        }
        if query_data != ERROR_SUCCESS {
            return Err(format!("Falha ao ler valor do Registro ({:?}).", query_data));
        }

        let u16_slice: Vec<u16> = buffer
            .chunks_exact(2)
            .map(|chunk| u16::from_le_bytes([chunk[0], chunk[1]]))
            .take_while(|&c| c != 0)
            .collect();
        Ok(Some(String::from_utf16_lossy(&u16_slice)))
    }

    fn read_startup_approved(root: HKEY, value_name: &str) -> bool {
        let subkey_w = to_wide(STARTUP_APPROVED_SUBKEY);
        let value_w = to_wide(value_name);
        let mut hkey = HKEY::default();

        let open_res = unsafe {
            RegOpenKeyExW(
                root,
                PCWSTR(subkey_w.as_ptr()),
                Some(0),
                KEY_QUERY_VALUE,
                &mut hkey,
            )
        };
        if open_res != ERROR_SUCCESS {
            return true;
        }

        let mut value_type = REG_VALUE_TYPE::default();
        let mut byte_len: u32 = 0;
        let query_len = unsafe {
            RegQueryValueExW(
                hkey,
                PCWSTR(value_w.as_ptr()),
                None,
                Some(&mut value_type),
                None,
                Some(&mut byte_len),
            )
        };
        if query_len != ERROR_SUCCESS || byte_len < 8 {
            unsafe {
                let _ = RegCloseKey(hkey);
            }
            return true;
        }

        let mut buffer = vec![0u8; byte_len as usize];
        let query_data = unsafe {
            RegQueryValueExW(
                hkey,
                PCWSTR(value_w.as_ptr()),
                None,
                Some(&mut value_type),
                Some(buffer.as_mut_ptr()),
                Some(&mut byte_len),
            )
        };
        unsafe {
            let _ = RegCloseKey(hkey);
        }
        if query_data != ERROR_SUCCESS || buffer.len() < 8 {
            return true;
        }

        // No Windows, os últimos 8 bytes zerados (ou primeiro byte par 0x02/0x06) indicam habilitado
        buffer.iter().rev().take(8).all(|&b| b == 0)
    }

    fn write_reg_string(root: HKEY, subkey: &str, value_name: &str, value: &str) -> Result<(), String> {
        let subkey_w = to_wide(subkey);
        let value_w = to_wide(value_name);
        let data_w = to_wide(value);
        let data_bytes: &[u8] =
            unsafe { std::slice::from_raw_parts(data_w.as_ptr() as *const u8, data_w.len() * 2) };

        let mut hkey = HKEY::default();
        let create_res = unsafe {
            RegCreateKeyExW(
                root,
                PCWSTR(subkey_w.as_ptr()),
                Some(0),
                None,
                REG_OPTION_NON_VOLATILE,
                KEY_SET_VALUE,
                None,
                &mut hkey,
                None,
            )
        };
        if create_res != ERROR_SUCCESS {
            return Err(format!(
                "Falha ao abrir chave do Registro para escrita ({:?}).",
                create_res
            ));
        }

        let set_res = unsafe {
            RegSetValueExW(
                hkey,
                PCWSTR(value_w.as_ptr()),
                Some(0),
                REG_SZ,
                Some(data_bytes),
            )
        };
        unsafe {
            let _ = RegCloseKey(hkey);
        }
        if set_res != ERROR_SUCCESS {
            return Err(format!(
                "Falha ao gravar inicialização no Registro ({:?}).",
                set_res
            ));
        }
        Ok(())
    }

    fn write_startup_approved_enabled(root: HKEY, value_name: &str) {
        let subkey_w = to_wide(STARTUP_APPROVED_SUBKEY);
        let value_w = to_wide(value_name);
        let mut hkey = HKEY::default();

        let open_res = unsafe {
            RegOpenKeyExW(
                root,
                PCWSTR(subkey_w.as_ptr()),
                Some(0),
                KEY_SET_VALUE,
                &mut hkey,
            )
        };
        if open_res != ERROR_SUCCESS {
            return;
        }

        unsafe {
            let _ = RegSetValueExW(
                hkey,
                PCWSTR(value_w.as_ptr()),
                Some(0),
                REG_BINARY,
                Some(&STARTUP_APPROVED_ENABLED),
            );
            let _ = RegCloseKey(hkey);
        }
    }

    enum DeleteOutcome {
        Deleted,
        NotFound,
        AccessDenied,
        Error(String),
    }

    fn delete_reg_value(root: HKEY, subkey: &str, value_name: &str) -> DeleteOutcome {
        let subkey_w = to_wide(subkey);
        let value_w = to_wide(value_name);
        let mut hkey = HKEY::default();

        let open_res = unsafe {
            RegOpenKeyExW(
                root,
                PCWSTR(subkey_w.as_ptr()),
                Some(0),
                KEY_SET_VALUE,
                &mut hkey,
            )
        };
        if open_res == ERROR_FILE_NOT_FOUND {
            return DeleteOutcome::NotFound;
        }
        if open_res == ERROR_ACCESS_DENIED {
            return DeleteOutcome::AccessDenied;
        }
        if open_res != ERROR_SUCCESS {
            return DeleteOutcome::Error(format!("Erro ao abrir Registro ({:?}).", open_res));
        }

        let del_res = unsafe { RegDeleteValueW(hkey, PCWSTR(value_w.as_ptr())) };
        unsafe {
            let _ = RegCloseKey(hkey);
        }
        if del_res == ERROR_SUCCESS {
            DeleteOutcome::Deleted
        } else if del_res == ERROR_FILE_NOT_FOUND {
            DeleteOutcome::NotFound
        } else if del_res == ERROR_ACCESS_DENIED {
            DeleteOutcome::AccessDenied
        } else {
            DeleteOutcome::Error(format!("Erro ao remover valor do Registro ({:?}).", del_res))
        }
    }

    pub fn get_status() -> Result<AutostartStatus, String> {
        let hkcu_cmd = read_reg_string(HKEY_CURRENT_USER, RUN_SUBKEY, AUTOSTART_VALUE_NAME)?;
        let hklm_cmd =
            read_reg_string(HKEY_LOCAL_MACHINE, RUN_SUBKEY, AUTOSTART_VALUE_NAME).unwrap_or(None);

        let Some(active_cmd) = hkcu_cmd.clone().or_else(|| hklm_cmd.clone()) else {
            return Ok(AutostartStatus {
                enabled: false,
                target_path: None,
                is_dev_target: false,
                needs_repair: false,
                disabled_by_task_manager: false,
                message: None,
            });
        };

        let exe_str = parse_registered_exe_path(&active_cmd);
        let exe_path = exe_str.as_deref().map(PathBuf::from);
        let is_dev_target = exe_path
            .as_deref()
            .map(is_dev_executable_path)
            .unwrap_or(false);
        let exe_exists = exe_path.as_deref().map(|p| p.is_file()).unwrap_or(false);

        let approved_hkcu = if hkcu_cmd.is_some() {
            read_startup_approved(HKEY_CURRENT_USER, AUTOSTART_VALUE_NAME)
        } else {
            true
        };
        let approved_hklm = if hklm_cmd.is_some() {
            read_startup_approved(HKEY_LOCAL_MACHINE, AUTOSTART_VALUE_NAME)
        } else {
            true
        };
        let disabled_by_task_manager = !(approved_hkcu && approved_hklm);

        let only_hklm = hkcu_cmd.is_none() && hklm_cmd.is_some();
        let hklm_has_dev_entry = hklm_cmd
            .as_deref()
            .and_then(parse_registered_exe_path)
            .map(|p| is_dev_executable_path(Path::new(&p)))
            .unwrap_or(false);
        let needs_repair =
            is_dev_target || !exe_exists || disabled_by_task_manager || only_hklm || hklm_has_dev_entry;

        let message = if is_dev_target {
            Some(
                "A entrada atual no Windows aponta para o executável de desenvolvimento (target\\debug), que não abre no boot sem o Vite. Reative o botão para atualizar para o executável standalone."
                    .to_string(),
            )
        } else if !exe_exists {
            Some(
                "O executável registrado na inicialização do Windows não foi encontrado neste caminho. Reative o botão para corrigir."
                    .to_string(),
            )
        } else if disabled_by_task_manager {
            Some(
                "A inicialização da Sexta-Feira foi bloqueada no Gerenciador de Tarefas do Windows (Aplicativos de Inicialização). Reative o botão para liberar novamente."
                    .to_string(),
            )
        } else if only_hklm {
            Some(
                "Entrada legada encontrada em HKLM. Reative para migrar para a inicialização do seu usuário (HKCU)."
                    .to_string(),
            )
        } else if hklm_has_dev_entry {
            Some(
                "Inicialização standalone ativa em HKCU, mas ainda existe uma entrada antiga de debug em HKLM (remova-a como Administrador para evitar abrir a versão dev no boot)."
                    .to_string(),
            )
        } else {
            None
        };

        Ok(AutostartStatus {
            enabled: !disabled_by_task_manager && !is_dev_target && exe_exists,
            target_path: exe_str,
            is_dev_target,
            needs_repair,
            disabled_by_task_manager,
            message,
        })
    }

    pub fn set_enabled(active: bool) -> Result<AutostartStatus, String> {
        if !active {
            match delete_reg_value(HKEY_CURRENT_USER, RUN_SUBKEY, AUTOSTART_VALUE_NAME) {
                DeleteOutcome::Deleted | DeleteOutcome::NotFound => {}
                DeleteOutcome::AccessDenied => {
                    return Err("Permissão negada ao remover inicialização do usuário (HKCU).".into());
                }
                DeleteOutcome::Error(err) => return Err(err),
            }

            // Limpa também qualquer entrada legada em HKLM (best-effort)
            let hklm_exists = read_reg_string(HKEY_LOCAL_MACHINE, RUN_SUBKEY, AUTOSTART_VALUE_NAME)
                .unwrap_or(None)
                .is_some();
            if hklm_exists {
                if let DeleteOutcome::AccessDenied =
                    delete_reg_value(HKEY_LOCAL_MACHINE, RUN_SUBKEY, AUTOSTART_VALUE_NAME)
                {
                    return Err(
                        "Removido do usuário atual, mas existe uma entrada legada no sistema (HKLM) criada como Administrador. Remova-a no Gerenciador de Tarefas ou executando uma vez como Administrador."
                            .into(),
                    );
                }
            }

            return get_status();
        }

        let current_exe = std::env::current_exe()
            .map_err(|e| format!("Não foi possível localizar o executável atual: {e}"))?;
        let Some(standalone_exe) = find_standalone_executable(&current_exe) else {
            return Err(
                "O modo de desenvolvimento (pnpm tauri dev) não inicia sozinho com o Windows porque depende do servidor Vite. Execute 'pnpm build:standalone' para gerar o executável standalone e tente novamente."
                    .into(),
            );
        };

        let command_line = format_run_command(&standalone_exe);
        write_reg_string(
            HKEY_CURRENT_USER,
            RUN_SUBKEY,
            AUTOSTART_VALUE_NAME,
            &command_line,
        )?;
        write_startup_approved_enabled(HKEY_CURRENT_USER, AUTOSTART_VALUE_NAME);

        // Limpa eventual entrada legada de HKLM (evita abrir duas instâncias ou abrir o debug.exe no boot)
        let mut hklm_warning: Option<String> = None;
        if let Ok(Some(hklm_cmd)) =
            read_reg_string(HKEY_LOCAL_MACHINE, RUN_SUBKEY, AUTOSTART_VALUE_NAME)
        {
            match delete_reg_value(HKEY_LOCAL_MACHINE, RUN_SUBKEY, AUTOSTART_VALUE_NAME) {
                DeleteOutcome::Deleted | DeleteOutcome::NotFound => {
                    let _ = delete_reg_value(
                        HKEY_LOCAL_MACHINE,
                        STARTUP_APPROVED_SUBKEY,
                        AUTOSTART_VALUE_NAME,
                    );
                }
                DeleteOutcome::AccessDenied => {
                    if parse_registered_exe_path(&hklm_cmd)
                        .map(|p| is_dev_executable_path(Path::new(&p)))
                        .unwrap_or(false)
                    {
                        hklm_warning = Some(
                            "Inicialização do usuário ativada, mas ainda há uma entrada antiga de debug em HKLM (requer permissão de Administrador para apagar)."
                                .to_string(),
                        );
                    }
                }
                DeleteOutcome::Error(_) => {}
            }
        }

        let mut status = get_status()?;
        status.message = hklm_warning.or_else(|| {
            Some(format!(
                "Inicialização automática ativada ({}).",
                standalone_exe.display()
            ))
        });
        Ok(status)
    }

    /// Chamado no startup do app: se o usuário já roda a versão standalone (release)
    /// e o registro estava apontando para um caminho quebrado/debug, corrige automaticamente.
    pub fn repair_if_running_standalone() {
        let Ok(current_exe) = std::env::current_exe() else {
            return;
        };
        if is_dev_executable_path(&current_exe) {
            return;
        }
        if let Ok(status) = get_status() {
            if status.needs_repair && !status.disabled_by_task_manager && status.target_path.is_some() {
                let _ = set_enabled(true);
            }
        }
    }
}

#[cfg(not(windows))]
mod platform {
    use super::*;

    pub fn get_status() -> Result<AutostartStatus, String> {
        Ok(AutostartStatus {
            enabled: false,
            target_path: None,
            is_dev_target: false,
            needs_repair: false,
            disabled_by_task_manager: false,
            message: None,
        })
    }

    pub fn set_enabled(_active: bool) -> Result<AutostartStatus, String> {
        Err("Autostart nativo implementado para Windows.".into())
    }

    pub fn repair_if_running_standalone() {}
}

pub fn repair_autostart_on_boot() {
    platform::repair_if_running_standalone();
}

#[tauri::command]
pub fn get_autostart_status() -> Result<AutostartStatus, String> {
    platform::get_status()
}

#[tauri::command]
pub fn set_autostart_enabled(active: bool) -> Result<AutostartStatus, String> {
    platform::set_enabled(active)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_dev_debug_executable_paths() {
        assert!(is_dev_executable_path(Path::new(
            r"E:\PROJETOS\Sexta-feira\src-tauri\target\debug\sexta-feira.exe"
        )));
        assert!(is_dev_executable_path(Path::new(
            "/repo/src-tauri/target/debug/sexta-feira"
        )));
        assert!(!is_dev_executable_path(Path::new(
            r"E:\PROJETOS\Sexta-feira\src-tauri\target\release\sexta-feira.exe"
        )));
        assert!(!is_dev_executable_path(Path::new(
            r"C:\Users\Lucas\AppData\Local\Sexta-Feira\sexta-feira.exe"
        )));
    }

    #[test]
    fn parses_quoted_and_unquoted_registry_commands() {
        assert_eq!(
            parse_registered_exe_path(
                r#""E:\PROJETOS\Sexta-feira\src-tauri\target\debug\sexta-feira.exe" --hidden"#
            ),
            Some(r"E:\PROJETOS\Sexta-feira\src-tauri\target\debug\sexta-feira.exe".to_string())
        );
        assert_eq!(
            parse_registered_exe_path(
                r"C:\Program Files\Sexta-Feira\sexta-feira.exe --autostart"
            ),
            Some(r"C:\Program Files\Sexta-Feira\sexta-feira.exe".to_string())
        );
        assert_eq!(parse_registered_exe_path("   "), None);
    }

    #[test]
    fn formats_run_command_without_verbatim_prefix() {
        let cmd = format_run_command(Path::new(
            r"\\?\E:\PROJETOS\Sexta-feira\src-tauri\target\release\sexta-feira.exe",
        ));
        assert_eq!(
            cmd,
            r#""E:\PROJETOS\Sexta-feira\src-tauri\target\release\sexta-feira.exe" --autostart"#
        );
    }

    #[test]
    fn derives_release_candidate_from_debug_executable() {
        let debug_exe =
            Path::new(r"E:\PROJETOS\Sexta-feira\src-tauri\target\debug\sexta-feira.exe");
        let candidates = candidate_standalone_paths(debug_exe);
        assert!(candidates.iter().any(|p| p
            .to_string_lossy()
            .eq_ignore_ascii_case(r"E:\PROJETOS\Sexta-feira\src-tauri\target\release\sexta-feira.exe")));
        assert!(!candidates.iter().any(|p| is_dev_executable_path(p)));
    }
}

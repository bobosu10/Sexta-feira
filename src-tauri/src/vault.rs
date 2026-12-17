use serde::Serialize;

pub const DPAPI_PREFIX: &str = "dpapi:v1:";
#[cfg(windows)]
const VAULT_ENTROPY: &[u8] = b"sexta-feira-dpapi-vault-v1";

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VaultStatus {
    pub backend: &'static str,
    pub encrypted_prefix: &'static str,
    pub hardware_user_bound: bool,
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

pub fn decode_base64(input: &str) -> Result<Vec<u8>, String> {
    let clean: Vec<u8> = input
        .bytes()
        .filter(|b| !b.is_ascii_whitespace())
        .collect();
    if clean.is_empty() {
        return Ok(Vec::new());
    }
    if clean.len() % 4 != 0 {
        return Err("Formato base64 inválido no cofre de segredos.".into());
    }

    let val_of = |c: u8| -> Result<u8, String> {
        match c {
            b'A'..=b'Z' => Ok(c - b'A'),
            b'a'..=b'z' => Ok(c - b'a' + 26),
            b'0'..=b'9' => Ok(c - b'0' + 52),
            b'+' => Ok(62),
            b'/' => Ok(63),
            _ => Err("Caractere base64 inválido no cofre de segredos.".into()),
        }
    };

    let mut out = Vec::with_capacity((clean.len() / 4) * 3);
    for chunk in clean.chunks_exact(4) {
        let a = val_of(chunk[0])?;
        let b = val_of(chunk[1])?;
        out.push((a << 2) | (b >> 4));

        if chunk[2] != b'=' {
            let c = val_of(chunk[2])?;
            out.push((b << 4) | (c >> 2));
            if chunk[3] != b'=' {
                let d = val_of(chunk[3])?;
                out.push((c << 6) | d);
            }
        } else if chunk[3] != b'=' {
            return Err("Padding base64 inválido no cofre de segredos.".into());
        }
    }
    Ok(out)
}

#[cfg(windows)]
fn dpapi_protect_bytes(plaintext: &[u8]) -> Result<Vec<u8>, String> {
    use windows::Win32::Foundation::{LocalFree, HLOCAL};
    use windows::Win32::Security::Cryptography::{
        CryptProtectData, CRYPTPROTECT_UI_FORBIDDEN, CRYPT_INTEGER_BLOB,
    };

    let mut input_copy = plaintext.to_vec();
    let mut entropy_copy = VAULT_ENTROPY.to_vec();

    let in_blob = CRYPT_INTEGER_BLOB {
        cbData: input_copy.len() as u32,
        pbData: input_copy.as_mut_ptr(),
    };
    let entropy_blob = CRYPT_INTEGER_BLOB {
        cbData: entropy_copy.len() as u32,
        pbData: entropy_copy.as_mut_ptr(),
    };
    let mut out_blob = CRYPT_INTEGER_BLOB::default();

    let result = unsafe {
        CryptProtectData(
            &in_blob,
            None,
            Some(&entropy_blob),
            None,
            None,
            CRYPTPROTECT_UI_FORBIDDEN,
            &mut out_blob,
        )
    };

    // Zera buffer temporário em memória
    for byte in &mut input_copy {
        *byte = 0;
    }

    if let Err(err) = result {
        return Err(format!(
            "Falha ao criptografar segredo via Windows DPAPI (código {}).",
            err.code().0
        ));
    }

    if out_blob.pbData.is_null() || out_blob.cbData == 0 {
        return Err("Windows DPAPI retornou buffer vazio ao proteger segredo.".into());
    }

    let encrypted = unsafe {
        let slice = std::slice::from_raw_parts(out_blob.pbData, out_blob.cbData as usize);
        let copied = slice.to_vec();
        let _ = LocalFree(Some(HLOCAL(out_blob.pbData as *mut core::ffi::c_void)));
        copied
    };

    Ok(encrypted)
}

#[cfg(windows)]
fn dpapi_unprotect_bytes(ciphertext: &[u8]) -> Result<Vec<u8>, String> {
    use windows::Win32::Foundation::{LocalFree, HLOCAL};
    use windows::Win32::Security::Cryptography::{
        CryptUnprotectData, CRYPTPROTECT_UI_FORBIDDEN, CRYPT_INTEGER_BLOB,
    };

    let mut cipher_copy = ciphertext.to_vec();
    let mut entropy_copy = VAULT_ENTROPY.to_vec();

    let in_blob = CRYPT_INTEGER_BLOB {
        cbData: cipher_copy.len() as u32,
        pbData: cipher_copy.as_mut_ptr(),
    };
    let entropy_blob = CRYPT_INTEGER_BLOB {
        cbData: entropy_copy.len() as u32,
        pbData: entropy_copy.as_mut_ptr(),
    };
    let mut out_blob = CRYPT_INTEGER_BLOB::default();

    let result = unsafe {
        CryptUnprotectData(
            &in_blob,
            None,
            Some(&entropy_blob),
            None,
            None,
            CRYPTPROTECT_UI_FORBIDDEN,
            &mut out_blob,
        )
    };

    if let Err(err) = result {
        return Err(format!(
            "Falha ao descriptografar segredo via Windows DPAPI (código {}).",
            err.code().0
        ));
    }

    if out_blob.pbData.is_null() {
        return Ok(Vec::new());
    }

    let decrypted = unsafe {
        let slice = std::slice::from_raw_parts_mut(out_blob.pbData, out_blob.cbData as usize);
        let copied = slice.to_vec();
        for byte in slice.iter_mut() {
            *byte = 0;
        }
        let _ = LocalFree(Some(HLOCAL(out_blob.pbData as *mut core::ffi::c_void)));
        copied
    };

    Ok(decrypted)
}

#[cfg(not(windows))]
fn dpapi_protect_bytes(plaintext: &[u8]) -> Result<Vec<u8>, String> {
    Ok(plaintext.to_vec())
}

#[cfg(not(windows))]
fn dpapi_unprotect_bytes(ciphertext: &[u8]) -> Result<Vec<u8>, String> {
    Ok(ciphertext.to_vec())
}

pub fn protect_secret_string(plaintext: &str) -> Result<String, String> {
    if plaintext.is_empty() {
        return Ok(String::new());
    }
    if plaintext.starts_with(DPAPI_PREFIX) {
        return Ok(plaintext.to_string());
    }
    let encrypted = dpapi_protect_bytes(plaintext.as_bytes())?;
    Ok(format!("{DPAPI_PREFIX}{}", encode_base64(&encrypted)))
}

pub fn unprotect_secret_string(stored: &str) -> Result<String, String> {
    if stored.is_empty() {
        return Ok(String::new());
    }
    let Some(b64) = stored.strip_prefix(DPAPI_PREFIX) else {
        // Compatibilidade retroativa: valores legados em texto simples ainda podem ser lidos
        // e serão re-criptografados automaticamente na próxima gravação/migração.
        return Ok(stored.to_string());
    };
    let raw = decode_base64(b64)?;
    let plain_bytes = dpapi_unprotect_bytes(&raw)?;
    String::from_utf8(plain_bytes)
        .map_err(|_| "Segredo descriptografado não é texto UTF-8 válido.".into())
}

#[tauri::command]
pub fn vault_protect_secret(plaintext: String) -> Result<String, String> {
    protect_secret_string(&plaintext)
}

#[tauri::command]
pub fn vault_unprotect_secret(ciphertext: String) -> Result<String, String> {
    unprotect_secret_string(&ciphertext)
}

#[tauri::command]
pub fn vault_status() -> VaultStatus {
    #[cfg(windows)]
    {
        VaultStatus {
            backend: "windows-dpapi",
            encrypted_prefix: DPAPI_PREFIX,
            hardware_user_bound: true,
        }
    }
    #[cfg(not(windows))]
    {
        VaultStatus {
            backend: "fallback",
            encrypted_prefix: DPAPI_PREFIX,
            hardware_user_bound: false,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn base64_roundtrip_handles_edge_cases() {
        for sample in [b"".as_slice(), b"a", b"ab", b"abc", b"Sexta-Feira DPAPI 2026!"] {
            let encoded = encode_base64(sample);
            let decoded = decode_base64(&encoded).expect("decode valido");
            assert_eq!(decoded, sample);
        }
        assert!(decode_base64("abc").is_err());
        assert!(decode_base64("@@@@").is_err());
    }

    #[test]
    fn dpapi_protects_and_unprotects_secrets_idempotently() {
        let original = "AIzaSy-Secret-Chave-Sexta-Feira-2026!@#çã";
        let protected = protect_secret_string(original).expect("protege segredo");
        assert!(protected.starts_with(DPAPI_PREFIX));
        #[cfg(windows)]
        assert!(!protected.contains("AIzaSy-Secret"));

        // Idempotencia: nao criptografa duas vezes
        let protected_again = protect_secret_string(&protected).expect("idempotente");
        assert_eq!(protected, protected_again);

        let recovered = unprotect_secret_string(&protected).expect("recupera segredo");
        assert_eq!(recovered, original);

        // String vazia continua vazia
        assert_eq!(protect_secret_string("").unwrap(), "");
        assert_eq!(unprotect_secret_string("").unwrap(), "");

        // Compatibilidade com texto simples legado
        assert_eq!(
            unprotect_secret_string("legacy-plain-token").unwrap(),
            "legacy-plain-token"
        );

        // Ciphertext adulterado deve falhar no Windows DPAPI
        #[cfg(windows)]
        {
            let tampered = format!("{DPAPI_PREFIX}AAAA");
            assert!(unprotect_secret_string(&tampered).is_err());
        }
    }
}

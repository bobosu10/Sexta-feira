use serde::{Deserialize, Serialize};
use std::io::{Read, Write};
use std::net::TcpListener;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant};
use tauri::State;

pub struct EmailOAuthCancelState(pub Arc<AtomicBool>);

#[derive(Clone, Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct EmailOAuthCallbackResult {
    pub code: String,
    pub state: String,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ImapFetchedEmail {
    pub remote_id: String,
    pub sender_name: String,
    pub sender_email: String,
    pub subject: String,
    pub snippet: String,
    pub received_at: String,
    pub is_read: bool,
    pub is_important: bool,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImapFetchRequest {
    pub host: String,
    pub port: u16,
    pub username: String,
    pub password: String,
    pub limit: Option<u16>,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImapMarkReadRequest {
    pub host: String,
    pub port: u16,
    pub username: String,
    pub password: String,
    pub uid: String,
    pub read: bool,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SmtpSendRequest {
    pub host: String,
    pub port: u16,
    pub username: String,
    pub password: String,
    pub from_name: Option<String>,
    pub to: String,
    pub subject: String,
    pub body: String,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SmtpSendResult {
    pub sent: bool,
    pub message: String,
}

/// Valida nome de host IMAP/SMTP impedindo caracteres de controle, espaços, injeção e SSRF local/privado.
pub fn validate_mail_host(host: &str) -> Result<String, String> {
    let trimmed = host.trim();
    if trimmed.is_empty() || trimmed.len() > 253 {
        return Err("Servidor de e-mail (host) inválido ou vazio.".into());
    }
    let valid_chars = trimmed
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'));
    if !valid_chars || !trimmed.contains('.') {
        return Err("Formato de servidor de e-mail inválido (ex.: imap.gmail.com).".into());
    }
    let lower = trimmed.to_ascii_lowercase();
    if lower == "localhost"
        || lower.ends_with(".localhost")
        || lower.ends_with(".local")
        || lower.ends_with(".internal")
        || lower.starts_with("127.")
        || lower.starts_with("10.")
        || lower.starts_with("169.254.")
        || lower.starts_with("192.168.")
        || lower == "0.0.0.0"
    {
        return Err("Servidor de e-mail não pode apontar para endereço local ou privado (SSRF bloqueado).".into());
    }
    Ok(trimmed.to_string())
}

pub fn escape_html_email(input: &str) -> String {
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

pub fn validate_mail_port(port: u16) -> Result<u16, String> {
    if port == 0 {
        return Err("Porta de e-mail inválida.".into());
    }
    Ok(port)
}

pub fn validate_email_address(address: &str) -> Result<String, String> {
    let trimmed = address.trim();
    let Some((local, domain)) = trimmed.split_once('@') else {
        return Err("Endereço de e-mail inválido (falta '@').".into());
    };
    if local.is_empty()
        || domain.is_empty()
        || !domain.contains('.')
        || trimmed.contains('\r')
        || trimmed.contains('\n')
        || trimmed.contains(' ')
    {
        return Err("Endereço de e-mail com formato inválido.".into());
    }
    Ok(trimmed.to_string())
}

pub fn validate_imap_uid(uid: &str) -> Result<String, String> {
    let trimmed = uid.trim();
    if trimmed.is_empty() || !trimmed.chars().all(|c| c.is_ascii_digit()) {
        return Err("UID IMAP inválido.".into());
    }
    Ok(trimmed.to_string())
}

fn percent_decode(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let (Some(h), Some(l)) = (
                (bytes[i + 1] as char).to_digit(16),
                (bytes[i + 2] as char).to_digit(16),
            ) {
                out.push(((h << 4) | l) as u8);
                i += 3;
                continue;
            }
        } else if bytes[i] == b'+' {
            out.push(b' ');
            i += 1;
            continue;
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

pub fn parse_email_oauth_callback(
    http_request: &str,
    expected_state: &str,
) -> Result<EmailOAuthCallbackResult, String> {
    let first_line = http_request.lines().next().unwrap_or_default();
    let path_and_query = first_line.split_whitespace().nth(1).unwrap_or_default();
    let query = path_and_query.split_once('?').map(|(_, q)| q).unwrap_or("");

    let mut code: Option<String> = None;
    let mut state: Option<String> = None;
    let mut error: Option<String> = None;

    for pair in query.split('&') {
        if pair.is_empty() {
            continue;
        }
        let (k, v) = pair.split_once('=').unwrap_or((pair, ""));
        let val = percent_decode(v);
        match k {
            "code" => code = Some(val),
            "state" => state = Some(val),
            "error" | "error_description" => {
                if error.is_none() {
                    error = Some(val);
                }
            }
            _ => {}
        }
    }

    if let Some(err) = error {
        return Err(format!("Autorização de e-mail recusada: {err}"));
    }

    let got_state = state.unwrap_or_default();
    if got_state != expected_state {
        return Err("Estado OAuth inválido (falha na verificação CSRF).".into());
    }

    let got_code = code.filter(|c| !c.is_empty()).ok_or_else(|| {
        "Código de autorização OAuth não retornado pelo provedor de e-mail.".to_string()
    })?;

    Ok(EmailOAuthCallbackResult {
        code: got_code,
        state: got_state,
    })
}

/// Classifica heurística simples de prioridade para e-mails recebidos sem flag explícita.
pub fn is_priority_subject(subject: &str) -> bool {
    let lower = subject.to_lowercase();
    [
        "urgente",
        "urgent",
        "vencimento",
        "fatura",
        "boleto",
        "pix",
        "pagamento",
        "confirmação",
        "confirmacao",
        "código de verificação",
        "codigo de verificacao",
        "security",
        "segurança",
        "reunião",
        "reuniao",
        "entrevista",
        "prazo",
        "contrato",
    ]
    .iter()
    .any(|kw| lower.contains(kw))
}

#[tauri::command]
pub fn email_oauth_cancel(cancel_state: State<'_, EmailOAuthCancelState>) {
    cancel_state.0.store(true, Ordering::SeqCst);
}

#[tauri::command]
pub async fn email_oauth_listen(
    cancel_state: State<'_, EmailOAuthCancelState>,
    port: u16,
    expected_state: String,
    timeout_secs: Option<u64>,
) -> Result<EmailOAuthCallbackResult, String> {
    let cancel_flag = Arc::clone(&cancel_state.0);
    cancel_flag.store(false, Ordering::SeqCst);
    let max_wait = Duration::from_secs(timeout_secs.unwrap_or(180).clamp(15, 300));

    tauri::async_runtime::spawn_blocking(move || {
        let listener = TcpListener::bind(("127.0.0.1", port)).map_err(|e| {
            format!("Não foi possível abrir a porta local 127.0.0.1:{port} para login do e-mail ({e}).")
        })?;
        listener
            .set_nonblocking(true)
            .map_err(|e| format!("Erro ao configurar listener OAuth de e-mail: {e}"))?;

        let started = Instant::now();

        loop {
            if cancel_flag.load(Ordering::SeqCst) {
                return Err("Login de e-mail cancelado pelo usuário.".into());
            }
            if started.elapsed() >= max_wait {
                return Err("Tempo limite esgotado aguardando confirmação do e-mail no navegador.".into());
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

                    let parsed = parse_email_oauth_callback(&request, &expected_state);
                    let (status_line, title, body) = match &parsed {
                        Ok(_) => (
                            "HTTP/1.1 200 OK",
                            "E-mail conectado ao Sexta-Feira!",
                            "Autenticação concluída com sucesso. Você já pode fechar esta aba e voltar para o Sexta-Feira.",
                        ),
                        Err(err) => (
                            "HTTP/1.1 400 Bad Request",
                            "Não foi possível concluir a conexão",
                            err.as_str(),
                        ),
                    };

                    let safe_title = escape_html_email(title);
                    let safe_body = escape_html_email(body);
                    let html = format!(
                        r#"<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Sexta-Feira · E-mail</title><style>body{{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#09090D;color:#F4F4F8;font-family:system-ui,-apple-system,sans-serif}}.card{{max-width:420px;padding:28px 30px;border-radius:20px;background:#12121B;border:1px solid rgba(56,189,248,.35);box-shadow:0 20px 50px rgba(0,0,0,.5);text-align:center}}h1{{font-size:18px;margin:0 0 10px;color:#38BDF8}}p{{font-size:14px;line-height:1.5;margin:0;color:#C8C8D8}}</style></head><body><div class="card"><h1>{safe_title}</h1><p>{safe_body}</p></div></body></html>"#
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
                    return Err(format!("Erro ao receber callback de e-mail: {e}"));
                }
            }
        }
    })
    .await
    .map_err(|e| format!("Erro interno no servidor OAuth de e-mail: {e}"))?
}

#[cfg(windows)]
fn run_windows_ps_with_env(script: &str, envs: &[(&str, String)]) -> Result<String, String> {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;

    let mut cmd = std::process::Command::new("powershell");
    cmd.args([
        "-NoProfile",
        "-NonInteractive",
        "-ExecutionPolicy",
        "Bypass",
        "-Command",
        script,
    ])
    .creation_flags(CREATE_NO_WINDOW);

    for (k, v) in envs {
        cmd.env(k, v);
    }

    let output = cmd
        .output()
        .map_err(|e| format!("Falha ao acionar cliente TLS/SMTP do Windows: {e}"))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        let stdout = String::from_utf8_lossy(&output.stdout).trim().to_string();
        let detail = if !stderr.is_empty() { stderr } else { stdout };
        return Err(if detail.is_empty() {
            "Falha na comunicação com o servidor de e-mail.".into()
        } else {
            detail
        });
    }

    Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
}

#[tauri::command]
pub async fn email_imap_fetch(req: ImapFetchRequest) -> Result<Vec<ImapFetchedEmail>, String> {
    let host = validate_mail_host(&req.host)?;
    let port = validate_mail_port(req.port)?;
    let username = req.username.trim().to_string();
    let password = req.password;
    if username.is_empty() || password.is_empty() {
        return Err("Informe seu e-mail e Senha de App para sincronizar via IMAP.".into());
    }
    let limit = req.limit.unwrap_or(20).clamp(1, 50);

    #[cfg(not(windows))]
    {
        let _ = (host, port, username, password, limit);
        return Err("Cliente IMAP nativo TLS está disponível no Windows.".into());
    }

    #[cfg(windows)]
    {
        tauri::async_runtime::spawn_blocking(move || {
            let ps_script = r#"
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$mailHost = $env:SF_IMAP_HOST
$mailPort = [int]$env:SF_IMAP_PORT
$user = $env:SF_IMAP_USER
$pass = $env:SF_IMAP_PASS
$limit = [int]$env:SF_IMAP_LIMIT

function Escape-ImapStr([string]$s) {
  return '"' + ($s -replace '\\', '\\' -replace '"', '\"') + '"'
}

function Decode-MimeHeader([string]$raw) {
  if ([string]::IsNullOrWhiteSpace($raw)) { return '' }
  $unfolded = $raw -replace "\r?\n[ \t]+", ' '
  $decoded = [regex]::Replace($unfolded, '=\?([^?]+)\?([bBqQ])\?([^?]*)\?=', {
    param($m)
    try {
      $charset = $m.Groups[1].Value
      $enc = $m.Groups[2].Value.ToUpperInvariant()
      $payload = $m.Groups[3].Value
      $textEnc = [System.Text.Encoding]::GetEncoding($charset)
      if ($enc -eq 'B') {
        $bytes = [Convert]::FromBase64String($payload)
        return $textEnc.GetString($bytes)
      } else {
        $q = $payload -replace '_', ' '
        $ms = New-Object System.IO.MemoryStream
        for ($i = 0; $i -lt $q.Length; $i++) {
          if ($q[$i] -eq '=' -and $i + 2 -lt $q.Length) {
            $hex = $q.Substring($i + 1, 2)
            $ms.WriteByte([Convert]::ToByte($hex, 16))
            $i += 2
          } else {
            $ms.WriteByte([byte][char]$q[$i])
          }
        }
        return $textEnc.GetString($ms.ToArray())
      }
    } catch {
      return $m.Value
    }
  })
  return $decoded.Trim()
}

$tcp = New-Object System.Net.Sockets.TcpClient
$tcp.ReceiveTimeout = 15000
$tcp.SendTimeout = 15000
$tcp.Connect($mailHost, $mailPort)
$ssl = New-Object System.Net.Security.SslStream($tcp.GetStream(), $false)
$ssl.AuthenticateAsClient($mailHost)
$reader = New-Object System.IO.StreamReader($ssl, [System.Text.Encoding]::UTF8)
$writer = New-Object System.IO.StreamWriter($ssl, [System.Text.Encoding]::ASCII)
$writer.NewLine = "`r`n"
$writer.AutoFlush = $true

function Send-Imap([string]$tag, [string]$cmd) {
  $writer.WriteLine("$tag $cmd")
  $lines = New-Object System.Collections.Generic.List[string]
  while ($true) {
    $line = $reader.ReadLine()
    if ($null -eq $line) { break }
    $lines.Add($line)
    if ($line.StartsWith("$tag OK") -or $line.StartsWith("$tag NO") -or $line.StartsWith("$tag BAD")) {
      break
    }
  }
  return $lines
}

try {
  $null = $reader.ReadLine() # banner
  $loginLines = Send-Imap 'A1' ("LOGIN " + (Escape-ImapStr $user) + " " + (Escape-ImapStr $pass))
  if (-not ($loginLines | Where-Object { $_ -like 'A1 OK*' })) {
    $errLine = ($loginLines | Where-Object { $_ -like 'A1 NO*' -or $_ -like 'A1 BAD*' } | Select-Object -First 1)
    if ($errLine) {
      throw "Autenticação IMAP recusada ($errLine). Verifique o e-mail, se a Senha de App foi digitada corretamente e se o acesso IMAP está ativado."
    }
    throw 'Autenticação IMAP recusada. Verifique seu e-mail e se está usando uma Senha de App válida.'
  }

  $selLines = Send-Imap 'A2' 'SELECT INBOX'
  if (-not ($selLines | Where-Object { $_ -like 'A2 OK*' })) {
    throw 'Não foi possível abrir a caixa de entrada (INBOX).'
  }

  # Usa "* N EXISTS" diretamente do SELECT INBOX (evita UID SEARCH ALL lento/timeout em caixas grandes do Gmail)
  $exists = 0
  foreach ($ln in $selLines) {
    if ($ln -match '^\*\s+(\d+)\s+EXISTS\b') {
      $exists = [int]$Matches[1]
    }
  }

  if ($exists -le 0) {
    Write-Output '[]'
    return
  }

  $startSeq = [Math]::Max(1, $exists - $limit + 1)
  $results = New-Object System.Collections.Generic.List[object]
  $seq = 3
  for ($msgNum = $exists; $msgNum -ge $startSeq; $msgNum--) {
    $tag = "A$seq"
    $seq++
    $fetchLines = Send-Imap $tag "FETCH $msgNum (UID FLAGS BODY.PEEK[HEADER.FIELDS (FROM SUBJECT DATE)])"
    $joined = ($fetchLines -join "`n")
    $uid = [string]$msgNum
    if ($joined -match 'UID\s+(\d+)') {
      $uid = $Matches[1]
    }
    $isRead = $joined -match '\\Seen'
    $isFlagged = $joined -match '\\Flagged'

    $fromRaw = ''
    $subjectRaw = ''
    $dateRaw = ''
    $currentHeader = ''
    foreach ($ln in $fetchLines) {
      if ($ln -match '^(?i)From:\s*(.*)$') { $currentHeader = 'from'; $fromRaw = $Matches[1] }
      elseif ($ln -match '^(?i)Subject:\s*(.*)$') { $currentHeader = 'subject'; $subjectRaw = $Matches[1] }
      elseif ($ln -match '^(?i)Date:\s*(.*)$') { $currentHeader = 'date'; $dateRaw = $Matches[1] }
      elseif ($ln -match '^\s+' -and $currentHeader -ne '') {
        if ($currentHeader -eq 'from') { $fromRaw += ' ' + $ln.Trim() }
        elseif ($currentHeader -eq 'subject') { $subjectRaw += ' ' + $ln.Trim() }
        elseif ($currentHeader -eq 'date') { $dateRaw += ' ' + $ln.Trim() }
      } elseif ($ln -eq ')' -or $ln.StartsWith($tag)) {
        $currentHeader = ''
      }
    }

    $fromDecoded = Decode-MimeHeader $fromRaw
    $senderName = $fromDecoded
    $senderEmail = $fromDecoded
    if ($fromDecoded -match '^(.*)<([^>]+)>$') {
      $senderName = ($Matches[1].Trim() -replace '^"|"$', '').Trim()
      $senderEmail = $Matches[2].Trim()
      if ([string]::IsNullOrWhiteSpace($senderName)) { $senderName = $senderEmail }
    }

    $subjectDecoded = Decode-MimeHeader $subjectRaw
    if ([string]::IsNullOrWhiteSpace($subjectDecoded)) { $subjectDecoded = '(Sem assunto)' }

    $isoDate = (Get-Date).ToUniversalTime().ToString('o')
    if (-not [string]::IsNullOrWhiteSpace($dateRaw)) {
      try {
        $cleanDate = ($dateRaw -replace '\([^)]*\)', '').Trim()
        $parsedDt = [DateTimeOffset]::Parse($cleanDate, [System.Globalization.CultureInfo]::InvariantCulture)
        $isoDate = $parsedDt.ToUniversalTime().ToString('o')
      } catch {}
    }

    $results.Add([PSCustomObject]@{
      remoteId = [string]$uid
      senderName = $senderName
      senderEmail = $senderEmail
      subject = $subjectDecoded
      snippet = "Recebido de $senderName"
      receivedAt = $isoDate
      isRead = [bool]$isRead
      isImportant = [bool]$isFlagged
    })
  }

  $null = Send-Imap "A$seq" 'LOGOUT'
  $json = ConvertTo-Json -InputObject @($results) -Depth 4 -Compress
  Write-Output $json
} finally {
  $ssl.Dispose()
  $tcp.Close()
}
"#;

            let raw_json = run_windows_ps_with_env(
                ps_script,
                &[
                    ("SF_IMAP_HOST", host),
                    ("SF_IMAP_PORT", port.to_string()),
                    ("SF_IMAP_USER", username),
                    ("SF_IMAP_PASS", password),
                    ("SF_IMAP_LIMIT", limit.to_string()),
                ],
            )?;

            let mut parsed: Vec<ImapFetchedEmail> = if raw_json.is_empty() {
                Vec::new()
            } else {
                serde_json::from_str(&raw_json)
                    .map_err(|e| format!("Falha ao interpretar mensagens IMAP: {e}"))?
            };

            for item in &mut parsed {
                if !item.is_important && is_priority_subject(&item.subject) {
                    item.is_important = true;
                }
            }

            Ok(parsed)
        })
        .await
        .map_err(|e| format!("Erro interno na sincronização IMAP: {e}"))?
    }
}

#[tauri::command]
pub async fn email_imap_mark_read(req: ImapMarkReadRequest) -> Result<bool, String> {
    let host = validate_mail_host(&req.host)?;
    let port = validate_mail_port(req.port)?;
    let uid = validate_imap_uid(&req.uid)?;
    let username = req.username.trim().to_string();
    let password = req.password;
    let read = req.read;
    if username.is_empty() || password.is_empty() {
        return Err("Credenciais IMAP ausentes.".into());
    }

    #[cfg(not(windows))]
    {
        let _ = (host, port, uid, username, password, read);
        return Err("Cliente IMAP nativo TLS está disponível no Windows.".into());
    }

    #[cfg(windows)]
    {
        tauri::async_runtime::spawn_blocking(move || {
            let ps_script = r#"
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$mailHost = $env:SF_IMAP_HOST
$mailPort = [int]$env:SF_IMAP_PORT
$user = $env:SF_IMAP_USER
$pass = $env:SF_IMAP_PASS
$uid = $env:SF_IMAP_UID
$op = if ($env:SF_IMAP_READ -eq '1') { '+FLAGS.SILENT (\Seen)' } else { '-FLAGS.SILENT (\Seen)' }

function Escape-ImapStr([string]$s) {
  return '"' + ($s -replace '\\', '\\' -replace '"', '\"') + '"'
}

$tcp = New-Object System.Net.Sockets.TcpClient
$tcp.ReceiveTimeout = 12000
$tcp.SendTimeout = 12000
$tcp.Connect($mailHost, $mailPort)
$ssl = New-Object System.Net.Security.SslStream($tcp.GetStream(), $false)
$ssl.AuthenticateAsClient($mailHost)
$reader = New-Object System.IO.StreamReader($ssl, [System.Text.Encoding]::UTF8)
$writer = New-Object System.IO.StreamWriter($ssl, [System.Text.Encoding]::ASCII)
$writer.NewLine = "`r`n"
$writer.AutoFlush = $true

function Send-Imap([string]$tag, [string]$cmd) {
  $writer.WriteLine("$tag $cmd")
  $lines = New-Object System.Collections.Generic.List[string]
  while ($true) {
    $line = $reader.ReadLine()
    if ($null -eq $line) { break }
    $lines.Add($line)
    if ($line.StartsWith("$tag OK") -or $line.StartsWith("$tag NO") -or $line.StartsWith("$tag BAD")) {
      break
    }
  }
  return $lines
}

try {
  $null = $reader.ReadLine()
  $login = Send-Imap 'A1' ("LOGIN " + (Escape-ImapStr $user) + " " + (Escape-ImapStr $pass))
  if (-not ($login | Where-Object { $_ -like 'A1 OK*' })) { throw 'Login IMAP recusado.' }
  $null = Send-Imap 'A2' 'SELECT INBOX'
  $store = Send-Imap 'A3' "UID STORE $uid $op"
  if (-not ($store | Where-Object { $_ -like 'A3 OK*' })) { throw 'Não foi possível atualizar o status de leitura no servidor IMAP.' }
  $null = Send-Imap 'A4' 'LOGOUT'
  Write-Output 'OK'
} finally {
  $ssl.Dispose()
  $tcp.Close()
}
"#;

            let _ = run_windows_ps_with_env(
                ps_script,
                &[
                    ("SF_IMAP_HOST", host),
                    ("SF_IMAP_PORT", port.to_string()),
                    ("SF_IMAP_USER", username),
                    ("SF_IMAP_PASS", password),
                    ("SF_IMAP_UID", uid),
                    ("SF_IMAP_READ", if read { "1" } else { "0" }.to_string()),
                ],
            )?;
            Ok(true)
        })
        .await
        .map_err(|e| format!("Erro interno ao atualizar status IMAP: {e}"))?
    }
}

#[tauri::command]
pub async fn email_smtp_send(req: SmtpSendRequest) -> Result<SmtpSendResult, String> {
    let host = validate_mail_host(&req.host)?;
    let port = validate_mail_port(req.port)?;
    let username = validate_email_address(&req.username)?;
    let to = validate_email_address(&req.to)?;
    let subject = req
        .subject
        .replace(['\r', '\n', '\0'], " ")
        .trim()
        .to_string();
    let body = req.body.trim().to_string();
    if req.password.is_empty() {
        return Err("Senha de App SMTP não informada.".into());
    }
    if subject.is_empty() || body.is_empty() {
        return Err("Informe assunto e mensagem antes de enviar o e-mail.".into());
    }
    let from_name = req
        .from_name
        .unwrap_or_default()
        .replace(['\r', '\n', '\0'], " ")
        .trim()
        .to_string();
    let password = req.password;

    #[cfg(not(windows))]
    {
        let _ = (host, port, username, to, subject, body, from_name, password);
        return Err("Envio SMTP nativo está disponível no Windows.".into());
    }

    #[cfg(windows)]
    {
        tauri::async_runtime::spawn_blocking(move || {
            let ps_script = r#"
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$smtp = New-Object System.Net.Mail.SmtpClient($env:SF_SMTP_HOST, [int]$env:SF_SMTP_PORT)
$smtp.EnableSsl = $true
$smtp.Timeout = 20000
$smtp.DeliveryMethod = [System.Net.Mail.SmtpDeliveryMethod]::Network
$smtp.UseDefaultCredentials = $false
$smtp.Credentials = New-Object System.Net.NetworkCredential($env:SF_SMTP_USER, $env:SF_SMTP_PASS)

$mail = New-Object System.Net.Mail.MailMessage
if (-not [string]::IsNullOrWhiteSpace($env:SF_SMTP_FROM_NAME)) {
  $mail.From = New-Object System.Net.Mail.MailAddress($env:SF_SMTP_USER, $env:SF_SMTP_FROM_NAME)
} else {
  $mail.From = New-Object System.Net.Mail.MailAddress($env:SF_SMTP_USER)
}
$mail.To.Add($env:SF_SMTP_TO)
$mail.Subject = $env:SF_SMTP_SUBJECT
$mail.SubjectEncoding = [System.Text.Encoding]::UTF8
$mail.Body = $env:SF_SMTP_BODY
$mail.BodyEncoding = [System.Text.Encoding]::UTF8
$mail.IsBodyHtml = $false

try {
  $smtp.Send($mail)
  Write-Output 'SENT'
} finally {
  $mail.Dispose()
  $smtp.Dispose()
}
"#;

            let _ = run_windows_ps_with_env(
                ps_script,
                &[
                    ("SF_SMTP_HOST", host),
                    ("SF_SMTP_PORT", port.to_string()),
                    ("SF_SMTP_USER", username),
                    ("SF_SMTP_PASS", password),
                    ("SF_SMTP_FROM_NAME", from_name),
                    ("SF_SMTP_TO", to.clone()),
                    ("SF_SMTP_SUBJECT", subject),
                    ("SF_SMTP_BODY", body),
                ],
            )?;

            Ok(SmtpSendResult {
                sent: true,
                message: format!("E-mail enviado para {to}."),
            })
        })
        .await
        .map_err(|e| format!("Erro interno no envio SMTP: {e}"))?
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_mail_hosts_and_addresses() {
        assert!(validate_mail_host("imap.gmail.com").is_ok());
        assert!(validate_mail_host("outlook.office365.com").is_ok());
        assert!(validate_mail_host("bad host; whoami").is_err());
        assert!(validate_mail_host("localhost").is_err());
        assert!(validate_mail_host("127.0.0.1").is_err());
        assert!(validate_mail_host("169.254.169.254").is_err());
        assert!(validate_mail_host("192.168.1.1").is_err());
        assert!(validate_mail_host("metadata.google.internal").is_err());
        assert_eq!(
            escape_html_email("<img src=x onerror=alert(1)>"),
            "&lt;img src=x onerror=alert(1)&gt;"
        );

        assert!(validate_email_address("lucas@gmail.com").is_ok());
        assert!(validate_email_address("invalido").is_err());
        assert!(validate_email_address("bad@addr\r\nBcc:evil@x.com").is_err());
        assert!(validate_imap_uid("12345").is_ok());
        assert!(validate_imap_uid("123; DROP").is_err());
    }

    #[test]
    fn parses_email_oauth_callbacks_with_csrf_check() {
        let req = "GET /callback?code=4%2Fabc_123&state=st_ok HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n";
        let res = parse_email_oauth_callback(req, "st_ok").unwrap();
        assert_eq!(res.code, "4/abc_123");
        assert_eq!(res.state, "st_ok");

        assert!(parse_email_oauth_callback(req, "other_state").is_err());

        let denied = "GET /callback?error=access_denied&state=st_ok HTTP/1.1\r\n";
        assert!(parse_email_oauth_callback(denied, "st_ok").is_err());
    }

    #[test]
    fn detects_priority_email_subjects() {
        assert!(is_priority_subject("Sua fatura vence amanhã"));
        assert!(is_priority_subject("Código de verificação da conta"));
        assert!(is_priority_subject("Reunião de alinhamento às 15h"));
        assert!(!is_priority_subject("Newsletter semanal de tecnologia"));
    }
}

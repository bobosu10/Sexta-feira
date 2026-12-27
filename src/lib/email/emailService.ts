import {
  broadcastEmailChanged,
  fetchImapEmailsNative,
  listenEmailOAuthCallback,
  markImapEmailReadNative,
  openExternalUrl,
  sendSmtpEmailNative,
} from "@/lib/tauriBridge";
import {
  deleteEmailAccount,
  listEmailAccounts,
  listEmailMessages,
  loadEmailSecrets,
  saveEmailAccount,
  saveEmailSecrets,
  updateEmailMessageFlags,
  upsertEmailMessages,
  type EmailAccount,
  type EmailAuthMode,
  type EmailMessage,
  type EmailProviderId,
  type EmailSecretBundle,
} from "./emailDb";

export const EMAIL_OAUTH_PORT = 43823;
export const EMAIL_OAUTH_REDIRECT_URI = `http://127.0.0.1:${EMAIL_OAUTH_PORT}/callback`;

export interface EmailProviderPreset {
  id: EmailProviderId;
  label: string;
  description: string;
  supportsOAuth: boolean;
  imapHost: string;
  imapPort: number;
  smtpHost: string;
  smtpPort: number;
  appPasswordUrl: string;
  appPasswordHint: string;
  accentHex: string;
}

export const EMAIL_PROVIDER_PRESETS: Record<EmailProviderId, EmailProviderPreset> = {
  gmail: {
    id: "gmail",
    label: "Gmail",
    description: "OAuth 2.0 Google ou Senha de App IMAP/SMTP",
    supportsOAuth: true,
    imapHost: "imap.gmail.com",
    imapPort: 993,
    smtpHost: "smtp.gmail.com",
    smtpPort: 587,
    appPasswordUrl: "https://myaccount.google.com/apppasswords",
    appPasswordHint: "Ative a verificação em 2 etapas na Conta Google e gere uma Senha de App de 16 letras.",
    accentHex: "#EA4335",
  },
  outlook: {
    id: "outlook",
    label: "Outlook / Hotmail",
    description: "Microsoft 365 OAuth 2.0 ou IMAP/SMTP",
    supportsOAuth: true,
    imapHost: "outlook.office365.com",
    imapPort: 993,
    smtpHost: "smtp.office365.com",
    smtpPort: 587,
    appPasswordUrl: "https://account.live.com/proofs/manage/additional",
    appPasswordHint: "Use OAuth 2.0 Microsoft ou gere uma Senha de App em Segurança da Conta Microsoft.",
    accentHex: "#0078D4",
  },
  icloud: {
    id: "icloud",
    label: "iCloud Mail",
    description: "IMAP/SMTP nativo com Senha Específica de App Apple",
    supportsOAuth: false,
    imapHost: "imap.mail.me.com",
    imapPort: 993,
    smtpHost: "smtp.mail.me.com",
    smtpPort: 587,
    appPasswordUrl: "https://account.apple.com/account/manage",
    appPasswordHint: "Em account.apple.com → Início de Sessão e Segurança → Senhas Específicas de Apps.",
    accentHex: "#38BDF8",
  },
  yahoo: {
    id: "yahoo",
    label: "Yahoo Mail",
    description: "IMAP/SMTP com Senha de App Yahoo",
    supportsOAuth: false,
    imapHost: "imap.mail.yahoo.com",
    imapPort: 993,
    smtpHost: "smtp.mail.yahoo.com",
    smtpPort: 587,
    appPasswordUrl: "https://login.yahoo.com/myaccount/security/",
    appPasswordHint: "Em Segurança da Conta Yahoo, gere uma Senha de App para cliente desktop.",
    accentHex: "#7C3AED",
  },
  imap: {
    id: "imap",
    label: "IMAP / SMTP Próprio",
    description: "Qualquer domínio corporativo, Proton Bridge, Zoho ou Hostinger",
    supportsOAuth: false,
    imapHost: "",
    imapPort: 993,
    smtpHost: "",
    smtpPort: 587,
    appPasswordUrl: "",
    appPasswordHint: "Informe o host IMAP (TLS porta 993), SMTP (STARTTLS porta 587) e sua senha de app.",
    accentHex: "#A78BFA",
  },
};

const PRIORITY_KEYWORDS = [
  "urgente",
  "urgent",
  "vencimento",
  "fatura",
  "boleto",
  "pix",
  "pagamento",
  "confirmacao",
  "codigo de verificacao",
  "seguranca",
  "security",
  "reuniao",
  "entrevista",
  "prazo",
  "contrato",
];

function stripAccents(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function classifyEmailPriority(subject: string, snippet = ""): boolean {
  const text = stripAccents(`${subject} ${snippet}`).toLowerCase();
  return PRIORITY_KEYWORDS.some((kw) => text.includes(kw));
}

export function parseSenderHeader(raw: string): { name: string; email: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { name: "Desconhecido", email: "" };
  const match = trimmed.match(/^(.*)<([^>]+)>$/);
  if (match) {
    const name = match[1].trim().replace(/^["']|["']$/g, "").trim();
    const email = match[2].trim();
    return { name: name || email, email };
  }
  return { name: trimmed, email: trimmed.includes("@") ? trimmed : "" };
}

export function isValidEmailAddress(email: string): boolean {
  const clean = email.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean);
}

export function formatEmailRelativeTime(iso: string, now = new Date()): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "";
  const diffMs = now.getTime() - parsed.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "agora";
  if (diffMin < 60) return `${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h`;
  return parsed.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function randomBase64Url(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteLength; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytesToBase64Url(bytes);
}

async function computeS256Challenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return bytesToBase64Url(new Uint8Array(digest));
}

function encodeRawMimeBase64Url(to: string, subject: string, body: string): string {
  const encodedSubject = `=?UTF-8?B?${btoa(unescape(encodeURIComponent(subject)))}?=`;
  const raw = [
    `To: ${to}`,
    `Subject: ${encodedSubject}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "",
    body,
  ].join("\r\n");
  const utf8Bytes = new TextEncoder().encode(raw);
  return bytesToBase64Url(utf8Bytes);
}

/**
 * Conecta uma conta Gmail ou Outlook via OAuth 2.0 PKCE usando callback local efêmero no Rust.
 */
export async function connectEmailOAuthPkce(params: {
  provider: "gmail" | "outlook";
  clientId: string;
  clientSecret?: string;
}): Promise<{ account: EmailAccount; syncedCount: number }> {
  const clientId = params.clientId.trim();
  if (!clientId) {
    throw new Error(
      params.provider === "gmail"
        ? "Informe o Client ID OAuth (Desktop) do Google Cloud para conectar via OAuth."
        : "Informe o Application (client) ID do Microsoft Entra para conectar via OAuth."
    );
  }

  const verifier = randomBase64Url(48);
  const challenge = await computeS256Challenge(verifier);
  const state = randomBase64Url(24);

  const authUrl =
    params.provider === "gmail"
      ? `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
          client_id: clientId,
          redirect_uri: EMAIL_OAUTH_REDIRECT_URI,
          response_type: "code",
          scope:
            "https://www.googleapis.com/auth/gmail.modify https://www.googleapis.com/auth/gmail.send email profile",
          code_challenge: challenge,
          code_challenge_method: "S256",
          access_type: "offline",
          prompt: "consent",
          state,
        }).toString()}`
      : `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?${new URLSearchParams({
          client_id: clientId,
          redirect_uri: EMAIL_OAUTH_REDIRECT_URI,
          response_type: "code",
          scope: "offline_access Mail.ReadWrite Mail.Send User.Read",
          code_challenge: challenge,
          code_challenge_method: "S256",
          state,
        }).toString()}`;

  const callbackPromise = listenEmailOAuthCallback(EMAIL_OAUTH_PORT, state, 180);
  await openExternalUrl(authUrl);
  const callback = await callbackPromise;

  const tokenUrl =
    params.provider === "gmail"
      ? "https://oauth2.googleapis.com/token"
      : "https://login.microsoftonline.com/common/oauth2/v2.0/token";

  const tokenBody = new URLSearchParams({
    client_id: clientId,
    grant_type: "authorization_code",
    code: callback.code,
    redirect_uri: EMAIL_OAUTH_REDIRECT_URI,
    code_verifier: verifier,
  });
  if (params.clientSecret?.trim()) {
    tokenBody.set("client_secret", params.clientSecret.trim());
  }

  const tokenRes = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: tokenBody.toString(),
  });
  if (!tokenRes.ok) {
    const errText = await tokenRes.text().catch(() => "");
    throw new Error(`Falha ao trocar token OAuth (${tokenRes.status}): ${errText.slice(0, 180)}`);
  }

  const tokenJson = (await tokenRes.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
  };

  let emailAddress = "";
  let displayName = params.provider === "gmail" ? "Gmail" : "Outlook";

  if (params.provider === "gmail") {
    const profileRes = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/profile", {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    if (profileRes.ok) {
      const profile = (await profileRes.json()) as { emailAddress?: string };
      emailAddress = profile.emailAddress ?? "";
      displayName = emailAddress.split("@")[0] || "Gmail";
    }
  } else {
    const meRes = await fetch("https://graph.microsoft.com/v1.0/me", {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    if (meRes.ok) {
      const me = (await meRes.json()) as {
        mail?: string;
        userPrincipalName?: string;
        displayName?: string;
      };
      emailAddress = me.mail || me.userPrincipalName || "";
      displayName = me.displayName || emailAddress.split("@")[0] || "Outlook";
    }
  }

  if (!emailAddress) {
    emailAddress = `conta@${params.provider}.com`;
  }

  const preset = EMAIL_PROVIDER_PRESETS[params.provider];
  const accountId = `email_${params.provider}_${emailAddress.toLowerCase().replace(/[^a-z0-9]/g, "_")}`;
  const account: EmailAccount = {
    id: accountId,
    provider: params.provider,
    authMode: "oauth",
    emailAddress,
    displayName,
    imapHost: preset.imapHost,
    imapPort: preset.imapPort,
    smtpHost: preset.smtpHost,
    smtpPort: preset.smtpPort,
    clientId,
    lastSyncAt: null,
    createdAt: new Date().toISOString(),
  };

  await saveEmailAccount(account);
  await saveEmailSecrets(account.id, {
    accessToken: tokenJson.access_token,
    refreshToken: tokenJson.refresh_token,
    expiresAt: Date.now() + Math.max(300, Number(tokenJson.expires_in ?? 3600)) * 1000,
    clientSecret: params.clientSecret?.trim() || undefined,
  });

  const messages = await syncEmailAccount(account);
  await broadcastEmailChanged();
  return { account, syncedCount: messages.length };
}

/**
 * Conecta qualquer provedor (Gmail, Outlook, iCloud, Yahoo, domínio próprio) via IMAP/SMTP com Senha de App.
 */
export async function connectEmailImap(params: {
  provider: EmailProviderId;
  emailAddress: string;
  displayName?: string;
  appPassword: string;
  imapHost?: string;
  imapPort?: number;
  smtpHost?: string;
  smtpPort?: number;
}): Promise<{ account: EmailAccount; syncedCount: number }> {
  const emailAddress = params.emailAddress.trim();
  if (!isValidEmailAddress(emailAddress)) {
    throw new Error("Informe um endereço de e-mail válido.");
  }
  // Remove espaços inseridos pelo Google/Yahoo/iCloud ao copiar Senhas de App (ex.: "abcd efgh ijkl mnop")
  const rawPassword = params.appPassword.trim();
  const appPassword =
    params.provider === "gmail" || params.provider === "yahoo" || params.provider === "icloud"
      ? rawPassword.replace(/\s+/g, "")
      : rawPassword;
  if (!appPassword) {
    throw new Error("Informe a Senha de App da sua conta de e-mail.");
  }

  const preset = EMAIL_PROVIDER_PRESETS[params.provider];
  const imapHost = (params.imapHost?.trim() || preset.imapHost).trim();
  const smtpHost = (params.smtpHost?.trim() || preset.smtpHost).trim();
  const imapPort = Number(params.imapPort || preset.imapPort || 993);
  const smtpPort = Number(params.smtpPort || preset.smtpPort || 587);

  if (!imapHost || !smtpHost) {
    throw new Error("Informe os servidores IMAP e SMTP do seu provedor.");
  }

  // Testa imediatamente a conexão IMAP real antes de salvar a conta
  const fetched = await fetchImapEmailsNative({
    host: imapHost,
    port: imapPort,
    username: emailAddress,
    password: appPassword,
    limit: 25,
  });

  const accountId = `email_${params.provider}_${emailAddress.toLowerCase().replace(/[^a-z0-9]/g, "_")}`;
  const nowIso = new Date().toISOString();
  const account: EmailAccount = {
    id: accountId,
    provider: params.provider,
    authMode: "imap",
    emailAddress,
    displayName: params.displayName?.trim() || emailAddress.split("@")[0] || emailAddress,
    imapHost,
    imapPort,
    smtpHost,
    smtpPort,
    clientId: "",
    lastSyncAt: nowIso,
    createdAt: nowIso,
  };

  await saveEmailAccount(account);
  await saveEmailSecrets(account.id, { appPassword });

  const normalized: EmailMessage[] = fetched.map((item) => ({
    id: `${account.id}_${item.remoteId}`,
    accountId: account.id,
    remoteId: item.remoteId,
    senderName: item.senderName,
    senderEmail: item.senderEmail,
    subject: item.subject,
    snippet: item.snippet,
    bodyText: item.snippet,
    receivedAt: item.receivedAt,
    isRead: item.isRead,
    isImportant: item.isImportant || classifyEmailPriority(item.subject, item.snippet),
    folder: "INBOX",
  }));

  await upsertEmailMessages(normalized);
  await broadcastEmailChanged();
  return { account, syncedCount: normalized.length };
}

async function ensureFreshOAuthToken(
  account: EmailAccount,
  secrets: EmailSecretBundle
): Promise<string> {
  if (secrets.accessToken && secrets.expiresAt && secrets.expiresAt > Date.now() + 60_000) {
    return secrets.accessToken;
  }

  if (!secrets.refreshToken || !account.clientId) {
    if (secrets.accessToken) return secrets.accessToken;
    throw new Error("Sessão OAuth expirada. Reconecte sua conta de e-mail.");
  }

  const tokenUrl =
    account.provider === "gmail"
      ? "https://oauth2.googleapis.com/token"
      : "https://login.microsoftonline.com/common/oauth2/v2.0/token";

  const body = new URLSearchParams({
    client_id: account.clientId,
    grant_type: "refresh_token",
    refresh_token: secrets.refreshToken,
  });
  if (secrets.clientSecret) {
    body.set("client_secret", secrets.clientSecret);
  }

  const res = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  if (!res.ok) {
    throw new Error("Não foi possível renovar o token OAuth. Reconecte a conta.");
  }

  const json = (await res.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
  };
  const updated: EmailSecretBundle = {
    ...secrets,
    accessToken: json.access_token,
    refreshToken: json.refresh_token || secrets.refreshToken,
    expiresAt: Date.now() + Math.max(300, Number(json.expires_in ?? 3600)) * 1000,
  };
  await saveEmailSecrets(account.id, updated);
  return json.access_token;
}

async function syncGmailOAuth(account: EmailAccount, token: string, limit = 25): Promise<EmailMessage[]> {
  const listRes = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${limit}&labelIds=INBOX`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!listRes.ok) {
    throw new Error(`Erro ao listar mensagens do Gmail (${listRes.status}).`);
  }
  const listJson = (await listRes.json()) as { messages?: Array<{ id: string }> };
  const ids = (listJson.messages ?? []).slice(0, limit).map((m) => m.id);

  const detailed = await Promise.all(
    ids.map(async (msgId): Promise<EmailMessage | null> => {
      const msgRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(msgId)}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!msgRes.ok) return null;
      const data = (await msgRes.json()) as {
        id: string;
        snippet?: string;
        internalDate?: string;
        labelIds?: string[];
        payload?: { headers?: Array<{ name: string; value: string }> };
      };
      const headers = data.payload?.headers ?? [];
      const getHeader = (name: string) =>
        headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ?? "";

      const sender = parseSenderHeader(getHeader("From"));
      const subject = getHeader("Subject").trim() || "(Sem assunto)";
      const snippet = (data.snippet ?? "").trim();
      const labels = data.labelIds ?? [];
      const isRead = !labels.includes("UNREAD");
      const isImportant =
        labels.includes("IMPORTANT") ||
        labels.includes("STARRED") ||
        classifyEmailPriority(subject, snippet);
      const receivedAt = data.internalDate
        ? new Date(Number(data.internalDate)).toISOString()
        : new Date().toISOString();

      return {
        id: `${account.id}_${data.id}`,
        accountId: account.id,
        remoteId: data.id,
        senderName: sender.name,
        senderEmail: sender.email,
        subject,
        snippet,
        bodyText: snippet,
        receivedAt,
        isRead,
        isImportant,
        folder: "INBOX",
      };
    })
  );

  return detailed.filter((item): item is EmailMessage => item !== null);
}

async function syncOutlookOAuth(
  account: EmailAccount,
  token: string,
  limit = 25
): Promise<EmailMessage[]> {
  const res = await fetch(
    `https://graph.microsoft.com/v1.0/me/mailFolders/inbox/messages?$top=${limit}&$select=id,subject,bodyPreview,from,receivedDateTime,isRead,importance`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) {
    throw new Error(`Erro ao listar mensagens do Outlook (${res.status}).`);
  }
  const json = (await res.json()) as {
    value?: Array<{
      id: string;
      subject?: string;
      bodyPreview?: string;
      from?: { emailAddress?: { name?: string; address?: string } };
      receivedDateTime?: string;
      isRead?: boolean;
      importance?: string;
    }>;
  };

  return (json.value ?? []).map((item) => {
    const senderName =
      item.from?.emailAddress?.name?.trim() ||
      item.from?.emailAddress?.address?.trim() ||
      "Desconhecido";
    const senderEmail = item.from?.emailAddress?.address?.trim() || "";
    const subject = item.subject?.trim() || "(Sem assunto)";
    const snippet = (item.bodyPreview ?? "").trim();
    return {
      id: `${account.id}_${item.id}`,
      accountId: account.id,
      remoteId: item.id,
      senderName,
      senderEmail,
      subject,
      snippet,
      bodyText: snippet,
      receivedAt: item.receivedDateTime || new Date().toISOString(),
      isRead: Boolean(item.isRead),
      isImportant:
        item.importance?.toLowerCase() === "high" || classifyEmailPriority(subject, snippet),
      folder: "INBOX",
    };
  });
}

export async function syncEmailAccount(account: EmailAccount, limit = 25): Promise<EmailMessage[]> {
  const secrets = await loadEmailSecrets(account.id);
  let messages: EmailMessage[] = [];

  if (account.authMode === "oauth") {
    const token = await ensureFreshOAuthToken(account, secrets);
    messages =
      account.provider === "gmail"
        ? await syncGmailOAuth(account, token, limit)
        : await syncOutlookOAuth(account, token, limit);
  } else {
    if (!secrets.appPassword) {
      throw new Error("Senha de App não encontrada para esta conta. Reconecte a conta.");
    }
    const fetched = await fetchImapEmailsNative({
      host: account.imapHost,
      port: account.imapPort,
      username: account.emailAddress,
      password: secrets.appPassword,
      limit,
    });
    messages = fetched.map((item) => ({
      id: `${account.id}_${item.remoteId}`,
      accountId: account.id,
      remoteId: item.remoteId,
      senderName: item.senderName,
      senderEmail: item.senderEmail,
      subject: item.subject,
      snippet: item.snippet,
      bodyText: item.snippet,
      receivedAt: item.receivedAt,
      isRead: item.isRead,
      isImportant: item.isImportant || classifyEmailPriority(item.subject, item.snippet),
      folder: "INBOX",
    }));
  }

  await upsertEmailMessages(messages);
  await saveEmailAccount({ ...account, lastSyncAt: new Date().toISOString() });
  await broadcastEmailChanged();
  return await listEmailMessages(account.id, 80);
}

export async function setEmailMessageReadState(
  account: EmailAccount | null,
  message: EmailMessage,
  isRead: boolean
): Promise<void> {
  // Atualiza primeiro no SQLite local (offline-first imediato)
  await updateEmailMessageFlags(message.id, { isRead });

  if (account) {
    try {
      const secrets = await loadEmailSecrets(account.id);
      if (account.authMode === "oauth") {
        const token = await ensureFreshOAuthToken(account, secrets);
        if (account.provider === "gmail") {
          await fetch(
            `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(message.remoteId)}/modify`,
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify(
                isRead ? { removeLabelIds: ["UNREAD"] } : { addLabelIds: ["UNREAD"] }
              ),
            }
          );
        } else {
          await fetch(
            `https://graph.microsoft.com/v1.0/me/messages/${encodeURIComponent(message.remoteId)}`,
            {
              method: "PATCH",
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ isRead }),
            }
          );
        }
      } else if (secrets.appPassword && /^\d+$/.test(message.remoteId)) {
        await markImapEmailReadNative({
          host: account.imapHost,
          port: account.imapPort,
          username: account.emailAddress,
          password: secrets.appPassword,
          uid: message.remoteId,
          read: isRead,
        });
      }
    } catch {
      // Estado local já atualizado mesmo offline
    }
  }

  await broadcastEmailChanged();
}

export async function toggleEmailMessageImportant(
  message: EmailMessage,
  isImportant: boolean
): Promise<void> {
  await updateEmailMessageFlags(message.id, { isImportant });
  await broadcastEmailChanged();
}

export async function sendEmailFromAccount(params: {
  account?: EmailAccount | null;
  to: string;
  subject: string;
  body: string;
}): Promise<{ ok: boolean; message: string }> {
  const to = params.to.trim();
  const subject = params.subject.trim();
  const body = params.body.trim();

  if (!isValidEmailAddress(to)) {
    throw new Error("Endereço de destinatário inválido.");
  }
  if (!subject) {
    throw new Error("Informe o assunto do e-mail.");
  }
  if (!body) {
    throw new Error("Informe o conteúdo da mensagem.");
  }

  let account = params.account ?? null;
  if (!account) {
    const accounts = await listEmailAccounts();
    account = accounts[0] ?? null;
  }
  if (!account) {
    throw new Error(
      "Nenhuma conta de e-mail conectada. Conecte Gmail, Outlook ou IMAP na aba E-mail do Hub."
    );
  }

  const secrets = await loadEmailSecrets(account.id);

  if (account.authMode === "oauth") {
    const token = await ensureFreshOAuthToken(account, secrets);
    if (account.provider === "gmail") {
      const raw = encodeRawMimeBase64Url(to, subject, body);
      const res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ raw }),
      });
      if (!res.ok) {
        throw new Error(`Gmail recusou o envio (${res.status}).`);
      }
    } else {
      const res = await fetch("https://graph.microsoft.com/v1.0/me/sendMail", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: {
            subject,
            body: { contentType: "Text", content: body },
            toRecipients: [{ emailAddress: { address: to } }],
          },
          saveToSentItems: true,
        }),
      });
      if (!res.ok) {
        throw new Error(`Outlook recusou o envio (${res.status}).`);
      }
    }
    return { ok: true, message: `E-mail enviado para ${to} via ${account.emailAddress}.` };
  }

  if (!secrets.appPassword) {
    throw new Error("Senha de App não encontrada para envio SMTP.");
  }

  const result = await sendSmtpEmailNative({
    host: account.smtpHost,
    port: account.smtpPort,
    username: account.emailAddress,
    password: secrets.appPassword,
    fromName: account.displayName,
    to,
    subject,
    body,
  });
  return { ok: result.sent, message: result.message };
}

export async function disconnectEmailAccount(accountId: string): Promise<void> {
  await deleteEmailAccount(accountId);
  await broadcastEmailChanged();
}

export async function getEmailInboxSummary(): Promise<{
  connected: boolean;
  accountEmail: string | null;
  totalCount: number;
  unreadCount: number;
  importantUnreadCount: number;
  prioritySubjects: string[];
  recentUnread: EmailMessage[];
}> {
  const accounts = await listEmailAccounts();
  const primary = accounts[0] ?? null;
  if (!primary) {
    return {
      connected: false,
      accountEmail: null,
      totalCount: 0,
      unreadCount: 0,
      importantUnreadCount: 0,
      prioritySubjects: [],
      recentUnread: [],
    };
  }

  const messages = await listEmailMessages(primary.id, 80);
  const unread = messages.filter((m) => !m.isRead);
  const importantUnread = unread.filter((m) => m.isImportant);
  const prioritySource = importantUnread.length > 0 ? importantUnread : unread;

  return {
    connected: true,
    accountEmail: primary.emailAddress,
    totalCount: messages.length,
    unreadCount: unread.length,
    importantUnreadCount: importantUnread.length,
    prioritySubjects: prioritySource.slice(0, 3).map((m) => `${m.senderName}: ${m.subject}`),
    recentUnread: unread.slice(0, 5),
  };
}

export async function searchCachedEmails(query: string, limit = 8): Promise<EmailMessage[]> {
  const norm = (s: string) => stripAccents(s).toLowerCase().trim();
  const needle = norm(query);
  const all = await listEmailMessages(undefined, 120);
  if (!needle) return all.slice(0, limit);

  return all
    .filter((m) => {
      const hay = norm(`${m.senderName} ${m.senderEmail} ${m.subject} ${m.snippet}`);
      return hay.includes(needle);
    })
    .slice(0, limit);
}

export type { EmailAccount, EmailAuthMode, EmailMessage, EmailProviderId };

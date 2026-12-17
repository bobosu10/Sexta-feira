import { getDb, getSetting, setSetting } from "@/lib/database";
import { sanitizeExternalText } from "@/lib/security/inputGuards";

export type EmailProviderId = "gmail" | "outlook" | "icloud" | "yahoo" | "imap";
export type EmailAuthMode = "oauth" | "imap";

export interface EmailAccount {
  id: string;
  provider: EmailProviderId;
  authMode: EmailAuthMode;
  emailAddress: string;
  displayName: string;
  imapHost: string;
  imapPort: number;
  smtpHost: string;
  smtpPort: number;
  clientId: string;
  lastSyncAt: string | null;
  createdAt: string;
}

export interface EmailSecretBundle {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  appPassword?: string;
  clientSecret?: string;
}

export interface EmailMessage {
  id: string;
  accountId: string;
  remoteId: string;
  senderName: string;
  senderEmail: string;
  subject: string;
  snippet: string;
  bodyText: string;
  receivedAt: string;
  isRead: boolean;
  isImportant: boolean;
  folder: string;
}

const ACCOUNTS_STORAGE_KEY = "sf_email_accounts_v1";
const MESSAGES_STORAGE_KEY = "sf_email_messages_v1";
const SECRET_PREFIX = "email_secret_";

function readStorageJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorageJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Sem acesso ao storage
  }
}

export async function listEmailAccounts(): Promise<EmailAccount[]> {
  const db = await getDb();
  if (!db) {
    return readStorageJson<EmailAccount[]>(ACCOUNTS_STORAGE_KEY, []);
  }

  try {
    const rows = await db.select<
      Array<{
        id: string;
        provider: string;
        auth_mode: string;
        email_address: string;
        display_name: string;
        imap_host: string;
        imap_port: number;
        smtp_host: string;
        smtp_port: number;
        client_id: string;
        last_sync_at: string | null;
        created_at: string;
      }>
    >(
      `SELECT id, provider, auth_mode, email_address, display_name, imap_host, imap_port,
              smtp_host, smtp_port, client_id, last_sync_at, created_at
       FROM email_accounts
       ORDER BY created_at DESC`
    );

    return rows.map((row) => ({
      id: row.id,
      provider: row.provider as EmailProviderId,
      authMode: (row.auth_mode === "oauth" ? "oauth" : "imap") as EmailAuthMode,
      emailAddress: row.email_address,
      displayName: row.display_name,
      imapHost: row.imap_host,
      imapPort: Number(row.imap_port) || 993,
      smtpHost: row.smtp_host,
      smtpPort: Number(row.smtp_port) || 587,
      clientId: row.client_id,
      lastSyncAt: row.last_sync_at,
      createdAt: row.created_at,
    }));
  } catch {
    return readStorageJson<EmailAccount[]>(ACCOUNTS_STORAGE_KEY, []);
  }
}

export async function saveEmailAccount(account: EmailAccount): Promise<EmailAccount> {
  const db = await getDb();
  if (!db) {
    const existing = readStorageJson<EmailAccount[]>(ACCOUNTS_STORAGE_KEY, []);
    const next = [account, ...existing.filter((a) => a.id !== account.id)];
    writeStorageJson(ACCOUNTS_STORAGE_KEY, next);
    return account;
  }

  await db.execute(
    `INSERT INTO email_accounts (
      id, provider, auth_mode, email_address, display_name, imap_host, imap_port,
      smtp_host, smtp_port, client_id, last_sync_at, created_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
    ON CONFLICT(id) DO UPDATE SET
      provider = excluded.provider,
      auth_mode = excluded.auth_mode,
      email_address = excluded.email_address,
      display_name = excluded.display_name,
      imap_host = excluded.imap_host,
      imap_port = excluded.imap_port,
      smtp_host = excluded.smtp_host,
      smtp_port = excluded.smtp_port,
      client_id = excluded.client_id,
      last_sync_at = excluded.last_sync_at`,
    [
      account.id,
      account.provider,
      account.authMode,
      account.emailAddress,
      account.displayName,
      account.imapHost,
      account.imapPort,
      account.smtpHost,
      account.smtpPort,
      account.clientId,
      account.lastSyncAt,
      account.createdAt,
    ]
  );

  return account;
}

export async function deleteEmailAccount(accountId: string): Promise<void> {
  await setSetting(`${SECRET_PREFIX}${accountId}`, "");

  const db = await getDb();
  if (!db) {
    const accounts = readStorageJson<EmailAccount[]>(ACCOUNTS_STORAGE_KEY, []);
    writeStorageJson(
      ACCOUNTS_STORAGE_KEY,
      accounts.filter((a) => a.id !== accountId)
    );
    const messages = readStorageJson<EmailMessage[]>(MESSAGES_STORAGE_KEY, []);
    writeStorageJson(
      MESSAGES_STORAGE_KEY,
      messages.filter((m) => m.accountId !== accountId)
    );
    return;
  }

  await db.execute(`DELETE FROM email_messages WHERE account_id = $1`, [accountId]);
  await db.execute(`DELETE FROM email_accounts WHERE id = $1`, [accountId]);
}

export async function loadEmailSecrets(accountId: string): Promise<EmailSecretBundle> {
  try {
    const raw = await getSetting(`${SECRET_PREFIX}${accountId}`, "");
    if (!raw) return {};
    return JSON.parse(raw) as EmailSecretBundle;
  } catch {
    return {};
  }
}

export async function saveEmailSecrets(
  accountId: string,
  secrets: EmailSecretBundle
): Promise<void> {
  await setSetting(`${SECRET_PREFIX}${accountId}`, JSON.stringify(secrets));
}

export async function listEmailMessages(accountId?: string, limit = 80): Promise<EmailMessage[]> {
  const db = await getDb();
  if (!db) {
    const all = readStorageJson<EmailMessage[]>(MESSAGES_STORAGE_KEY, []);
    const filtered = accountId ? all.filter((m) => m.accountId === accountId) : all;
    return filtered
      .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
      .slice(0, limit);
  }

  try {
    const rows = accountId
      ? await db.select<
          Array<{
            id: string;
            account_id: string;
            remote_id: string;
            sender_name: string;
            sender_email: string;
            subject: string;
            snippet: string;
            body_text: string;
            received_at: string;
            is_read: number;
            is_important: number;
            folder: string;
          }>
        >(
          `SELECT id, account_id, remote_id, sender_name, sender_email, subject, snippet,
                  body_text, received_at, is_read, is_important, folder
           FROM email_messages
           WHERE account_id = $1
           ORDER BY received_at DESC
           LIMIT $2`,
          [accountId, limit]
        )
      : await db.select<
          Array<{
            id: string;
            account_id: string;
            remote_id: string;
            sender_name: string;
            sender_email: string;
            subject: string;
            snippet: string;
            body_text: string;
            received_at: string;
            is_read: number;
            is_important: number;
            folder: string;
          }>
        >(
          `SELECT id, account_id, remote_id, sender_name, sender_email, subject, snippet,
                  body_text, received_at, is_read, is_important, folder
           FROM email_messages
           ORDER BY received_at DESC
           LIMIT $1`,
          [limit]
        );

    return rows.map((row) => ({
      id: row.id,
      accountId: row.account_id,
      remoteId: row.remote_id,
      senderName: row.sender_name,
      senderEmail: row.sender_email,
      subject: row.subject,
      snippet: row.snippet,
      bodyText: row.body_text,
      receivedAt: row.received_at,
      isRead: Boolean(row.is_read),
      isImportant: Boolean(row.is_important),
      folder: row.folder,
    }));
  } catch {
    const all = readStorageJson<EmailMessage[]>(MESSAGES_STORAGE_KEY, []);
    return (accountId ? all.filter((m) => m.accountId === accountId) : all)
      .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
      .slice(0, limit);
  }
}

export async function upsertEmailMessages(messages: EmailMessage[]): Promise<void> {
  if (messages.length === 0) return;

  const sanitizedMessages: EmailMessage[] = messages.map((msg) => ({
    ...msg,
    senderName: sanitizeExternalText(msg.senderName, 140) || "Desconhecido",
    senderEmail: sanitizeExternalText(msg.senderEmail, 254),
    subject: sanitizeExternalText(msg.subject, 240) || "(Sem assunto)",
    snippet: sanitizeExternalText(msg.snippet, 400),
    bodyText: sanitizeExternalText(msg.bodyText, 12_000),
  }));

  const db = await getDb();
  if (!db) {
    const existing = readStorageJson<EmailMessage[]>(MESSAGES_STORAGE_KEY, []);
    const byId = new Map<string, EmailMessage>();
    for (const item of existing) byId.set(item.id, item);
    for (const item of sanitizedMessages) byId.set(item.id, item);
    const merged = Array.from(byId.values())
      .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
      .slice(0, 150);
    writeStorageJson(MESSAGES_STORAGE_KEY, merged);
    return;
  }

  for (const msg of sanitizedMessages) {
    await db.execute(
      `INSERT INTO email_messages (
        id, account_id, remote_id, sender_name, sender_email, subject, snippet,
        body_text, received_at, is_read, is_important, folder
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      ON CONFLICT(id) DO UPDATE SET
        sender_name = excluded.sender_name,
        sender_email = excluded.sender_email,
        subject = excluded.subject,
        snippet = excluded.snippet,
        body_text = CASE WHEN excluded.body_text != '' THEN excluded.body_text ELSE email_messages.body_text END,
        received_at = excluded.received_at,
        is_read = excluded.is_read,
        is_important = excluded.is_important,
        folder = excluded.folder`,
      [
        msg.id,
        msg.accountId,
        msg.remoteId,
        msg.senderName,
        msg.senderEmail,
        msg.subject,
        msg.snippet,
        msg.bodyText,
        msg.receivedAt,
        msg.isRead ? 1 : 0,
        msg.isImportant ? 1 : 0,
        msg.folder,
      ]
    );
  }
}

export async function updateEmailMessageFlags(
  messageId: string,
  patch: { isRead?: boolean; isImportant?: boolean }
): Promise<void> {
  const db = await getDb();
  if (!db) {
    const existing = readStorageJson<EmailMessage[]>(MESSAGES_STORAGE_KEY, []);
    const next = existing.map((m) =>
      m.id === messageId
        ? {
            ...m,
            ...(typeof patch.isRead === "boolean" ? { isRead: patch.isRead } : {}),
            ...(typeof patch.isImportant === "boolean" ? { isImportant: patch.isImportant } : {}),
          }
        : m
    );
    writeStorageJson(MESSAGES_STORAGE_KEY, next);
    return;
  }

  if (typeof patch.isRead === "boolean") {
    await db.execute(`UPDATE email_messages SET is_read = $1 WHERE id = $2`, [
      patch.isRead ? 1 : 0,
      messageId,
    ]);
  }
  if (typeof patch.isImportant === "boolean") {
    await db.execute(`UPDATE email_messages SET is_important = $1 WHERE id = $2`, [
      patch.isImportant ? 1 : 0,
      messageId,
    ]);
  }
}

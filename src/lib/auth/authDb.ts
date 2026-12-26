import { getDb } from "@/lib/database";
import {
  isEncryptedSecretValue,
  protectSecretValue,
  unprotectSecretValue,
} from "@/lib/security/secretVault";
import { isTauriRuntime } from "@/lib/tauriBridge";

export interface AuthUserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  passwordSalt: string;
  recoveryHash: string;
  recoverySalt: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuthUserPublic {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  avatarUrl?: string | null;
  avatarSource?: "custom" | "email" | "initials";
  emailAvatarUrl?: string | null;
}

export interface AuthSessionRecord {
  token: string;
  userId: string;
  isActive: boolean;
  createdAt: string;
  lastSeenAt: string;
}

const USERS_STORAGE_KEY = "sf_auth_users_v1";
const SESSIONS_STORAGE_KEY = "sf_auth_sessions_v1";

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
    // Sem storage disponível
  }
}

export function toPublicUser(user: AuthUserRecord): AuthUserPublic {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

export async function listAuthUsers(): Promise<AuthUserRecord[]> {
  const db = await getDb();
  if (!db) {
    return readStorageJson<AuthUserRecord[]>(USERS_STORAGE_KEY, []);
  }

  try {
    const rows = await db.select<
      Array<{
        id: string;
        name: string;
        email: string;
        password_hash: string;
        password_salt: string;
        recovery_hash: string;
        recovery_salt: string;
        created_at: string;
        updated_at: string;
      }>
    >(
      `SELECT id, name, email, password_hash, password_salt, recovery_hash, recovery_salt, created_at, updated_at
       FROM auth_users
       ORDER BY created_at ASC`
    );

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      passwordHash: row.password_hash,
      passwordSalt: row.password_salt,
      recoveryHash: row.recovery_hash,
      recoverySalt: row.recovery_salt,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  } catch {
    return readStorageJson<AuthUserRecord[]>(USERS_STORAGE_KEY, []);
  }
}

export async function findAuthUserByEmail(email: string): Promise<AuthUserRecord | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;
  const users = await listAuthUsers();
  return users.find((u) => u.email.toLowerCase() === normalized) ?? null;
}

export async function findAuthUserById(userId: string): Promise<AuthUserRecord | null> {
  if (!userId) return null;
  const users = await listAuthUsers();
  return users.find((u) => u.id === userId) ?? null;
}

export async function insertAuthUser(user: AuthUserRecord): Promise<AuthUserRecord> {
  const db = await getDb();
  if (!db) {
    const existing = readStorageJson<AuthUserRecord[]>(USERS_STORAGE_KEY, []);
    const next = [...existing.filter((u) => u.id !== user.id), user];
    writeStorageJson(USERS_STORAGE_KEY, next);
    return user;
  }

  await db.execute(
    `INSERT INTO auth_users (
      id, name, email, password_hash, password_salt, recovery_hash, recovery_salt, created_at, updated_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      user.id,
      user.name,
      user.email,
      user.passwordHash,
      user.passwordSalt,
      user.recoveryHash,
      user.recoverySalt,
      user.createdAt,
      user.updatedAt,
    ]
  );

  return user;
}

export async function updateAuthUserPassword(params: {
  userId: string;
  passwordHash: string;
  passwordSalt: string;
  updatedAt: string;
}): Promise<void> {
  const db = await getDb();
  if (!db) {
    const existing = readStorageJson<AuthUserRecord[]>(USERS_STORAGE_KEY, []);
    const next = existing.map((u) =>
      u.id === params.userId
        ? {
            ...u,
            passwordHash: params.passwordHash,
            passwordSalt: params.passwordSalt,
            updatedAt: params.updatedAt,
          }
        : u
    );
    writeStorageJson(USERS_STORAGE_KEY, next);
    return;
  }

  await db.execute(
    `UPDATE auth_users
     SET password_hash = $1, password_salt = $2, updated_at = $3
     WHERE id = $4`,
    [params.passwordHash, params.passwordSalt, params.updatedAt, params.userId]
  );
}

export async function createActiveSession(session: AuthSessionRecord): Promise<AuthSessionRecord> {
  const db = await getDb();
  if (!db) {
    const existing = readStorageJson<AuthSessionRecord[]>(SESSIONS_STORAGE_KEY, []);
    const deactivated = existing.map((s) => ({ ...s, isActive: false }));
    writeStorageJson(SESSIONS_STORAGE_KEY, [session, ...deactivated].slice(0, 10));
    return session;
  }

  const storedToken = await protectSecretValue(session.token);
  await db.execute(`UPDATE auth_sessions SET is_active = 0 WHERE is_active = 1`);
  await db.execute(
    `INSERT INTO auth_sessions (token, user_id, is_active, created_at, last_seen_at)
     VALUES ($1, $2, 1, $3, $4)`,
    [storedToken, session.userId, session.createdAt, session.lastSeenAt]
  );
  return session;
}

export async function getActiveSession(): Promise<AuthSessionRecord | null> {
  const db = await getDb();
  if (!db) {
    const sessions = readStorageJson<AuthSessionRecord[]>(SESSIONS_STORAGE_KEY, []);
    return sessions.find((s) => s.isActive) ?? null;
  }

  try {
    const rows = await db.select<
      Array<{
        token: string;
        user_id: string;
        is_active: number;
        created_at: string;
        last_seen_at: string;
      }>
    >(
      `SELECT token, user_id, is_active, created_at, last_seen_at
       FROM auth_sessions
       WHERE is_active = 1
       ORDER BY last_seen_at DESC
       LIMIT 1`
    );
    const row = rows[0];
    if (!row) return null;

    let plainToken = row.token;
    if (isEncryptedSecretValue(row.token)) {
      plainToken = await unprotectSecretValue(row.token);
    } else if (isTauriRuntime() && row.token) {
      // Migração transparente de token legado em texto simples para DPAPI
      const protectedTok = await protectSecretValue(row.token);
      if (isEncryptedSecretValue(protectedTok)) {
        await db.execute(`UPDATE auth_sessions SET token = $1 WHERE token = $2`, [
          protectedTok,
          row.token,
        ]);
      }
    }

    return {
      token: plainToken,
      userId: row.user_id,
      isActive: Boolean(row.is_active),
      createdAt: row.created_at,
      lastSeenAt: row.last_seen_at,
    };
  } catch {
    const sessions = readStorageJson<AuthSessionRecord[]>(SESSIONS_STORAGE_KEY, []);
    return sessions.find((s) => s.isActive) ?? null;
  }
}

export async function touchActiveSession(token: string, nowIso: string): Promise<void> {
  const db = await getDb();
  if (!db) {
    const existing = readStorageJson<AuthSessionRecord[]>(SESSIONS_STORAGE_KEY, []);
    writeStorageJson(
      SESSIONS_STORAGE_KEY,
      existing.map((s) => (s.token === token ? { ...s, lastSeenAt: nowIso } : s))
    );
    return;
  }

  const active = await getActiveSession();
  if (active && active.token === token) {
    await db.execute(`UPDATE auth_sessions SET last_seen_at = $1 WHERE is_active = 1`, [nowIso]);
  }
}

export async function deactivateAllSessions(): Promise<void> {
  const db = await getDb();
  if (!db) {
    const existing = readStorageJson<AuthSessionRecord[]>(SESSIONS_STORAGE_KEY, []);
    writeStorageJson(
      SESSIONS_STORAGE_KEY,
      existing.map((s) => ({ ...s, isActive: false }))
    );
    return;
  }

  await db.execute(`UPDATE auth_sessions SET is_active = 0 WHERE is_active = 1`);
}

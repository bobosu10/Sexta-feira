import { sendEmailFromAccount } from "@/lib/email/emailService";
import { broadcastAuthChanged } from "@/lib/tauriBridge";
import {
  createActiveSession,
  deactivateAllSessions,
  findAuthUserByEmail,
  findAuthUserById,
  getActiveSession,
  insertAuthUser,
  listAuthUsers,
  toPublicUser,
  touchActiveSession,
  updateAuthUserPassword,
  type AuthUserPublic,
} from "./authDb";

const PBKDF2_ITERATIONS = 100_000;
const RESET_CODE_TTL_MS = 15 * 60 * 1000;

interface PendingEmailResetCode {
  email: string;
  codeHash: string;
  codeSalt: string;
  expiresAt: number;
}

const pendingResetCodes = new Map<string, PendingEmailResetCode>();

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(Math.floor(clean.length / 2));
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytes;
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function hashSecretPbkdf2(secret: string, saltHex?: string): Promise<{
  hash: string;
  salt: string;
}> {
  const salt = saltHex ?? bytesToHex(randomBytes(16));
  const saltBytes = hexToBytes(salt);
  const encoder = new TextEncoder();

  if (typeof crypto !== "undefined" && crypto.subtle) {
    const keyMaterial = await crypto.subtle.importKey(
      "raw",
      encoder.encode(secret),
      { name: "PBKDF2" },
      false,
      ["deriveBits"]
    );
    const derivedBits = await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        salt: saltBytes.buffer as ArrayBuffer,
        iterations: PBKDF2_ITERATIONS,
        hash: "SHA-256",
      },
      keyMaterial,
      256
    );
    return {
      hash: bytesToHex(new Uint8Array(derivedBits)),
      salt,
    };
  }

  // Fallback determinístico apenas para runtimes sem WebCrypto
  let acc = 2166136261;
  const input = `${salt}:${secret}`;
  for (let i = 0; i < input.length; i += 1) {
    acc ^= input.charCodeAt(i);
    acc = Math.imul(acc, 16777619);
  }
  return { hash: (acc >>> 0).toString(16).padStart(8, "0"), salt };
}

export function normalizeEmailInput(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidAuthEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizeEmailInput(email));
}

export function generateRecoveryKey(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(12);
  const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]);
  return `SF-${chars.slice(0, 4).join("")}-${chars.slice(4, 8).join("")}-${chars.slice(8, 12).join("")}`;
}

export function normalizeRecoveryKey(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

export function getUserInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SF";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export async function restorePersistedSession(): Promise<{
  user: AuthUserPublic | null;
  hasAnyAccount: boolean;
}> {
  const users = await listAuthUsers();
  const hasAnyAccount = users.length > 0;
  const activeSession = await getActiveSession();
  if (!activeSession) {
    return { user: null, hasAnyAccount };
  }

  const user = await findAuthUserById(activeSession.userId);
  if (!user) {
    await deactivateAllSessions();
    return { user: null, hasAnyAccount };
  }

  void touchActiveSession(activeSession.token, new Date().toISOString()).catch(() => {});
  return { user: toPublicUser(user), hasAnyAccount };
}

export async function registerAuthAccount(params: {
  name: string;
  email: string;
  password: string;
  confirmPassword?: string;
}): Promise<{ user: AuthUserPublic; recoveryKey: string }> {
  const name = params.name.trim();
  const email = normalizeEmailInput(params.email);
  const password = params.password;

  if (name.length < 2) {
    throw new Error("Informe seu nome (mínimo de 2 caracteres).");
  }
  if (!isValidAuthEmail(email)) {
    throw new Error("Informe um endereço de e-mail válido.");
  }
  if (password.length < 6) {
    throw new Error("A senha precisa ter pelo menos 6 caracteres.");
  }
  if (params.confirmPassword !== undefined && password !== params.confirmPassword) {
    throw new Error("As senhas digitadas não conferem.");
  }

  const existing = await findAuthUserByEmail(email);
  if (existing) {
    throw new Error("Já existe uma conta cadastrada com este e-mail. Faça login ou redefina sua senha.");
  }

  const recoveryKey = generateRecoveryKey();
  const [passwordDigest, recoveryDigest] = await Promise.all([
    hashSecretPbkdf2(password),
    hashSecretPbkdf2(normalizeRecoveryKey(recoveryKey)),
  ]);

  const nowIso = new Date().toISOString();
  const userId = `usr_${Date.now()}_${bytesToHex(randomBytes(4))}`;
  const created = await insertAuthUser({
    id: userId,
    name,
    email,
    passwordHash: passwordDigest.hash,
    passwordSalt: passwordDigest.salt,
    recoveryHash: recoveryDigest.hash,
    recoverySalt: recoveryDigest.salt,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  // Login automático único após cadastro (persiste até o usuário clicar em Sair)
  await createActiveSession({
    token: `ses_${bytesToHex(randomBytes(24))}`,
    userId: created.id,
    isActive: true,
    createdAt: nowIso,
    lastSeenAt: nowIso,
  });
  await broadcastAuthChanged();

  return {
    user: toPublicUser(created),
    recoveryKey,
  };
}

export async function loginAuthAccount(params: {
  email: string;
  password: string;
}): Promise<AuthUserPublic> {
  const email = normalizeEmailInput(params.email);
  const password = params.password;

  if (!isValidAuthEmail(email)) {
    throw new Error("Informe um e-mail válido.");
  }
  if (!password) {
    throw new Error("Digite sua senha para entrar.");
  }

  const user = await findAuthUserByEmail(email);
  if (!user) {
    throw new Error("Conta não encontrada para este e-mail. Clique em Criar conta para se registrar.");
  }

  const candidate = await hashSecretPbkdf2(password, user.passwordSalt);
  if (!timingSafeEqualHex(candidate.hash, user.passwordHash)) {
    throw new Error("Senha incorreta. Tente novamente ou use 'Esqueci minha senha'.");
  }

  const nowIso = new Date().toISOString();
  await createActiveSession({
    token: `ses_${bytesToHex(randomBytes(24))}`,
    userId: user.id,
    isActive: true,
    createdAt: nowIso,
    lastSeenAt: nowIso,
  });
  await broadcastAuthChanged();

  return toPublicUser(user);
}

export async function logoutAuthAccount(): Promise<void> {
  await deactivateAllSessions();
  await broadcastAuthChanged();
}

/**
 * Solicita código de recuperação de 6 dígitos para o e-mail cadastrado
 * (utiliza a conta de E-mail conectada na Etapa 19 quando disponível).
 */
export async function requestPasswordResetEmailCode(emailRaw: string): Promise<{
  sentViaEmail: boolean;
  message: string;
}> {
  const email = normalizeEmailInput(emailRaw);
  if (!isValidAuthEmail(email)) {
    throw new Error("Informe o e-mail da sua conta.");
  }

  const user = await findAuthUserByEmail(email);
  if (!user) {
    throw new Error("Nenhuma conta encontrada com este e-mail.");
  }

  const digits = Array.from(randomBytes(6), (b) => String(b % 10)).join("");
  const digest = await hashSecretPbkdf2(digits);
  pendingResetCodes.set(email, {
    email,
    codeHash: digest.hash,
    codeSalt: digest.salt,
    expiresAt: Date.now() + RESET_CODE_TTL_MS,
  });

  try {
    await sendEmailFromAccount({
      to: user.email,
      subject: "Sexta-Feira · Código para redefinir sua senha",
      body: `Olá ${user.name},\n\nSeu código de verificação para redefinir a senha da Sexta-Feira é: ${digits}\n\nEste código expira em 15 minutos.`,
    });
    return {
      sentViaEmail: true,
      message: `Enviamos um código de 6 dígitos para ${user.email}.`,
    };
  } catch {
    return {
      sentViaEmail: false,
      message:
        "Nenhuma conta de e-mail conectada para envio automático. Use sua Chave de Recuperação (SF-XXXX-XXXX-XXXX) gerada no cadastro.",
    };
  }
}

export async function resetPasswordWithRecovery(params: {
  email: string;
  recoveryCodeOrKey: string;
  newPassword: string;
  confirmPassword?: string;
}): Promise<AuthUserPublic> {
  const email = normalizeEmailInput(params.email);
  const token = params.recoveryCodeOrKey.trim();
  const newPassword = params.newPassword;

  if (!isValidAuthEmail(email)) {
    throw new Error("Informe um e-mail válido.");
  }
  if (!token) {
    throw new Error("Informe o código de 6 dígitos ou sua Chave de Recuperação (SF-XXXX-XXXX-XXXX).");
  }
  if (newPassword.length < 6) {
    throw new Error("A nova senha precisa ter pelo menos 6 caracteres.");
  }
  if (params.confirmPassword !== undefined && newPassword !== params.confirmPassword) {
    throw new Error("As novas senhas não conferem.");
  }

  const user = await findAuthUserByEmail(email);
  if (!user) {
    throw new Error("Conta não encontrada para este e-mail.");
  }

  let authorized = false;

  // 1. Verifica chave de recuperação pessoal (SF-XXXX-XXXX-XXXX)
  const recoveryCheck = await hashSecretPbkdf2(normalizeRecoveryKey(token), user.recoverySalt);
  if (timingSafeEqualHex(recoveryCheck.hash, user.recoveryHash)) {
    authorized = true;
  }

  // 2. Verifica código temporário de 6 dígitos enviado por e-mail
  if (!authorized) {
    const pending = pendingResetCodes.get(email);
    if (pending && pending.expiresAt > Date.now()) {
      const codeCheck = await hashSecretPbkdf2(token.replace(/\s+/g, ""), pending.codeSalt);
      if (timingSafeEqualHex(codeCheck.hash, pending.codeHash)) {
        authorized = true;
        pendingResetCodes.delete(email);
      }
    }
  }

  if (!authorized) {
    throw new Error("Código ou Chave de Recuperação inválido ou expirado.");
  }

  const nextDigest = await hashSecretPbkdf2(newPassword);
  const nowIso = new Date().toISOString();
  await updateAuthUserPassword({
    userId: user.id,
    passwordHash: nextDigest.hash,
    passwordSalt: nextDigest.salt,
    updatedAt: nowIso,
  });

  // Já inicia sessão persistente com a nova senha
  await createActiveSession({
    token: `ses_${bytesToHex(randomBytes(24))}`,
    userId: user.id,
    isActive: true,
    createdAt: nowIso,
    lastSeenAt: nowIso,
  });
  await broadcastAuthChanged();

  return toPublicUser(user);
}

export type { AuthUserPublic };

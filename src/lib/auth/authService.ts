import { getSetting, setSetting } from "@/lib/database";
import { listEmailAccounts } from "@/lib/email/emailDb";
import { sendEmailFromAccount } from "@/lib/email/emailService";
import {
  broadcastAuthChanged,
  listenEmailOAuthCallback,
  openExternalUrl,
} from "@/lib/tauriBridge";
import {
  clearCustomProfileAvatar,
  resolveUserAvatar,
  saveCustomProfileAvatar,
  saveEmailProfileAvatar,
} from "./profileAvatar";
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
export const GOOGLE_AUTH_PORT = 43823;
export const GOOGLE_AUTH_REDIRECT_URI = `http://127.0.0.1:${GOOGLE_AUTH_PORT}/callback`;
export const GOOGLE_OAUTH_CLIENT_ID_KEY = "google_oauth_client_id";
export const GOOGLE_OAUTH_CLIENT_SECRET_KEY = "google_oauth_client_secret";

export interface PasswordStrengthCheck {
  minLength: boolean;
  hasUppercase: boolean;
  hasNumber: boolean;
  hasSymbol: boolean;
  isValid: boolean;
  errorMessage: string | null;
}

export function validateStrongPassword(password: string): PasswordStrengthCheck {
  const minLength = password.length >= 6;
  const hasUppercase = /[A-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSymbol = /[^A-Za-z0-9\s]/.test(password);
  const isValid = minLength && hasUppercase && hasNumber && hasSymbol;

  if (isValid) {
    return { minLength, hasUppercase, hasNumber, hasSymbol, isValid: true, errorMessage: null };
  }

  const missing: string[] = [];
  if (!minLength) missing.push("mínimo de 6 caracteres");
  if (!hasUppercase) missing.push("pelo menos 1 letra maiúscula");
  if (!hasNumber) missing.push("pelo menos 1 número");
  if (!hasSymbol) missing.push("pelo menos 1 símbolo (ex.: !@#$%&*)");

  return {
    minLength,
    hasUppercase,
    hasNumber,
    hasSymbol,
    isValid: false,
    errorMessage: `A senha precisa conter: ${missing.join(", ")}.`,
  };
}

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

export async function enrichPublicUserWithAvatar(user: AuthUserPublic): Promise<AuthUserPublic> {
  const resolved = await resolveUserAvatar(user.id, user.email);
  return {
    ...user,
    avatarUrl: resolved.avatarUrl,
    avatarSource: resolved.avatarSource,
    emailAvatarUrl: resolved.emailAvatarUrl,
  };
}

export async function updateAuthUserCustomAvatar(
  user: AuthUserPublic,
  dataUrl: string
): Promise<AuthUserPublic> {
  await saveCustomProfileAvatar(user.id, dataUrl);
  await broadcastAuthChanged();
  return enrichPublicUserWithAvatar(user);
}

export async function resetAuthUserCustomAvatar(
  user: AuthUserPublic
): Promise<AuthUserPublic> {
  await clearCustomProfileAvatar(user.id);
  await broadcastAuthChanged();
  return enrichPublicUserWithAvatar(user);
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
  return { user: await enrichPublicUserWithAvatar(toPublicUser(user)), hasAnyAccount };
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
  const strength = validateStrongPassword(password);
  if (!strength.isValid) {
    throw new Error(strength.errorMessage ?? "A senha não atende aos requisitos mínimos de segurança.");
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
    user: await enrichPublicUserWithAvatar(toPublicUser(created)),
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

  return enrichPublicUserWithAvatar(toPublicUser(user));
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
  const strength = validateStrongPassword(newPassword);
  if (!strength.isValid) {
    throw new Error(strength.errorMessage ?? "A nova senha não atende aos requisitos mínimos.");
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

  return enrichPublicUserWithAvatar(toPublicUser(user));
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function computePkceChallenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return bytesToBase64Url(new Uint8Array(digest));
}

export function getBundledGoogleOAuthConfig(): {
  clientId: string;
  clientSecret: string;
} {
  return {
    clientId: (import.meta.env.VITE_GOOGLE_CLIENT_ID ?? "").trim(),
    clientSecret: (import.meta.env.VITE_GOOGLE_CLIENT_SECRET ?? "").trim(),
  };
}

export async function loadSavedGoogleOAuthConfig(): Promise<{
  clientId: string;
  clientSecret: string;
  fromBuildEnv: boolean;
}> {
  // 1. Prioriza credenciais oficiais do app embutidas via .env.local (modo comercial 1-clique)
  const bundled = getBundledGoogleOAuthConfig();
  if (bundled.clientId) {
    return {
      clientId: bundled.clientId,
      clientSecret: bundled.clientSecret,
      fromBuildEnv: true,
    };
  }

  // 2. Fallback para credenciais salvas anteriormente no SQLite local
  let clientId = (await getSetting(GOOGLE_OAUTH_CLIENT_ID_KEY, "")).trim();
  const clientSecret = (await getSetting(GOOGLE_OAUTH_CLIENT_SECRET_KEY, "")).trim();

  // 3. Reaproveita automaticamente o Client ID se o usuário já conectou Gmail via OAuth na Etapa 19
  if (!clientId) {
    const emailAccounts = await listEmailAccounts().catch(() => []);
    const gmailOAuth = emailAccounts.find(
      (acc) => acc.provider === "gmail" && acc.authMode === "oauth" && acc.clientId.trim()
    );
    if (gmailOAuth) {
      clientId = gmailOAuth.clientId.trim();
    }
  }
  return { clientId, clientSecret, fromBuildEnv: false };
}

/**
 * Login ou criação de conta expressa via Google OAuth 2.0 PKCE.
 * Reutiliza o callback local seguro do Rust (`127.0.0.1:43823/callback`) e cria sessão única persistente.
 */
export async function authenticateWithGoogleOAuth(params: {
  clientId: string;
  clientSecret?: string;
}): Promise<{
  user: AuthUserPublic;
  isNewAccount: boolean;
  recoveryKey: string | null;
}> {
  const clientId = params.clientId.trim();
  const clientSecret = params.clientSecret?.trim() ?? "";

  if (!clientId) {
    throw new Error(
      "Informe o Google OAuth Client ID (Desktop App) uma única vez para ativar o Login com Google."
    );
  }

  await setSetting(GOOGLE_OAUTH_CLIENT_ID_KEY, clientId);
  if (clientSecret) {
    await setSetting(GOOGLE_OAUTH_CLIENT_SECRET_KEY, clientSecret);
  }

  const verifier = bytesToBase64Url(randomBytes(48));
  const challenge = await computePkceChallenge(verifier);
  const state = bytesToBase64Url(randomBytes(24));

  const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: clientId,
    redirect_uri: GOOGLE_AUTH_REDIRECT_URI,
    response_type: "code",
    scope: "openid email profile",
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
    state,
  }).toString()}`;

  const callbackPromise = listenEmailOAuthCallback(GOOGLE_AUTH_PORT, state, 180);
  await openExternalUrl(authUrl);
  const callback = await callbackPromise;

  const tokenBody = new URLSearchParams({
    client_id: clientId,
    grant_type: "authorization_code",
    code: callback.code,
    redirect_uri: GOOGLE_AUTH_REDIRECT_URI,
    code_verifier: verifier,
  });
  if (clientSecret) {
    tokenBody.set("client_secret", clientSecret);
  }

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: tokenBody.toString(),
  });
  if (!tokenRes.ok) {
    const errText = await tokenRes.text().catch(() => "");
    throw new Error(
      `Falha ao concluir login com o Google (${tokenRes.status}): ${errText.slice(0, 160)}`
    );
  }

  const tokenJson = (await tokenRes.json()) as { access_token?: string };
  if (!tokenJson.access_token) {
    throw new Error("O Google não retornou o token de acesso.");
  }

  const profileRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${tokenJson.access_token}` },
  });
  if (!profileRes.ok) {
    throw new Error("Não foi possível ler seu perfil da Conta Google.");
  }

  const profile = (await profileRes.json()) as {
    email?: string;
    name?: string;
    given_name?: string;
    picture?: string;
  };
  const email = normalizeEmailInput(profile.email ?? "");
  if (!isValidAuthEmail(email)) {
    throw new Error("A Conta Google selecionada não forneceu um endereço de e-mail válido.");
  }

  const displayName =
    profile.name?.trim() || profile.given_name?.trim() || email.split("@")[0] || "Usuário";
  const googlePicture = profile.picture?.trim() || "";
  const nowIso = new Date().toISOString();

  const existing = await findAuthUserByEmail(email);
  if (existing) {
    if (googlePicture) {
      await saveEmailProfileAvatar(existing.id, googlePicture);
    }
    await createActiveSession({
      token: `ses_${bytesToHex(randomBytes(24))}`,
      userId: existing.id,
      isActive: true,
      createdAt: nowIso,
      lastSeenAt: nowIso,
    });
    await broadcastAuthChanged();
    return {
      user: await enrichPublicUserWithAvatar(toPublicUser(existing)),
      isNewAccount: false,
      recoveryKey: null,
    };
  }

  // Cria conta local automaticamente vinculada ao e-mail do Google
  const recoveryKey = generateRecoveryKey();
  const internalPassword = `G#${bytesToHex(randomBytes(16))}A1!`;
  const [passwordDigest, recoveryDigest] = await Promise.all([
    hashSecretPbkdf2(internalPassword),
    hashSecretPbkdf2(normalizeRecoveryKey(recoveryKey)),
  ]);

  const created = await insertAuthUser({
    id: `usr_${Date.now()}_${bytesToHex(randomBytes(4))}`,
    name: displayName,
    email,
    passwordHash: passwordDigest.hash,
    passwordSalt: passwordDigest.salt,
    recoveryHash: recoveryDigest.hash,
    recoverySalt: recoveryDigest.salt,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  if (googlePicture) {
    await saveEmailProfileAvatar(created.id, googlePicture);
  }

  await createActiveSession({
    token: `ses_${bytesToHex(randomBytes(24))}`,
    userId: created.id,
    isActive: true,
    createdAt: nowIso,
    lastSeenAt: nowIso,
  });
  await broadcastAuthChanged();

  return {
    user: await enrichPublicUserWithAvatar(toPublicUser(created)),
    isNewAccount: true,
    recoveryKey,
  };
}

export type { AuthUserPublic };

import { getSetting, setSetting } from "@/lib/database";

export type AvatarSource = "custom" | "email" | "initials";

export interface ResolvedUserAvatar {
  avatarUrl: string | null;
  avatarSource: AvatarSource;
  emailAvatarUrl: string | null;
}

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
]);

const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const MAX_DATA_URL_LENGTH = 650_000;

export function getCustomAvatarSettingKey(userId: string): string {
  return `user_avatar_custom_${userId.trim() || "guest"}`;
}

export function getEmailAvatarSettingKey(userId: string): string {
  return `user_avatar_email_${userId.trim() || "guest"}`;
}

export function isSafeAvatarUrl(raw: string | null | undefined): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("data:image/")) {
    return trimmed.length <= MAX_DATA_URL_LENGTH;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

async function sha256Hex(value: string): Promise<string | null> {
  if (typeof crypto === "undefined" || !crypto.subtle) return null;
  try {
    const bytes = new TextEncoder().encode(value);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    return null;
  }
}

/**
 * Gera URL Gravatar (SHA-256 com `d=404` para cair silenciosamente nas iniciais quando o e-mail não tem foto pública).
 */
export async function computeEmailGravatarUrl(email: string): Promise<string | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized || !normalized.includes("@")) return null;
  const hash = await sha256Hex(normalized);
  if (!hash) return null;
  return `https://www.gravatar.com/avatar/${hash}?s=160&d=404`;
}

export async function saveEmailProfileAvatar(userId: string, pictureUrl: string): Promise<void> {
  const trimmed = pictureUrl.trim();
  if (!isSafeAvatarUrl(trimmed)) return;
  await setSetting(getEmailAvatarSettingKey(userId), trimmed);
}

export async function saveCustomProfileAvatar(userId: string, dataUrl: string): Promise<void> {
  const trimmed = dataUrl.trim();
  if (!trimmed.startsWith("data:image/")) {
    throw new Error("Formato de imagem inválido. Escolha um arquivo PNG, JPG, WEBP ou GIF.");
  }
  if (trimmed.length > MAX_DATA_URL_LENGTH) {
    throw new Error("A imagem ficou grande demais. Escolha uma foto menor.");
  }
  await setSetting(getCustomAvatarSettingKey(userId), trimmed);
}

export async function clearCustomProfileAvatar(userId: string): Promise<void> {
  await setSetting(getCustomAvatarSettingKey(userId), "");
}

/**
 * Resolve o avatar ativo do usuário seguindo a prioridade:
 * 1. Foto personalizada escolhida nas Configurações (sempre tem precedência, mesmo com foto do e-mail)
 * 2. Foto oficial vinda do login por e-mail/Google (ou Gravatar público do e-mail)
 * 3. Iniciais do nome (fallback offline / sem foto)
 */
export async function resolveUserAvatar(
  userId: string,
  email?: string | null
): Promise<ResolvedUserAvatar> {
  const [savedCustom, savedEmail] = await Promise.all([
    getSetting(getCustomAvatarSettingKey(userId), ""),
    getSetting(getEmailAvatarSettingKey(userId), ""),
  ]);

  const validCustom = isSafeAvatarUrl(savedCustom) ? savedCustom.trim() : null;
  let validEmail = isSafeAvatarUrl(savedEmail) ? savedEmail.trim() : null;

  if (!validEmail && email) {
    validEmail = await computeEmailGravatarUrl(email);
  }

  if (validCustom) {
    return {
      avatarUrl: validCustom,
      avatarSource: "custom",
      emailAvatarUrl: validEmail,
    };
  }

  if (validEmail) {
    return {
      avatarUrl: validEmail,
      avatarSource: "email",
      emailAvatarUrl: validEmail,
    };
  }

  return {
    avatarUrl: null,
    avatarSource: "initials",
    emailAvatarUrl: null,
  };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Não foi possível ler a imagem selecionada."));
      }
    };
    reader.onerror = () => reject(new Error("Erro ao ler o arquivo de imagem."));
    reader.readAsDataURL(file);
  });
}

function centerCropResizeToSquareDataUrl(rawDataUrl: string, size = 256): Promise<string> {
  return new Promise((resolve) => {
    if (typeof document === "undefined") {
      resolve(rawDataUrl);
      return;
    }
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext?.("2d");
    if (!ctx) {
      resolve(rawDataUrl);
      return;
    }
    const img = new Image();
    img.onload = () => {
      try {
        canvas.width = size;
        canvas.height = size;
        const side = Math.min(img.width, img.height) || size;
        const sx = Math.max(0, (img.width - side) / 2);
        const sy = Math.max(0, (img.height - side) / 2);
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        const optimized = canvas.toDataURL("image/webp", 0.86);
        resolve(optimized.startsWith("data:image/") ? optimized : rawDataUrl);
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

/**
 * Valida e otimiza (recorte quadrado 256x256) um arquivo de imagem local para uso como foto de perfil.
 */
export async function prepareAvatarImageFile(file: File): Promise<string> {
  const mime = (file.type || "").toLowerCase();
  if (mime && !ALLOWED_IMAGE_MIME_TYPES.has(mime)) {
    throw new Error("Escolha uma imagem PNG, JPG, WEBP ou GIF.");
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("A imagem deve ter no máximo 8 MB.");
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  if (!rawDataUrl.startsWith("data:image/")) {
    throw new Error("O arquivo selecionado não é uma imagem válida.");
  }

  return centerCropResizeToSquareDataUrl(rawDataUrl, 256);
}

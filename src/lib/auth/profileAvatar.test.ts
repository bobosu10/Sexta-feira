import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearCustomProfileAvatar,
  computeEmailGravatarUrl,
  isSafeAvatarUrl,
  prepareAvatarImageFile,
  resolveUserAvatar,
  saveCustomProfileAvatar,
  saveEmailProfileAvatar,
} from "./profileAvatar";

const settingsMemory = new Map<string, string>();

vi.mock("@/lib/database", () => ({
  getSetting: vi.fn().mockImplementation(async (key: string, fallback = "") => {
    return settingsMemory.get(key) ?? fallback;
  }),
  setSetting: vi.fn().mockImplementation(async (key: string, value: string) => {
    settingsMemory.set(key, value);
  }),
}));

describe("profileAvatar — prioridade foto personalizada > foto do e-mail/Google > Gravatar > iniciais", () => {
  beforeEach(() => {
    settingsMemory.clear();
  });

  it("usa foto vinda do login por e-mail/Google e permite sobrescrever com foto personalizada e restaurar depois", async () => {
    const userId = "usr_123";
    const email = "lucas@example.com";
    const googlePhoto = "https://lh3.googleusercontent.com/a/avatar-lucas=s96-c";
    const customPhoto = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

    await saveEmailProfileAvatar(userId, googlePhoto);
    const fromEmail = await resolveUserAvatar(userId, email);
    expect(fromEmail.avatarSource).toBe("email");
    expect(fromEmail.avatarUrl).toBe(googlePhoto);

    // Mesmo já tendo foto do e-mail, foto personalizada tem precedência
    await saveCustomProfileAvatar(userId, customPhoto);
    const fromCustom = await resolveUserAvatar(userId, email);
    expect(fromCustom.avatarSource).toBe("custom");
    expect(fromCustom.avatarUrl).toBe(customPhoto);
    expect(fromCustom.emailAvatarUrl).toBe(googlePhoto);

    // Ao limpar foto personalizada, restaura automaticamente a foto do e-mail
    await clearCustomProfileAvatar(userId);
    const restored = await resolveUserAvatar(userId, email);
    expect(restored.avatarSource).toBe("email");
    expect(restored.avatarUrl).toBe(googlePhoto);
  });

  it("gera URL Gravatar SHA-256 para contas de e-mail sem foto explícita e bloqueia URLs inseguras", async () => {
    const gravatar = await computeEmailGravatarUrl("Lucas@Example.com");
    expect(gravatar).toMatch(/^https:\/\/www\.gravatar\.com\/avatar\/[0-9a-f]{64}\?s=160&d=404$/);

    expect(isSafeAvatarUrl("https://lh3.googleusercontent.com/photo.png")).toBe(true);
    expect(isSafeAvatarUrl("data:image/webp;base64,AAAA")).toBe(true);
    expect(isSafeAvatarUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeAvatarUrl("http://insecure.example/a.png")).toBe(false);
  });

  it("valida tipo MIME e lê arquivo de imagem local via prepareAvatarImageFile", async () => {
    const badFile = new File(["texto"], "doc.txt", { type: "text/plain" });
    await expect(prepareAvatarImageFile(badFile)).rejects.toThrow(/PNG, JPG, WEBP ou GIF/i);

    const pngFile = new File([new Uint8Array([137, 80, 78, 71])], "foto.png", {
      type: "image/png",
    });
    const dataUrl = await prepareAvatarImageFile(pngFile);
    expect(dataUrl).toMatch(/^data:image\/png;base64,/);
  });
});

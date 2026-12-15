import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildDailyBriefing } from "@/lib/dailyBriefingService";
import {
  classifyEmailPriority,
  connectEmailImap,
  getEmailInboxSummary,
  parseSenderHeader,
  searchCachedEmails,
  sendEmailFromAccount,
  setEmailMessageReadState,
} from "./emailService";

const mockFetchImap = vi.fn();
const mockMarkImapRead = vi.fn().mockResolvedValue(true);
const mockSendSmtp = vi.fn().mockResolvedValue({
  sent: true,
  message: "E-mail enviado para ana@empresa.com.",
});
const mockBroadcastEmailChanged = vi.fn().mockResolvedValue(undefined);

const settingsStore = new Map<string, string>();

vi.mock("@/lib/database", () => ({
  getDb: vi.fn().mockResolvedValue(null),
  getSetting: vi.fn().mockImplementation(async (key: string, fb: string) =>
    settingsStore.has(key) ? settingsStore.get(key)! : fb
  ),
  setSetting: vi.fn().mockImplementation(async (key: string, val: string) => {
    settingsStore.set(key, val);
  }),
}));

vi.mock("@/lib/tauriBridge", () => ({
  isTauriRuntime: () => false,
  broadcastEmailChanged: (...args: unknown[]) => mockBroadcastEmailChanged(...args),
  fetchImapEmailsNative: (...args: unknown[]) => mockFetchImap(...args),
  markImapEmailReadNative: (...args: unknown[]) => mockMarkImapRead(...args),
  sendSmtpEmailNative: (...args: unknown[]) => mockSendSmtp(...args),
  listenEmailOAuthCallback: vi.fn(),
  cancelEmailOAuth: vi.fn().mockResolvedValue(undefined),
  openExternalUrl: vi.fn().mockResolvedValue(undefined),
  broadcastAgendaChanged: vi.fn().mockResolvedValue(undefined),
  broadcastWorkoutTimer: vi.fn().mockResolvedValue(undefined),
  broadcastSpotifyChanged: vi.fn().mockResolvedValue(undefined),
  getSpotifySmtcStatus: vi.fn().mockResolvedValue(null),
  controlSpotifySmtc: vi.fn().mockResolvedValue(true),
  seekSpotifySmtc: vi.fn().mockResolvedValue(true),
  getSpotifyAudioPeak: vi.fn().mockResolvedValue(0),
  setSpotifyAudioVolume: vi.fn().mockResolvedValue(70),
  setSpotifyAudioMute: vi.fn().mockResolvedValue(true),
  cancelSpotifyOAuth: vi.fn().mockResolvedValue(undefined),
  listenSpotifyOAuthCallback: vi.fn(),
}));

describe("emailService — conexão IMAP/SMTP, prioridade, busca e Briefing Matinal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    settingsStore.clear();
  });

  it("interpreta remetentes e classifica assuntos prioritários corretamente", () => {
    expect(parseSenderHeader('"Banco Inter" <aviso@inter.co>')).toEqual({
      name: "Banco Inter",
      email: "aviso@inter.co",
    });
    expect(classifyEmailPriority("Sua fatura vence hoje")).toBe(true);
    expect(classifyEmailPriority("Código de verificação Google")).toBe(true);
    expect(classifyEmailPriority("Resumo semanal de novidades")).toBe(false);
  });

  it("conecta conta IMAP, sincroniza cache local, busca, marca como lido, envia e alimenta o Briefing Matinal", async () => {
    mockFetchImap.mockResolvedValueOnce([
      {
        remoteId: "101",
        senderName: "Nubank",
        senderEmail: "todomundo@nubank.com.br",
        subject: "Fatura fechada com vencimento amanhã",
        snippet: "Sua fatura já está disponível para pagamento.",
        receivedAt: "2026-12-14T08:30:00.000Z",
        isRead: false,
        isImportant: false,
      },
      {
        remoteId: "102",
        senderName: "GitHub",
        senderEmail: "noreply@github.com",
        subject: "Novo pull request aprovado",
        snippet: "PR #42 foi aprovado.",
        receivedAt: "2026-12-14T07:15:00.000Z",
        isRead: true,
        isImportant: false,
      },
    ]);

    const { account, syncedCount } = await connectEmailImap({
      provider: "gmail",
      emailAddress: "lucas@gmail.com",
      appPassword: "abcd efgh ijkl mnop",
    });

    expect(account.emailAddress).toBe("lucas@gmail.com");
    expect(syncedCount).toBe(2);
    expect(mockBroadcastEmailChanged).toHaveBeenCalled();

    const summary = await getEmailInboxSummary();
    expect(summary.connected).toBe(true);
    expect(summary.unreadCount).toBe(1);
    expect(summary.importantUnreadCount).toBe(1);
    expect(summary.prioritySubjects[0]).toContain("Nubank");

    // Integração automática com o Briefing Matinal (Etapa 17)
    const briefing = await buildDailyBriefing({ includeWeather: false });
    expect(briefing.email.connected).toBe(true);
    expect(briefing.email.unreadCount).toBe(1);
    expect(briefing.spokenText).toContain("1 mensagens não lidas");

    // Busca local offline-first
    const hits = await searchCachedEmails("nubank");
    expect(hits).toHaveLength(1);
    expect(hits[0].subject).toContain("Fatura fechada");

    // Marcar como lido
    await setEmailMessageReadState(account, hits[0], true);
    const updatedSummary = await getEmailInboxSummary();
    expect(updatedSummary.unreadCount).toBe(0);

    // Envio SMTP
    const sent = await sendEmailFromAccount({
      account,
      to: "ana@empresa.com",
      subject: "Reunião",
      body: "Confirmado às 15h!",
    });
    expect(sent.ok).toBe(true);
    expect(mockSendSmtp).toHaveBeenCalledWith(
      expect.objectContaining({
        host: "smtp.gmail.com",
        to: "ana@empresa.com",
        subject: "Reunião",
      })
    );
  });
});

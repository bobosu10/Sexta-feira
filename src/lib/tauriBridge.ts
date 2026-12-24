import { invoke } from "@tauri-apps/api/core";
import { emit, listen, type UnlistenFn } from "@tauri-apps/api/event";
import { disable, enable, isEnabled } from "@tauri-apps/plugin-autostart";
import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from "@tauri-apps/plugin-notification";
import type { AssistantMode } from "@/stores/assistantStore";
import { useHubOverlayStore } from "@/stores/hubOverlayStore";
import type { AgendaAlertPayload } from "./agendaUtils";
import type { WorkoutTimerSnapshot } from "./workoutUtils";

export type HubTabId =
  | "inicio"
  | "treinos"
  | "agenda"
  | "financeiro"
  | "spotify"
  | "whatsapp"
  | "email"
  | "configuracoes";

export interface SmtcStatus {
  available: boolean;
  isSpotify: boolean;
  sourceApp: string;
  title: string;
  artist: string;
  album: string;
  isPlaying: boolean;
  playbackStatus: string;
  thumbnailDataUrl: string | null;
  positionMs: number | null;
  durationMs: number | null;
  volumePercent?: number | null;
  isMuted?: boolean | null;
  audioPeak?: number | null;
}

export interface SpotifyOAuthCallbackResult {
  code: string;
  state: string;
}

export interface SyncedSettingsPayload {
  muted?: boolean;
  assistantMode?: AssistantMode;
  aiConfigUpdated?: boolean;
  mascotAppearanceUpdated?: boolean;
  morningBriefingEnabled?: boolean;
}

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export async function syncIslandHitbox(rect: {
  x: number;
  y: number;
  width: number;
  height: number;
}): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    await invoke("update_island_hitbox", {
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
    });
  } catch {
    // Ignora caso a janela ainda esteja montando
  }
}

export async function setIslandLayer(onTop: boolean, focus = false): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    await invoke("set_island_layer", { onTop, focus });
  } catch {
    // Ignora fora do runtime Tauri ou durante montagem
  }
}

export async function openHubWindow(tab: HubTabId = "inicio"): Promise<void> {
  if (!isTauriRuntime()) {
    useHubOverlayStore.getState().openHubOverlay(tab);
    return;
  }
  await invoke("open_hub_window", { tab });
}

export async function closeHubToIsland(): Promise<void> {
  useHubOverlayStore.getState().closeHubOverlay();
  if (!isTauriRuntime()) return;
  try {
    await invoke("close_hub_to_island");
  } catch {
    // Ignora se janela já estiver recolhida
  }
}

export async function getAppVersion(): Promise<string> {
  if (!isTauriRuntime()) return "0.10.4";
  try {
    return await invoke<string>("get_app_version");
  } catch {
    return "0.10.4";
  }
}

export async function getActiveShortcut(): Promise<string> {
  if (!isTauriRuntime()) return "Ctrl+Shift+Espaço";
  try {
    return await invoke<string>("get_active_shortcut");
  } catch {
    return "Ctrl+Shift+Espaço";
  }
}

export async function onIslandSummon(handler: (open: boolean) => void): Promise<UnlistenFn | null> {
  if (!isTauriRuntime()) return null;
  try {
    return await listen<boolean>("island:summon", (event) => {
      handler(Boolean(event.payload));
    });
  } catch {
    return null;
  }
}

export async function onIslandShortcutToggle(handler: () => void): Promise<UnlistenFn | null> {
  if (!isTauriRuntime()) return null;
  try {
    return await listen("island:toggle", () => handler());
  } catch {
    return null;
  }
}

export async function onIslandBlur(handler: () => void): Promise<UnlistenFn | null> {
  if (!isTauriRuntime()) return null;
  try {
    return await listen("island:blur", () => handler());
  } catch {
    return null;
  }
}

export async function onIslandHubReturned(handler: () => void): Promise<UnlistenFn | null> {
  if (!isTauriRuntime()) return null;
  try {
    return await listen("island:hub-returned", () => handler());
  } catch {
    return null;
  }
}

export async function onHubClosing(handler: () => void): Promise<UnlistenFn | null> {
  if (!isTauriRuntime()) return null;
  try {
    return await listen("hub:closing", () => handler());
  } catch {
    return null;
  }
}

export interface HubExpandViewport {
  width: number;
  height: number;
}

type HubExpandEventPayload =
  | HubTabId
  | {
      tab?: HubTabId;
      width?: number;
      height?: number;
    };

export async function onHubExpand(
  handler: (tab: HubTabId, targetViewport?: HubExpandViewport) => void
): Promise<UnlistenFn | null> {
  if (!isTauriRuntime()) return null;
  try {
    return await listen<HubExpandEventPayload>("hub:expand", (event) => {
      const payload = event.payload;
      if (typeof payload === "string") {
        handler(payload);
        return;
      }
      if (payload && typeof payload === "object") {
        const viewport =
          typeof payload.width === "number" &&
          typeof payload.height === "number" &&
          payload.width > 0 &&
          payload.height > 0
            ? { width: payload.width, height: payload.height }
            : undefined;
        handler(payload.tab ?? "inicio", viewport);
        return;
      }
      handler("inicio");
    });
  } catch {
    return null;
  }
}

export async function onHubCollapseRequest(handler: () => void): Promise<UnlistenFn | null> {
  if (!isTauriRuntime()) return null;
  try {
    return await listen("hub:collapse-request", () => handler());
  } catch {
    return null;
  }
}

export async function onHubNavigate(handler: (tab: HubTabId) => void): Promise<UnlistenFn | null> {
  if (!isTauriRuntime()) return null;
  try {
    return await listen<HubTabId>("hub:navigate", (event) => {
      if (event.payload) handler(event.payload);
    });
  } catch {
    return null;
  }
}

export async function broadcastSettings(payload: SyncedSettingsPayload): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    await emit("settings:updated", payload);
  } catch {
    // Sem ouvintes ativos
  }
}

export async function onSettingsUpdated(
  handler: (payload: SyncedSettingsPayload) => void
): Promise<UnlistenFn | null> {
  if (!isTauriRuntime()) return null;
  try {
    return await listen<SyncedSettingsPayload>("settings:updated", (event) => {
      if (event.payload) handler(event.payload);
    });
  } catch {
    return null;
  }
}

export async function broadcastWorkoutTimer(snapshot: WorkoutTimerSnapshot): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    await emit("workout:timer", snapshot);
  } catch {
    // Sem ouvintes ativos
  }
}

export async function onWorkoutTimerUpdate(
  handler: (snapshot: WorkoutTimerSnapshot) => void
): Promise<UnlistenFn | null> {
  if (!isTauriRuntime()) return null;
  try {
    return await listen<WorkoutTimerSnapshot>("workout:timer", (event) => {
      if (event.payload) handler(event.payload);
    });
  } catch {
    return null;
  }
}

export async function requestWorkoutTimerSync(): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    await emit("workout:timer:request-sync", { requestedAt: Date.now() });
  } catch {
    // Sem ouvintes ativos
  }
}

export async function onWorkoutTimerSyncRequest(
  handler: () => void
): Promise<UnlistenFn | null> {
  if (!isTauriRuntime()) return null;
  try {
    return await listen("workout:timer:request-sync", () => handler());
  } catch {
    return null;
  }
}

export async function broadcastAgendaChanged(): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    await emit("agenda:changed", { updatedAt: Date.now() });
  } catch {
    // Sem ouvintes ativos
  }
}

export async function onAgendaChanged(handler: () => void): Promise<UnlistenFn | null> {
  if (!isTauriRuntime()) return null;
  try {
    return await listen("agenda:changed", () => handler());
  } catch {
    return null;
  }
}

export async function broadcastAgendaAlert(payload: AgendaAlertPayload): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    await emit("agenda:alert", payload);
  } catch {
    // Sem ouvintes ativos
  }
}

export async function onAgendaAlert(
  handler: (payload: AgendaAlertPayload) => void
): Promise<UnlistenFn | null> {
  if (!isTauriRuntime()) return null;
  try {
    return await listen<AgendaAlertPayload>("agenda:alert", (event) => {
      if (event.payload) handler(event.payload);
    });
  } catch {
    return null;
  }
}

export interface AutostartStatus {
  enabled: boolean;
  targetPath: string | null;
  isDevTarget: boolean;
  needsRepair: boolean;
  disabledByTaskManager: boolean;
  message: string | null;
}

export async function getAutostartStatus(): Promise<AutostartStatus> {
  if (!isTauriRuntime()) {
    return {
      enabled: false,
      targetPath: null,
      isDevTarget: false,
      needsRepair: false,
      disabledByTaskManager: false,
      message: null,
    };
  }
  try {
    return await invoke<AutostartStatus>("get_autostart_status");
  } catch {
    try {
      const enabled = await isEnabled();
      return {
        enabled,
        targetPath: null,
        isDevTarget: false,
        needsRepair: false,
        disabledByTaskManager: false,
        message: null,
      };
    } catch {
      return {
        enabled: false,
        targetPath: null,
        isDevTarget: false,
        needsRepair: false,
        disabledByTaskManager: false,
        message: null,
      };
    }
  }
}

export async function getAutostartEnabled(): Promise<boolean> {
  const status = await getAutostartStatus();
  return status.enabled;
}

export async function setAutostartStatus(active: boolean): Promise<AutostartStatus> {
  if (!isTauriRuntime()) {
    return {
      enabled: active,
      targetPath: null,
      isDevTarget: false,
      needsRepair: false,
      disabledByTaskManager: false,
      message: active
        ? "Inicialização automática ativada."
        : "Inicialização automática desativada.",
    };
  }
  return await invoke<AutostartStatus>("set_autostart_enabled", { active });
}

export async function setAutostartEnabled(active: boolean): Promise<boolean> {
  if (!isTauriRuntime()) return active;
  try {
    const status = await setAutostartStatus(active);
    return status.enabled;
  } catch (nativeErr) {
    // Em plataformas não-Windows, faz fallback ao plugin padrão do Tauri
    const errText = nativeErr instanceof Error ? nativeErr.message : String(nativeErr);
    if (errText.includes("Autostart nativo implementado para Windows")) {
      if (active) {
        await enable();
      } else {
        await disable();
      }
      return await isEnabled();
    }
    throw nativeErr;
  }
}

export async function sendDesktopNotification(title: string, body: string): Promise<boolean> {
  if (!isTauriRuntime()) return false;
  try {
    let granted = await isPermissionGranted();
    if (!granted) {
      const permission = await requestPermission();
      granted = permission === "granted";
    }
    if (!granted) return false;
    sendNotification({ title, body });
    return true;
  } catch {
    return false;
  }
}

export async function getSpotifySmtcStatus(): Promise<SmtcStatus | null> {
  if (!isTauriRuntime()) return null;
  try {
    return await invoke<SmtcStatus>("spotify_smtc_status");
  } catch {
    return null;
  }
}

export async function controlSpotifySmtc(
  action: "play" | "pause" | "toggle" | "next" | "previous"
): Promise<boolean> {
  if (!isTauriRuntime()) {
    throw new Error("Controle nativo do Windows (SMTC) disponível no app desktop via pnpm tauri dev.");
  }
  return await invoke<boolean>("spotify_smtc_control", { action });
}

export async function seekSpotifySmtc(positionMs: number): Promise<boolean> {
  if (!isTauriRuntime()) {
    throw new Error("Controle nativo de progresso disponível no app desktop via pnpm tauri dev.");
  }
  return await invoke<boolean>("spotify_smtc_seek", {
    positionMs: Math.max(0, Math.round(positionMs)),
  });
}

export async function getSpotifyAudioPeak(): Promise<number> {
  if (!isTauriRuntime()) return 0;
  try {
    return await invoke<number>("spotify_audio_peak");
  } catch {
    return 0;
  }
}

export async function setSpotifyAudioVolume(volumePercent: number): Promise<number> {
  if (!isTauriRuntime()) {
    throw new Error("Controle nativo de volume disponível no app desktop via pnpm tauri dev.");
  }
  const clamped = Math.max(0, Math.min(100, Math.round(volumePercent)));
  return await invoke<number>("spotify_audio_set_volume", { volumePercent: clamped });
}

export async function setSpotifyAudioMute(muted: boolean): Promise<boolean> {
  if (!isTauriRuntime()) {
    throw new Error("Controle nativo de mudo disponível no app desktop via pnpm tauri dev.");
  }
  return await invoke<boolean>("spotify_audio_set_mute", { muted });
}

export async function listenSpotifyOAuthCallback(
  port: number,
  expectedState: string,
  timeoutSecs = 180
): Promise<SpotifyOAuthCallbackResult> {
  if (!isTauriRuntime()) {
    throw new Error("OAuth local disponível ao executar o app desktop via pnpm tauri dev.");
  }
  return await invoke<SpotifyOAuthCallbackResult>("spotify_oauth_listen", {
    port,
    expectedState,
    timeoutSecs,
  });
}

export async function cancelSpotifyOAuth(): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    await invoke("spotify_oauth_cancel");
  } catch {
    // Ignora caso nao haja listener ativo
  }
}

export async function listenOpenRouterOAuthCallback(
  port: number,
  timeoutSecs = 180
): Promise<SpotifyOAuthCallbackResult> {
  if (!isTauriRuntime()) {
    throw new Error("Login em 1 clique via OpenRouter disponível ao executar via pnpm tauri dev.");
  }
  return await invoke<SpotifyOAuthCallbackResult>("openrouter_oauth_listen", {
    port,
    timeoutSecs,
  });
}

export async function cancelOpenRouterOAuth(): Promise<void> {
  await cancelSpotifyOAuth();
}

export async function openExternalUrl(url: string): Promise<void> {
  if (!isTauriRuntime()) {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }
  await invoke("open_external_url", { url });
}

export async function broadcastSpotifyChanged(): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    await emit("spotify:changed", { updatedAt: Date.now() });
  } catch {
    // Sem ouvintes ativos
  }
}

export async function onSpotifyChanged(handler: () => void): Promise<UnlistenFn | null> {
  if (!isTauriRuntime()) return null;
  try {
    return await listen("spotify:changed", () => handler());
  } catch {
    return null;
  }
}

export async function broadcastWhatsAppChanged(): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    await emit("whatsapp:changed", { updatedAt: Date.now() });
  } catch {
    // Sem ouvintes ativos
  }
}

export async function onWhatsAppChanged(handler: () => void): Promise<UnlistenFn | null> {
  if (!isTauriRuntime()) return null;
  try {
    return await listen("whatsapp:changed", () => handler());
  } catch {
    return null;
  }
}

export interface GowaStartGatewayResult {
  started: boolean;
  installed: boolean;
  message: string;
}

export async function startGowaGateway(
  binaryPath?: string,
  port = 3000
): Promise<GowaStartGatewayResult> {
  if (!isTauriRuntime()) {
    return {
      started: false,
      installed: false,
      message: "Início automático do binário GOWA disponível no app desktop (pnpm tauri dev).",
    };
  }
  try {
    return await invoke<GowaStartGatewayResult>("start_gowa_gateway", {
      binaryPath: binaryPath?.trim() || null,
      port,
    });
  } catch (err) {
    return {
      started: false,
      installed: false,
      message: err instanceof Error ? err.message : "Erro ao iniciar gateway GOWA.",
    };
  }
}

export async function installGowaGateway(): Promise<GowaStartGatewayResult> {
  if (!isTauriRuntime()) {
    return {
      started: false,
      installed: false,
      message: "Instalação automática do GOWA disponível no app desktop (pnpm tauri dev).",
    };
  }
  return await invoke<GowaStartGatewayResult>("install_gowa_gateway");
}

export interface EmailOAuthCallbackResult {
  code: string;
  state: string;
}

export interface ImapFetchedEmailPayload {
  remoteId: string;
  senderName: string;
  senderEmail: string;
  subject: string;
  snippet: string;
  receivedAt: string;
  isRead: boolean;
  isImportant: boolean;
}

export interface SmtpSendPayload {
  host: string;
  port: number;
  username: string;
  password: string;
  fromName?: string;
  to: string;
  subject: string;
  body: string;
}

export interface SmtpSendResultPayload {
  sent: boolean;
  message: string;
}

export async function listenEmailOAuthCallback(
  port: number,
  expectedState: string,
  timeoutSecs = 180
): Promise<EmailOAuthCallbackResult> {
  if (!isTauriRuntime()) {
    throw new Error("Login OAuth local de E-mail requer o aplicativo desktop Sexta-Feira.");
  }
  return await invoke<EmailOAuthCallbackResult>("email_oauth_listen", {
    port,
    expectedState,
    timeoutSecs,
  });
}

export async function cancelEmailOAuth(): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    await invoke("email_oauth_cancel");
  } catch {
    // Sem fluxo OAuth ativo
  }
}

export async function fetchImapEmailsNative(req: {
  host: string;
  port: number;
  username: string;
  password: string;
  limit?: number;
}): Promise<ImapFetchedEmailPayload[]> {
  if (!isTauriRuntime()) {
    throw new Error("Sincronização IMAP nativa requer o aplicativo desktop Sexta-Feira.");
  }
  return await invoke<ImapFetchedEmailPayload[]>("email_imap_fetch", { req });
}

export async function markImapEmailReadNative(req: {
  host: string;
  port: number;
  username: string;
  password: string;
  uid: string;
  read: boolean;
}): Promise<boolean> {
  if (!isTauriRuntime()) return false;
  return await invoke<boolean>("email_imap_mark_read", { req });
}

export async function sendSmtpEmailNative(req: SmtpSendPayload): Promise<SmtpSendResultPayload> {
  if (!isTauriRuntime()) {
    throw new Error("Envio SMTP nativo requer o aplicativo desktop Sexta-Feira.");
  }
  return await invoke<SmtpSendResultPayload>("email_smtp_send", { req });
}

export async function broadcastEmailChanged(): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    await emit("email:changed", { updatedAt: Date.now() });
  } catch {
    // Sem ouvintes ativos
  }
}

export async function onEmailChanged(handler: () => void): Promise<UnlistenFn | null> {
  if (!isTauriRuntime()) return null;
  try {
    return await listen("email:changed", () => handler());
  } catch {
    return null;
  }
}

export async function broadcastAuthChanged(): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    await emit("auth:changed", { updatedAt: Date.now() });
  } catch {
    // Sem ouvintes ativos
  }
}

export async function onAuthChanged(handler: () => void): Promise<UnlistenFn | null> {
  if (!isTauriRuntime()) return null;
  try {
    return await listen("auth:changed", () => handler());
  } catch {
    return null;
  }
}

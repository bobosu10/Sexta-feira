import { invoke } from "@tauri-apps/api/core";
import { emit, listen, type UnlistenFn } from "@tauri-apps/api/event";
import { disable, enable, isEnabled } from "@tauri-apps/plugin-autostart";
import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from "@tauri-apps/plugin-notification";
import type { AssistantMode } from "@/stores/assistantStore";
import type { AgendaAlertPayload } from "./agendaUtils";
import type { WorkoutTimerSnapshot } from "./workoutUtils";

export type HubTabId = "inicio" | "treinos" | "agenda" | "financeiro" | "configuracoes";

export interface SyncedSettingsPayload {
  muted?: boolean;
  assistantMode?: AssistantMode;
  aiConfigUpdated?: boolean;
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
    const url = new URL(window.location.href);
    url.searchParams.set("window", "hub");
    url.searchParams.set("tab", tab);
    window.open(url.toString(), "_blank");
    return;
  }
  await invoke("open_hub_window", { tab });
}

export async function getAppVersion(): Promise<string> {
  if (!isTauriRuntime()) return "0.9.2";
  try {
    return await invoke<string>("get_app_version");
  } catch {
    return "0.9.2";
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

export async function startNativeVoiceRecognition(): Promise<string> {
  if (!isTauriRuntime()) {
    throw new Error("Reconhecimento nativo disponível apenas no aplicativo desktop.");
  }
  return await invoke<string>("start_native_voice_recognition");
}

export async function stopNativeVoiceRecognition(): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    await invoke("stop_native_voice_recognition");
  } catch {
    // Ignora caso ja parado
  }
}

export async function onVoiceInterim(handler: (text: string) => void): Promise<UnlistenFn | null> {
  if (!isTauriRuntime()) return null;
  try {
    return await listen<string>("voice:interim", (event) => {
      if (event.payload) handler(event.payload);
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

export async function getAutostartEnabled(): Promise<boolean> {
  if (!isTauriRuntime()) return false;
  try {
    return await isEnabled();
  } catch {
    return false;
  }
}

export async function setAutostartEnabled(active: boolean): Promise<boolean> {
  if (!isTauriRuntime()) return active;
  if (active) {
    await enable();
  } else {
    await disable();
  }
  return await isEnabled();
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

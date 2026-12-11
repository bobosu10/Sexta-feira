import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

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

export async function onIslandShortcutToggle(handler: () => void): Promise<UnlistenFn | null> {
  if (!isTauriRuntime()) return null;
  try {
    return await listen("island:toggle", () => handler());
  } catch {
    return null;
  }
}

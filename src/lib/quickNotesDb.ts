import { getSetting, setSetting } from "./database";
import { sanitizeExternalText } from "./security/inputGuards";

export const QUICK_NOTES_SETTING_KEY = "hub_quick_notes";

export interface QuickNoteItem {
  id: string;
  text: string;
  pinned: boolean;
  createdAt: string;
}

function createNoteId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `note_${crypto.randomUUID()}`;
  }
  return `note_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function listQuickNotes(): Promise<QuickNoteItem[]> {
  try {
    const raw = await getSetting(QUICK_NOTES_SETTING_KEY, "[]");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is QuickNoteItem =>
          Boolean(item) &&
          typeof item.id === "string" &&
          typeof item.text === "string" &&
          typeof item.createdAt === "string"
      )
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.createdAt.localeCompare(a.createdAt);
      });
  } catch {
    return [];
  }
}

export async function addQuickNote(rawText: string): Promise<QuickNoteItem> {
  const text = sanitizeExternalText(rawText, 240);
  if (!text) {
    throw new Error("Digite o texto da nota rápida.");
  }
  const existing = await listQuickNotes();
  const item: QuickNoteItem = {
    id: createNoteId(),
    text,
    pinned: false,
    createdAt: new Date().toISOString(),
  };
  const next = [item, ...existing].slice(0, 40);
  await setSetting(QUICK_NOTES_SETTING_KEY, JSON.stringify(next));
  return item;
}

export async function togglePinQuickNote(id: string): Promise<QuickNoteItem[]> {
  const existing = await listQuickNotes();
  const next = existing
    .map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n))
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.createdAt.localeCompare(a.createdAt);
    });
  await setSetting(QUICK_NOTES_SETTING_KEY, JSON.stringify(next));
  return next;
}

export async function deleteQuickNote(id: string): Promise<QuickNoteItem[]> {
  const existing = await listQuickNotes();
  const next = existing.filter((n) => n.id !== id);
  await setSetting(QUICK_NOTES_SETTING_KEY, JSON.stringify(next));
  return next;
}

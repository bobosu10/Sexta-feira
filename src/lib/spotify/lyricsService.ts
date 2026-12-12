export interface SyncedLyricLine {
  timeMs: number;
  text: string;
}

export type LyricsStatus = "found" | "instrumental" | "not-found";

export interface TrackLyricsResult {
  status: LyricsStatus;
  syncedLines: SyncedLyricLine[];
  plainLines: string[];
  source: "lrclib" | null;
}

interface LrcLibRecord {
  id?: number;
  trackName?: string;
  artistName?: string;
  duration?: number;
  instrumental?: boolean;
  plainLyrics?: string | null;
  syncedLyrics?: string | null;
}

const LRCLIB_BASE = "https://lrclib.net/api";
const lyricsCache = new Map<string, TrackLyricsResult>();

/**
 * Remove sufixos comuns de streaming (" - Remastered 2011", " (feat. ...)", " [Live]")
 * para melhorar a taxa de acerto quando a busca exata falha.
 */
export function normalizeTrackQuery(raw: string): string {
  return raw
    .replace(/\s*\((?:feat\.?|ft\.?|with\s+|ao vivo|live|remaster(?:ed)?|deluxe|radio edit|acoustic|acústico)[^)]*\)/gi, "")
    .replace(/\s*\[(?:feat\.?|ft\.?|live|ao vivo|remaster(?:ed)?|deluxe|radio edit)[^\]]*\]/gi, "")
    .replace(/\s*[-–—]\s*(?:remaster(?:ed)?|ao vivo|live|single version|radio edit|deluxe|acoustic|acústico).*$/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildLyricsCacheKey(title: string, artist: string): string {
  return `${artist.trim().toLowerCase()}::${title.trim().toLowerCase()}`;
}

/**
 * Faz o parse de letras sincronizadas no padrão LRC ("[mm:ss.xx] Verso").
 */
export function parseSyncedLyrics(lrc: string): SyncedLyricLine[] {
  if (!lrc || !lrc.trim()) return [];
  const lines: SyncedLyricLine[] = [];
  const tagRegex = /\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]/g;

  for (const rawLine of lrc.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const timestamps: number[] = [];
    let match: RegExpExecArray | null;
    tagRegex.lastIndex = 0;

    while ((match = tagRegex.exec(trimmed)) !== null) {
      const minutes = Number.parseInt(match[1], 10);
      const seconds = Number.parseInt(match[2], 10);
      const fracRaw = match[3] ?? "0";
      const millis =
        fracRaw.length === 1
          ? Number.parseInt(fracRaw, 10) * 100
          : fracRaw.length === 2
            ? Number.parseInt(fracRaw, 10) * 10
            : Number.parseInt(fracRaw.slice(0, 3), 10);

      if (Number.isFinite(minutes) && Number.isFinite(seconds) && Number.isFinite(millis)) {
        timestamps.push(minutes * 60_000 + seconds * 1000 + millis);
      }
    }

    if (timestamps.length === 0) continue;
    const text = trimmed.replace(tagRegex, "").trim();
    if (!text) continue;

    for (const timeMs of timestamps) {
      lines.push({ timeMs, text });
    }
  }

  lines.sort((a, b) => a.timeMs - b.timeMs);
  return lines;
}

/**
 * Encontra o índice da linha ativa para a posição atual da faixa.
 */
export function findActiveLyricIndex(lines: SyncedLyricLine[], currentMs: number): number {
  if (lines.length === 0) return -1;
  // Pequeno avanço de 180ms para compensar leitura humana e latência de tela
  const target = currentMs + 180;
  let active = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].timeMs <= target) {
      active = i;
    } else {
      break;
    }
  }
  return active;
}

function recordToLyricsResult(record: LrcLibRecord | null): TrackLyricsResult | null {
  if (!record) return null;
  if (record.instrumental) {
    return {
      status: "instrumental",
      syncedLines: [],
      plainLines: [],
      source: "lrclib",
    };
  }

  const syncedLines = record.syncedLyrics ? parseSyncedLyrics(record.syncedLyrics) : [];
  const plainLines = record.plainLyrics
    ? record.plainLyrics
        .split(/\r?\n/)
        .map((line) => line.trim())
    : [];

  if (syncedLines.length === 0 && plainLines.filter(Boolean).length === 0) {
    return null;
  }

  return {
    status: "found",
    syncedLines,
    plainLines,
    source: "lrclib",
  };
}

function pickBestSearchMatch(records: LrcLibRecord[], durationSec?: number): LrcLibRecord | null {
  if (!Array.isArray(records) || records.length === 0) return null;

  const scored = records
    .map((rec) => {
      let score = 0;
      if (rec.syncedLyrics && rec.syncedLyrics.trim()) score += 40;
      else if (rec.plainLyrics && rec.plainLyrics.trim()) score += 20;
      else if (rec.instrumental) score += 10;

      if (durationSec && durationSec > 0 && typeof rec.duration === "number") {
        const diff = Math.abs(rec.duration - durationSec);
        if (diff <= 3) score += 25;
        else if (diff <= 10) score += 12;
        else if (diff > 30) score -= 15;
      }
      return { rec, score };
    })
    .sort((a, b) => b.score - a.score);

  return scored[0]?.score > 0 ? scored[0].rec : null;
}

export function clearLyricsCache(): void {
  lyricsCache.clear();
}

export function getCachedLyrics(title: string, artist: string): TrackLyricsResult | null {
  const key = buildLyricsCacheKey(title, artist);
  return lyricsCache.get(key) ?? null;
}

/**
 * Busca letra sincronizada (ou simples) via LRCLIB (API pública, sem chave) com cache em memória.
 */
export async function fetchTrackLyrics(
  title: string,
  artist: string,
  durationMs?: number,
  signal?: AbortSignal
): Promise<TrackLyricsResult> {
  const cleanTitle = title.trim();
  const cleanArtist = artist.trim();

  if (!cleanTitle) {
    return { status: "not-found", syncedLines: [], plainLines: [], source: null };
  }

  const cacheKey = buildLyricsCacheKey(cleanTitle, cleanArtist);
  const cached = lyricsCache.get(cacheKey);
  if (cached) return cached;

  const durationSec =
    typeof durationMs === "number" && durationMs > 0 ? Math.round(durationMs / 1000) : undefined;

  // 1) Tentativa exata via /api/get (quando temos artista + título)
  if (cleanArtist) {
    const exactParams = new URLSearchParams({
      track_name: cleanTitle,
      artist_name: cleanArtist,
    });
    if (durationSec) exactParams.set("duration", String(durationSec));

    const exactRes = await fetch(`${LRCLIB_BASE}/get?${exactParams.toString()}`, {
      signal,
      headers: { Accept: "application/json" },
    });

    if (exactRes.ok) {
      const record = (await exactRes.json()) as LrcLibRecord;
      const parsed = recordToLyricsResult(record);
      if (parsed) {
        lyricsCache.set(cacheKey, parsed);
        return parsed;
      }
    } else if (exactRes.status !== 404) {
      throw new Error(`Erro ao consultar letras (HTTP ${exactRes.status}).`);
    }
  }

  // 2) Fallback com busca flexível (limpando sufixos como "(feat. ...)" / "- Remastered")
  const normTitle = normalizeTrackQuery(cleanTitle) || cleanTitle;
  const primaryArtist = cleanArtist.split(/[,&•]/)[0]?.trim() || cleanArtist;

  const searchParams = new URLSearchParams({ track_name: normTitle });
  if (primaryArtist) searchParams.set("artist_name", primaryArtist);

  const searchRes = await fetch(`${LRCLIB_BASE}/search?${searchParams.toString()}`, {
    signal,
    headers: { Accept: "application/json" },
  });

  if (searchRes.ok) {
    const list = (await searchRes.json()) as LrcLibRecord[];
    const best = pickBestSearchMatch(list, durationSec);
    const parsed = recordToLyricsResult(best);
    if (parsed) {
      lyricsCache.set(cacheKey, parsed);
      return parsed;
    }
  } else if (searchRes.status !== 404) {
    throw new Error(`Erro ao buscar letras (HTTP ${searchRes.status}).`);
  }

  const notFound: TrackLyricsResult = {
    status: "not-found",
    syncedLines: [],
    plainLines: [],
    source: null,
  };
  lyricsCache.set(cacheKey, notFound);
  return notFound;
}

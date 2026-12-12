import {
  broadcastSpotifyChanged,
  controlSpotifySmtc,
  getSpotifySmtcStatus,
  isTauriRuntime,
  seekSpotifySmtc,
  setSpotifyAudioMute,
  setSpotifyAudioVolume,
} from "@/lib/tauriBridge";
import {
  checkSpotifyTrackSaved,
  fetchSpotifyPlaybackState,
  searchSpotifyCatalog,
  setSpotifyTrackSaved,
  SpotifyApiError,
  spotifyApiNext,
  spotifyApiPause,
  spotifyApiPlay,
  spotifyApiPrevious,
  spotifyApiSeek,
  spotifyApiSetRepeat,
  spotifyApiSetShuffle,
  spotifyApiSetVolume,
} from "./spotifyApi";
import { loadSpotifyAuth } from "./spotifyAuth";

export type SpotifyPlaybackSource = "none" | "windows-smtc" | "spotify-api";

export interface UnifiedSpotifyPlayback {
  available: boolean;
  source: SpotifyPlaybackSource;
  isSpotifyApp: boolean;
  sourceAppLabel: string;
  trackId: string | null;
  trackUri: string | null;
  title: string;
  artist: string;
  album: string;
  artworkUrl: string | null;
  isPlaying: boolean;
  progressMs: number;
  durationMs: number;
  syncedAtMs: number;
  volumePercent: number | null;
  isMuted: boolean;
  audioPeak: number;
  shuffleState: boolean;
  repeatState: "off" | "context" | "track";
  deviceId: string | null;
  deviceName: string | null;
  isLiked: boolean;
}

export const EMPTY_SPOTIFY_PLAYBACK: UnifiedSpotifyPlayback = {
  available: false,
  source: "none",
  isSpotifyApp: false,
  sourceAppLabel: "",
  trackId: null,
  trackUri: null,
  title: "",
  artist: "",
  album: "",
  artworkUrl: null,
  isPlaying: false,
  progressMs: 0,
  durationMs: 0,
  syncedAtMs: 0,
  volumePercent: null,
  isMuted: false,
  audioPeak: 0,
  shuffleState: false,
  repeatState: "off",
  deviceId: null,
  deviceName: null,
  isLiked: false,
};

export function formatTrackTime(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "0:00";
  const safeSec = Math.floor(ms / 1000);
  const mins = Math.floor(safeSec / 60);
  const secs = safeSec % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export async function getUnifiedSpotifyPlayback(): Promise<UnifiedSpotifyPlayback> {
  const [auth, smtc] = await Promise.all([loadSpotifyAuth(), getSpotifySmtcStatus()]);

  if (auth.connected) {
    try {
      const apiState = await fetchSpotifyPlaybackState();
      if (apiState?.track) {
        let isLiked = false;
        try {
          isLiked = await checkSpotifyTrackSaved(apiState.track.id);
        } catch {
          isLiked = false;
        }
        return {
          available: true,
          source: "spotify-api",
          isSpotifyApp: true,
          sourceAppLabel: apiState.device?.name || "Spotify Web API",
          trackId: apiState.track.id,
          trackUri: apiState.track.uri,
          title: apiState.track.name,
          artist: apiState.track.artists,
          album: apiState.track.album,
          artworkUrl: apiState.track.albumArtUrl || smtc?.thumbnailDataUrl || null,
          isPlaying: apiState.isPlaying,
          progressMs: apiState.progressMs,
          durationMs: apiState.durationMs,
          syncedAtMs: Date.now(),
          volumePercent: apiState.device?.volumePercent ?? smtc?.volumePercent ?? null,
          isMuted: smtc?.isMuted ?? (apiState.device?.volumePercent === 0),
          audioPeak: smtc?.audioPeak ?? 0,
          shuffleState: apiState.shuffleState,
          repeatState: apiState.repeatState,
          deviceId: apiState.device?.id ?? null,
          deviceName: apiState.device?.name ?? null,
          isLiked,
        };
      }
    } catch {
      // Se Web API estiver indisponivel/offline, cai suavemente para SMTC local do Windows
    }
  }

  if (smtc && smtc.available) {
    return {
      available: true,
      source: "windows-smtc",
      isSpotifyApp: smtc.isSpotify,
      sourceAppLabel: smtc.isSpotify ? "Spotify (Windows)" : smtc.sourceApp || "Mídia do Windows",
      trackId: null,
      trackUri: null,
      title: smtc.title || "Reprodução ativa",
      artist: smtc.artist || (smtc.isSpotify ? "Spotify" : "Windows"),
      album: smtc.album || "",
      artworkUrl: smtc.thumbnailDataUrl,
      isPlaying: smtc.isPlaying,
      progressMs: smtc.positionMs ?? 0,
      durationMs: smtc.durationMs ?? 0,
      syncedAtMs: Date.now(),
      volumePercent: smtc.volumePercent ?? null,
      isMuted: smtc.isMuted ?? false,
      audioPeak: smtc.audioPeak ?? 0,
      shuffleState: false,
      repeatState: "off",
      deviceId: null,
      deviceName: smtc.isSpotify ? "Spotify Desktop" : smtc.sourceApp || "Windows",
      isLiked: false,
    };
  }

  return EMPTY_SPOTIFY_PLAYBACK;
}

export type HybridMediaAction = "play" | "pause" | "toggle" | "next" | "previous";

export async function controlHybridSpotify(
  action: HybridMediaAction,
  currentIsPlaying?: boolean
): Promise<{ via: SpotifyPlaybackSource; summary: string }> {
  const auth = await loadSpotifyAuth();

  if (auth.connected) {
    try {
      const resolvedAction =
        action === "toggle" ? (currentIsPlaying ? "pause" : "play") : action;

      if (resolvedAction === "play") await spotifyApiPlay();
      else if (resolvedAction === "pause") await spotifyApiPause();
      else if (resolvedAction === "next") await spotifyApiNext();
      else if (resolvedAction === "previous") await spotifyApiPrevious();

      await broadcastSpotifyChanged();
      return {
        via: "spotify-api",
        summary: describeControlAction(resolvedAction),
      };
    } catch (err) {
      // Fallback automatico para Windows SMTC quando conta for Free (403) ou sem device ativo na API (404)
      const canFallback =
        isTauriRuntime() &&
        err instanceof SpotifyApiError &&
        (err.status === 403 || err.status === 404);
      if (!canFallback) {
        throw err;
      }
    }
  }

  await controlSpotifySmtc(action);
  await broadcastSpotifyChanged();
  return {
    via: "windows-smtc",
    summary: describeControlAction(action),
  };
}

function describeControlAction(action: HybridMediaAction): string {
  switch (action) {
    case "play":
      return "Reprodução retomada no Spotify.";
    case "pause":
      return "Música pausada no Spotify.";
    case "toggle":
      return "Reprodução alternada no Spotify.";
    case "next":
      return "Pulando para a próxima faixa.";
    case "previous":
      return "Voltando para a faixa anterior.";
  }
}

export async function searchAndPlayOnSpotify(query: string): Promise<string> {
  const auth = await loadSpotifyAuth();
  if (!auth.connected) {
    throw new Error(
      "Para buscar e tocar músicas específicas por nome, conecte sua conta Spotify na aba Spotify do Hub (controles Play/Pause/Próxima já funcionam sem login)."
    );
  }

  const clean = query.trim();
  const wantsPlaylist = /\bplaylist\b/i.test(clean);
  const searchTerm = clean.replace(/^playlist\s+/i, "").trim() || clean;
  const results = await searchSpotifyCatalog(searchTerm, 5);

  if (wantsPlaylist && results.playlists[0]) {
    const pl = results.playlists[0];
    await spotifyApiPlay({ contextUri: pl.uri });
    await broadcastSpotifyChanged();
    return `Tocando playlist "${pl.name}" no Spotify.`;
  }

  if (results.tracks[0]) {
    const track = results.tracks[0];
    await spotifyApiPlay({ uris: [track.uri] });
    await broadcastSpotifyChanged();
    return `Tocando "${track.name}" — ${track.artists} no Spotify.`;
  }

  if (results.playlists[0]) {
    const pl = results.playlists[0];
    await spotifyApiPlay({ contextUri: pl.uri });
    await broadcastSpotifyChanged();
    return `Tocando playlist "${pl.name}" no Spotify.`;
  }

  throw new Error(`Não encontrei nenhuma música ou playlist para "${clean}" no Spotify.`);
}

export async function likeCurrentSpotifyTrack(): Promise<string> {
  const auth = await loadSpotifyAuth();
  if (!auth.connected) {
    throw new Error("Conecte sua conta Spotify no Hub para curtir faixas na sua biblioteca.");
  }

  const playback = await fetchSpotifyPlaybackState();
  if (!playback?.track) {
    throw new Error("Nenhuma música ativa no Spotify no momento para curtir.");
  }

  await setSpotifyTrackSaved(playback.track.id, true);
  await broadcastSpotifyChanged();
  return `"${playback.track.name}" (${playback.track.artists}) adicionada às suas Músicas Curtidas!`;
}

export async function seekHybridSpotify(positionMs: number): Promise<void> {
  const clamped = Math.max(0, Math.round(positionMs));
  const auth = await loadSpotifyAuth();

  if (auth.connected) {
    try {
      await spotifyApiSeek(clamped);
      await broadcastSpotifyChanged();
      return;
    } catch (err) {
      const canFallback =
        isTauriRuntime() &&
        err instanceof SpotifyApiError &&
        (err.status === 403 || err.status === 404);
      if (!canFallback) throw err;
    }
  }

  await seekSpotifySmtc(clamped);
  await broadcastSpotifyChanged();
}

export async function setSpotifyVolumeHybrid(volumePercent: number): Promise<string> {
  const clamped = Math.max(0, Math.min(100, Math.round(volumePercent)));
  const auth = await loadSpotifyAuth();

  if (auth.connected) {
    try {
      await spotifyApiSetVolume(clamped);
      await broadcastSpotifyChanged();
      return `Volume do Spotify ajustado para ${clamped}%.`;
    } catch (err) {
      const canFallback =
        isTauriRuntime() &&
        err instanceof SpotifyApiError &&
        (err.status === 403 || err.status === 404);
      if (!canFallback) throw err;
    }
  }

  await setSpotifyAudioVolume(clamped);
  await broadcastSpotifyChanged();
  return `Volume do Spotify ajustado para ${clamped}%.`;
}

export async function setSpotifyMuteHybrid(
  muted: boolean,
  restoreVolumePercent = 65
): Promise<boolean> {
  if (isTauriRuntime()) {
    await setSpotifyAudioMute(muted);
    await broadcastSpotifyChanged();
    return muted;
  }

  const auth = await loadSpotifyAuth();
  if (auth.connected) {
    await spotifyApiSetVolume(muted ? 0 : Math.max(10, restoreVolumePercent));
    await broadcastSpotifyChanged();
    return muted;
  }

  throw new Error("Controle de mudo disponível no app desktop ou com conta Spotify conectada.");
}

export {
  spotifyApiPlay,
  spotifyApiSeek,
  spotifyApiSetRepeat,
  spotifyApiSetShuffle,
  spotifyApiSetVolume,
  setSpotifyTrackSaved,
};

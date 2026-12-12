import { create } from "zustand";
import {
  EMPTY_SPOTIFY_AUTH,
  loadSpotifyAuth,
  type SpotifyAuthState,
} from "@/lib/spotify/spotifyAuth";
import {
  controlHybridSpotify,
  EMPTY_SPOTIFY_PLAYBACK,
  getUnifiedSpotifyPlayback,
  seekHybridSpotify,
  setSpotifyMuteHybrid,
  setSpotifyTrackSaved,
  setSpotifyVolumeHybrid,
  spotifyApiSetRepeat,
  spotifyApiSetShuffle,
  type HybridMediaAction,
  type UnifiedSpotifyPlayback,
} from "@/lib/spotify/spotifyService";
import { broadcastSpotifyChanged } from "@/lib/tauriBridge";

interface SpotifyStoreState {
  auth: SpotifyAuthState;
  playback: UnifiedSpotifyPlayback;
  audioPeak: number;
  lastNonZeroVolume: number;
  loading: boolean;
  actionBusy: boolean;
  errorMessage: string | null;
  lastSyncedAt: number;
  seekLockUntil: number;
  setAudioPeak: (peak: number) => void;
  refreshAuth: () => Promise<SpotifyAuthState>;
  refreshPlayback: (silent?: boolean) => Promise<UnifiedSpotifyPlayback>;
  runControl: (action: HybridMediaAction) => Promise<void>;
  toggleLikeCurrent: () => Promise<void>;
  setVolume: (volumePercent: number) => Promise<void>;
  toggleMute: () => Promise<void>;
  seekTo: (positionMs: number) => Promise<void>;
  toggleShuffle: () => Promise<void>;
  cycleRepeat: () => Promise<void>;
  clearError: () => void;
}

export const useSpotifyStore = create<SpotifyStoreState>((set, get) => ({
  auth: { ...EMPTY_SPOTIFY_AUTH },
  playback: { ...EMPTY_SPOTIFY_PLAYBACK },
  audioPeak: 0,
  lastNonZeroVolume: 70,
  loading: false,
  actionBusy: false,
  errorMessage: null,
  lastSyncedAt: 0,
  seekLockUntil: 0,

  setAudioPeak: (peak) => {
    const safe = Number.isFinite(peak) ? Math.max(0, Math.min(1, peak)) : 0;
    set({ audioPeak: safe });
  },

  refreshAuth: async () => {
    const auth = await loadSpotifyAuth();
    set({ auth });
    return auth;
  },

  refreshPlayback: async (silent = true) => {
    if (!silent) set({ loading: true });
    try {
      const [auth, playback] = await Promise.all([
        loadSpotifyAuth(),
        getUnifiedSpotifyPlayback(),
      ]);
      const prevState = get();
      const now = Date.now();
      const sameTrack =
        prevState.playback.available &&
        playback.available &&
        prevState.playback.title === playback.title &&
        prevState.playback.artist === playback.artist;

      // Protege contra snapshot atrasado do SMTC/API sobrescrevendo o seek recem-feito pelo usuario
      let mergedPlayback = playback;
      if (sameTrack && now < prevState.seekLockUntil) {
        const elapsed =
          prevState.playback.isPlaying && prevState.playback.syncedAtMs > 0
            ? Math.max(0, now - prevState.playback.syncedAtMs)
            : 0;
        const lockedPos = Math.min(
          playback.durationMs || prevState.playback.durationMs || Number.MAX_SAFE_INTEGER,
          prevState.playback.progressMs + elapsed
        );
        mergedPlayback = {
          ...playback,
          progressMs: lockedPos,
          syncedAtMs: now,
        };
      }

      const nextNonZero =
        typeof mergedPlayback.volumePercent === "number" && mergedPlayback.volumePercent > 0
          ? mergedPlayback.volumePercent
          : prevState.lastNonZeroVolume;

      set({
        auth,
        playback: mergedPlayback,
        audioPeak: mergedPlayback.isPlaying ? mergedPlayback.audioPeak : 0,
        lastNonZeroVolume: nextNonZero,
        lastSyncedAt: now,
        ...(sameTrack ? {} : { seekLockUntil: 0 }),
        ...(silent ? {} : { loading: false }),
      });
      return mergedPlayback;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao atualizar Spotify.";
      if (!silent) {
        set({ loading: false, errorMessage: msg });
      }
      return get().playback;
    }
  },

  runControl: async (action) => {
    set({ actionBusy: true, errorMessage: null });
    try {
      const current = get().playback;
      const now = Date.now();
      const currentInterpPos =
        current.isPlaying && current.syncedAtMs > 0
          ? Math.min(
              current.durationMs || Number.MAX_SAFE_INTEGER,
              current.progressMs + Math.max(0, now - current.syncedAtMs)
            )
          : current.progressMs;

      await controlHybridSpotify(action, current.isPlaying);

      // Atualizacao otimista imediata mantendo o relogio perfeitamente alinhado
      if (action === "play") {
        set((s) => ({
          playback: { ...s.playback, isPlaying: true, syncedAtMs: now },
        }));
      } else if (action === "pause") {
        set((s) => ({
          audioPeak: 0,
          playback: {
            ...s.playback,
            isPlaying: false,
            progressMs: currentInterpPos,
            syncedAtMs: now,
          },
        }));
      } else if (action === "toggle") {
        const nextPlaying = !current.isPlaying;
        set((s) => ({
          audioPeak: nextPlaying ? s.audioPeak : 0,
          playback: {
            ...s.playback,
            isPlaying: nextPlaying,
            progressMs: currentInterpPos,
            syncedAtMs: now,
          },
        }));
      }

      window.setTimeout(() => {
        void get().refreshPlayback(true);
      }, 360);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Não foi possível controlar o Spotify.";
      set({ errorMessage: msg });
      throw err;
    } finally {
      set({ actionBusy: false });
    }
  },

  toggleLikeCurrent: async () => {
    const { playback, auth } = get();
    if (!auth.connected || !playback.trackId) {
      const msg = "Conecte sua conta Spotify no Hub para curtir faixas.";
      set({ errorMessage: msg });
      throw new Error(msg);
    }
    const nextLiked = !playback.isLiked;
    set({ actionBusy: true, errorMessage: null });
    try {
      await setSpotifyTrackSaved(playback.trackId, nextLiked);
      set((s) => ({ playback: { ...s.playback, isLiked: nextLiked } }));
      await broadcastSpotifyChanged();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao curtir faixa no Spotify.";
      set({ errorMessage: msg });
      throw err;
    } finally {
      set({ actionBusy: false });
    }
  },

  setVolume: async (volumePercent) => {
    const clamped = Math.max(0, Math.min(100, Math.round(volumePercent)));
    set((s) => ({
      errorMessage: null,
      lastNonZeroVolume: clamped > 0 ? clamped : s.lastNonZeroVolume,
      playback: {
        ...s.playback,
        volumePercent: clamped,
        isMuted: clamped === 0,
      },
    }));
    try {
      await setSpotifyVolumeHybrid(clamped);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao ajustar volume no Spotify.";
      set({ errorMessage: msg });
      throw err;
    }
  },

  toggleMute: async () => {
    const { playback, lastNonZeroVolume } = get();
    const currentlyMuted = playback.isMuted || playback.volumePercent === 0;
    const nextMuted = !currentlyMuted;

    set((s) => ({
      errorMessage: null,
      playback: {
        ...s.playback,
        isMuted: nextMuted,
        volumePercent: nextMuted
          ? s.playback.volumePercent ?? lastNonZeroVolume
          : Math.max(10, s.playback.volumePercent || lastNonZeroVolume),
      },
    }));

    try {
      await setSpotifyMuteHybrid(nextMuted, lastNonZeroVolume);
      window.setTimeout(() => {
        void get().refreshPlayback(true);
      }, 220);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao silenciar/ativar som do Spotify.";
      set({ errorMessage: msg });
      throw err;
    }
  },

  seekTo: async (positionMs) => {
    const duration = get().playback.durationMs;
    const clamped = Math.max(
      0,
      duration > 0 ? Math.min(duration, Math.round(positionMs)) : Math.round(positionMs)
    );
    const now = Date.now();
    set((s) => ({
      errorMessage: null,
      seekLockUntil: now + 1850,
      playback: { ...s.playback, progressMs: clamped, syncedAtMs: now },
    }));
    try {
      await seekHybridSpotify(clamped);
      window.setTimeout(() => {
        void get().refreshPlayback(true);
      }, 1900);
    } catch (err) {
      set({ seekLockUntil: 0 });
      const msg = err instanceof Error ? err.message : "Erro ao alterar ponto da música.";
      set({ errorMessage: msg });
      throw err;
    }
  },

  toggleShuffle: async () => {
    const next = !get().playback.shuffleState;
    set({ actionBusy: true, errorMessage: null });
    try {
      await spotifyApiSetShuffle(next);
      set((s) => ({ playback: { ...s.playback, shuffleState: next } }));
      await broadcastSpotifyChanged();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao alternar modo aleatório.";
      set({ errorMessage: msg });
      throw err;
    } finally {
      set({ actionBusy: false });
    }
  },

  cycleRepeat: async () => {
    const current = get().playback.repeatState;
    const next: "off" | "context" | "track" =
      current === "off" ? "context" : current === "context" ? "track" : "off";
    set({ actionBusy: true, errorMessage: null });
    try {
      await spotifyApiSetRepeat(next);
      set((s) => ({ playback: { ...s.playback, repeatState: next } }));
      await broadcastSpotifyChanged();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao alterar repetição.";
      set({ errorMessage: msg });
      throw err;
    } finally {
      set({ actionBusy: false });
    }
  },

  clearError: () => set({ errorMessage: null }),
}));

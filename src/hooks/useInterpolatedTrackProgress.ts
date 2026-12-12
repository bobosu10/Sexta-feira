import { useEffect, useState } from "react";
import type { UnifiedSpotifyPlayback } from "@/lib/spotify/spotifyService";

/**
 * Calcula a posicao da faixa em tempo real (tick de 250ms enquanto tocando),
 * eliminando o atraso entre polls de SMTC/Web API.
 */
export function useInterpolatedTrackProgress(
  playback: Pick<UnifiedSpotifyPlayback, "progressMs" | "durationMs" | "isPlaying" | "syncedAtMs">,
  paused = false
): number {
  const computeNow = () => {
    const base = Math.max(0, playback.progressMs || 0);
    if (!playback.isPlaying || paused || !playback.syncedAtMs) {
      return playback.durationMs > 0 ? Math.min(base, playback.durationMs) : base;
    }
    const elapsed = Math.max(0, Date.now() - playback.syncedAtMs);
    const live = base + elapsed;
    return playback.durationMs > 0 ? Math.min(live, playback.durationMs) : live;
  };

  const [displayMs, setDisplayMs] = useState<number>(computeNow);

  useEffect(() => {
    setDisplayMs(computeNow());
    if (!playback.isPlaying || paused) return;

    const id = window.setInterval(() => {
      setDisplayMs(computeNow());
    }, 250);

    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playback.progressMs, playback.durationMs, playback.isPlaying, playback.syncedAtMs, paused]);

  return displayMs;
}

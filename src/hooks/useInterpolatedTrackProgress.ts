import { useEffect, useState } from "react";
import type { UnifiedSpotifyPlayback } from "@/lib/spotify/spotifyService";

/**
 * Calcula a posicao da faixa de forma SINCRONA durante o render (tick de 250ms enquanto tocando),
 * garantindo zero flash/pulo visual para a posicao antiga ao soltar a barra de seek.
 */
export function useInterpolatedTrackProgress(
  playback: Pick<UnifiedSpotifyPlayback, "progressMs" | "durationMs" | "isPlaying" | "syncedAtMs">,
  paused = false
): number {
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!playback.isPlaying || paused) return;

    const id = window.setInterval(() => {
      setTick((t) => (t + 1) % 1_000_000);
    }, 250);

    return () => window.clearInterval(id);
  }, [playback.isPlaying, paused]);

  const base = Math.max(0, playback.progressMs || 0);
  if (!playback.isPlaying || paused || !playback.syncedAtMs) {
    return playback.durationMs > 0 ? Math.min(base, playback.durationMs) : base;
  }

  const elapsed = Math.max(0, Date.now() - playback.syncedAtMs);
  const live = base + elapsed;
  return playback.durationMs > 0 ? Math.min(live, playback.durationMs) : live;
}

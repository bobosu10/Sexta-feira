import { useEffect } from "react";
import { onSpotifyChanged } from "@/lib/tauriBridge";
import { useSpotifyStore } from "@/stores/spotifyStore";

interface UseSpotifyPollerOptions {
  /** Intervalo quando ativo/expandido (ms) */
  activeIntervalMs?: number;
  /** Intervalo economico quando em repouso (ms) */
  idleIntervalMs?: number;
  /** Se a interface do player esta visivel/em foco */
  active?: boolean;
}

export function useSpotifyPoller({
  activeIntervalMs = 3500,
  idleIntervalMs = 7000,
  active = false,
}: UseSpotifyPollerOptions = {}) {
  const refreshPlayback = useSpotifyStore((s) => s.refreshPlayback);
  const isPlaying = useSpotifyStore((s) => s.playback.isPlaying);

  useEffect(() => {
    void refreshPlayback(true);

    let unlisten: (() => void) | null = null;
    void onSpotifyChanged(() => {
      void refreshPlayback(true);
    }).then((fn) => {
      unlisten = fn;
    });

    const intervalMs = active || isPlaying ? activeIntervalMs : idleIntervalMs;
    const timerId = window.setInterval(() => {
      if (typeof document !== "undefined" && document.hidden && !active) {
        return;
      }
      void refreshPlayback(true);
    }, intervalMs);

    return () => {
      window.clearInterval(timerId);
      if (unlisten) unlisten();
    };
  }, [active, activeIntervalMs, idleIntervalMs, isPlaying, refreshPlayback]);
}

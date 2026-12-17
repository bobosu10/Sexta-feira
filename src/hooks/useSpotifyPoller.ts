import { useEffect } from "react";
import { getSpotifyAudioPeak, isTauriRuntime, onSpotifyChanged } from "@/lib/tauriBridge";
import { useSpotifyStore } from "@/stores/spotifyStore";

interface UseSpotifyPollerOptions {
  /** Intervalo quando ativo/expandido (ms) */
  activeIntervalMs?: number;
  /** Intervalo economico quando em repouso (ms) */
  idleIntervalMs?: number;
  /** Se a interface do player esta visivel/em foco */
  active?: boolean;
  /** Ativa amostragem rapida do pico de audio para animar as ondas no ritmo da musica */
  sampleAudioPeak?: boolean;
}

export function useSpotifyPoller({
  activeIntervalMs = 2400,
  idleIntervalMs = 5500,
  active = false,
  sampleAudioPeak = false,
}: UseSpotifyPollerOptions = {}) {
  const refreshPlayback = useSpotifyStore((s) => s.refreshPlayback);
  const setAudioPeak = useSpotifyStore((s) => s.setAudioPeak);
  const isPlaying = useSpotifyStore((s) => s.playback.isPlaying);

  useEffect(() => {
    // Em modo compacto/boot frio, atrasa 550ms a 1a consulta WinRT SMTC para não competir com o 1o frame
    const initialDelayId = active
      ? null
      : window.setTimeout(() => {
          void refreshPlayback(true);
        }, 550);
    if (active) {
      void refreshPlayback(true);
    }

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
      if (initialDelayId !== null) window.clearTimeout(initialDelayId);
      window.clearInterval(timerId);
      if (unlisten) unlisten();
    };
  }, [active, activeIntervalMs, idleIntervalMs, isPlaying, refreshPlayback]);

  // Amostragem leve do nivel real de audio (WASAPI) apenas enquanto tocando e visivel
  useEffect(() => {
    if (!sampleAudioPeak || !isPlaying || !isTauriRuntime()) {
      return;
    }
    let cancelled = false;
    let busy = false;

    const id = window.setInterval(() => {
      if (cancelled || busy || (typeof document !== "undefined" && document.hidden)) return;
      busy = true;
      void getSpotifyAudioPeak()
        .then((peak) => {
          if (!cancelled) setAudioPeak(peak);
        })
        .finally(() => {
          busy = false;
        });
    }, 115);

    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [isPlaying, sampleAudioPeak, setAudioPeak]);
}

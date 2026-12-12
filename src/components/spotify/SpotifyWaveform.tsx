import { useEffect, useRef } from "react";

interface SpotifyWaveformProps {
  isPlaying: boolean;
  /** Nivel de pico de audio em tempo real (0..1 via Windows WASAPI) */
  peak?: number;
  className?: string;
}

const BAR_PROFILES = [
  { base: 0.24, freq: 5.4, phase: 0.4, weight: 0.45 },
  { base: 0.50, freq: 7.1, phase: 1.5, weight: 0.78 },
  { base: 0.78, freq: 6.2, phase: 2.6, weight: 1.0 },
  { base: 0.66, freq: 8.3, phase: 3.9, weight: 0.92 },
  { base: 0.44, freq: 6.8, phase: 5.1, weight: 0.72 },
  { base: 0.22, freq: 5.9, phase: 0.9, weight: 0.42 },
];

/**
 * Ondas de áudio estilo Apple Dynamic Island (6 barras simétricas)
 * animadas em tempo real pelo pico WASAPI do Spotify sem re-renders React.
 */
export function SpotifyWaveform({ isPlaying, peak = 0, className = "" }: SpotifyWaveformProps) {
  const barRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const peakRef = useRef(peak);
  const smoothedPeakRef = useRef(peak);
  peakRef.current = peak;

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!isPlaying || prefersReducedMotion) {
      BAR_PROFILES.forEach((profile, i) => {
        const el = barRefs.current[i];
        if (el) {
          const rest = isPlaying ? Math.max(0.24, profile.base * 0.85) : 0.2;
          el.style.transform = `scaleY(${rest.toFixed(3)})`;
        }
      });
      return;
    }

    let rafId = 0;
    const start = performance.now();

    const frame = (now: number) => {
      const t = (now - start) / 1000;
      const targetPeak = peakRef.current;
      // Ataque rapido e decaimento suave estilo medidor acustico real
      const alpha = targetPeak > smoothedPeakRef.current ? 0.36 : 0.14;
      smoothedPeakRef.current += (targetPeak - smoothedPeakRef.current) * alpha;

      // Se houver sinal WASAPI real, amplifica no ritmo da musica; senao usa pulso musical sutil
      const hasRealPeak = smoothedPeakRef.current > 0.015;
      const energy = hasRealPeak
        ? Math.min(1, Math.pow(smoothedPeakRef.current, 0.62) * 1.25)
        : 0.48 + 0.24 * Math.sin(t * 3.4) * Math.cos(t * 1.9);

      for (let i = 0; i < BAR_PROFILES.length; i++) {
        const el = barRefs.current[i];
        if (!el) continue;
        const p = BAR_PROFILES[i];
        const wave =
          0.5 +
          0.32 * Math.sin(t * p.freq + p.phase) +
          0.18 * Math.cos(t * (p.freq * 1.47) - p.phase);
        const h = Math.max(0.18, Math.min(1, p.base * 0.42 + energy * p.weight * (0.45 + 0.58 * wave)));
        el.style.transform = `scaleY(${h.toFixed(3)})`;
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying]);

  return (
    <div
      data-testid="spotify-audio-waveform"
      aria-hidden="true"
      className={`flex h-[18px] items-center gap-[2.5px] ${className}`}
    >
      {BAR_PROFILES.map((p, idx) => (
        <span
          key={idx}
          ref={(el) => {
            barRefs.current[idx] = el;
          }}
          className="h-full w-[2.5px] origin-center rounded-full bg-[#D8D8E2]"
          style={{
            transform: `scaleY(${p.base})`,
            opacity: idx === 0 || idx === BAR_PROFILES.length - 1 ? 0.72 : 0.94,
          }}
        />
      ))}
    </div>
  );
}

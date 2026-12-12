import { useRef, useState } from "react";
import {
  Heart,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
} from "lucide-react";
import { SpotifyIcon } from "@/components/spotify/SpotifyIcon";
import { useInterpolatedTrackProgress } from "@/hooks/useInterpolatedTrackProgress";
import { formatTrackTime, type UnifiedSpotifyPlayback } from "@/lib/spotify/spotifyService";

interface IslandSpotifyMiniPlayerProps {
  playback: UnifiedSpotifyPlayback;
  connected: boolean;
  busy: boolean;
  onControl: (action: "play" | "pause" | "toggle" | "next" | "previous") => void;
  onSeek: (positionMs: number) => void;
  onVolumeChange: (volumePercent: number) => void;
  onToggleMute: () => void;
  onToggleLike: () => void;
  onOpenSpotifyTab: () => void;
}

export function IslandSpotifyMiniPlayer({
  playback,
  connected,
  busy,
  onControl,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleLike,
  onOpenSpotifyTab,
}: IslandSpotifyMiniPlayerProps) {
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const volumeBarRef = useRef<HTMLDivElement | null>(null);
  const isDraggingProgressRef = useRef(false);
  const isDraggingVolumeRef = useRef(false);
  const lastLiveVolumeSentRef = useRef<number>(0);

  const [dragProgressMs, setDragProgressMs] = useState<number | null>(null);
  const [dragVolumePct, setDragVolumePct] = useState<number | null>(null);

  const liveProgressMs = useInterpolatedTrackProgress(playback, dragProgressMs !== null);
  const effectiveProgressMs = dragProgressMs ?? liveProgressMs;
  const durationMs = playback.durationMs;
  const progressPct =
    durationMs > 0
      ? Math.min(100, Math.max(0, (effectiveProgressMs / durationMs) * 100))
      : 0;

  const effectiveVolume = dragVolumePct ?? (playback.isMuted ? 0 : (playback.volumePercent ?? 70));
  const isMutedVisual = playback.isMuted || effectiveVolume === 0;

  const calcRatio = (clientX: number, el: HTMLDivElement | null): number => {
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  };

  const handleProgressPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (durationMs <= 0) return;
    isDraggingProgressRef.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const ratio = calcRatio(e.clientX, progressBarRef.current);
    setDragProgressMs(Math.round(ratio * durationMs));
  };

  const handleProgressPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingProgressRef.current || durationMs <= 0) return;
    const ratio = calcRatio(e.clientX, progressBarRef.current);
    setDragProgressMs(Math.round(ratio * durationMs));
  };

  const handleProgressPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingProgressRef.current || durationMs <= 0) return;
    isDraggingProgressRef.current = false;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    }
    const ratio = calcRatio(e.clientX, progressBarRef.current);
    const targetMs = Math.round(ratio * durationMs);
    setDragProgressMs(null);
    onSeek(targetMs);
  };

  const handleProgressPointerCancel = () => {
    isDraggingProgressRef.current = false;
    setDragProgressMs(null);
  };

  const handleProgressKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (durationMs <= 0) return;
    const step = 5000;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      onSeek(Math.min(durationMs, effectiveProgressMs + step));
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      onSeek(Math.max(0, effectiveProgressMs - step));
    }
  };

  const handleVolumePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    isDraggingVolumeRef.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const pct = Math.round(calcRatio(e.clientX, volumeBarRef.current) * 100);
    setDragVolumePct(pct);
    lastLiveVolumeSentRef.current = performance.now();
    onVolumeChange(pct);
  };

  const handleVolumePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingVolumeRef.current) return;
    const pct = Math.round(calcRatio(e.clientX, volumeBarRef.current) * 100);
    setDragVolumePct(pct);
    const now = performance.now();
    if (now - lastLiveVolumeSentRef.current >= 60) {
      lastLiveVolumeSentRef.current = now;
      onVolumeChange(pct);
    }
  };

  const handleVolumePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingVolumeRef.current) return;
    isDraggingVolumeRef.current = false;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    }
    const pct = Math.round(calcRatio(e.clientX, volumeBarRef.current) * 100);
    setDragVolumePct(null);
    onVolumeChange(pct);
  };

  const handleVolumePointerCancel = () => {
    isDraggingVolumeRef.current = false;
    setDragVolumePct(null);
  };

  const handleVolumeKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      onVolumeChange(Math.min(100, effectiveVolume + 5));
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      onVolumeChange(Math.max(0, effectiveVolume - 5));
    }
  };

  const VolumeIcon = isMutedVisual ? VolumeX : effectiveVolume < 50 ? Volume1 : Volume2;

  return (
    <div
      data-testid="island-spotify-miniplayer"
      className="flex flex-col gap-2.5 rounded-2xl border border-white/18 bg-gradient-to-br from-[#169244] via-[#13813B] to-[#0E692F] px-3.5 py-3 text-white shadow-[0_6px_18px_-6px_rgba(14,105,47,0.55),inset_0_1px_0_rgba(255,255,255,0.18)]"
    >
      {/* Linha superior: Capa + metadados | Controles Spotify em branco | Volume estilo Spotify */}
      <div className="flex items-center justify-between gap-2.5">
        {/* Capa + titulo/artista clicavel para abrir aba Spotify */}
        <button
          type="button"
          onClick={onOpenSpotifyTab}
          title="Abrir painel completo do Spotify no Hub"
          aria-label="Abrir painel completo do Spotify no Hub"
          className="group flex min-w-0 flex-1 items-center gap-2.5 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-white/80"
        >
          <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-black/25 shadow-sm ring-1 ring-white/20">
            {playback.artworkUrl ? (
              <img
                src={playback.artworkUrl}
                alt={`Capa de ${playback.title}`}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-white">
                <SpotifyIcon className="h-5 w-5" />
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-[12.5px] font-semibold tracking-[-0.015em] text-white group-hover:underline">
                {playback.title || "Spotify"}
              </p>
              <span className="shrink-0 rounded-full border border-white/20 bg-black/20 px-1.5 py-px text-[9.5px] font-medium text-white/95">
                {playback.source === "spotify-api" ? "API" : "Windows"}
              </span>
            </div>
            <p className="truncate text-[11px] font-medium text-white/80">
              {playback.artist || playback.sourceAppLabel}
            </p>
          </div>
        </button>

        {/* Controles principais (branco puro estilo Spotify) */}
        <div className="flex shrink-0 items-center gap-1">
          {connected && playback.trackId && (
            <button
              type="button"
              disabled={busy}
              onClick={onToggleLike}
              aria-label={playback.isLiked ? "Remover das curtidas" : "Curtir música no Spotify"}
              title={playback.isLiked ? "Remover das curtidas" : "Curtir música"}
              className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors active:scale-95 disabled:opacity-45 ${
                playback.isLiked
                  ? "bg-white/20 text-white"
                  : "text-white/80 hover:bg-white/12 hover:text-white"
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${playback.isLiked ? "fill-current" : ""}`} />
            </button>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={() => onControl("previous")}
            aria-label="Música anterior no Spotify"
            title="Anterior"
            className="flex h-7 w-7 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/14 hover:text-white active:scale-95 disabled:opacity-45"
          >
            <SkipBack className="h-3.5 w-3.5 fill-current" />
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => onControl(playback.isPlaying ? "pause" : "play")}
            aria-label={playback.isPlaying ? "Pausar Spotify" : "Tocar Spotify"}
            title={playback.isPlaying ? "Pausar" : "Tocar"}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#0E692F] shadow-sm transition-transform hover:scale-105 active:scale-95 disabled:opacity-50"
          >
            {playback.isPlaying ? (
              <Pause className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Play className="h-3.5 w-3.5 translate-x-[0.5px] fill-current" />
            )}
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => onControl("next")}
            aria-label="Próxima música no Spotify"
            title="Próxima"
            className="flex h-7 w-7 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/14 hover:text-white active:scale-95 disabled:opacity-45"
          >
            <SkipForward className="h-3.5 w-3.5 fill-current" />
          </button>
        </div>

        {/* Controle de Volume estilo Spotify (icone alto-falante + barra branca interativa) */}
        <div className="flex shrink-0 items-center gap-1.5 pl-1">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMutedVisual ? "Ativar som do Spotify" : "Silenciar Spotify"}
            title={isMutedVisual ? "Ativar som do Spotify" : `Volume ${effectiveVolume}% (clique para silenciar)`}
            className="flex h-7 w-7 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/14 hover:text-white active:scale-95"
          >
            <VolumeIcon className="h-3.5 w-3.5" />
          </button>

          <div
            ref={volumeBarRef}
            role="slider"
            tabIndex={0}
            aria-label="Volume do Spotify"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={effectiveVolume}
            onPointerDown={handleVolumePointerDown}
            onPointerMove={handleVolumePointerMove}
            onPointerUp={handleVolumePointerUp}
            onPointerCancel={handleVolumePointerCancel}
            onKeyDown={handleVolumeKeyDown}
            className="group/vol relative flex h-5 w-[64px] cursor-pointer touch-none items-center outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded-full"
          >
            <div className="h-[4px] w-full overflow-hidden rounded-full bg-white/28">
              <div
                data-testid="spotify-volume-fill"
                className="h-full rounded-full bg-white"
                style={{ width: `${effectiveVolume}%` }}
              />
            </div>
            <span
              className="pointer-events-none absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white opacity-0 shadow-sm transition-opacity group-hover/vol:opacity-100 group-focus-visible/vol:opacity-100"
              style={{
                left: `${effectiveVolume}%`,
                opacity: dragVolumePct !== null ? 1 : undefined,
              }}
            />
          </div>
        </div>
      </div>

      {/* Linha inferior: Barra de progresso branca interativa sem delay (estilo Spotify) */}
      {durationMs > 0 && (
        <div className="flex items-center gap-2.5">
          <span
            data-testid="spotify-progress-current"
            className="tabular-nums w-8 text-right text-[10.5px] font-medium text-white/85"
          >
            {formatTrackTime(effectiveProgressMs)}
          </span>

          <div
            ref={progressBarRef}
            role="slider"
            tabIndex={0}
            aria-label="Progresso da música"
            aria-valuemin={0}
            aria-valuemax={durationMs}
            aria-valuenow={effectiveProgressMs}
            onPointerDown={handleProgressPointerDown}
            onPointerMove={handleProgressPointerMove}
            onPointerUp={handleProgressPointerUp}
            onPointerCancel={handleProgressPointerCancel}
            onKeyDown={handleProgressKeyDown}
            className="group/prog relative flex h-4 flex-1 cursor-pointer touch-none items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white/80"
          >
            <div className="h-[4px] w-full overflow-hidden rounded-full bg-white/28">
              <div
                data-testid="spotify-progress-fill"
                className="h-full rounded-full bg-white"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span
              className="pointer-events-none absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white opacity-0 shadow-sm transition-opacity group-hover/prog:opacity-100 group-focus-visible/prog:opacity-100"
              style={{
                left: `${progressPct}%`,
                opacity: dragProgressMs !== null ? 1 : undefined,
              }}
            />
          </div>

          <span className="tabular-nums w-8 text-[10.5px] font-medium text-white/85">
            {formatTrackTime(durationMs)}
          </span>
        </div>
      )}
    </div>
  );
}

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  AlignLeft,
  Heart,
  Music2,
  Pause,
  Play,
  RefreshCw,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
} from "lucide-react";
import { SpotifyIcon } from "@/components/spotify/SpotifyIcon";
import { SpotifyWaveform } from "@/components/spotify/SpotifyWaveform";
import { LiquidGlassButton } from "@/components/ui/LiquidGlassButton";
import { useInterpolatedTrackProgress } from "@/hooks/useInterpolatedTrackProgress";
import {
  fetchTrackLyrics,
  findActiveLyricIndex,
  getCachedLyrics,
  type TrackLyricsResult,
} from "@/lib/spotify/lyricsService";
import { formatTrackTime, type UnifiedSpotifyPlayback } from "@/lib/spotify/spotifyService";

interface IslandSpotifyMiniPlayerProps {
  playback: UnifiedSpotifyPlayback;
  audioPeak?: number;
  connected: boolean;
  busy: boolean;
  showLyrics: boolean;
  onToggleLyrics: () => void;
  onControl: (action: "play" | "pause" | "toggle" | "next" | "previous") => void;
  onSeek: (positionMs: number) => void;
  onVolumeChange: (volumePercent: number) => void;
  onToggleMute: () => void;
  onToggleLike: () => void;
  onOpenSpotifyTab: () => void;
}

export function IslandSpotifyMiniPlayer({
  playback,
  audioPeak = 0,
  connected,
  busy,
  showLyrics,
  onToggleLyrics,
  onControl,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleLike,
  onOpenSpotifyTab,
}: IslandSpotifyMiniPlayerProps) {
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const volumeBarRef = useRef<HTMLDivElement | null>(null);
  const lyricsScrollRef = useRef<HTMLDivElement | null>(null);
  const activeLineRef = useRef<HTMLButtonElement | null>(null);
  const isDraggingProgressRef = useRef(false);
  const isDraggingVolumeRef = useRef(false);
  const lastLiveVolumeSentRef = useRef<number>(0);
  const userScrolledUntilRef = useRef<number>(0);

  const [dragProgressMs, setDragProgressMs] = useState<number | null>(null);
  const [dragVolumePct, setDragVolumePct] = useState<number | null>(null);

  const [lyricsState, setLyricsState] = useState<{
    loading: boolean;
    error: string | null;
    result: TrackLyricsResult | null;
  }>({
    loading: false,
    error: null,
    result: null,
  });
  const [lyricsRetryTick, setLyricsRetryTick] = useState(0);

  const liveProgressMs = useInterpolatedTrackProgress(playback, dragProgressMs !== null);
  const effectiveProgressMs = dragProgressMs ?? liveProgressMs;
  const durationMs = playback.durationMs;
  const progressPct =
    durationMs > 0
      ? Math.min(100, Math.max(0, (effectiveProgressMs / durationMs) * 100))
      : 0;

  const effectiveVolume = dragVolumePct ?? (playback.isMuted ? 0 : (playback.volumePercent ?? 70));
  const isMutedVisual = playback.isMuted || effectiveVolume === 0;

  // Busca letra automaticamente quando o modo Letra está aberto ou quando muda de faixa
  useEffect(() => {
    if (!showLyrics) return;

    const title = playback.title?.trim() ?? "";
    const artist = playback.artist?.trim() ?? "";
    if (!title) {
      setLyricsState({
        loading: false,
        error: null,
        result: { status: "not-found", syncedLines: [], plainLines: [], source: null },
      });
      return;
    }

    const cached = lyricsRetryTick === 0 ? getCachedLyrics(title, artist) : null;
    if (cached) {
      setLyricsState({ loading: false, error: null, result: cached });
      return;
    }

    const controller = new AbortController();
    setLyricsState({ loading: true, error: null, result: null });

    void fetchTrackLyrics(title, artist, playback.durationMs, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setLyricsState({ loading: false, error: null, result: res });
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        const msg =
          err instanceof Error && err.message
            ? err.message
            : "Não foi possível carregar a letra agora.";
        setLyricsState({ loading: false, error: msg, result: null });
      });

    return () => {
      controller.abort();
    };
  }, [showLyrics, playback.title, playback.artist, playback.durationMs, lyricsRetryTick]);

  const syncedLines = lyricsState.result?.syncedLines ?? [];
  const activeLyricIdx =
    showLyrics && syncedLines.length > 0
      ? findActiveLyricIndex(syncedLines, effectiveProgressMs)
      : -1;

  // Auto-scroll suave mantendo o verso sincronizado ativo centralizado no painel
  useEffect(() => {
    if (!showLyrics || activeLyricIdx < 0) return;
    if (Date.now() < userScrolledUntilRef.current) return;

    const container = lyricsScrollRef.current;
    const lineEl = activeLineRef.current;
    if (!container || !lineEl || typeof container.scrollTo !== "function") return;

    const targetTop =
      lineEl.offsetTop - container.clientHeight / 2 + lineEl.clientHeight / 2;
    container.scrollTo({
      top: Math.max(0, targetTop),
      behavior: "smooth",
    });
  }, [showLyrics, activeLyricIdx]);

  const handleRetryLyrics = useCallback(() => {
    setLyricsRetryTick((t) => t + 1);
  }, []);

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

  const renderProgressBar = (compact = false) =>
    durationMs > 0 ? (
      <div className={`flex items-center ${compact ? "gap-2" : "gap-2.5"}`}>
        <span
          data-testid="spotify-progress-current"
          className={`tabular-nums text-right font-medium text-white/65 ${
            compact ? "w-7 text-[10px]" : "w-8 text-[10.5px]"
          }`}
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
          <div className="h-[3.5px] w-full overflow-hidden rounded-full bg-white/20">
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

        <span
          className={`tabular-nums font-medium text-white/65 ${
            compact ? "w-7 text-[10px]" : "w-8 text-[10.5px]"
          }`}
        >
          {formatTrackTime(durationMs)}
        </span>
      </div>
    ) : null;

  const renderVolumeControl = (sliderWidthClass = "w-[74px]") => (
    <div className="flex shrink-0 items-center gap-1.5">
      <button
        type="button"
        onClick={onToggleMute}
        aria-label={isMutedVisual ? "Ativar som do Spotify" : "Silenciar Spotify"}
        title={
          isMutedVisual
            ? "Ativar som do Spotify"
            : `Volume ${effectiveVolume}% (clique para silenciar)`
        }
        className="flex h-7 w-7 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white active:scale-95"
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
        className={`group/vol relative flex h-5 ${sliderWidthClass} cursor-pointer touch-none items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white/80`}
      >
        <div className="h-[3.5px] w-full overflow-hidden rounded-full bg-white/20">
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
  );

  const renderTransportControls = (compact = false) => (
    <div className={`flex shrink-0 items-center ${compact ? "gap-1.5" : "gap-2"}`}>
      <button
        type="button"
        disabled={busy}
        onClick={() => onControl("previous")}
        aria-label="Música anterior no Spotify"
        title="Anterior"
        className="flex h-8 w-8 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/12 hover:text-white active:scale-95 disabled:opacity-45"
      >
        <SkipBack className="h-4 w-4 fill-current" />
      </button>

      <button
        type="button"
        disabled={busy}
        onClick={() => onControl(playback.isPlaying ? "pause" : "play")}
        aria-label={playback.isPlaying ? "Pausar Spotify" : "Tocar Spotify"}
        title={playback.isPlaying ? "Pausar" : "Tocar"}
        className={`flex items-center justify-center rounded-full bg-white text-[#040406] shadow-[0_4px_14px_-2px_rgba(255,255,255,0.28)] transition-transform hover:scale-105 active:scale-95 disabled:opacity-50 ${
          compact ? "h-9 w-9" : "h-10 w-10"
        }`}
      >
        {playback.isPlaying ? (
          <Pause className="h-4 w-4 fill-current" />
        ) : (
          <Play className="h-4 w-4 translate-x-[1px] fill-current" />
        )}
      </button>

      <button
        type="button"
        disabled={busy}
        onClick={() => onControl("next")}
        aria-label="Próxima música no Spotify"
        title="Próxima"
        className="flex h-8 w-8 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/12 hover:text-white active:scale-95 disabled:opacity-45"
      >
        <SkipForward className="h-4 w-4 fill-current" />
      </button>
    </div>
  );

  const renderLyricsButton = () => (
    <LiquidGlassButton
      variant={showLyrics ? "bright" : "clear"}
      onClick={onToggleLyrics}
      aria-pressed={showLyrics}
      aria-label={showLyrics ? "Ocultar letra da música" : "Mostrar letra da música"}
      title={showLyrics ? "Fechar letra" : "Ver letra da música"}
      className="inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
    >
      <AlignLeft className="h-3.5 w-3.5" />
      <span>Letra</span>
    </LiquidGlassButton>
  );

  const renderLikeButton = () =>
    connected && playback.trackId ? (
      <button
        type="button"
        disabled={busy}
        onClick={onToggleLike}
        aria-label={playback.isLiked ? "Remover das curtidas" : "Curtir música no Spotify"}
        title={playback.isLiked ? "Remover das curtidas" : "Curtir música"}
        className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors active:scale-95 disabled:opacity-45 ${
          playback.isLiked
            ? "bg-white/18 text-white"
            : "text-white/75 hover:bg-white/10 hover:text-white"
        }`}
      >
        <Heart className={`h-3.5 w-3.5 ${playback.isLiked ? "fill-current" : ""}`} />
      </button>
    ) : null;

  const renderLyricsContent = () => {
    if (lyricsState.loading) {
      return (
        <div
          data-testid="spotify-lyrics-loading"
          className="flex h-full flex-col justify-center gap-2.5 px-3"
        >
          <div className="h-3 w-3/4 animate-pulse rounded-full bg-white/15" />
          <div className="h-3.5 w-5/6 animate-pulse rounded-full bg-white/25" />
          <div className="h-3 w-2/3 animate-pulse rounded-full bg-white/12" />
          <div className="h-3 w-4/5 animate-pulse rounded-full bg-white/10" />
          <p className="pt-2 text-[11px] text-white/45">Buscando letra...</p>
        </div>
      );
    }

    if (lyricsState.error) {
      return (
        <div
          data-testid="spotify-lyrics-error"
          className="flex h-full flex-col items-center justify-center gap-2.5 px-4 text-center"
        >
          <p className="text-[12px] text-white/75">{lyricsState.error}</p>
          <button
            type="button"
            onClick={handleRetryLyrics}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-medium text-white hover:bg-white/18 active:scale-95"
          >
            <RefreshCw className="h-3 w-3" />
            Tentar novamente
          </button>
        </div>
      );
    }

    if (lyricsState.result?.status === "instrumental") {
      return (
        <div
          data-testid="spotify-lyrics-instrumental"
          className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center text-white/60"
        >
          <Music2 className="h-5 w-5 text-white/70" />
          <p className="text-[12.5px] font-medium text-white/80">Faixa instrumental</p>
          <p className="text-[11px] text-white/45">Sem letra vocal para esta música.</p>
        </div>
      );
    }

    if (!lyricsState.result || lyricsState.result.status === "not-found") {
      return (
        <div
          data-testid="spotify-lyrics-empty"
          className="flex h-full flex-col items-center justify-center gap-2.5 px-4 text-center"
        >
          <Music2 className="h-5 w-5 text-white/45" />
          <p className="text-[12px] text-white/65">Letra não encontrada para esta faixa.</p>
          <button
            type="button"
            onClick={handleRetryLyrics}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/18 bg-white/[0.06] px-3 py-1 text-[11px] font-medium text-white/85 hover:bg-white/14 active:scale-95"
          >
            <RefreshCw className="h-3 w-3" />
            Tentar novamente
          </button>
        </div>
      );
    }

    if (lyricsState.result.syncedLines.length > 0) {
      return (
        <div className="flex flex-col gap-2 py-4">
          {lyricsState.result.syncedLines.map((line, idx) => {
            const isActive = idx === activeLyricIdx;
            const isPast = activeLyricIdx >= 0 && idx < activeLyricIdx;
            return (
              <button
                key={`${line.timeMs}_${idx}`}
                ref={isActive ? activeLineRef : undefined}
                type="button"
                data-active={isActive ? "true" : "false"}
                onClick={() => onSeek(line.timeMs)}
                title={`Ir para ${formatTrackTime(line.timeMs)}`}
                className={`w-full rounded-lg px-2 py-0.5 text-left leading-[1.45] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60 ${
                  isActive
                    ? "text-[14px] font-semibold text-white"
                    : isPast
                      ? "text-[12.5px] font-medium text-white/35 hover:text-white/70"
                      : "text-[12.5px] font-medium text-white/55 hover:text-white/85"
                }`}
              >
                {line.text}
              </button>
            );
          })}
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-1.5 py-2">
        {lyricsState.result.plainLines.map((line, idx) =>
          line ? (
            <p
              key={idx}
              className="px-2 text-[12.5px] font-medium leading-[1.55] text-white/85"
            >
              {line}
            </p>
          ) : (
            <div key={idx} className="h-2" />
          )
        )}
      </div>
    );
  };

  if (showLyrics) {
    return (
      <motion.div
        key="music-lyrics-split"
        data-testid="island-spotify-miniplayer"
        data-theme="monochrome-black"
        data-lyrics-open="true"
        initial={{ opacity: 0.85, y: -3 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18 }}
        className="flex gap-3.5 bg-[#040406] pt-1 text-white"
      >
        {/* Coluna Esquerda: Capa em destaque + metadados + controles brancos */}
        <div
          data-testid="island-spotify-lyrics-left"
          className="flex w-[206px] shrink-0 flex-col justify-between gap-2.5 pr-1"
        >
          <button
            type="button"
            onClick={onOpenSpotifyTab}
            title="Abrir painel completo do Spotify no Hub"
            aria-label="Abrir painel completo do Spotify no Hub"
            className="group flex flex-col items-center gap-2.5 text-center outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded-xl"
          >
            <div className="relative h-[126px] w-[126px] overflow-hidden rounded-2xl bg-white/[0.06] shadow-[0_12px_28px_-10px_rgba(0,0,0,0.9)] ring-1 ring-white/15">
              {playback.artworkUrl ? (
                <img
                  src={playback.artworkUrl}
                  alt={`Capa de ${playback.title}`}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-white">
                  <SpotifyIcon className="h-10 w-10" />
                </div>
              )}
            </div>

            <div className="w-full min-w-0">
              <p className="truncate text-[13.5px] font-semibold tracking-[-0.015em] text-white group-hover:underline">
                {playback.title || "Spotify"}
              </p>
              <p className="truncate text-[11.5px] font-medium text-white/60">
                {playback.artist || playback.sourceAppLabel}
              </p>
            </div>
          </button>

          <div className="flex flex-col gap-2">
            {renderProgressBar(true)}

            <div
              data-testid="spotify-lyrics-controls-row"
              className="grid grid-cols-[1fr_auto_1fr] items-center gap-1"
            >
              <div className="flex items-center justify-end">{renderLikeButton()}</div>
              {renderTransportControls(true)}
              <div aria-hidden="true" />
            </div>

            <div className="flex items-center justify-between gap-1.5 pt-0.5">
              {renderLyricsButton()}
              {renderVolumeControl("w-[58px]")}
            </div>
          </div>
        </div>

        {/* Coluna Direita: Painel de Letra sincronizada / rolável */}
        <div
          data-testid="island-spotify-lyrics-panel"
          className="flex min-w-0 flex-1 flex-col gap-1.5"
        >
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-white/50">
              Letra
            </span>
            {lyricsState.result?.syncedLines.length ? (
              <span className="rounded-full bg-white/[0.08] px-2 py-0.5 text-[9.5px] font-medium text-white/75">
                Sincronizada
              </span>
            ) : null}
          </div>

          <div
            ref={lyricsScrollRef}
            onWheel={() => {
              userScrolledUntilRef.current = Date.now() + 4500;
            }}
            onTouchStart={() => {
              userScrolledUntilRef.current = Date.now() + 4500;
            }}
            className="island-scroll h-[242px] overflow-y-auto rounded-2xl bg-[#212129] px-2.5"
            style={{
              maskImage:
                "linear-gradient(to bottom, transparent 0%, black 10%, black 90%, transparent 100%)",
              WebkitMaskImage:
                "linear-gradient(to bottom, transparent 0%, black 10%, black 90%, transparent 100%)",
            }}
          >
            {renderLyricsContent()}
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      key="music-compact-bw"
      data-testid="island-spotify-miniplayer"
      data-theme="monochrome-black"
      data-lyrics-open="false"
      initial={{ opacity: 0.85, y: -3 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16 }}
      className="flex flex-col gap-3 bg-[#040406] pt-1 text-white"
    >
      {/* Linha superior: Capa em destaque + título/artista + ondas brancas */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onOpenSpotifyTab}
          title="Abrir painel completo do Spotify no Hub"
          aria-label="Abrir painel completo do Spotify no Hub"
          className="group flex min-w-0 flex-1 items-center gap-3 rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-white/80"
        >
          <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-white/[0.06] shadow-[0_8px_20px_-6px_rgba(0,0,0,0.85)] ring-1 ring-white/15">
            {playback.artworkUrl ? (
              <img
                src={playback.artworkUrl}
                alt={`Capa de ${playback.title}`}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-white">
                <SpotifyIcon className="h-6 w-6" />
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-[14.5px] font-semibold tracking-[-0.02em] text-white group-hover:underline">
                {playback.title || "Spotify"}
              </p>
              <span className="shrink-0 rounded-full bg-white/[0.08] px-1.5 py-px text-[9.5px] font-medium text-white/75">
                {playback.source === "spotify-api" ? "API" : "Windows"}
              </span>
            </div>
            <p className="truncate text-[12px] font-medium text-white/60">
              {playback.artist || playback.sourceAppLabel}
            </p>
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-2 pr-0.5">
          {playback.isPlaying && (
            <SpotifyWaveform isPlaying={playback.isPlaying} peak={audioPeak} />
          )}
        </div>
      </div>

      {/* Linha do meio: Barra de progresso branca interativa sem delay */}
      {renderProgressBar(false)}

      {/* Linha inferior: Letra/Curtir à esquerda | Controles brancos ao centro exato | Volume branco à direita */}
      <div
        data-testid="spotify-controls-row"
        className="grid grid-cols-[1fr_auto_1fr] items-center gap-2"
      >
        <div className="flex items-center justify-self-start gap-1.5">
          {renderLyricsButton()}
          {renderLikeButton()}
        </div>

        <div className="justify-self-center">{renderTransportControls(false)}</div>

        <div className="justify-self-end">{renderVolumeControl("w-[72px]")}</div>
      </div>
    </motion.div>
  );
}

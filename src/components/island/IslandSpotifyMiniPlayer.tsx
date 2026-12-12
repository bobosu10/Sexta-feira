import { Heart, Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { SpotifyIcon } from "@/components/spotify/SpotifyIcon";
import { formatTrackTime, type UnifiedSpotifyPlayback } from "@/lib/spotify/spotifyService";

interface IslandSpotifyMiniPlayerProps {
  playback: UnifiedSpotifyPlayback;
  connected: boolean;
  busy: boolean;
  onControl: (action: "play" | "pause" | "toggle" | "next" | "previous") => void;
  onToggleLike: () => void;
  onOpenSpotifyTab: () => void;
}

export function IslandSpotifyMiniPlayer({
  playback,
  connected,
  busy,
  onControl,
  onToggleLike,
  onOpenSpotifyTab,
}: IslandSpotifyMiniPlayerProps) {
  const progressPct =
    playback.durationMs > 0
      ? Math.min(100, Math.max(0, Math.round((playback.progressMs / playback.durationMs) * 100)))
      : 0;

  return (
    <div
      data-testid="island-spotify-miniplayer"
      className="flex flex-col gap-2 rounded-2xl border border-[#1DB954]/28 bg-[#0E1511]/90 px-3 py-2.5"
    >
      <div className="flex items-center justify-between gap-2.5">
        {/* Capa + info clicavel para abrir aba Spotify */}
        <button
          type="button"
          onClick={onOpenSpotifyTab}
          title="Abrir painel completo do Spotify no Hub"
          aria-label="Abrir painel completo do Spotify no Hub"
          className="group flex min-w-0 flex-1 items-center gap-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#1DB954]/70 rounded-lg"
        >
          <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-[#142018]">
            {playback.artworkUrl ? (
              <img
                src={playback.artworkUrl}
                alt={`Capa de ${playback.title}`}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-[#1DB954]">
                <SpotifyIcon className="h-4.5 w-4.5" />
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-[12px] font-semibold tracking-[-0.01em] text-[#F4F4F8] group-hover:text-[#1ED760] transition-colors">
                {playback.title || "Spotify"}
              </p>
              <span className="shrink-0 rounded-full border border-[#1DB954]/30 bg-[#1DB954]/12 px-1.5 py-px text-[9.5px] font-medium text-[#7EF0A4]">
                {playback.source === "spotify-api" ? "API" : "Windows"}
              </span>
            </div>
            <p className="truncate text-[10.5px] text-[#98A69E]">
              {playback.artist || playback.sourceAppLabel}
            </p>
          </div>
        </button>

        {/* Controles rapidos */}
        <div className="flex shrink-0 items-center gap-1">
          {connected && playback.trackId && (
            <button
              type="button"
              disabled={busy}
              onClick={onToggleLike}
              aria-label={playback.isLiked ? "Remover das curtidas" : "Curtir música no Spotify"}
              title={playback.isLiked ? "Remover das curtidas" : "Curtir música"}
              className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors active:scale-95 disabled:opacity-45 ${
                playback.isLiked
                  ? "bg-[#1DB954]/18 text-[#1DB954]"
                  : "text-[#98A69E] hover:bg-white/[0.08] hover:text-[#F4F4F8]"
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
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#C7D2CC] transition-colors hover:bg-white/[0.08] hover:text-[#F4F4F8] active:scale-95 disabled:opacity-45"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => onControl(playback.isPlaying ? "pause" : "play")}
            aria-label={playback.isPlaying ? "Pausar Spotify" : "Tocar Spotify"}
            title={playback.isPlaying ? "Pausar" : "Tocar"}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1DB954] text-[#06130A] transition-transform hover:brightness-110 active:scale-95 disabled:opacity-50"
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
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#C7D2CC] transition-colors hover:bg-white/[0.08] hover:text-[#F4F4F8] active:scale-95 disabled:opacity-45"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Barra de progresso fina */}
      {playback.durationMs > 0 && (
        <div className="flex items-center gap-2">
          <span className="tabular-nums text-[9.5px] text-[#7D8C83]">
            {formatTrackTime(playback.progressMs)}
          </span>
          <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="h-full rounded-full bg-[#1DB954] transition-[width] duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <span className="tabular-nums text-[9.5px] text-[#7D8C83]">
            {formatTrackTime(playback.durationMs)}
          </span>
        </div>
      )}
    </div>
  );
}

import { useCallback, useEffect, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Heart,
  Laptop,
  ListMusic,
  Loader2,
  LogOut,
  Pause,
  Play,
  RefreshCw,
  Repeat,
  Repeat1,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Smartphone,
  Speaker,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { MascotRenderer } from "@/components/mascot/MascotRenderer";
import { SpotifyIcon } from "@/components/spotify/SpotifyIcon";
import { LiquidGlassButton } from "@/components/ui/LiquidGlassButton";
import { useInterpolatedTrackProgress } from "@/hooks/useInterpolatedTrackProgress";
import { useSpotifyPoller } from "@/hooks/useSpotifyPoller";
import { soundEngine } from "@/lib/soundEngine";
import {
  fetchSpotifyDevices,
  fetchSpotifyPlaylists,
  fetchSpotifyPlaylistTracks,
  fetchSpotifyRecentlyPlayed,
  searchSpotifyCatalog,
  setSpotifyTrackSaved,
  spotifyApiPlay,
  transferSpotifyPlayback,
  type SpotifyDeviceItem,
  type SpotifyPlaylistItem,
  type SpotifySearchResult,
  type SpotifyTrackItem,
} from "@/lib/spotify/spotifyApi";
import {
  connectSpotifyAccount,
  disconnectSpotifyAccount,
  saveSpotifyClientId,
  SPOTIFY_REDIRECT_URI,
} from "@/lib/spotify/spotifyAuth";
import { formatTrackTime } from "@/lib/spotify/spotifyService";
import {
  broadcastSpotifyChanged,
  cancelSpotifyOAuth,
  openExternalUrl,
} from "@/lib/tauriBridge";
import { useAssistantStore } from "@/stores/assistantStore";
import { useSpotifyStore } from "@/stores/spotifyStore";

type SpotifySubTab = "playlists" | "buscar" | "dispositivos";

export function SpotifyView() {
  useSpotifyPoller({ active: true, activeIntervalMs: 3000 });

  const muted = useAssistantStore((s) => s.muted);
  const {
    auth,
    playback,
    loading,
    actionBusy,
    errorMessage,
    refreshAuth,
    refreshPlayback,
    runControl,
    toggleLikeCurrent,
    setVolume,
    toggleMute,
    seekTo,
    toggleShuffle,
    cycleRepeat,
    clearError,
  } = useSpotifyStore();

  const [seekDraftMs, setSeekDraftMs] = useState<number | null>(null);
  const liveProgressMs = useInterpolatedTrackProgress(playback, seekDraftMs !== null);
  const displayProgressMs = seekDraftMs ?? liveProgressMs;

  const [subTab, setSubTab] = useState<SpotifySubTab>("playlists");
  const [clientIdInput, setClientIdInput] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [copiedUri, setCopiedUri] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "info" | "error"; text: string } | null>(null);

  const [playlists, setPlaylists] = useState<SpotifyPlaylistItem[]>([]);
  const [recentTracks, setRecentTracks] = useState<SpotifyTrackItem[]>([]);
  const [selectedPlaylist, setSelectedPlaylist] = useState<SpotifyPlaylistItem | null>(null);
  const [playlistTracks, setPlaylistTracks] = useState<SpotifyTrackItem[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(false);
  const [loadingPlaylistTracks, setLoadingPlaylistTracks] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<SpotifySearchResult | null>(null);
  const [likedTrackIds, setLikedTrackIds] = useState<Record<string, boolean>>({});

  const [devices, setDevices] = useState<SpotifyDeviceItem[]>([]);
  const [loadingDevices, setLoadingDevices] = useState(false);
  const [volumeDraft, setVolumeDraft] = useState<number | null>(null);

  useEffect(() => {
    void refreshAuth().then((loaded) => {
      if (loaded.clientId) setClientIdInput(loaded.clientId);
    });
  }, [refreshAuth]);

  const loadLibrary = useCallback(async () => {
    if (!auth.connected) return;
    setLoadingLibrary(true);
    try {
      const [pls, recent] = await Promise.all([
        fetchSpotifyPlaylists(24),
        fetchSpotifyRecentlyPlayed(8).catch(() => []),
      ]);
      setPlaylists(pls);
      setRecentTracks(recent);
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao carregar playlists do Spotify.",
      });
    } finally {
      setLoadingLibrary(false);
    }
  }, [auth.connected]);

  const loadDevices = useCallback(async () => {
    if (!auth.connected) return;
    setLoadingDevices(true);
    try {
      const list = await fetchSpotifyDevices();
      setDevices(list);
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao listar dispositivos Spotify.",
      });
    } finally {
      setLoadingDevices(false);
    }
  }, [auth.connected]);

  useEffect(() => {
    if (auth.connected) {
      void loadLibrary();
      void loadDevices();
    } else {
      setPlaylists([]);
      setRecentTracks([]);
      setSelectedPlaylist(null);
      setPlaylistTracks([]);
      setDevices([]);
      setSearchResults(null);
    }
  }, [auth.connected, loadDevices, loadLibrary]);

  const showError = (err: unknown, fallback: string) => {
    const msg = err instanceof Error ? err.message : fallback;
    setFeedback({ kind: "error", text: msg });
  };

  const handleCopyRedirectUri = async () => {
    try {
      await navigator.clipboard.writeText(SPOTIFY_REDIRECT_URI);
      setCopiedUri(true);
      soundEngine.play("tick", muted);
      window.setTimeout(() => setCopiedUri(false), 2000);
    } catch {
      setFeedback({
        kind: "info",
        text: `Copie manualmente: ${SPOTIFY_REDIRECT_URI}`,
      });
    }
  };

  const handleConnect = async () => {
    const cleanId = clientIdInput.trim();
    if (!cleanId) {
      setFeedback({
        kind: "error",
        text: "Cole seu Client ID do Spotify Developer Dashboard antes de conectar.",
      });
      return;
    }

    setConnecting(true);
    setFeedback({
      kind: "info",
      text: "Abrindo Spotify no navegador... confirme o acesso para concluir.",
    });
    clearError();

    try {
      await saveSpotifyClientId(cleanId);
      const nextAuth = await connectSpotifyAccount(cleanId);
      await refreshAuth();
      await refreshPlayback(false);
      setFeedback({
        kind: "info",
        text: `Conta conectada com sucesso (${nextAuth.userDisplayName || "Spotify"})!`,
      });
      soundEngine.play("success", muted);
    } catch (err) {
      showError(err, "Não foi possível conectar ao Spotify.");
    } finally {
      setConnecting(false);
    }
  };

  const handleCancelConnect = async () => {
    await cancelSpotifyOAuth();
    setConnecting(false);
    setFeedback({ kind: "info", text: "Conexão com o Spotify cancelada." });
  };

  const handleDisconnect = async () => {
    try {
      await disconnectSpotifyAccount();
      await refreshAuth();
      await refreshPlayback(true);
      setFeedback({
        kind: "info",
        text: "Conta Spotify desconectada. Controles nativos do Windows seguem disponíveis.",
      });
      soundEngine.play("close", muted);
    } catch (err) {
      showError(err, "Erro ao desconectar conta Spotify.");
    }
  };

  const handleControl = async (action: "play" | "pause" | "toggle" | "next" | "previous") => {
    setFeedback(null);
    soundEngine.play("tick", muted);
    try {
      await runControl(action);
    } catch (err) {
      showError(err, "Não foi possível enviar comando ao Spotify.");
    }
  };

  const handleOpenPlaylist = async (pl: SpotifyPlaylistItem) => {
    setSelectedPlaylist(pl);
    setLoadingPlaylistTracks(true);
    setFeedback(null);
    try {
      const tracks = await fetchSpotifyPlaylistTracks(pl.id, 40);
      setPlaylistTracks(tracks);
    } catch (err) {
      showError(err, "Erro ao carregar faixas da playlist.");
    } finally {
      setLoadingPlaylistTracks(false);
    }
  };

  const handlePlayContext = async (contextUri: string, label: string, offsetPosition?: number) => {
    setFeedback(null);
    soundEngine.play("tick", muted);
    try {
      await spotifyApiPlay({ contextUri, offsetPosition });
      await broadcastSpotifyChanged();
      setFeedback({ kind: "info", text: `Tocando "${label}" no Spotify.` });
      window.setTimeout(() => void refreshPlayback(true), 450);
    } catch (err) {
      showError(err, "Não foi possível iniciar a reprodução.");
    }
  };

  const handlePlayTrack = async (track: SpotifyTrackItem) => {
    setFeedback(null);
    soundEngine.play("tick", muted);
    try {
      await spotifyApiPlay({ uris: [track.uri] });
      await broadcastSpotifyChanged();
      setFeedback({ kind: "info", text: `Tocando "${track.name}" — ${track.artists}.` });
      window.setTimeout(() => void refreshPlayback(true), 450);
    } catch (err) {
      showError(err, "Não foi possível tocar a faixa.");
    }
  };

  const handleToggleTrackLike = async (track: SpotifyTrackItem) => {
    const nextLiked = !likedTrackIds[track.id];
    setFeedback(null);
    try {
      await setSpotifyTrackSaved(track.id, nextLiked);
      setLikedTrackIds((prev) => ({ ...prev, [track.id]: nextLiked }));
      soundEngine.play("tick", muted);
      setFeedback({
        kind: "info",
        text: nextLiked
          ? `"${track.name}" adicionada às Músicas Curtidas.`
          : `"${track.name}" removida das Músicas Curtidas.`,
      });
    } catch (err) {
      showError(err, "Erro ao atualizar música curtida.");
    }
  };

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setSearching(true);
    setFeedback(null);
    try {
      const res = await searchSpotifyCatalog(q, 8);
      setSearchResults(res);
    } catch (err) {
      showError(err, "Erro ao pesquisar no Spotify.");
    } finally {
      setSearching(false);
    }
  };

  const handleTransferDevice = async (device: SpotifyDeviceItem) => {
    setFeedback(null);
    soundEngine.play("tick", muted);
    try {
      await transferSpotifyPlayback(device.id, true);
      await broadcastSpotifyChanged();
      setFeedback({ kind: "info", text: `Reprodução transferida para "${device.name}".` });
      window.setTimeout(() => {
        void loadDevices();
        void refreshPlayback(true);
      }, 450);
    } catch (err) {
      showError(err, "Não foi possível transferir a reprodução para este dispositivo.");
    }
  };

  const effectiveVolume = volumeDraft ?? (playback.isMuted ? 0 : (playback.volumePercent ?? 70));
  const activeError = feedback?.kind === "error" ? feedback.text : errorMessage;
  const activeInfo = feedback?.kind === "info" ? feedback.text : null;

  const spotifyMascotAccent = playback.isPlaying
    ? { hex: "#1DB954", rimHex: "#86EFAC", rgb: "29, 185, 84" }
    : { hex: "#8B5CF6", rimHex: "#C4B5FD", rgb: "139, 92, 246" };

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6">
      {/* Cabecalho com a Sexta-Feira de headset */}
      <section className="relative overflow-hidden rounded-3xl bg-[#16161F] p-5">
        <div
          className="pointer-events-none absolute -top-20 right-12 h-44 w-72 rounded-full blur-3xl transition-opacity duration-500"
          style={{
            background: playback.isPlaying
              ? "rgba(29, 185, 84, 0.22)"
              : "rgba(139, 92, 246, 0.16)",
          }}
        />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div data-testid="spotify-mascot-stage" className="shrink-0">
              <MascotRenderer
                state={playback.isPlaying ? "waving" : "idle"}
                size={66}
                interactive
                trackPointer
                showHeadset
                musicVibing={playback.isPlaying}
                handsOverride={false}
                accentOverride={spotifyMascotAccent}
                glowIntensity={playback.isPlaying ? "intense" : "normal"}
              />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <SpotifyIcon className="h-4 w-4 text-[#1DB954]" />
                <span className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#6EE7A0]">
                  Música · Sexta-Feira
                </span>
              </div>
              <h2 className="mt-0.5 text-xl font-semibold tracking-[-0.03em] text-[#F4F4F8]">
                Spotify — Player & Controle
              </h2>
              <p className="mt-0.5 text-[12.5px] text-[#8E8EA6]">
                Controle nativo do Windows (zero login) + Spotify Web API (OAuth 2.0 PKCE)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <LiquidGlassButton
              variant="emerald"
              onClick={() => {
                void openExternalUrl("spotify:").catch((err) =>
                  showError(err, "Não foi possível abrir o app Spotify.")
                );
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-medium"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Abrir app Spotify</span>
            </LiquidGlassButton>

            <LiquidGlassButton
              variant="clear"
              onClick={() => {
                void refreshPlayback(false);
                if (auth.connected) {
                  void loadLibrary();
                  void loadDevices();
                }
              }}
              aria-label="Atualizar estado do Spotify"
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-medium"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Atualizar</span>
            </LiquidGlassButton>
          </div>
        </div>
      </section>

      {/* Feedback de erro ou confirmacao */}
      {activeError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-amber-400/35 bg-amber-500/12 px-4 py-2.5 text-[12.5px] text-amber-100"
        >
          <span>{activeError}</span>
          <button
            type="button"
            onClick={() => {
              setFeedback(null);
              clearError();
            }}
            aria-label="Fechar aviso"
            className="rounded-md p-1 text-amber-200/80 hover:bg-white/10 hover:text-amber-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {activeInfo && !activeError && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#1DB954]/30 bg-[#1DB954]/10 px-4 py-2.5 text-[12.5px] text-[#B8F5CE]">
          <span>{activeInfo}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Fechar mensagem"
            className="rounded-md p-1 text-[#8CE6AD] hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Hero Now Playing */}
      <section
        data-testid="spotify-hero-player"
        className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111119] p-5"
      >
        <div
          className="pointer-events-none absolute -top-20 left-8 h-44 w-72 rounded-full blur-3xl"
          style={{
            background: playback.isPlaying
              ? "rgba(29, 185, 84, 0.16)"
              : "rgba(139, 92, 246, 0.10)",
          }}
        />

        <div className="relative z-10 flex flex-col gap-5 md:flex-row md:items-center">
          {/* Capa */}
          <div className="h-24 w-24 shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-[#141D17]">
            {playback.artworkUrl ? (
              <img
                src={playback.artworkUrl}
                alt={`Capa de ${playback.title}`}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-[#1DB954]/80">
                <SpotifyIcon className="h-10 w-10" />
              </div>
            )}
          </div>

          {/* Metadados + barra de progresso */}
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                  playback.source === "spotify-api"
                    ? "border-[#1DB954]/35 bg-[#1DB954]/14 text-[#8CF0AF]"
                    : playback.source === "windows-smtc"
                      ? "border-sky-400/35 bg-sky-500/14 text-sky-200"
                      : "border-white/10 bg-white/[0.04] text-[#9898AD]"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    playback.isPlaying ? "bg-[#1DB954]" : "bg-[#7A7A90]"
                  }`}
                />
                {playback.source === "spotify-api"
                  ? `Spotify Web API · ${playback.deviceName || "Ativo"}`
                  : playback.source === "windows-smtc"
                    ? `Windows SMTC · ${playback.sourceAppLabel}`
                    : "Nenhuma música detectada"}
              </span>
            </div>

            <div className="min-w-0">
              <h3 className="truncate text-lg font-semibold tracking-[-0.02em] text-[#F4F4F8]">
                {playback.available ? playback.title : "Nada tocando agora"}
              </h3>
              <p className="truncate text-[13px] text-[#9898AD]">
                {playback.available
                  ? [playback.artist, playback.album].filter(Boolean).join(" · ")
                  : "Abra o Spotify no Windows para detectar e controlar imediatamente, mesmo sem login."}
              </p>
            </div>

            {/* Progresso interativo sem delay (funciona tanto em Windows SMTC quanto em Spotify Web API) */}
            <div className="mt-1 flex items-center gap-3">
              <span className="tabular-nums text-[11px] text-[#8888A0]">
                {formatTrackTime(displayProgressMs)}
              </span>
              {playback.durationMs > 0 ? (
                <input
                  type="range"
                  aria-label="Posição da música"
                  min={0}
                  max={playback.durationMs}
                  value={Math.min(displayProgressMs, playback.durationMs)}
                  onChange={(e) => setSeekDraftMs(Number(e.target.value))}
                  onMouseUp={() => {
                    if (seekDraftMs !== null) {
                      const target = seekDraftMs;
                      setSeekDraftMs(null);
                      void seekTo(target).catch((err) =>
                        showError(err, "Erro ao buscar posição na música.")
                      );
                    }
                  }}
                  onKeyUp={() => {
                    if (seekDraftMs !== null) {
                      const target = seekDraftMs;
                      setSeekDraftMs(null);
                      void seekTo(target).catch((err) =>
                        showError(err, "Erro ao buscar posição na música.")
                      );
                    }
                  }}
                  className="h-1.5 flex-1 cursor-pointer accent-white"
                />
              ) : (
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.08]" />
              )}
              <span className="tabular-nums text-[11px] text-[#8888A0]">
                {formatTrackTime(playback.durationMs)}
              </span>
            </div>
          </div>

          {/* Controles principais + volume */}
          <div className="flex flex-col items-start gap-3 md:items-end">
            <div className="flex items-center gap-1.5">
              {auth.connected && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => {
                    void toggleShuffle().catch((err) => showError(err, "Erro ao alternar aleatório."));
                  }}
                  aria-label="Alternar modo aleatório"
                  title="Aleatório"
                  className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors active:scale-95 disabled:opacity-45 ${
                    playback.shuffleState
                      ? "bg-[#1DB954]/18 text-[#1DB954]"
                      : "text-[#8E8EA6] hover:bg-white/[0.06] hover:text-[#F4F4F8]"
                  }`}
                >
                  <Shuffle className="h-4 w-4" />
                </button>
              )}

              <button
                type="button"
                disabled={actionBusy}
                onClick={() => void handleControl("previous")}
                aria-label="Música anterior"
                title="Anterior"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-[#E4E4F0] transition-colors hover:bg-white/[0.1] active:scale-95 disabled:opacity-45"
              >
                <SkipBack className="h-4 w-4" />
              </button>

              <button
                type="button"
                disabled={actionBusy}
                onClick={() => void handleControl(playback.isPlaying ? "pause" : "play")}
                aria-label={playback.isPlaying ? "Pausar música" : "Tocar música"}
                title={playback.isPlaying ? "Pausar" : "Tocar"}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-[#1DB954] text-[#06130A] shadow-md transition-transform hover:brightness-110 active:scale-95 disabled:opacity-50"
              >
                {playback.isPlaying ? (
                  <Pause className="h-5 w-5 fill-current" />
                ) : (
                  <Play className="h-5 w-5 translate-x-[1px] fill-current" />
                )}
              </button>

              <button
                type="button"
                disabled={actionBusy}
                onClick={() => void handleControl("next")}
                aria-label="Próxima música"
                title="Próxima"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-[#E4E4F0] transition-colors hover:bg-white/[0.1] active:scale-95 disabled:opacity-45"
              >
                <SkipForward className="h-4 w-4" />
              </button>

              {auth.connected && (
                <>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => {
                      void cycleRepeat().catch((err) => showError(err, "Erro ao alterar repetição."));
                    }}
                    aria-label="Alternar modo de repetição"
                    title={`Repetição: ${playback.repeatState}`}
                    className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors active:scale-95 disabled:opacity-45 ${
                      playback.repeatState !== "off"
                        ? "bg-[#1DB954]/18 text-[#1DB954]"
                        : "text-[#8E8EA6] hover:bg-white/[0.06] hover:text-[#F4F4F8]"
                    }`}
                  >
                    {playback.repeatState === "track" ? (
                      <Repeat1 className="h-4 w-4" />
                    ) : (
                      <Repeat className="h-4 w-4" />
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={actionBusy || !playback.trackId}
                    onClick={() => {
                      void toggleLikeCurrent().catch((err) =>
                        showError(err, "Erro ao curtir música.")
                      );
                    }}
                    aria-label={playback.isLiked ? "Remover curtida da música atual" : "Curtir música atual"}
                    title={playback.isLiked ? "Remover das curtidas" : "Curtir música"}
                    className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors active:scale-95 disabled:opacity-40 ${
                      playback.isLiked
                        ? "bg-[#1DB954]/18 text-[#1DB954]"
                        : "text-[#8E8EA6] hover:bg-white/[0.06] hover:text-[#F4F4F8]"
                    }`}
                  >
                    <Heart className={`h-4 w-4 ${playback.isLiked ? "fill-current" : ""}`} />
                  </button>
                </>
              )}
            </div>

            {(auth.connected || playback.available) && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void toggleMute().catch((err) => showError(err, "Erro ao alternar mudo."));
                  }}
                  aria-label={playback.isMuted || effectiveVolume === 0 ? "Ativar som do Spotify" : "Silenciar Spotify"}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-[#9898AD] hover:bg-white/[0.08] hover:text-white"
                >
                  {playback.isMuted || effectiveVolume === 0 ? (
                    <VolumeX className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                </button>
                <input
                  type="range"
                  aria-label="Volume do Spotify"
                  min={0}
                  max={100}
                  value={effectiveVolume}
                  onChange={(e) => setVolumeDraft(Number(e.target.value))}
                  onMouseUp={() => {
                    if (volumeDraft !== null) {
                      const target = volumeDraft;
                      setVolumeDraft(null);
                      void setVolume(target).catch((err) =>
                        showError(err, "Erro ao alterar volume.")
                      );
                    }
                  }}
                  onKeyUp={() => {
                    if (volumeDraft !== null) {
                      const target = volumeDraft;
                      setVolumeDraft(null);
                      void setVolume(target).catch((err) =>
                        showError(err, "Erro ao alterar volume.")
                      );
                    }
                  }}
                  className="h-1.5 w-28 cursor-pointer accent-white"
                />
                <span className="tabular-nums w-8 text-right text-[11px] text-[#9898AD]">
                  {effectiveVolume}%
                </span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Conexao OAuth 2.0 PKCE */}
      <section className="rounded-2xl border border-white/[0.07] bg-[#111119] p-5">
        {auth.connected ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-[#1DB954]/40 bg-[#1DB954]/15 text-[14px] font-semibold text-[#8CF0AF]">
                {auth.userAvatarUrl ? (
                  <img
                    src={auth.userAvatarUrl}
                    alt={auth.userDisplayName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  (auth.userDisplayName || "S").slice(0, 1).toUpperCase()
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-[14px] font-semibold text-[#F4F4F8]">
                    {auth.userDisplayName || "Conta Spotify"}
                  </p>
                  {auth.userProduct && (
                    <span className="rounded-full border border-[#1DB954]/35 bg-[#1DB954]/14 px-2 py-0.5 text-[10.5px] font-medium uppercase text-[#8CF0AF]">
                      {auth.userProduct}
                    </span>
                  )}
                </div>
                <p className="text-[12px] text-[#8E8EA6]">
                  OAuth 2.0 PKCE conectado · Tokens salvos com refresh automático no SQLite local
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleDisconnect()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 text-[12px] font-medium text-[#D2D2E2] transition-colors hover:border-rose-400/40 hover:bg-rose-500/12 hover:text-rose-200 active:scale-[0.98]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Desconectar</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-[14.5px] font-semibold text-[#F4F4F8]">
                  Conectar Spotify Web API (OAuth 2.0 PKCE)
                </h3>
                <p className="mt-0.5 text-[12.5px] text-[#8E8EA6]">
                  Libere Playlists, Busca, Curtir, Volume, Dispositivos e comandos como &ldquo;tocar
                  Bohemian Rhapsody&rdquo;. Sem Client Secret — autenticação 100% local via PKCE.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  void openExternalUrl("https://developer.spotify.com/dashboard").catch((err) =>
                    showError(err, "Não foi possível abrir o Spotify Developer Dashboard.")
                  );
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 text-[11.5px] font-medium text-[#C8C8DA] hover:bg-white/[0.08]"
              >
                <ExternalLink className="h-3 w-3" />
                <span>Criar Client ID (grátis)</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <span className="text-[11.5px] font-medium text-[#B8B8CC]">
                  Spotify Client ID
                </span>
                <input
                  type="text"
                  value={clientIdInput}
                  onChange={(e) => setClientIdInput(e.target.value)}
                  placeholder="Cole o Client ID do seu app Spotify..."
                  aria-label="Spotify Client ID"
                  className="h-10 rounded-xl border border-white/[0.09] bg-[#0B0B11] px-3 text-[13px] text-[#F4F4F8] placeholder-[#68687F] outline-none focus:border-[#1DB954]/60"
                />
              </label>

              <div className="flex flex-col gap-1.5">
                <span className="text-[11.5px] font-medium text-[#B8B8CC]">
                  Redirect URI (adicione no Spotify Dashboard)
                </span>
                <div className="flex h-10 items-center justify-between gap-2 rounded-xl border border-white/[0.09] bg-[#0B0B11] px-3">
                  <code className="truncate text-[12px] text-[#B6F3CB]">
                    {SPOTIFY_REDIRECT_URI}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopyRedirectUri()}
                    aria-label="Copiar Redirect URI"
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/[0.07] px-2 py-1 text-[11px] font-medium text-[#E4E4F2] hover:bg-white/[0.12] active:scale-95"
                  >
                    {copiedUri ? (
                      <>
                        <Check className="h-3 w-3 text-[#1DB954]" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copiar</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={connecting}
                onClick={() => void handleConnect()}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#1DB954] px-4 text-[13px] font-semibold text-[#06130A] transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
              >
                {connecting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <SpotifyIcon className="h-4 w-4" />
                )}
                <span>{connecting ? "Aguardando login no navegador..." : "Conectar com Spotify"}</span>
              </button>

              {connecting && (
                <button
                  type="button"
                  onClick={() => void handleCancelConnect()}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-3.5 text-[12.5px] font-medium text-[#D6D6E4] hover:bg-white/[0.1]"
                >
                  Cancelar
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Navegacao interna: Playlists / Buscar / Dispositivos */}
      <section className="flex flex-col gap-4">
        <div
          role="tablist"
          aria-label="Seções do Spotify"
          className="inline-flex w-fit items-center gap-1 rounded-xl border border-white/[0.08] bg-[#101018] p-1"
        >
          {[
            { id: "playlists" as SpotifySubTab, label: "Playlists", icon: ListMusic },
            { id: "buscar" as SpotifySubTab, label: "Buscar", icon: Search },
            { id: "dispositivos" as SpotifySubTab, label: "Dispositivos", icon: Speaker },
          ].map(({ id, label, icon: Icon }) => {
            const active = subTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSubTab(id);
                  soundEngine.play("tick", muted);
                }}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-[12.5px] font-medium transition-colors ${
                  active
                    ? "bg-[#1DB954]/18 text-[#96F3B6]"
                    : "text-[#8E8EA6] hover:bg-white/[0.05] hover:text-[#E4E4F2]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {!auth.connected ? (
          <div className="rounded-2xl border border-dashed border-white/[0.1] bg-[#101018]/70 px-6 py-10 text-center">
            <SpotifyIcon className="mx-auto h-8 w-8 text-[#1DB954]/70" />
            <p className="mt-3 text-[14px] font-medium text-[#E4E4F2]">
              Conecte sua conta Spotify acima para explorar {subTab === "playlists" ? "suas playlists" : subTab === "buscar" ? "o catálogo completo" : "seus dispositivos"}
            </p>
            <p className="mt-1 text-[12.5px] text-[#7D7D94]">
              Enquanto isso, o player nativo do Windows acima já detecta e controla Play, Pause,
              Próxima e Anterior sem login.
            </p>
          </div>
        ) : subTab === "playlists" ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Lista de playlists */}
            <div className="flex flex-col gap-3 lg:col-span-7">
              <div className="flex items-center justify-between">
                <h3 className="text-[13.5px] font-semibold text-[#E8E8F4]">
                  Suas Playlists ({playlists.length})
                </h3>
                {loadingLibrary && <Loader2 className="h-4 w-4 animate-spin text-[#1DB954]" />}
              </div>

              {playlists.length === 0 && !loadingLibrary ? (
                <p className="rounded-xl border border-white/[0.07] bg-[#111119] p-4 text-[12.5px] text-[#8E8EA6]">
                  Nenhuma playlist encontrada nesta conta.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {playlists.map((pl) => {
                    const isSelected = selectedPlaylist?.id === pl.id;
                    return (
                      <div
                        key={pl.id}
                        className={`group flex items-center gap-3 rounded-xl border p-2.5 transition-colors ${
                          isSelected
                            ? "border-[#1DB954]/45 bg-[#122018]"
                            : "border-white/[0.07] bg-[#111119] hover:border-white/15 hover:bg-[#151520]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => void handleOpenPlaylist(pl)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-[#1A1A26]">
                            {pl.imageUrl ? (
                              <img
                                src={pl.imageUrl}
                                alt={pl.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-[#1DB954]/70">
                                <ListMusic className="h-5 w-5" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-medium text-[#F4F4F8]">
                              {pl.name}
                            </p>
                            <p className="tabular-nums truncate text-[11px] text-[#86869E]">
                              {pl.tracksTotal} faixas · {pl.owner}
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handlePlayContext(pl.uri, pl.name)}
                          aria-label={`Tocar playlist ${pl.name}`}
                          title={`Tocar ${pl.name}`}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1DB954]/18 text-[#1DB954] transition-colors hover:bg-[#1DB954] hover:text-[#06130A] active:scale-95"
                        >
                          <Play className="h-3.5 w-3.5 translate-x-[0.5px] fill-current" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Faixas da playlist selecionada ou tocadas recentemente */}
            <div className="flex flex-col gap-3 rounded-2xl border border-white/[0.07] bg-[#111119] p-4 lg:col-span-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="truncate text-[13.5px] font-semibold text-[#E8E8F4]">
                  {selectedPlaylist ? selectedPlaylist.name : "Tocadas recentemente"}
                </h3>
                {selectedPlaylist && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPlaylist(null);
                      setPlaylistTracks([]);
                    }}
                    className="text-[11px] text-[#8E8EA6] hover:text-[#F4F4F8]"
                  >
                    Ver recentes
                  </button>
                )}
              </div>

              {loadingPlaylistTracks ? (
                <div className="flex items-center justify-center py-8 text-[#1DB954]">
                  <Loader2 className="h-5 w-5 animate-spin" />
                </div>
              ) : (
                <div className="flex max-h-[340px] flex-col gap-1 overflow-y-auto pr-1">
                  {(selectedPlaylist ? playlistTracks : recentTracks).map((track, idx) => (
                    <div
                      key={`${track.id}_${idx}`}
                      className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-white/[0.05]"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          selectedPlaylist
                            ? void handlePlayContext(selectedPlaylist.uri, track.name, idx)
                            : void handlePlayTrack(track)
                        }
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <Play className="h-3 w-3 shrink-0 text-[#1DB954]" />
                        <div className="min-w-0">
                          <p className="truncate text-[12.5px] font-medium text-[#ECECF6]">
                            {track.name}
                          </p>
                          <p className="truncate text-[11px] text-[#83839B]">{track.artists}</p>
                        </div>
                      </button>
                      <span className="tabular-nums shrink-0 text-[11px] text-[#75758D]">
                        {formatTrackTime(track.durationMs)}
                      </span>
                    </div>
                  ))}
                  {(selectedPlaylist ? playlistTracks : recentTracks).length === 0 && (
                    <p className="py-6 text-center text-[12px] text-[#7A7A92]">
                      Nenhuma faixa para exibir ainda.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : subTab === "buscar" ? (
          <div className="flex flex-col gap-4">
            <form onSubmit={(e) => void handleSearchSubmit(e)} className="flex items-center gap-2">
              <div className="flex h-10 flex-1 items-center gap-2.5 rounded-xl border border-white/[0.09] bg-[#111119] px-3.5 focus-within:border-[#1DB954]/55">
                <Search className="h-4 w-4 text-[#7D7D94]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar músicas, artistas ou playlists no Spotify..."
                  aria-label="Buscar no Spotify"
                  className="min-w-0 flex-1 bg-transparent text-[13px] text-[#F4F4F8] placeholder-[#6D6D84] outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={searching || !searchQuery.trim()}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#1DB954] px-4 text-[13px] font-semibold text-[#06130A] transition-opacity hover:brightness-110 active:scale-[0.98] disabled:opacity-45"
              >
                {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : "Buscar"}
              </button>
            </form>

            {searchResults && (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                {/* Musicas encontradas */}
                <div className="flex flex-col gap-2 lg:col-span-7">
                  <h3 className="text-[13px] font-semibold text-[#D8D8E6]">
                    Músicas ({searchResults.tracks.length})
                  </h3>
                  <div className="flex flex-col gap-1.5">
                    {searchResults.tracks.map((track) => (
                      <div
                        key={track.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-[#111119] p-2.5 hover:border-white/15"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-[#1A1A26]">
                            {track.albumArtUrl ? (
                              <img
                                src={track.albumArtUrl}
                                alt={track.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-[#1DB954]">
                                <SpotifyIcon className="h-4 w-4" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-medium text-[#F4F4F8]">
                              {track.name}
                            </p>
                            <p className="truncate text-[11.5px] text-[#8A8AA2]">
                              {track.artists} · {formatTrackTime(track.durationMs)}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleToggleTrackLike(track)}
                            aria-label={`Curtir ${track.name}`}
                            className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                              likedTrackIds[track.id]
                                ? "bg-[#1DB954]/18 text-[#1DB954]"
                                : "text-[#8E8EA6] hover:bg-white/[0.07] hover:text-[#F4F4F8]"
                            }`}
                          >
                            <Heart
                              className={`h-3.5 w-3.5 ${likedTrackIds[track.id] ? "fill-current" : ""}`}
                            />
                          </button>

                          <button
                            type="button"
                            onClick={() => void handlePlayTrack(track)}
                            aria-label={`Tocar ${track.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1DB954] text-[#06130A] hover:brightness-110 active:scale-95"
                          >
                            <Play className="h-3.5 w-3.5 translate-x-[0.5px] fill-current" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Playlists encontradas */}
                <div className="flex flex-col gap-2 lg:col-span-5">
                  <h3 className="text-[13px] font-semibold text-[#D8D8E6]">
                    Playlists ({searchResults.playlists.length})
                  </h3>
                  <div className="flex flex-col gap-1.5">
                    {searchResults.playlists.map((pl) => (
                      <div
                        key={pl.id}
                        className="flex items-center justify-between gap-2.5 rounded-xl border border-white/[0.07] bg-[#111119] p-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-medium text-[#F4F4F8]">
                            {pl.name}
                          </p>
                          <p className="tabular-nums truncate text-[11px] text-[#86869E]">
                            {pl.tracksTotal} faixas · {pl.owner}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handlePlayContext(pl.uri, pl.name)}
                          aria-label={`Tocar playlist ${pl.name}`}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1DB954]/18 text-[#1DB954] hover:bg-[#1DB954] hover:text-[#06130A]"
                        >
                          <Play className="h-3.5 w-3.5 translate-x-[0.5px] fill-current" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Dispositivos Spotify Connect */
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[13.5px] font-semibold text-[#E8E8F4]">
                Dispositivos Spotify Connect ({devices.length})
              </h3>
              <button
                type="button"
                onClick={() => void loadDevices()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 text-[11.5px] font-medium text-[#D6D6E4] hover:bg-white/[0.09]"
              >
                <RefreshCw className={`h-3 w-3 ${loadingDevices ? "animate-spin" : ""}`} />
                <span>Recarregar dispositivos</span>
              </button>
            </div>

            {devices.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.07] bg-[#111119] p-6 text-center text-[12.5px] text-[#8E8EA6]">
                Nenhum dispositivo Spotify ativo detectado. Abra o Spotify no PC ou no celular para
                ele aparecer aqui.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {devices.map((dev) => {
                  const DeviceIcon =
                    dev.type.toLowerCase() === "smartphone"
                      ? Smartphone
                      : dev.type.toLowerCase() === "computer"
                        ? Laptop
                        : Speaker;

                  return (
                    <div
                      key={dev.id}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-4 ${
                        dev.isActive
                          ? "border-[#1DB954]/45 bg-[#112017]"
                          : "border-white/[0.07] bg-[#111119]"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                            dev.isActive
                              ? "bg-[#1DB954]/20 text-[#1DB954]"
                              : "bg-white/[0.05] text-[#9898AD]"
                          }`}
                        >
                          <DeviceIcon className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-[13.5px] font-semibold text-[#F4F4F8]">
                            {dev.name}
                          </p>
                          <p className="tabular-nums text-[11.5px] text-[#8E8EA6]">
                            {dev.type}
                            {dev.volumePercent !== null ? ` · Vol ${dev.volumePercent}%` : ""}
                          </p>
                        </div>
                      </div>

                      {dev.isActive ? (
                        <span className="shrink-0 rounded-full border border-[#1DB954]/40 bg-[#1DB954]/16 px-2.5 py-1 text-[11px] font-medium text-[#96F3B6]">
                          Ativo
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={dev.isRestricted}
                          onClick={() => void handleTransferDevice(dev)}
                          className="shrink-0 rounded-lg border border-white/12 bg-white/[0.06] px-3 py-1.5 text-[11.5px] font-medium text-[#F4F4F8] transition-colors hover:bg-[#1DB954] hover:text-[#06130A] disabled:opacity-40"
                        >
                          Transferir
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

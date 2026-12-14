import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SpotifyView } from "./SpotifyView";
import { EMPTY_SPOTIFY_AUTH } from "@/lib/spotify/spotifyAuth";
import { EMPTY_SPOTIFY_PLAYBACK } from "@/lib/spotify/spotifyService";
import { useSpotifyStore } from "@/stores/spotifyStore";

const mockConnectSpotifyAccount = vi.fn();
const mockDisconnectSpotifyAccount = vi.fn();
const mockSaveSpotifyClientId = vi.fn().mockResolvedValue(undefined);
const mockFetchPlaylists = vi.fn().mockResolvedValue([]);
const mockFetchRecent = vi.fn().mockResolvedValue([]);
const mockFetchDevices = vi.fn().mockResolvedValue([]);
const mockSearchCatalog = vi.fn();
const mockSpotifyApiPlay = vi.fn().mockResolvedValue(undefined);
const mockSetTrackSaved = vi.fn().mockResolvedValue(undefined);
const mockTransferPlayback = vi.fn().mockResolvedValue(undefined);
const mockRunControl = vi.fn().mockResolvedValue(undefined);
const mockRefreshAuth = vi.fn();
const mockRefreshPlayback = vi.fn();

vi.mock("@/lib/spotify/spotifyAuth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/spotify/spotifyAuth")>();
  return {
    ...actual,
    connectSpotifyAccount: (...args: unknown[]) => mockConnectSpotifyAccount(...args),
    disconnectSpotifyAccount: (...args: unknown[]) => mockDisconnectSpotifyAccount(...args),
    saveSpotifyClientId: (...args: unknown[]) => mockSaveSpotifyClientId(...args),
  };
});

vi.mock("@/lib/spotify/spotifyApi", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/spotify/spotifyApi")>();
  return {
    ...actual,
    fetchSpotifyPlaylists: (...args: unknown[]) => mockFetchPlaylists(...args),
    fetchSpotifyRecentlyPlayed: (...args: unknown[]) => mockFetchRecent(...args),
    fetchSpotifyDevices: (...args: unknown[]) => mockFetchDevices(...args),
    searchSpotifyCatalog: (...args: unknown[]) => mockSearchCatalog(...args),
    spotifyApiPlay: (...args: unknown[]) => mockSpotifyApiPlay(...args),
    setSpotifyTrackSaved: (...args: unknown[]) => mockSetTrackSaved(...args),
    transferSpotifyPlayback: (...args: unknown[]) => mockTransferPlayback(...args),
  };
});

vi.mock("@/lib/tauriBridge", () => ({
  isTauriRuntime: () => false,
  broadcastSpotifyChanged: vi.fn().mockResolvedValue(undefined),
  onSpotifyChanged: vi.fn().mockResolvedValue(null),
  cancelSpotifyOAuth: vi.fn().mockResolvedValue(undefined),
  openExternalUrl: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/soundEngine", () => ({
  soundEngine: { play: vi.fn() },
}));

describe("SpotifyView — controles nativos, OAuth PKCE, playlists, busca e dispositivos", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRefreshAuth.mockResolvedValue({ ...EMPTY_SPOTIFY_AUTH });
    mockRefreshPlayback.mockResolvedValue({ ...EMPTY_SPOTIFY_PLAYBACK });
    useSpotifyStore.setState({
      auth: { ...EMPTY_SPOTIFY_AUTH },
      playback: {
        ...EMPTY_SPOTIFY_PLAYBACK,
        available: true,
        source: "windows-smtc",
        isSpotifyApp: true,
        sourceAppLabel: "Spotify (Windows)",
        title: "Lose Yourself",
        artist: "Eminem",
        album: "8 Mile",
        isPlaying: true,
        progressMs: 42_000,
        durationMs: 326_000,
      },
      loading: false,
      actionBusy: false,
      errorMessage: null,
      refreshAuth: mockRefreshAuth,
      refreshPlayback: mockRefreshPlayback,
      runControl: mockRunControl,
    });
  });

  it("exibe música detectada via Windows SMTC sem login e aciona controles Play/Pause, Próxima e Anterior", async () => {
    const user = userEvent.setup();
    render(<SpotifyView />);

    expect(screen.getByText("Lose Yourself")).toBeInTheDocument();
    expect(screen.getByText(/Windows SMTC/i)).toBeInTheDocument();
    expect(screen.getByTestId("spotify-mascot-stage")).toBeInTheDocument();
    expect(screen.getByTestId("mascot-music-headset")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Pausar música/i }));
    expect(mockRunControl).toHaveBeenCalledWith("pause");

    await user.click(screen.getByRole("button", { name: /Próxima música/i }));
    expect(mockRunControl).toHaveBeenCalledWith("next");

    await user.click(screen.getByRole("button", { name: /Música anterior/i }));
    expect(mockRunControl).toHaveBeenCalledWith("previous");
  });

  it("permite conectar conta via OAuth 2.0 PKCE com Client ID e desconectar", async () => {
    const user = userEvent.setup();
    const connectedAuth = {
      ...EMPTY_SPOTIFY_AUTH,
      clientId: "spotify-client-123",
      accessToken: "tok",
      refreshToken: "ref",
      expiresAt: Date.now() + 3_600_000,
      userDisplayName: "Lucas",
      userProduct: "premium",
      connected: true,
    };
    mockConnectSpotifyAccount.mockImplementationOnce(async () => {
      useSpotifyStore.setState({ auth: connectedAuth });
      return connectedAuth;
    });
    mockDisconnectSpotifyAccount.mockImplementationOnce(async () => {
      useSpotifyStore.setState({ auth: { ...EMPTY_SPOTIFY_AUTH, clientId: "spotify-client-123" } });
      return { ...EMPTY_SPOTIFY_AUTH, clientId: "spotify-client-123" };
    });

    render(<SpotifyView />);

    const input = screen.getByLabelText(/Spotify Client ID/i);
    await user.type(input, "spotify-client-123");
    await user.click(screen.getByRole("button", { name: /Conectar com Spotify/i }));

    await waitFor(() => {
      expect(mockConnectSpotifyAccount).toHaveBeenCalledWith("spotify-client-123");
      expect(screen.getByText("Lucas")).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /Desconectar/i }));
    await waitFor(() => {
      expect(mockDisconnectSpotifyAccount).toHaveBeenCalled();
      expect(screen.getByText(/Conectar Spotify Web API/i)).toBeInTheDocument();
    });
  });

  it("exibe Playlists, realiza Busca com Play/Curtir e transfere Dispositivo quando conectado", async () => {
    const user = userEvent.setup();
    const connectedAuth = {
      ...EMPTY_SPOTIFY_AUTH,
      clientId: "cid-1",
      accessToken: "tok",
      refreshToken: "ref",
      expiresAt: Date.now() + 3_600_000,
      userDisplayName: "Lucas",
      userProduct: "premium",
      connected: true,
    };
    mockRefreshAuth.mockResolvedValue(connectedAuth);
    mockFetchPlaylists.mockResolvedValue([
      {
        id: "pl-1",
        uri: "spotify:playlist:pl-1",
        name: "Treino Pesado",
        description: "Foco total",
        owner: "Lucas",
        tracksTotal: 42,
        imageUrl: null,
      },
    ]);
    mockFetchDevices.mockResolvedValue([
      {
        id: "dev-1",
        name: "Lucas Desktop",
        type: "Computer",
        isActive: false,
        volumePercent: 70,
        isRestricted: false,
      },
    ]);
    mockSearchCatalog.mockResolvedValue({
      tracks: [
        {
          id: "t-1",
          uri: "spotify:track:t-1",
          name: "Numb",
          artists: "Linkin Park",
          album: "Meteora",
          albumArtUrl: null,
          durationMs: 185000,
        },
      ],
      playlists: [],
      artists: [],
    });

    useSpotifyStore.setState({ auth: connectedAuth });

    render(<SpotifyView />);

    // 1. Playlists
    await waitFor(() => {
      expect(screen.getByText("Treino Pesado")).toBeInTheDocument();
    });
    await user.click(screen.getByRole("button", { name: /Tocar playlist Treino Pesado/i }));
    expect(mockSpotifyApiPlay).toHaveBeenCalledWith({
      contextUri: "spotify:playlist:pl-1",
      offsetPosition: undefined,
    });

    // 2. Buscar
    await user.click(screen.getByRole("tab", { name: /Buscar/i }));
    await user.type(screen.getByLabelText(/Buscar no Spotify/i), "Linkin Park");
    await user.click(screen.getByRole("button", { name: /^Buscar$/i }));

    await waitFor(() => {
      expect(screen.getByText("Numb")).toBeInTheDocument();
    });
    await user.click(screen.getByRole("button", { name: /Curtir Numb/i }));
    expect(mockSetTrackSaved).toHaveBeenCalledWith("t-1", true);

    await user.click(screen.getByRole("button", { name: /Tocar Numb/i }));
    expect(mockSpotifyApiPlay).toHaveBeenCalledWith({ uris: ["spotify:track:t-1"] });

    // 3. Dispositivos
    await user.click(screen.getByRole("tab", { name: /Dispositivos/i }));
    await waitFor(() => {
      expect(screen.getByText("Lucas Desktop")).toBeInTheDocument();
    });
    await user.click(screen.getByRole("button", { name: /Transferir/i }));
    expect(mockTransferPlayback).toHaveBeenCalledWith("dev-1", true);
  });
});

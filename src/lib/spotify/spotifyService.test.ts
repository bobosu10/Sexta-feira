import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildSpotifyAuthorizeUrl,
  generatePkceChallenge,
  generateRandomString,
  getValidSpotifyAccessToken,
  saveSpotifyAuth,
  SPOTIFY_REDIRECT_URI,
} from "./spotifyAuth";
import {
  controlHybridSpotify,
  formatTrackTime,
  getUnifiedSpotifyPlayback,
  likeCurrentSpotifyTrack,
  searchAndPlayOnSpotify,
  seekHybridSpotify,
  setSpotifyVolumeHybrid,
} from "./spotifyService";

const mockGetSmtcStatus = vi.fn();
const mockControlSmtc = vi.fn();
const mockSeekSmtc = vi.fn();
const mockSetAudioVolume = vi.fn();
const mockSetAudioMute = vi.fn();
const mockBroadcastSpotify = vi.fn().mockResolvedValue(undefined);
let mockIsTauri = true;

vi.mock("@/lib/database", () => ({
  getDb: vi.fn().mockResolvedValue(null),
  getSetting: vi.fn().mockImplementation((key: string, fallback: string) =>
    Promise.resolve(window.localStorage.getItem(`sexta_feira_setting:${key}`) ?? fallback)
  ),
  setSetting: vi.fn().mockImplementation((key: string, value: string) => {
    window.localStorage.setItem(`sexta_feira_setting:${key}`, value);
    return Promise.resolve();
  }),
}));

vi.mock("@/lib/tauriBridge", () => ({
  isTauriRuntime: () => mockIsTauri,
  getSpotifySmtcStatus: (...args: unknown[]) => mockGetSmtcStatus(...args),
  controlSpotifySmtc: (...args: unknown[]) => mockControlSmtc(...args),
  seekSpotifySmtc: (...args: unknown[]) => mockSeekSmtc(...args),
  setSpotifyAudioVolume: (...args: unknown[]) => mockSetAudioVolume(...args),
  setSpotifyAudioMute: (...args: unknown[]) => mockSetAudioMute(...args),
  getSpotifyAudioPeak: vi.fn().mockResolvedValue(0),
  broadcastSpotifyChanged: () => mockBroadcastSpotify(),
  cancelSpotifyOAuth: vi.fn().mockResolvedValue(undefined),
  listenSpotifyOAuthCallback: vi.fn(),
  openExternalUrl: vi.fn().mockResolvedValue(undefined),
}));

describe("Spotify Auth (PKCE) e Serviço Híbrido (Windows SMTC + Web API)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    mockIsTauri = true;
    mockGetSmtcStatus.mockResolvedValue(null);
    mockControlSmtc.mockResolvedValue(true);
    mockSeekSmtc.mockResolvedValue(true);
    mockSetAudioVolume.mockResolvedValue(75);
    mockSetAudioMute.mockResolvedValue(true);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("gera verifier/challenge PKCE válidos e monta URL OAuth com Redirect URI loopback", async () => {
    const verifier = generateRandomString(64);
    expect(verifier).toHaveLength(64);

    const challenge = await generatePkceChallenge(verifier);
    expect(challenge.length).toBeGreaterThan(32);
    expect(challenge).not.toMatch(/[+/=]/);

    const url = new URL(
      buildSpotifyAuthorizeUrl({
        clientId: "client-abc-123",
        codeChallenge: challenge,
        state: "state-xyz",
      })
    );
    expect(url.origin).toBe("https://accounts.spotify.com");
    expect(url.searchParams.get("client_id")).toBe("client-abc-123");
    expect(url.searchParams.get("redirect_uri")).toBe(SPOTIFY_REDIRECT_URI);
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("code_challenge")).toBe(challenge);
    expect(url.searchParams.get("state")).toBe("state-xyz");
  });

  it("renova automaticamente o access_token quando próximo de expirar", async () => {
    await saveSpotifyAuth({
      clientId: "cid-1",
      accessToken: "old-token",
      refreshToken: "refresh-token-1",
      expiresAt: Date.now() + 10_000, // expira em 10s (< 60s)
    });

    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        access_token: "fresh-token-999",
        refresh_token: "refresh-token-2",
        expires_in: 3600,
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const token = await getValidSpotifyAccessToken();
    expect(token).toBe("fresh-token-999");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://accounts.spotify.com/api/token",
      expect.objectContaining({ method: "POST" })
    );
    expect(window.localStorage.getItem("sexta_feira_setting:spotify_access_token")).toBe(
      "fresh-token-999"
    );
  });

  it("detecta e controla música via Windows SMTC sem login", async () => {
    mockGetSmtcStatus.mockResolvedValueOnce({
      available: true,
      isSpotify: true,
      sourceApp: "Spotify.exe",
      title: "Blinding Lights",
      artist: "The Weeknd",
      album: "After Hours",
      isPlaying: true,
      playbackStatus: "playing",
      thumbnailDataUrl: "data:image/png;base64,AAAA",
      positionMs: 65_000,
      durationMs: 200_000,
    });

    const pb = await getUnifiedSpotifyPlayback();
    expect(pb.available).toBe(true);
    expect(pb.source).toBe("windows-smtc");
    expect(pb.title).toBe("Blinding Lights");
    expect(pb.artist).toBe("The Weeknd");
    expect(formatTrackTime(pb.progressMs)).toBe("1:05");

    const ctrl = await controlHybridSpotify("next");
    expect(ctrl.via).toBe("windows-smtc");
    expect(mockControlSmtc).toHaveBeenCalledWith("next");

    await seekHybridSpotify(92_000);
    expect(mockSeekSmtc).toHaveBeenCalledWith(92_000);

    const volSummary = await setSpotifyVolumeHybrid(75);
    expect(mockSetAudioVolume).toHaveBeenCalledWith(75);
    expect(volSummary).toContain("75%");
  });

  it("faz fallback automático para Windows SMTC quando Web API retorna 403 (conta Free)", async () => {
    await saveSpotifyAuth({
      clientId: "cid-1",
      accessToken: "valid-token",
      refreshToken: "ref-1",
      expiresAt: Date.now() + 3_600_000,
    });

    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 403,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => ({ error: { status: 403, reason: "PREMIUM_REQUIRED" } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await controlHybridSpotify("pause");
    expect(res.via).toBe("windows-smtc");
    expect(mockControlSmtc).toHaveBeenCalledWith("pause");
  });

  it("busca e toca música e curte faixa atual via Spotify Web API", async () => {
    await saveSpotifyAuth({
      clientId: "cid-1",
      accessToken: "valid-token",
      refreshToken: "ref-1",
      expiresAt: Date.now() + 3_600_000,
    });

    const fetchMock = vi
      .fn()
      // search
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({
          tracks: {
            items: [
              {
                id: "trk1",
                uri: "spotify:track:trk1",
                name: "Bohemian Rhapsody",
                duration_ms: 354000,
                artists: [{ name: "Queen" }],
                album: { name: "A Night at the Opera", images: [] },
              },
            ],
          },
          playlists: { items: [] },
          artists: { items: [] },
        }),
      })
      // play
      .mockResolvedValueOnce({
        ok: true,
        status: 204,
        headers: new Headers(),
      })
      // player state for like
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({
          is_playing: true,
          progress_ms: 10000,
          item: {
            id: "trk1",
            uri: "spotify:track:trk1",
            name: "Bohemian Rhapsody",
            duration_ms: 354000,
            artists: [{ name: "Queen" }],
          },
        }),
      })
      // save track
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
      });
    vi.stubGlobal("fetch", fetchMock);

    const playSummary = await searchAndPlayOnSpotify("Bohemian Rhapsody");
    expect(playSummary).toContain("Bohemian Rhapsody");
    expect(playSummary).toContain("Queen");

    const likeSummary = await likeCurrentSpotifyTrack();
    expect(likeSummary).toContain("Músicas Curtidas");
  });
});

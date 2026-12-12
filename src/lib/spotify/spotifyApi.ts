import { getValidSpotifyAccessToken } from "./spotifyAuth";

export interface SpotifyTrackItem {
  id: string;
  uri: string;
  name: string;
  artists: string;
  album: string;
  albumArtUrl: string | null;
  durationMs: number;
}

export interface SpotifyPlaylistItem {
  id: string;
  uri: string;
  name: string;
  description: string;
  owner: string;
  tracksTotal: number;
  imageUrl: string | null;
}

export interface SpotifyArtistItem {
  id: string;
  uri: string;
  name: string;
  imageUrl: string | null;
  genres: string[];
}

export interface SpotifyDeviceItem {
  id: string;
  name: string;
  type: string;
  isActive: boolean;
  volumePercent: number | null;
  isRestricted: boolean;
}

export interface SpotifyWebPlaybackState {
  isPlaying: boolean;
  progressMs: number;
  durationMs: number;
  shuffleState: boolean;
  repeatState: "off" | "context" | "track";
  device: SpotifyDeviceItem | null;
  track: SpotifyTrackItem | null;
}

export interface SpotifySearchResult {
  tracks: SpotifyTrackItem[];
  playlists: SpotifyPlaylistItem[];
  artists: SpotifyArtistItem[];
}

export class SpotifyApiError extends Error {
  status: number;
  reason?: string;

  constructor(message: string, status: number, reason?: string) {
    super(message);
    this.name = "SpotifyApiError";
    this.status = status;
    this.reason = reason;
  }
}

async function spotifyFetch<T>(
  path: string,
  init: RequestInit = {},
  retryOnUnauthorized = true
): Promise<T | null> {
  const token = await getValidSpotifyAccessToken(false);
  if (!token) {
    throw new SpotifyApiError("Conecte sua conta Spotify na aba Spotify do Hub.", 401);
  }

  const res = await fetch(`https://api.spotify.com/v1${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers ?? {}),
    },
  });

  if (res.status === 401 && retryOnUnauthorized) {
    const refreshedToken = await getValidSpotifyAccessToken(true);
    if (!refreshedToken) {
      throw new SpotifyApiError("Sessão do Spotify expirada. Reconecte sua conta.", 401);
    }
    return spotifyFetch<T>(path, init, false);
  }

  if (res.status === 204) {
    return null;
  }

  if (!res.ok) {
    const errPayload = (await res.json().catch(() => ({}))) as {
      error?: { status?: number; message?: string; reason?: string };
    };
    const reason = errPayload.error?.reason;
    if (res.status === 403 || reason === "PREMIUM_REQUIRED") {
      throw new SpotifyApiError(
        "O controle remoto completo via Spotify Web API exige Spotify Premium. Os controles nativos do Windows (Play/Pause/Próxima/Anterior) continuam funcionando normalmente.",
        403,
        reason ?? "PREMIUM_REQUIRED"
      );
    }
    if (res.status === 404 || reason === "NO_ACTIVE_DEVICE") {
      throw new SpotifyApiError(
        "Nenhum dispositivo Spotify ativo encontrado. Abra o Spotify no PC ou celular e toque algo primeiro.",
        404,
        reason ?? "NO_ACTIVE_DEVICE"
      );
    }
    if (res.status === 429) {
      throw new SpotifyApiError("Muitas requisições ao Spotify. Aguarde alguns segundos.", 429);
    }
    throw new SpotifyApiError(
      errPayload.error?.message || `Erro na API do Spotify (HTTP ${res.status}).`,
      res.status,
      reason
    );
  }

  const contentType = res.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    return null;
  }
  return (await res.json()) as T;
}

interface RawSpotifyTrack {
  id?: string;
  uri?: string;
  name?: string;
  duration_ms?: number;
  artists?: Array<{ name?: string }>;
  album?: {
    name?: string;
    images?: Array<{ url?: string }>;
  };
}

function mapTrack(raw: RawSpotifyTrack | null | undefined): SpotifyTrackItem | null {
  if (!raw?.id || !raw?.name) return null;
  return {
    id: raw.id,
    uri: raw.uri || `spotify:track:${raw.id}`,
    name: raw.name,
    artists: (raw.artists ?? []).map((a) => a.name).filter(Boolean).join(", ") || "Artista desconhecido",
    album: raw.album?.name ?? "",
    albumArtUrl: raw.album?.images?.[0]?.url ?? null,
    durationMs: raw.duration_ms ?? 0,
  };
}

export async function fetchSpotifyPlaybackState(): Promise<SpotifyWebPlaybackState | null> {
  interface RawPlayback {
    is_playing?: boolean;
    progress_ms?: number;
    shuffle_state?: boolean;
    repeat_state?: "off" | "context" | "track";
    device?: {
      id?: string;
      name?: string;
      type?: string;
      is_active?: boolean;
      volume_percent?: number | null;
      is_restricted?: boolean;
    };
    item?: RawSpotifyTrack | null;
  }

  const data = await spotifyFetch<RawPlayback>("/me/player");
  if (!data) return null;

  const track = mapTrack(data.item);
  return {
    isPlaying: Boolean(data.is_playing),
    progressMs: data.progress_ms ?? 0,
    durationMs: track?.durationMs ?? 0,
    shuffleState: Boolean(data.shuffle_state),
    repeatState: data.repeat_state ?? "off",
    device: data.device?.id
      ? {
          id: data.device.id,
          name: data.device.name ?? "Dispositivo Spotify",
          type: data.device.type ?? "Computer",
          isActive: Boolean(data.device.is_active),
          volumePercent:
            typeof data.device.volume_percent === "number" ? data.device.volume_percent : null,
          isRestricted: Boolean(data.device.is_restricted),
        }
      : null,
    track,
  };
}

export async function spotifyApiPlay(options?: {
  contextUri?: string;
  uris?: string[];
  deviceId?: string;
  offsetPosition?: number;
}): Promise<void> {
  const qs = options?.deviceId ? `?device_id=${encodeURIComponent(options.deviceId)}` : "";
  const payload: Record<string, unknown> = {};
  if (options?.contextUri) {
    payload.context_uri = options.contextUri;
    if (typeof options.offsetPosition === "number") {
      payload.offset = { position: options.offsetPosition };
    }
  } else if (options?.uris && options.uris.length > 0) {
    payload.uris = options.uris;
  }

  await spotifyFetch(`/me/player/play${qs}`, {
    method: "PUT",
    body: Object.keys(payload).length > 0 ? JSON.stringify(payload) : undefined,
  });
}

export async function spotifyApiPause(deviceId?: string): Promise<void> {
  const qs = deviceId ? `?device_id=${encodeURIComponent(deviceId)}` : "";
  await spotifyFetch(`/me/player/pause${qs}`, { method: "PUT" });
}

export async function spotifyApiNext(deviceId?: string): Promise<void> {
  const qs = deviceId ? `?device_id=${encodeURIComponent(deviceId)}` : "";
  await spotifyFetch(`/me/player/next${qs}`, { method: "POST" });
}

export async function spotifyApiPrevious(deviceId?: string): Promise<void> {
  const qs = deviceId ? `?device_id=${encodeURIComponent(deviceId)}` : "";
  await spotifyFetch(`/me/player/previous${qs}`, { method: "POST" });
}

export async function spotifyApiSeek(positionMs: number): Promise<void> {
  const clamped = Math.max(0, Math.round(positionMs));
  await spotifyFetch(`/me/player/seek?position_ms=${clamped}`, { method: "PUT" });
}

export async function spotifyApiSetVolume(volumePercent: number): Promise<void> {
  const clamped = Math.max(0, Math.min(100, Math.round(volumePercent)));
  await spotifyFetch(`/me/player/volume?volume_percent=${clamped}`, { method: "PUT" });
}

export async function spotifyApiSetShuffle(state: boolean): Promise<void> {
  await spotifyFetch(`/me/player/shuffle?state=${state ? "true" : "false"}`, { method: "PUT" });
}

export async function spotifyApiSetRepeat(state: "off" | "context" | "track"): Promise<void> {
  await spotifyFetch(`/me/player/repeat?state=${state}`, { method: "PUT" });
}

export async function fetchSpotifyPlaylists(limit = 24): Promise<SpotifyPlaylistItem[]> {
  interface RawPlaylists {
    items?: Array<{
      id?: string;
      uri?: string;
      name?: string;
      description?: string;
      owner?: { display_name?: string };
      tracks?: { total?: number };
      images?: Array<{ url?: string }>;
    } | null>;
  }

  const data = await spotifyFetch<RawPlaylists>(`/me/playlists?limit=${limit}`);
  if (!data?.items) return [];

  return data.items
    .filter((item): item is NonNullable<typeof item> => Boolean(item?.id && item?.name))
    .map((item) => ({
      id: item.id!,
      uri: item.uri || `spotify:playlist:${item.id}`,
      name: item.name!,
      description: (item.description ?? "").replace(/<[^>]*>/g, ""),
      owner: item.owner?.display_name || "Você",
      tracksTotal: item.tracks?.total ?? 0,
      imageUrl: item.images?.[0]?.url ?? null,
    }));
}

export async function fetchSpotifyPlaylistTracks(
  playlistId: string,
  limit = 40
): Promise<SpotifyTrackItem[]> {
  interface RawPlaylistTracks {
    items?: Array<{ track?: RawSpotifyTrack | null }>;
  }

  const data = await spotifyFetch<RawPlaylistTracks>(
    `/playlists/${encodeURIComponent(playlistId)}/tracks?limit=${limit}`
  );
  if (!data?.items) return [];
  return data.items
    .map((entry) => mapTrack(entry.track))
    .filter((t): t is SpotifyTrackItem => t !== null);
}

export async function searchSpotifyCatalog(
  query: string,
  limit = 8
): Promise<SpotifySearchResult> {
  const clean = query.trim();
  if (!clean) return { tracks: [], playlists: [], artists: [] };

  interface RawSearch {
    tracks?: { items?: Array<RawSpotifyTrack | null> };
    playlists?: {
      items?: Array<{
        id?: string;
        uri?: string;
        name?: string;
        description?: string;
        owner?: { display_name?: string };
        tracks?: { total?: number };
        images?: Array<{ url?: string }>;
      } | null>;
    };
    artists?: {
      items?: Array<{
        id?: string;
        uri?: string;
        name?: string;
        genres?: string[];
        images?: Array<{ url?: string }>;
      } | null>;
    };
  }

  const data = await spotifyFetch<RawSearch>(
    `/search?q=${encodeURIComponent(clean)}&type=track,playlist,artist&limit=${limit}`
  );

  const tracks = (data?.tracks?.items ?? [])
    .map((t) => mapTrack(t))
    .filter((t): t is SpotifyTrackItem => t !== null);

  const playlists = (data?.playlists?.items ?? [])
    .filter((p): p is NonNullable<typeof p> => Boolean(p?.id && p?.name))
    .map((p) => ({
      id: p.id!,
      uri: p.uri || `spotify:playlist:${p.id}`,
      name: p.name!,
      description: (p.description ?? "").replace(/<[^>]*>/g, ""),
      owner: p.owner?.display_name || "Spotify",
      tracksTotal: p.tracks?.total ?? 0,
      imageUrl: p.images?.[0]?.url ?? null,
    }));

  const artists = (data?.artists?.items ?? [])
    .filter((a): a is NonNullable<typeof a> => Boolean(a?.id && a?.name))
    .map((a) => ({
      id: a.id!,
      uri: a.uri || `spotify:artist:${a.id}`,
      name: a.name!,
      imageUrl: a.images?.[0]?.url ?? null,
      genres: a.genres ?? [],
    }));

  return { tracks, playlists, artists };
}

export async function checkSpotifyTrackSaved(trackId: string): Promise<boolean> {
  if (!trackId) return false;
  const data = await spotifyFetch<boolean[]>(
    `/me/tracks/contains?ids=${encodeURIComponent(trackId)}`
  );
  return Boolean(data?.[0]);
}

export async function setSpotifyTrackSaved(trackId: string, save: boolean): Promise<void> {
  if (!trackId) return;
  await spotifyFetch(`/me/tracks?ids=${encodeURIComponent(trackId)}`, {
    method: save ? "PUT" : "DELETE",
  });
}

export async function fetchSpotifyDevices(): Promise<SpotifyDeviceItem[]> {
  interface RawDevices {
    devices?: Array<{
      id?: string;
      name?: string;
      type?: string;
      is_active?: boolean;
      volume_percent?: number | null;
      is_restricted?: boolean;
    }>;
  }

  const data = await spotifyFetch<RawDevices>("/me/player/devices");
  return (data?.devices ?? [])
    .filter((d): d is NonNullable<typeof d> & { id: string } => Boolean(d.id))
    .map((d) => ({
      id: d.id,
      name: d.name ?? "Dispositivo Spotify",
      type: d.type ?? "Computer",
      isActive: Boolean(d.is_active),
      volumePercent: typeof d.volume_percent === "number" ? d.volume_percent : null,
      isRestricted: Boolean(d.is_restricted),
    }));
}

export async function transferSpotifyPlayback(deviceId: string, play = true): Promise<void> {
  await spotifyFetch("/me/player", {
    method: "PUT",
    body: JSON.stringify({ device_ids: [deviceId], play }),
  });
}

export async function fetchSpotifyRecentlyPlayed(limit = 8): Promise<SpotifyTrackItem[]> {
  interface RawRecent {
    items?: Array<{ track?: RawSpotifyTrack | null }>;
  }
  const data = await spotifyFetch<RawRecent>(`/me/player/recently-played?limit=${limit}`);
  if (!data?.items) return [];
  const seen = new Set<string>();
  const out: SpotifyTrackItem[] = [];
  for (const item of data.items) {
    const mapped = mapTrack(item.track);
    if (mapped && !seen.has(mapped.id)) {
      seen.add(mapped.id);
      out.push(mapped);
    }
  }
  return out;
}

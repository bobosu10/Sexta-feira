import { getSetting, setSetting } from "@/lib/database";
import {
  broadcastSpotifyChanged,
  cancelSpotifyOAuth,
  listenSpotifyOAuthCallback,
  openExternalUrl,
} from "@/lib/tauriBridge";

export const SPOTIFY_OAUTH_PORT = 43821;
export const SPOTIFY_REDIRECT_URI = `http://127.0.0.1:${SPOTIFY_OAUTH_PORT}/callback`;

export const SPOTIFY_SCOPES = [
  "user-read-playback-state",
  "user-modify-playback-state",
  "user-read-currently-playing",
  "user-read-recently-played",
  "playlist-read-private",
  "playlist-read-collaborative",
  "user-library-read",
  "user-library-modify",
  "user-read-private",
] as const;

export interface SpotifyAuthState {
  clientId: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  userDisplayName: string;
  userProduct: string;
  userAvatarUrl: string;
  connected: boolean;
}

export const EMPTY_SPOTIFY_AUTH: SpotifyAuthState = {
  clientId: "",
  accessToken: "",
  refreshToken: "",
  expiresAt: 0,
  userDisplayName: "",
  userProduct: "",
  userAvatarUrl: "",
  connected: false,
};

const PKCE_CHARSET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~";

export function generateRandomString(length = 64): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += PKCE_CHARSET[bytes[i] % PKCE_CHARSET.length];
  }
  return out;
}

export function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export async function generatePkceChallenge(verifier: string): Promise<string> {
  const encoded = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return base64UrlEncode(new Uint8Array(digest));
}

export function buildSpotifyAuthorizeUrl(params: {
  clientId: string;
  codeChallenge: string;
  state: string;
  redirectUri?: string;
}): string {
  const url = new URL("https://accounts.spotify.com/authorize");
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", params.clientId.trim());
  url.searchParams.set("scope", SPOTIFY_SCOPES.join(" "));
  url.searchParams.set("redirect_uri", params.redirectUri ?? SPOTIFY_REDIRECT_URI);
  url.searchParams.set("state", params.state);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("code_challenge", params.codeChallenge);
  return url.toString();
}

export async function loadSpotifyAuth(): Promise<SpotifyAuthState> {
  const [
    clientId,
    accessToken,
    refreshToken,
    expiresAtRaw,
    userDisplayName,
    userProduct,
    userAvatarUrl,
  ] = await Promise.all([
    getSetting("spotify_client_id", ""),
    getSetting("spotify_access_token", ""),
    getSetting("spotify_refresh_token", ""),
    getSetting("spotify_expires_at", "0"),
    getSetting("spotify_user_name", ""),
    getSetting("spotify_user_product", ""),
    getSetting("spotify_user_avatar", ""),
  ]);

  const expiresAt = Number.parseInt(expiresAtRaw, 10) || 0;
  const connected = Boolean(clientId.trim() && (accessToken.trim() || refreshToken.trim()));

  return {
    clientId: clientId.trim(),
    accessToken: accessToken.trim(),
    refreshToken: refreshToken.trim(),
    expiresAt,
    userDisplayName: userDisplayName.trim(),
    userProduct: userProduct.trim(),
    userAvatarUrl: userAvatarUrl.trim(),
    connected,
  };
}

export async function saveSpotifyClientId(clientId: string): Promise<void> {
  await setSetting("spotify_client_id", clientId.trim());
}

export async function saveSpotifyAuth(partial: Partial<SpotifyAuthState>): Promise<void> {
  const writes: Array<Promise<void>> = [];
  if (partial.clientId !== undefined) {
    writes.push(setSetting("spotify_client_id", partial.clientId.trim()));
  }
  if (partial.accessToken !== undefined) {
    writes.push(setSetting("spotify_access_token", partial.accessToken));
  }
  if (partial.refreshToken !== undefined) {
    writes.push(setSetting("spotify_refresh_token", partial.refreshToken));
  }
  if (partial.expiresAt !== undefined) {
    writes.push(setSetting("spotify_expires_at", String(partial.expiresAt)));
  }
  if (partial.userDisplayName !== undefined) {
    writes.push(setSetting("spotify_user_name", partial.userDisplayName));
  }
  if (partial.userProduct !== undefined) {
    writes.push(setSetting("spotify_user_product", partial.userProduct));
  }
  if (partial.userAvatarUrl !== undefined) {
    writes.push(setSetting("spotify_user_avatar", partial.userAvatarUrl));
  }
  await Promise.all(writes);
}

export async function disconnectSpotifyAccount(): Promise<SpotifyAuthState> {
  await cancelSpotifyOAuth();
  await saveSpotifyAuth({
    accessToken: "",
    refreshToken: "",
    expiresAt: 0,
    userDisplayName: "",
    userProduct: "",
    userAvatarUrl: "",
  });
  await broadcastSpotifyChanged();
  return await loadSpotifyAuth();
}

interface SpotifyTokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

export async function exchangeSpotifyCodeForToken(params: {
  clientId: string;
  code: string;
  codeVerifier: string;
  redirectUri?: string;
}): Promise<{ accessToken: string; refreshToken: string; expiresAt: number }> {
  const body = new URLSearchParams({
    client_id: params.clientId.trim(),
    grant_type: "authorization_code",
    code: params.code,
    redirect_uri: params.redirectUri ?? SPOTIFY_REDIRECT_URI,
    code_verifier: params.codeVerifier,
  });

  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  const json = (await res.json().catch(() => ({}))) as SpotifyTokenResponse;
  if (!res.ok || !json.access_token) {
    throw new Error(
      json.error_description ||
        json.error ||
        `Falha ao trocar código de autorização do Spotify (HTTP ${res.status}).`
    );
  }

  const expiresInSec = Number(json.expires_in) || 3600;
  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token ?? "",
    expiresAt: Date.now() + expiresInSec * 1000,
  };
}

let inflightRefresh: Promise<SpotifyAuthState> | null = null;

export async function refreshSpotifyAccessToken(
  currentAuth?: SpotifyAuthState
): Promise<SpotifyAuthState> {
  if (inflightRefresh) return inflightRefresh;

  inflightRefresh = (async () => {
    const auth = currentAuth ?? (await loadSpotifyAuth());
    if (!auth.clientId || !auth.refreshToken) {
      throw new Error("Sessão do Spotify expirada. Reconecte sua conta na aba Spotify.");
    }

    const body = new URLSearchParams({
      client_id: auth.clientId,
      grant_type: "refresh_token",
      refresh_token: auth.refreshToken,
    });

    const res = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });

    const json = (await res.json().catch(() => ({}))) as SpotifyTokenResponse;
    if (!res.ok || !json.access_token) {
      if (json.error === "invalid_grant") {
        await disconnectSpotifyAccount();
        throw new Error("Sessão do Spotify revogada ou expirada. Conecte novamente.");
      }
      throw new Error(
        json.error_description || json.error || `Falha ao renovar token Spotify (HTTP ${res.status}).`
      );
    }

    const expiresInSec = Number(json.expires_in) || 3600;
    const nextTokens = {
      accessToken: json.access_token,
      refreshToken: json.refresh_token || auth.refreshToken,
      expiresAt: Date.now() + expiresInSec * 1000,
    };

    await saveSpotifyAuth(nextTokens);
    await broadcastSpotifyChanged();

    return {
      ...auth,
      ...nextTokens,
      connected: true,
    };
  })();

  try {
    return await inflightRefresh;
  } finally {
    inflightRefresh = null;
  }
}

export async function getValidSpotifyAccessToken(forceRefresh = false): Promise<string | null> {
  const auth = await loadSpotifyAuth();
  if (!auth.connected) return null;

  const needsRefresh =
    forceRefresh || !auth.accessToken || auth.expiresAt - Date.now() < 60_000;

  if (needsRefresh) {
    if (!auth.refreshToken) {
      return auth.accessToken || null;
    }
    const refreshed = await refreshSpotifyAccessToken(auth);
    return refreshed.accessToken;
  }

  return auth.accessToken;
}

export async function fetchSpotifyMe(accessToken: string): Promise<{
  displayName: string;
  product: string;
  avatarUrl: string;
}> {
  const res = await fetch("https://api.spotify.com/v1/me", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    return { displayName: "Conta Spotify", product: "", avatarUrl: "" };
  }
  const json = (await res.json()) as {
    display_name?: string;
    product?: string;
    images?: Array<{ url?: string }>;
  };
  return {
    displayName: json.display_name || "Conta Spotify",
    product: json.product || "",
    avatarUrl: json.images?.[0]?.url || "",
  };
}

export async function connectSpotifyAccount(rawClientId: string): Promise<SpotifyAuthState> {
  const clientId = rawClientId.trim();
  if (!clientId) {
    throw new Error("Informe o Client ID do seu app no Spotify Developer Dashboard.");
  }

  await saveSpotifyClientId(clientId);

  const verifier = generateRandomString(64);
  const challenge = await generatePkceChallenge(verifier);
  const state = generateRandomString(24);
  const authUrl = buildSpotifyAuthorizeUrl({
    clientId,
    codeChallenge: challenge,
    state,
    redirectUri: SPOTIFY_REDIRECT_URI,
  });

  // Inicia o servidor efemero local no Rust antes de abrir o navegador
  const callbackPromise = listenSpotifyOAuthCallback(SPOTIFY_OAUTH_PORT, state, 180);

  try {
    await openExternalUrl(authUrl);
  } catch (err) {
    await cancelSpotifyOAuth();
    throw err;
  }

  const callback = await callbackPromise;
  const tokens = await exchangeSpotifyCodeForToken({
    clientId,
    code: callback.code,
    codeVerifier: verifier,
    redirectUri: SPOTIFY_REDIRECT_URI,
  });

  const profile = await fetchSpotifyMe(tokens.accessToken);

  await saveSpotifyAuth({
    clientId,
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    expiresAt: tokens.expiresAt,
    userDisplayName: profile.displayName,
    userProduct: profile.product,
    userAvatarUrl: profile.avatarUrl,
  });

  await broadcastSpotifyChanged();
  return await loadSpotifyAuth();
}

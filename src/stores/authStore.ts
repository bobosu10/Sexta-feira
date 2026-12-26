import { create } from "zustand";
import {
  authenticateWithGoogleOAuth,
  loginAuthAccount,
  logoutAuthAccount,
  registerAuthAccount,
  resetAuthUserCustomAvatar,
  resetPasswordWithRecovery,
  restorePersistedSession,
  updateAuthUserCustomAvatar,
  type AuthUserPublic,
} from "@/lib/auth/authService";
import { isTauriRuntime } from "@/lib/tauriBridge";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated" | "guest";

interface AuthStoreState {
  status: AuthStatus;
  user: AuthUserPublic | null;
  hasAnyAccount: boolean;
  lastRecoveryKey: string | null;
  hydrate: () => Promise<void>;
  login: (email: string, password: string) => Promise<AuthUserPublic>;
  loginWithGoogle: (params: {
    clientId: string;
    clientSecret?: string;
  }) => Promise<{ user: AuthUserPublic; isNewAccount: boolean; recoveryKey: string | null }>;
  register: (params: {
    name: string;
    email: string;
    password: string;
    confirmPassword: string;
  }) => Promise<{ user: AuthUserPublic; recoveryKey: string }>;
  resetPassword: (params: {
    email: string;
    recoveryCodeOrKey: string;
    newPassword: string;
    confirmPassword: string;
  }) => Promise<AuthUserPublic>;
  logout: () => Promise<void>;
  updateAvatar: (dataUrl: string) => Promise<void>;
  resetAvatar: () => Promise<void>;
  clearLastRecoveryKey: () => void;
}

export const useAuthStore = create<AuthStoreState>((set, get) => ({
  status: "loading",
  user: null,
  hasAnyAccount: false,
  lastRecoveryKey: null,

  hydrate: async () => {
    try {
      const { user, hasAnyAccount } = await restorePersistedSession();
      if (user) {
        set({ status: "authenticated", user, hasAnyAccount });
        return;
      }
      // No app desktop real (Tauri), exige login/registro uma única vez e após qualquer Logout.
      // Em preview/testes sem conta criada ainda, mantém modo guest para não bloquear fluxos sem login.
      const requiresAuth = isTauriRuntime() || hasAnyAccount;
      set({
        status: requiresAuth ? "unauthenticated" : "guest",
        user: null,
        hasAnyAccount,
      });
    } catch {
      set({
        status: isTauriRuntime() ? "unauthenticated" : "guest",
        user: null,
        hasAnyAccount: false,
      });
    }
  },

  login: async (email, password) => {
    const user = await loginAuthAccount({ email, password });
    set({ status: "authenticated", user, hasAnyAccount: true });
    return user;
  },

  loginWithGoogle: async (params) => {
    const result = await authenticateWithGoogleOAuth(params);
    set({
      status: "authenticated",
      user: result.user,
      hasAnyAccount: true,
      ...(result.recoveryKey ? { lastRecoveryKey: result.recoveryKey } : {}),
    });
    return result;
  },

  register: async (params) => {
    const result = await registerAuthAccount(params);
    set({
      status: "authenticated",
      user: result.user,
      hasAnyAccount: true,
      lastRecoveryKey: result.recoveryKey,
    });
    return result;
  },

  resetPassword: async (params) => {
    const user = await resetPasswordWithRecovery(params);
    set({ status: "authenticated", user, hasAnyAccount: true });
    return user;
  },

  logout: async () => {
    await logoutAuthAccount();
    set({ status: "unauthenticated", user: null, lastRecoveryKey: null });
  },

  updateAvatar: async (dataUrl) => {
    const current = get().user;
    if (!current) return;
    const updated = await updateAuthUserCustomAvatar(current, dataUrl);
    set({ user: updated });
  },

  resetAvatar: async () => {
    const current = get().user;
    if (!current) return;
    const updated = await resetAuthUserCustomAvatar(current);
    set({ user: updated });
  },

  clearLastRecoveryKey: () => set({ lastRecoveryKey: null }),
}));

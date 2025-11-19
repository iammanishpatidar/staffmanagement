import authService from '@/services/auth.service';
import { AuthStore, AuthTokens, LoginResponse, User } from '@/types/auth';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';

const createSecureStorage = () => ({
  getItem: (name: string) => {
    const value = localStorage.getItem(name);
    if (!value) return null;

    try {
      const parsed = JSON.parse(value);
      if (parsed.state?.tokens) {
        parsed.state.tokens = null;
        parsed.state.isAuthenticated = false;
      }
      return JSON.stringify(parsed);
    } catch {
      return null;
    }
  },
  setItem: (name: string, value: string) => {
    try {
      const parsed = JSON.parse(value);
      if (parsed.state?.tokens) {
        const sanitized = {
          ...parsed,
          state: {
            ...parsed.state,
            tokens: null,
            isAuthenticated: false,
          },
        };
        localStorage.setItem(name, JSON.stringify(sanitized));
      } else {
        localStorage.setItem(name, value);
      }
    } catch {
      localStorage.setItem(name, value);
    }
  },
  removeItem: (name: string) => localStorage.removeItem(name),
});

const getStorage = (rememberMe?: boolean) => {
  if (typeof window === 'undefined') return null;
  return rememberMe ? localStorage : sessionStorage;
};

const getStorageKey = (rememberMe?: boolean) => {
  return rememberMe ? 'auth-tokens-persistent' : 'auth-tokens';
};

export const useAuthStore = create<AuthStore>()(
  persist(
    immer((set, get) => ({
      user: null,
      tokens: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
      tempEmailForVerification: null,
      verificationSource: null as 'registration' | 'login' | null,

      // Actions
      login: async (email: string, password: string, rememberMe?: boolean) => {
        set((state) => {
          state.isLoading = true;
          state.error = null;
        });

        try {
          const response: LoginResponse = await authService.login(
            email,
            password,
          );

          const user: User = {
            id: response.id,
            email: response.email,
            isVerified: response.isVerified,
            role: response.role,
          };

          const tokens: AuthTokens = {
            accessToken: response.accessToken,
            refreshToken: response.refreshToken,
            sessionId: response.sessionId,
            deviceId: response.deviceId,
            expiresAt: response.expiresAt,
          };

          set((state) => {
            state.user = user;
            state.tokens = tokens;
            state.isAuthenticated = true;
            state.isLoading = false;
            state.error = null;
          });

          const storage = getStorage(rememberMe);
          const storageKey = getStorageKey(rememberMe);

          if (storage) {
            storage.setItem(storageKey, JSON.stringify(tokens));

            const oppositeStorage = rememberMe ? sessionStorage : localStorage;
            const oppositeKey = rememberMe
              ? 'auth-tokens'
              : 'auth-tokens-persistent';
            oppositeStorage.removeItem(oppositeKey);
          }
        } catch (error: any) {
          set((state) => {
            state.isLoading = false;
            state.error = error?.response?.data?.message || 'Login failed';
            state.isAuthenticated = false;
            state.user = null;
            state.tokens = null;
          });
          throw error;
        }
      },

      logout: async () => {
        const { tokens } = get();

        try {
          if (tokens?.refreshToken && tokens?.sessionId) {
            await authService.logout(tokens.refreshToken, tokens.sessionId);
          }
        } catch (error) {
          console.warn('Server logout failed:', error);
        } finally {
          set((state) => {
            state.user = null;
            state.tokens = null;
            state.isAuthenticated = false;
            state.error = null;
          });

          if (typeof window !== 'undefined') {
            sessionStorage.removeItem('auth-tokens');
            localStorage.removeItem('auth-tokens-persistent');
          }
        }
      },

      refreshTokens: async () => {
        const { tokens } = get();
        if (!tokens?.refreshToken || !tokens.sessionId || !tokens.deviceId) {
          throw new Error('No refresh token available');
        }

        const isPersistent =
          typeof window !== 'undefined' &&
          localStorage.getItem('auth-tokens-persistent') !== null;

        try {
          const newTokens = await authService.refreshToken(
            tokens.refreshToken,
            tokens.sessionId,
            tokens.deviceId,
          );

          set((state) => {
            state.tokens = newTokens;
            state.isAuthenticated = true;
          });

          const storage = getStorage(isPersistent);
          const storageKey = getStorageKey(isPersistent);

          if (storage) {
            storage.setItem(storageKey, JSON.stringify(newTokens));
          }

          return newTokens;
        } catch (error) {
          get().logout();
          throw error;
        }
      },

      setUser: (user: User) => {
        set((state) => {
          state.user = user;
        });
      },

      setTokens: (tokens: AuthTokens, rememberMe?: boolean) => {
        set((state) => {
          state.tokens = tokens;
          state.isAuthenticated = true;
        });

        const storage = getStorage(rememberMe);
        const storageKey = getStorageKey(rememberMe);

        if (storage) {
          storage.setItem(storageKey, JSON.stringify(tokens));
        }
      },

      setError: (error: string | null) => {
        set((state) => {
          state.error = error;
        });
      },

      setLoading: (loading: boolean) => {
        set((state) => {
          state.isLoading = loading;
        });
      },

      clearAuth: () => {
        set((state) => {
          state.user = null;
          state.tokens = null;
          state.isAuthenticated = false;
          state.error = null;
          state.isLoading = false;
        });

        if (typeof window !== 'undefined') {
          sessionStorage.removeItem('auth-tokens');
          localStorage.removeItem('auth-tokens-persistent');
        }
      },

      isTokenExpired: () => {
        const { tokens } = get();
        if (!tokens?.expiresAt) return true;

        const expirationTime = new Date(tokens.expiresAt).getTime();
        const currentTime = new Date().getTime();
        const bufferTime = 5 * 60 * 1000; // 5 minutes buffer

        return currentTime >= expirationTime - bufferTime;
      },

      setTempEmailForVerification: (
        email: string,
        source: 'registration' | 'login',
      ) => {
        set((state) => {
          state.tempEmailForVerification = email;
          state.verificationSource = source;
        });
      },

      clearTempEmailForVerification: () => {
        set((state) => {
          state.tempEmailForVerification = null;
          state.verificationSource = null;
        });
      },

      isEmailVerificationRequired: () => {
        const { tempEmailForVerification } = get();
        return tempEmailForVerification !== null;
      },
    })),
    {
      name: 'auth-store',
      storage: createJSONStorage(() => createSecureStorage()),
      partialize: (state) => ({
        user: state.user,
        tokens: null,
        isAuthenticated: false,
        isLoading: false,
        error: null,
        tempEmailForVerification: null,
        verificationSource: null,
      }),
    },
  ),
);

if (typeof window !== 'undefined') {
  const restoreTokensFromStorage = (
    storage: Storage,
    storageKey: string,
    isPersistent: boolean,
  ) => {
    const storedTokens = storage.getItem(storageKey);
    if (storedTokens) {
      try {
        const tokens: AuthTokens = JSON.parse(storedTokens);
        const store = useAuthStore.getState();

        if (tokens.expiresAt) {
          const expirationTime = new Date(tokens.expiresAt).getTime();
          const currentTime = new Date().getTime();

          if (currentTime < expirationTime && store.user) {
            store.setTokens(tokens, isPersistent);
            return true; // Successfully restored
          } else {
            storage.removeItem(storageKey);
          }
        }
      } catch {
        storage.removeItem(storageKey);
      }
    }
    return false; // Failed to restore
  };

  const restoredFromPersistent = restoreTokensFromStorage(
    localStorage,
    'auth-tokens-persistent',
    true,
  );

  if (!restoredFromPersistent) {
    restoreTokensFromStorage(sessionStorage, 'auth-tokens', false);
  }
}

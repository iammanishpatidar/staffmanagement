export interface User {
  id: string;
  email: string;
  isVerified: boolean;
  role: 'student' | 'instructor' | 'admin';
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  sessionId: string;
  deviceId: string;
  expiresAt: string;
}

export interface LoginResponse extends User, AuthTokens {
  message: string;
}

export interface RegisterResponse {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isVerified: boolean;
  role: 'student' | 'instructor' | 'admin';
  deviceId: string;
  message: string;
}

export interface AuthState {
  user: User | null;
  tokens: AuthTokens | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  tempEmailForVerification: string | null;
  verificationSource: 'registration' | 'login' | null;
}

export interface AuthActions {
  login: (
    email: string,
    password: string,
    rememberMe?: boolean,
  ) => Promise<void>;
  logout: () => Promise<void>;
  refreshTokens: () => Promise<AuthTokens>;
  setUser: (user: User) => void;
  setTokens: (tokens: AuthTokens, rememberMe?: boolean) => void;
  setError: (error: string | null) => void;
  setLoading: (loading: boolean) => void;
  clearAuth: () => void;
  setTempEmailForVerification: (
    email: string,
    source: 'registration' | 'login',
  ) => void;
  clearTempEmailForVerification: () => void;
  isEmailVerificationRequired: () => boolean;
  isTokenExpired: () => boolean;
}

export type OtpPurpose =
  | 'email_verification'
  | 'password_reset'
  | 'two_factor_auth'
  | 'login_verification';

export interface AuthStore extends AuthState, AuthActions {}

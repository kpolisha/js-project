import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  AUTH_EXPIRED_EVENT,
  api,
  clearToken,
  getToken,
  setToken,
  type AuthResponseDto,
  type UserDto,
  type UserRole,
} from './api';

export const roleLabels: Record<UserRole, string> = {
  client: 'Клиент',
  courier: 'Курьер',
  admin: 'Администратор',
};

export function roleHome(role: UserRole): string {
  if (role === 'admin') return '/admin';
  if (role === 'courier') return '/courier';
  return '/account';
}

interface AuthContextValue {
  user: UserDto | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<UserDto>;
  register: (
    email: string,
    password: string,
    role: UserRole,
  ) => Promise<UserDto>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(null);
  const [token, setTokenState] = useState<string | null>(() => getToken());
  const [loading, setLoading] = useState(() => Boolean(getToken()));

  useEffect(() => {
    const onExpired = () => {
      setUser(null);
      setTokenState(null);
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
  }, []);

  useEffect(() => {
    const current = getToken();
    if (!current) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    api.auth
      .me()
      .then((me) => {
        if (!cancelled) {
          setUser(me);
          setTokenState(current);
        }
      })
      .catch(() => {
        if (!cancelled) {
          clearToken();
          setUser(null);
          setTokenState(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const applySession = useCallback((response: AuthResponseDto) => {
    setToken(response.accessToken);
    setTokenState(response.accessToken);
    setUser(response.user);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const response = await api.auth.login({ email, password });
      applySession(response);
      return response.user;
    },
    [applySession],
  );

  const register = useCallback(
    async (email: string, password: string, role: UserRole) => {
      const response = await api.auth.register({ email, password, role });
      applySession(response);
      return response.user;
    },
    [applySession],
  );

  const logout = useCallback(() => {
    clearToken();
    setTokenState(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, token, loading, login, register, logout }),
    [user, token, loading, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth должен использоваться внутри AuthProvider');
  }
  return context;
}

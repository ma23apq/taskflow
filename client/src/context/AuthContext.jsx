import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, tokenStore } from '../api';
import { disconnectSocket } from '../socket';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(tokenStore.get()));

  const logout = useCallback(() => {
    tokenStore.clear();
    disconnectSocket();
    setUser(null);
  }, []);

  useEffect(() => {
    if (tokenStore.get()) {
      api.me().then(({ user }) => setUser(user)).catch(logout).finally(() => setLoading(false));
    }
    window.addEventListener('auth:logout', logout);
    return () => window.removeEventListener('auth:logout', logout);
  }, [logout]);

  const authenticate = async (fn, body) => {
    const { user, token } = await fn(body);
    tokenStore.set(token);
    setUser(user);
  };

  const value = {
    user,
    loading,
    login: (body) => authenticate(api.login, body),
    register: (body) => authenticate(api.register, body),
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

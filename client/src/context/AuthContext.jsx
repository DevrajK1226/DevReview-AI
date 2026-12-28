import { createContext, useContext, useEffect, useState } from 'react';
import { api, refreshSession, setAccessToken } from '../services/api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore the session from the cookie after a page reload.
  useEffect(() => {
    refreshSession().then(setUser).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const signIn = async (mode, values) => {
    const { data } = await api.post(`/auth/${mode}`, values);
    setAccessToken(data.data.accessToken);
    setUser(data.data.user);
  };

  const logout = async () => {
    await api.post('/auth/logout');
    setAccessToken(null);
    setUser(null);
  };

  return <AuthContext value={{ user, loading, signIn, logout }}>{children}</AuthContext>;
}

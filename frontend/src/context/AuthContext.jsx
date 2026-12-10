import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const refresh = useCallback(async (signal) => {
    setLoading(true); setError('');
    try { const data = await api('/auth/me', { signal }); if (!signal?.aborted) setUser(data.user); }
    catch (err) { if (!signal?.aborted && err.name !== 'AbortError') { setUser(null); if (err.status !== 401) setError(err.message); } }
    finally { if (!signal?.aborted) setLoading(false); }
  }, []);
  useEffect(() => { const controller = new AbortController(); refresh(controller.signal); return () => controller.abort(); }, [refresh]);
  useEffect(() => { const expire = () => { setUser(null); setError(''); }; window.addEventListener('taskflow:session-expired', expire); return () => window.removeEventListener('taskflow:session-expired', expire); }, []);
  async function authenticate(mode, values) { const data = await api(`/auth/${mode}`, { method: 'POST', body: values }); setUser(data.user); return data.user; }
  async function logout() { await api('/auth/logout', { method: 'POST' }); setUser(null); }
  return <AuthContext.Provider value={{ user, loading, error, refresh, authenticate, logout, clearUser: () => setUser(null) }}>{children}</AuthContext.Provider>;
}
export const useAuth = () => useContext(AuthContext);

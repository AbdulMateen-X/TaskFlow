import { createContext, useContext, useEffect, useState } from 'react';
const ThemeContext = createContext(null);
const storageKey = 'taskflow.theme';
const choices = ['system', 'light', 'dark'];
function initialPreference() {
  try { const value = localStorage.getItem(storageKey); return choices.includes(value) ? value : 'system'; }
  catch { return 'system'; }
}
export function ThemeProvider({ children }) {
  const [preference, setPreference] = useState(initialPreference);
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches);
  const theme = preference === 'system' ? (systemDark ? 'dark' : 'light') : preference;
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const update = () => setSystemDark(media.matches);
    const sync = e => { if (e.key === storageKey) setPreference(initialPreference()); };
    media.addEventListener('change', update); window.addEventListener('storage', sync); update();
    return () => { media.removeEventListener('change', update); window.removeEventListener('storage', sync); };
  }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  function change(value) {
    if (!choices.includes(value)) return;
    setPreference(value);
    try { localStorage.setItem(storageKey, value); } catch { /* preference works for this session */ }
  }
  return <ThemeContext.Provider value={{ preference, theme, change }}>{children}</ThemeContext.Provider>;
}
export function ThemeControl() {
  const { preference, change } = useContext(ThemeContext);
  return <label className="theme-control"><span>Theme</span><select value={preference} onChange={e => change(e.target.value)}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label>;
}

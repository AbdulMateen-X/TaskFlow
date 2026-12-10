import { ThemeControl } from '../context/ThemeContext';
import {useLive} from '../context/LiveContext';
import {useNotificationCount} from './Collaboration';
import { useState, useEffect, useRef } from 'react';
import { NavLink, Outlet, useNavigate, useMatch, useLocation } from 'react-router-dom';
import { Brand } from './Brand';
import { useWorkspaces } from '../context/WorkspaceContext';
import { useAuth } from '../context/AuthContext';
export function AppLayout() {
  const {connected}=useLive(),unread=useNotificationCount();
  const { user, logout } = useAuth(); const navigate = useNavigate(); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const { workspaces } = useWorkspaces(); const workspaceId = useMatch('/app/workspaces/:workspaceId/*')?.params.workspaceId;
  const selected = workspaces.find(w=>w.id===workspaceId);
  const {pathname}=useLocation(); const mainRef=useRef(null); const previous=useRef(pathname);
  useEffect(()=>{if(previous.current!==pathname){previous.current=pathname;mainRef.current?.focus({preventScroll:true});window.scrollTo(0,0);}},[pathname]);
  async function signOut() { setBusy(true); setError(''); try { await logout(); navigate('/login', { replace: true }); } catch (err) { setError(err.message); } finally { setBusy(false); } }
  return <div className="app-shell"><a className="skip-link" href="#main-content" onClick={e=>{e.preventDefault();mainRef.current?.focus();}}>Skip to content</a><aside className="sidebar"><Brand to="/app"/><div className="sidebar-caption">WORKSPACE</div><nav aria-label="Main navigation"><NavLink to="/app" end><span aria-hidden="true">▦</span> Overview</NavLink><NavLink to="/app/workspaces"><span aria-hidden="true">▦</span> Workspaces</NavLink><NavLink to="/app/my-tasks"><span aria-hidden="true">✓</span> My tasks</NavLink><NavLink to="/app/notifications"><span aria-hidden="true">●</span> Notifications {unread>0&&<span className="live-count">{unread}</span>}</NavLink><NavLink to="/app/invitations"><span aria-hidden="true">✉</span> Invitations</NavLink><NavLink to="/app/account"><span aria-hidden="true">○</span> My account</NavLink></nav><label className="sidebar-switch">Switch workspace<select value={selected?.id||''} onChange={e=>navigate(e.target.value?`/app/workspaces/${e.target.value}`:'/app/workspaces')}><option value="">All workspaces</option>{workspaces.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label><div className="sidebar-bottom"><div className="user-line"><div className="avatar">{user.name.slice(0, 1).toUpperCase()}</div><div><strong>{user.name}</strong><small>{user.email}</small></div></div><button className="secondary" onClick={signOut} disabled={busy}>{busy ? 'Signing out…' : 'Sign out'}</button>{error && <small className="field-error" role="alert">{error}</small>}</div></aside><main className="app-main" id="main-content" tabIndex={-1} ref={mainRef}><header className="topbar"><span>{selected?.name||'Personal space'}</span><div className="topbar-actions"><ThemeControl/><span className="pill" role="status"><i className={`dot ${connected?'dot-2':''}`}/> {connected?'Live connected':'Live offline'}</span></div></header><div className="app-content"><Outlet/></div></main></div>;
}

import {ProjectAnalyticsPage} from './components/Analytics';
import { LiveProvider } from './context/LiveContext';
import { NotificationPage } from './components/Collaboration';
import { MyTasks } from './components/TaskBoard';
import { Navigate, Route, Routes, Outlet } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { LoginPage, RegisterPage, ForgotPage, ResetPage } from './pages/AuthPages';
import { AppLayout } from './components/AppLayout';
import { WorkspaceList, WorkspacePage, InvitationInbox, ProjectPage } from './pages/Workspaces';
import { WorkspaceProvider } from './context/WorkspaceContext';
import { Dashboard, AccountPage } from './pages/Dashboard';
function Loading() { return <main className="center-screen" role="status">Loading TaskFlow…</main>; }
function Protected() { const { user } = useAuth(); return user ? <Outlet/> : <Navigate to="/login" replace/>; }
function Guest() { const { user } = useAuth(); return user ? <Navigate to="/app" replace/> : <Outlet/>; }
export default function App() {
  const { user, loading, error, refresh } = useAuth();
  if (loading) return <Loading/>;
  if (error) return <main className="center-screen"><div role="alert"><h1>Connection unavailable</h1><p>{error}</p><button className="primary" onClick={() => refresh()}>Retry</button></div></main>;
  return <Routes><Route path="/" element={<Navigate to={user ? '/app' : '/login'} replace/>}/><Route element={<Guest/>}><Route path="/login" element={<LoginPage/>}/><Route path="/register" element={<RegisterPage/>}/></Route><Route path="/forgot-password" element={<ForgotPage/>}/><Route path="/reset-password" element={<ResetPage/>}/><Route element={<Protected/>}><Route path="/app" element={<LiveProvider><WorkspaceProvider><AppLayout/></WorkspaceProvider></LiveProvider>}><Route index element={<Dashboard/>}/><Route path="workspaces" element={<WorkspaceList/>}/><Route path="workspaces/:workspaceId" element={<WorkspacePage/>}/><Route path="workspaces/:workspaceId/projects/:projectId" element={<ProjectPage/>}/><Route path="workspaces/:workspaceId/projects/:projectId/analytics" element={<ProjectAnalyticsPage/>}/><Route path="my-tasks" element={<MyTasks/>}/><Route path="notifications" element={<NotificationPage/>}/><Route path="invitations" element={<InvitationInbox/>}/><Route path="account" element={<AccountPage/>}/></Route></Route><Route path="*" element={<Navigate to="/" replace/>}/></Routes>;
}

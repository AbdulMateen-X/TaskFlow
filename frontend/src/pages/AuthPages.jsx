import { ThemeControl } from '../context/ThemeContext';
import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Brand } from '../components/Brand';
import { AuthForm } from '../components/AuthForm';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
const email = { name: 'email', label: 'Email address', type: 'email', placeholder: 'you@example.com', autoComplete: 'email', maxLength: 254 };
const password = { name: 'password', label: 'Password', type: 'password', autoComplete: 'new-password', minLength: 12, maxLength: 72, hint: 'At least 12 characters, up to 72 UTF-8 bytes.' };
const confirmPassword = { ...password, name: 'confirmPassword', label: 'Confirm password', hint: undefined };
export function AuthLayout({ title, subtitle, children }) {
  return <main className="auth-layout"><aside className="auth-aside"><Brand/><div className="hero-copy"><span className="eyebrow">WORK BETTER, TOGETHER</span><h1>Make progress<br/>visible.</h1><p>A calmer space for managing projects, coordinating teams and getting work done.</p><div className="hero-board" aria-hidden="true">{['To do', 'In progress', 'Done'].map((name, i) => <div className="hero-column" key={name}><span><i className={`dot dot-${i}`}/>{name}</span>{[0, 1].map(j => <div className="hero-task" key={j}><i/><i/><b/></div>)}</div>)}</div></div><span className="aside-footer">One workspace. Clear priorities.</span></aside><section className="auth-panel"><div className="auth-theme"><ThemeControl/></div><div className="mobile-brand"><Brand/></div><div className="auth-card"><span className="eyebrow accent">YOUR WORKSPACE</span><h2>{title}</h2><p className="muted">{subtitle}</p>{children}</div><footer className="auth-footer">TaskFlow · Collaborative project management</footer></section></main>;
}
export function LoginPage() {
  const { authenticate } = useAuth(); const navigate = useNavigate();
  return <AuthLayout title="Welcome back" subtitle="Sign in to your TaskFlow account."><AuthForm fields={[email, { name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password', maxLength: 256 }]} submitLabel="Sign in" onSubmit={async data => { await authenticate('login', data); navigate('/app', { replace: true }); }}/><div className="auth-links"><Link to="/forgot-password">Forgot password?</Link></div><p className="switch-auth">New to TaskFlow? <Link to="/register">Create an account</Link></p></AuthLayout>;
}
export function RegisterPage() {
  const { authenticate } = useAuth(); const navigate = useNavigate();
  return <AuthLayout title="Create your account" subtitle="Start organizing work in one place."><AuthForm fields={[{ name: 'name', label: 'Full name', autoComplete: 'name', placeholder: 'Your name', minLength: 2, maxLength: 80 }, email, password, confirmPassword]} submitLabel="Create account" onSubmit={async data => { await authenticate('register', data); navigate('/app', { replace: true }); }}/><p className="switch-auth">Already have an account? <Link to="/login">Sign in</Link></p></AuthLayout>;
}
export function ForgotPage() {
  const [sent, setSent] = useState(false);
  return <AuthLayout title="Reset your password" subtitle="Enter the email associated with your account.">{sent ? <div className="notice success" role="status">If an account exists, password reset instructions will be sent. Check your inbox.</div> : <AuthForm fields={[email]} submitLabel="Send reset link" onSubmit={async data => { await api('/auth/forgot-password', { method: 'POST', body: data }); setSent(true); }}/>}<p className="switch-auth"><Link to="/login">Back to sign in</Link></p></AuthLayout>;
}
export function ResetPage() {
  const location = useLocation(); const { clearUser } = useAuth(); const [done, setDone] = useState(false);
  const token = new URLSearchParams(location.hash.slice(1)).get('token') || '';
  return <AuthLayout title="Choose a new password" subtitle="Use a strong password to protect your workspace.">{done ? <div className="notice success" role="status">Password updated. Your previous sessions have been invalidated.</div> : !/^[a-f0-9]{64}$/.test(token) ? <div className="notice error" role="alert">Invalid reset link. <Link to="/forgot-password">Request another link</Link>.</div> : <AuthForm fields={[password, confirmPassword]} submitLabel="Update password" onSubmit={async data => { await api('/auth/reset-password', { method: 'POST', body: { ...data, token } }); clearUser(); setDone(true); }}/>}<p className="switch-auth"><Link to="/login">Back to sign in</Link></p></AuthLayout>;
}

'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';

type AuthUser = { id: string; email: string };
type AuthContextValue = {
  token: string | null;
  user: AuthUser | null;
  ready: boolean;
  authenticate: (email: string, password: string, mode: 'login' | 'register') => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);
const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const savedToken = window.sessionStorage.getItem('documind_token');
    const savedUser = window.sessionStorage.getItem('documind_user');
    if (savedToken && savedUser) {
      try {
        setToken(savedToken);
        setUser(JSON.parse(savedUser));
      } catch {
        window.sessionStorage.removeItem('documind_token');
        window.sessionStorage.removeItem('documind_user');
      }
    }
    setReady(true);
  }, []);

  const authenticate = async (email: string, password: string, mode: 'login' | 'register') => {
    const response = await fetch(`${API}/api/auth/${mode}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Authentication failed.');
    window.sessionStorage.setItem('documind_token', data.token);
    window.sessionStorage.setItem('documind_user', JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
  };

  const logout = () => {
    window.sessionStorage.removeItem('documind_token');
    window.sessionStorage.removeItem('documind_user');
    setToken(null);
    setUser(null);
  };

  const value = useMemo(() => ({ token, user, ready, authenticate, logout }), [token, user, ready]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider.');
  return context;
}

export function AuthScreen() {
  const { authenticate } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await authenticate(email, password, mode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-surface flex items-center justify-center px-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-border bg-panel p-7 shadow-xl">
        <div className="mb-6">
          <p className="text-accent text-sm font-semibold">DocuMind</p>
          <h1 className="mt-2 text-2xl font-semibold text-text">{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
          <p className="mt-2 text-sm text-muted">Your documents are private to your account.</p>
        </div>
        <label className="block text-xs text-muted mb-1" htmlFor="email">Email</label>
        <input id="email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-text outline-none focus:border-accent" />
        <label className="block text-xs text-muted mt-4 mb-1" htmlFor="password">Password</label>
        <input id="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'register' ? 12 : 1} maxLength={128} value={password} onChange={e => setPassword(e.target.value)} className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-text outline-none focus:border-accent" />
        {mode === 'register' && <p className="mt-1 text-xs text-muted">Use at least 12 characters.</p>}
        {error && <p role="alert" className="mt-3 text-sm text-red-400">{error}</p>}
        <button disabled={busy} className="mt-5 w-full rounded-lg bg-accent py-2.5 text-sm font-medium text-white disabled:opacity-60">{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
        <button type="button" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }} className="mt-4 w-full text-sm text-muted hover:text-text">{mode === 'login' ? 'New to DocuMind? Create an account' : 'Already registered? Sign in'}</button>
      </form>
    </main>
  );
}

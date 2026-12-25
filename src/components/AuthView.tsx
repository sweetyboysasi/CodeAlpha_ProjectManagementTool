import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, ArrowRight } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import type { User } from '../types';

interface AuthViewProps {
  onAuthenticated: (user: User) => void;
}

const HERO_IMAGE = '/src/assets/images/auth_workspace_hero_1798040864135.jpg';

export function AuthView({ onAuthenticated }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [title, setTitle] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'register' && name.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid work email address.');
      return;
    }
    if (password.length < (mode === 'register' ? 8 : 1)) {
      setError(
        mode === 'register'
          ? 'Password must be at least 8 characters and include letters and numbers.'
          : 'Please enter your password.'
      );
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await api.login({ email: email.trim(), password });
        onAuthenticated(res.user);
      } else {
        const res = await api.register({
          name: name.trim(),
          email: email.trim(),
          password,
          title: title.trim() || undefined,
        });
        onAuthenticated(res.user);
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to reach the server. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoAccount = () => {
    setMode('login');
    setEmail('aarav@taskora.app');
    setPassword('Taskora2026!');
    setError(null);
  };

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setError(null);
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-[#F8FAFC] lg:grid-cols-12">
      {/* Left Architectural Visual Panel */}
      <aside className="relative hidden overflow-hidden bg-slate-900 lg:col-span-6 lg:flex lg:flex-col lg:justify-between">
        <img
          src={HERO_IMAGE}
          alt="Bright software team studio workspace"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-80"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/45 to-slate-900/35"
          aria-hidden="true"
        />

        <div className="relative z-10 p-10">
          <div className="flex items-center gap-2.5 text-white">
            <svg
              width="28"
              height="28"
              viewBox="0 0 28 28"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect width="28" height="28" rx="7" fill="#1D4ED8" />
              <path
                d="M7 10h14M14 10v11M8.5 17.5l3 3 8-8"
                stroke="#FFFFFF"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="font-display text-lg font-bold tracking-tight">TASKORA</span>
          </div>
        </div>

        <div className="relative z-10 max-w-lg p-10 pb-12 text-white">
          <p className="text-sm font-medium text-blue-200">Plan. Collaborate. Achieve.</p>
          <h1 className="mt-3 font-display text-4xl leading-tight font-semibold tracking-tight text-balance">
            Every project, deadline, and team decision in one calm workspace.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-200">
            Organize sprints across Kanban boards, assign owners with clear priorities, discuss work inside tasks, and keep stakeholders aligned in real time.
          </p>
          <div className="mt-8 grid grid-cols-3 gap-6 border-t border-white/20 pt-6 text-xs text-slate-200">
            <div>
              <p className="font-display text-base font-semibold text-white">Kanban</p>
              <p className="mt-0.5 text-slate-300">Four-stage board flow</p>
            </div>
            <div>
              <p className="font-display text-base font-semibold text-white">Real-time</p>
              <p className="mt-0.5 text-slate-300">Instant team updates</p>
            </div>
            <div>
              <p className="font-display text-base font-semibold text-white">Audited</p>
              <p className="mt-0.5 text-slate-300">Full activity timeline</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Right Authentication Form */}
      <main className="flex items-center justify-center p-6 sm:p-10 lg:col-span-6">
        <div className="w-full max-w-md">
          {/* Mobile Brand Mark */}
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">
              <rect width="28" height="28" rx="7" fill="#1D4ED8" />
              <path
                d="M7 10h14M14 10v11M8.5 17.5l3 3 8-8"
                stroke="#FFFFFF"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900">
              TASKORA
            </span>
          </div>

          <div className="mb-7">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
              {mode === 'login' ? 'Sign in to your workspace' : 'Create your account'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              {mode === 'login'
                ? 'Welcome back. Enter your credentials to continue.'
                : 'Start planning projects and collaborating with your team.'}
            </p>
          </div>

          {/* Mode Toggle */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="mb-6 grid grid-cols-2 rounded-lg bg-slate-200/70 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={`rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => switchMode('register')}
              className={`rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label htmlFor="auth-name" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Full Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Rohan Sharma"
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="auth-title" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Role or Title <span className="font-normal text-slate-400">(optional)</span>
                  </label>
                  <input
                    id="auth-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Full-Stack Developer"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100 focus:outline-none"
                  />
                </div>
              </>
            )}

            <div>
              <label htmlFor="auth-email" className="mb-1.5 block text-sm font-medium text-slate-700">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                required
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'At least 8 chars, letters & numbers' : 'Enter your password'}
                  required
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-[#B91C1C]"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1E40AF] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60"
            >
              <span>
                {submitting
                  ? mode === 'login'
                    ? 'Signing in...'
                    : 'Creating account...'
                  : mode === 'login'
                    ? 'Sign In'
                    : 'Create Account'}
              </span>
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          {mode === 'login' && (
            <div className="mt-6 rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900">Sample Workspace Account</p>
                  <p className="mt-0.5 truncate font-mono text-xs text-slate-500">
                    aarav@taskora.app · Taskora2026!
                  </p>
                </div>
                <button
                  type="button"
                  onClick={fillDemoAccount}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
                >
                  Use Demo
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

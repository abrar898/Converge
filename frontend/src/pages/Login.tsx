import { FormEvent, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import AuthLayout from '../components/AuthLayout'
import { Avatar, Spinner, colorFor } from '../components/ui'

const DEMO_ACCOUNTS = [
  { username: 'demo', password: 'demo', blurb: 'Owns 2 docs, shares the roadmap with alice' },
  { username: 'alice', password: 'password123', blurb: 'Collaborates with demo and bob' },
  { username: 'bob', password: 'password123', blurb: 'Owns the API docs' },
]

export default function Login() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const next = (location.state as { from?: string } | null)?.from || '/'
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<string | null>(null)

  if (user) return <Navigate to={next} replace />

  async function signIn(u: string, p: string, key: string) {
    setError('')
    setBusy(key)
    try {
      await login(u, p)
      navigate(next, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed')
    } finally {
      setBusy(null)
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    signIn(username.trim(), password, 'form')
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to pick up where your team left off."
      footer={<>New to Converge? <Link to="/register" className="font-semibold text-brand-600 hover:underline dark:text-brand-400">Create an account</Link></>}
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            {error}
          </div>
        )}
        <div>
          <label htmlFor="username" className="label">Username</label>
          <input id="username" className="input" autoComplete="username" autoCapitalize="none" required
            value={username} onChange={(e) => setUsername(e.target.value)} />
        </div>
        <div>
          <label htmlFor="password" className="label">Password</label>
          <input id="password" type="password" className="input" autoComplete="current-password" required
            value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <button type="submit" className="btn-primary w-full py-3" disabled={!!busy || !username || !password}>
          {busy === 'form' ? <Spinner className="h-4 w-4" /> : 'Sign in'}
        </button>
      </form>

      <div className="my-7 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        <span className="h-px flex-1 bg-slate-200 dark:bg-white/10" /> or try a demo account <span className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
      </div>

      <div className="space-y-2">
        {DEMO_ACCOUNTS.map((a) => (
          <button key={a.username} type="button" disabled={!!busy}
            onClick={() => signIn(a.username, a.password, a.username)}
            className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left transition hover:border-brand-300 hover:bg-brand-50/50 disabled:opacity-60 dark:border-white/10 dark:bg-white/[.03] dark:hover:border-brand-500/40 dark:hover:bg-brand-500/5">
            <Avatar name={a.username} color={colorFor(a.username)} />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold capitalize text-slate-800 dark:text-slate-100">{a.username}</span>
              <span className="block truncate text-xs text-slate-500 dark:text-slate-400">{a.blurb}</span>
            </span>
            {busy === a.username
              ? <Spinner className="h-4 w-4 text-brand-600" />
              : <span className="text-xs font-semibold text-brand-600 dark:text-brand-400">Sign in →</span>}
          </button>
        ))}
      </div>
      <p className="mt-3 text-center text-xs leading-relaxed text-slate-400">
        Tip: sign in as demo here and as alice in a private window, then open “Project Roadmap 2024” in both.
      </p>
    </AuthLayout>
  )
}

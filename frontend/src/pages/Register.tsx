import { ChangeEvent, FormEvent, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import AuthLayout from '../components/AuthLayout'
import { Spinner } from '../components/ui'

const STRENGTH_COLORS = ['bg-red-400', 'bg-amber-400', 'bg-lime-500', 'bg-emerald-500']

export default function Register() {
  const { user, register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ username: '', email: '', password: '', confirm: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to="/" replace />

  const set = (k: keyof typeof form) => (e: ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value })
  const mismatch = form.confirm.length > 0 && form.password !== form.confirm
  const strength = [/.{8,}/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((r) => r.test(form.password)).length

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (form.password.length < 6) return setError('Use at least 6 characters for your password.')
    if (mismatch) return setError('Passwords do not match.')
    setError('')
    setBusy(true)
    try {
      await register(form.username.trim(), form.password, form.email.trim() || undefined)
      navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create your account')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start a document and invite your team in seconds."
      footer={<>Already have an account? <Link to="/login" className="font-semibold text-brand-600 hover:underline dark:text-brand-400">Sign in</Link></>}
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            {error}
          </div>
        )}
        <div>
          <label htmlFor="username" className="label">Username</label>
          <input id="username" className="input" autoComplete="username" autoCapitalize="none" required value={form.username} onChange={set('username')} />
        </div>
        <div>
          <label htmlFor="email" className="label">Email <span className="font-normal text-slate-400">(optional)</span></label>
          <input id="email" type="email" className="input" autoComplete="email" value={form.email} onChange={set('email')} />
        </div>
        <div>
          <label htmlFor="password" className="label">Password</label>
          <input id="password" type="password" className="input" autoComplete="new-password" required value={form.password} onChange={set('password')} />
          {form.password && (
            <div className="mt-2 flex gap-1" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className={`h-1 flex-1 rounded-full transition-colors ${i < strength ? STRENGTH_COLORS[strength - 1] : 'bg-slate-200 dark:bg-white/10'}`} />
              ))}
            </div>
          )}
        </div>
        <div>
          <label htmlFor="confirm" className="label">Confirm password</label>
          <input id="confirm" type="password" autoComplete="new-password" required value={form.confirm} onChange={set('confirm')}
            aria-invalid={mismatch} className={`input ${mismatch ? '!border-red-400 focus:!ring-red-500/15' : ''}`} />
          {mismatch && <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">Passwords do not match</p>}
        </div>
        <button type="submit" className="btn-primary w-full py-3" disabled={busy || !form.username || !form.password || !form.confirm}>
          {busy ? <Spinner className="h-4 w-4" /> : 'Create account'}
        </button>
      </form>
    </AuthLayout>
  )
}

import { FormEvent, useEffect, useRef, useState } from 'react'
import { api } from '../services/api'
import { Avatar, Icon, Spinner, colorFor } from './ui'

interface Collaborator { id: number; username: string; permission_level: string }

interface Props {
  documentId: string
  title: string
  owner: string
  collaborators: Collaborator[]
  onClose: () => void
  onUpdate: () => Promise<void> | void
}

export default function ShareModal({ documentId, title, owner, collaborators, onClose, onUpdate }: Props) {
  const [username, setUsername] = useState('')
  const [role, setRole] = useState<'editor' | 'viewer'>('editor')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', esc)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = '' }
  }, [onClose])

  async function run(key: string, fn: () => Promise<unknown>, success: string) {
    setBusy(key); setError(''); setNotice('')
    try {
      await fn()
      await onUpdate()
      setNotice(success)
      return true
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
      return false
    } finally {
      setBusy(null)
    }
  }

  async function invite(e: FormEvent) {
    e.preventDefault()
    const name = username.trim()
    if (!name) return
    if (name === owner) return setError('That person already owns this document.')
    const ok = await run('invite', () => api.post(`/api/documents/${documentId}/share/`, { username: name, permission_level: role }),
      `${name} can now ${role === 'editor' ? 'edit' : 'view'} this document.`)
    if (ok) setUsername('')
  }

  const changeRole = (c: Collaborator, level: string) =>
    run(`role-${c.id}`, () => api.post(`/api/documents/${documentId}/share/`, { username: c.username, permission_level: level }),
      `${c.username} is now ${level === 'editor' ? 'an editor' : 'a viewer'}.`)

  const remove = (c: Collaborator) =>
    run(`rm-${c.id}`, () => api.delete(`/api/documents/${documentId}/share/${c.id}/`), `Removed ${c.username}.`)

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setNotice('Link copied. Only people you invite can open it.')
    } catch {
      setError('Could not copy. Copy the address bar instead.')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="share-title" onClick={(e) => e.stopPropagation()}
        className="surface flex max-h-[90dvh] w-full max-w-lg flex-col rounded-b-none animate-sheet-in sm:rounded-2xl sm:animate-pop-in">
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-white/20" aria-hidden="true" />
        <header className="flex items-start justify-between gap-4 px-5 pb-2 pt-4 sm:px-6 sm:pt-6">
          <div className="min-w-0">
            <h2 id="share-title" className="text-lg font-semibold">Share document</h2>
            <p className="truncate text-sm text-slate-500 dark:text-slate-400">{title}</p>
          </div>
          <button onClick={onClose} className="icon-btn -mr-2 -mt-1" aria-label="Close"><Icon name="x" className="h-5 w-5" /></button>
        </header>

        <form onSubmit={invite} className="px-5 pt-3 sm:px-6">
          <label htmlFor="share-user" className="label">Invite by username</label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input id="share-user" ref={inputRef} className="input flex-1" placeholder="e.g. alice" autoCapitalize="none" autoComplete="off"
              value={username} onChange={(e) => setUsername(e.target.value)} />
            <div className="flex gap-2">
              <select value={role} onChange={(e) => setRole(e.target.value as 'editor' | 'viewer')} className="input w-auto flex-1 cursor-pointer" aria-label="Access level">
                <option value="editor">Can edit</option>
                <option value="viewer">Can view</option>
              </select>
              <button type="submit" className="btn-primary shrink-0" disabled={!username.trim() || !!busy}>
                {busy === 'invite' ? <Spinner className="h-4 w-4" /> : 'Invite'}
              </button>
            </div>
          </div>
        </form>

        <div className="min-h-[3rem] px-5 pt-3 sm:px-6" aria-live="polite">
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</p>}
          {notice && !error && <p className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"><Icon name="check" />{notice}</p>}
        </div>

        <div className="flex-1 overflow-y-auto px-5 pb-2 pt-2 sm:px-6">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">People with access</p>
          <ul className="divide-y divide-slate-100 dark:divide-white/5">
            <li className="flex items-center gap-3 py-2.5">
              <Avatar name={owner} color={colorFor(owner)} />
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{owner}</span>
              <span className="text-sm text-slate-400">Owner</span>
            </li>
            {collaborators.map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-2.5">
                <Avatar name={c.username} color={colorFor(c.username)} />
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{c.username}</span>
                {busy === `role-${c.id}` || busy === `rm-${c.id}` ? <Spinner className="h-4 w-4 text-slate-400" /> : (
                  <>
                    <select value={c.permission_level} onChange={(e) => changeRole(c, e.target.value)} disabled={!!busy}
                      aria-label={`Access for ${c.username}`}
                      className="cursor-pointer rounded-lg border-0 bg-transparent py-1 pl-2 pr-7 text-sm text-slate-600 hover:bg-slate-100 focus:ring-2 focus:ring-brand-500/30 dark:text-slate-300 dark:hover:bg-white/5">
                      <option value="editor">Can edit</option>
                      <option value="viewer">Can view</option>
                    </select>
                    <button onClick={() => remove(c)} disabled={!!busy} className="icon-btn h-8 w-8 hover:!bg-red-50 hover:!text-red-600 dark:hover:!bg-red-500/10" aria-label={`Remove ${c.username}`}>
                      <Icon name="x" />
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
          {collaborators.length === 0 && <p className="py-3 text-sm text-slate-500 dark:text-slate-400">Only you can see this document. Invite someone above.</p>}
        </div>

        <footer className="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 dark:border-white/5">
          <button onClick={copyLink} className="btn-ghost -ml-3"><Icon name="link" />Copy link</button>
          <button onClick={onClose} className="btn-outline">Done</button>
        </footer>
      </div>
    </div>
  )
}

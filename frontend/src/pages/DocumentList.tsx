import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../services/api'
import { useAuth } from '../hooks/useAuth'
import { Avatar, Icon, Logo, RoleChip, Spinner, colorFor, timeAgo } from '../components/ui'

interface Doc {
  id: string
  title: string
  owner: number
  owner_username: string
  permission_level: 'owner' | 'editor' | 'viewer' | null
  created_at: string
  updated_at: string
}

type Filter = 'all' | 'owned' | 'shared'
type Sort = 'updated' | 'title' | 'created'

function UserMenu() {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc) }
  }, [open])

  if (!user) return null
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="menu"
        className="flex items-center gap-2 rounded-full p-1 pr-1 transition hover:bg-slate-100 sm:pr-3 dark:hover:bg-white/5">
        <Avatar name={user.username} color={colorFor(user.username)} />
        <span className="hidden text-sm font-medium sm:inline">{user.username}</span>
      </button>
      {open && (
        <div role="menu" className="surface absolute right-0 top-full z-30 mt-2 w-56 p-1.5 animate-pop-in">
          <div className="border-b border-slate-100 px-3 pb-2.5 pt-1.5 dark:border-white/5">
            <p className="text-sm font-semibold">{user.username}</p>
            <p className="truncate text-xs text-slate-500">{user.email || 'No email on file'}</p>
          </div>
          <button role="menuitem" onClick={() => logout()}
            className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5">
            <Icon name="logout" /> Sign out
          </button>
        </div>
      )}
    </div>
  )
}

function DocCard({ doc, onDelete }: { doc: Doc; onDelete: (d: Doc) => void }) {
  const isOwner = doc.permission_level === 'owner'
  return (
    <div className="group relative animate-fade-in">
      <Link to={`/documents/${doc.id}`}
        className="surface flex h-full flex-col overflow-hidden transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift dark:hover:border-brand-500/30">
        {/* Page preview */}
        <div className="relative h-28 border-b border-slate-100 bg-gradient-to-b from-slate-50 to-white px-5 pt-4 dark:border-white/5 dark:from-white/[.03] dark:to-transparent">
          <div className="space-y-2">
            <div className="h-2.5 w-2/5 rounded bg-slate-300/80 dark:bg-white/15" />
            <div className="h-1.5 w-11/12 rounded bg-slate-200 dark:bg-white/[.07]" />
            <div className="h-1.5 w-4/5 rounded bg-slate-200 dark:bg-white/[.07]" />
            <div className="h-1.5 w-3/5 rounded bg-slate-200 dark:bg-white/[.07]" />
          </div>
          <div className="absolute right-3 top-3"><RoleChip role={doc.permission_level} /></div>
        </div>
        <div className="flex flex-1 flex-col p-4">
          <h3 className="line-clamp-2 font-semibold leading-snug text-slate-900 group-hover:text-brand-700 dark:text-white dark:group-hover:text-brand-300">
            {doc.title || 'Untitled document'}
          </h3>
          <div className="mt-auto flex items-center gap-2 pt-4 text-xs text-slate-500 dark:text-slate-400">
            <Avatar name={doc.owner_username} size="sm" color={colorFor(doc.owner_username)} />
            <span className="truncate">{isOwner ? 'You' : doc.owner_username}</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0" title={new Date(doc.updated_at).toLocaleString()}>{timeAgo(doc.updated_at)}</span>
          </div>
        </div>
      </Link>
      {isOwner && (
        <button onClick={() => onDelete(doc)} aria-label={`Delete ${doc.title}`}
          className="icon-btn absolute bottom-3 right-3 h-8 w-8 bg-white/80 opacity-100 backdrop-blur hover:!bg-red-50 hover:!text-red-600 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100 dark:bg-transparent dark:hover:!bg-red-500/10">
          <Icon name="trash" />
        </button>
      )}
    </div>
  )
}

function ConfirmDelete({ doc, onCancel, onConfirm, busy }: { doc: Doc; onCancel: () => void; onConfirm: () => void; busy: boolean }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel() }
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [onCancel])
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={onCancel}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="del-title" onClick={(e) => e.stopPropagation()}
        className="surface w-full max-w-sm rounded-b-none p-6 animate-sheet-in sm:rounded-2xl sm:animate-pop-in">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-red-50 text-red-600 dark:bg-red-500/10"><Icon name="trash" className="h-5 w-5" /></div>
        <h2 id="del-title" className="text-lg font-semibold">Delete this document?</h2>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
          “{doc.title}” will be removed for you and everyone it is shared with. This cannot be undone.
        </p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button className="btn-outline" onClick={onCancel}>Cancel</button>
          <button className="btn-danger" onClick={onConfirm} disabled={busy}>{busy ? <Spinner className="h-4 w-4" /> : 'Delete'}</button>
        </div>
      </div>
    </div>
  )
}

export default function DocumentList() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [docs, setDocs] = useState<Doc[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [sort, setSort] = useState<Sort>('updated')
  const [pendingDelete, setPendingDelete] = useState<Doc | null>(null)
  const [deleting, setDeleting] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    api.get<Doc[]>('/api/documents/')
      .then((r) => setDocs(r.data))
      .catch(() => setError('Could not load your documents.'))
      .finally(() => setLoading(false))
  }, [])

  // "/" focuses search, like most docs apps.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA') { e.preventDefault(); searchRef.current?.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const counts = useMemo(() => ({
    all: docs.length,
    owned: docs.filter((d) => d.permission_level === 'owner').length,
    shared: docs.filter((d) => d.permission_level !== 'owner').length,
  }), [docs])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return docs
      .filter((d) => filter === 'all' || (filter === 'owned' ? d.permission_level === 'owner' : d.permission_level !== 'owner'))
      .filter((d) => !q || d.title.toLowerCase().includes(q) || d.owner_username.toLowerCase().includes(q))
      .sort((a, b) => sort === 'title' ? a.title.localeCompare(b.title)
        : +new Date(sort === 'created' ? b.created_at : b.updated_at) - +new Date(sort === 'created' ? a.created_at : a.updated_at))
  }, [docs, query, filter, sort])

  async function createDoc() {
    setCreating(true)
    try {
      const { data } = await api.post<Doc>('/api/documents/', { title: 'Untitled document' })
      navigate(`/documents/${data.id}`)
    } catch {
      setError('Could not create a document. Please try again.')
      setCreating(false)
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return
    setDeleting(true)
    try {
      await api.delete(`/api/documents/${pendingDelete.id}/`)
      setDocs((all) => all.filter((d) => d.id !== pendingDelete.id))
      setPendingDelete(null)
    } catch {
      setError('Could not delete that document.')
    } finally {
      setDeleting(false)
    }
  }

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const tabs: { key: Filter; label: string }[] = [
    { key: 'all', label: 'All' }, { key: 'owned', label: 'Mine' }, { key: 'shared', label: 'Shared with me' },
  ]

  return (
    <div className="min-h-[100dvh] pb-24 sm:pb-12">
      <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-white/80 backdrop-blur-lg dark:border-white/5 dark:bg-[#0b0d14]/80">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" aria-label="Converge home"><Logo /></Link>
          <div className="flex items-center gap-2">
            <button onClick={createDoc} disabled={creating} className="btn-primary hidden sm:inline-flex">
              {creating ? <Spinner className="h-4 w-4" /> : <Icon name="plus" />} New document
            </button>
            <UserMenu />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6">
        <section className="pb-6 pt-8 sm:pt-12">
          <p className="text-sm font-medium text-brand-600 dark:text-brand-400">{greeting}, {user?.username}</p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl dark:text-white">Your documents</h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            {counts.owned} owned · {counts.shared} shared with you
          </p>
        </section>

        {/* Toolbar */}
        <div className="sticky top-16 z-10 -mx-4 mb-6 flex flex-col gap-3 bg-slate-50/90 px-4 py-3 backdrop-blur sm:mx-0 sm:flex-row sm:items-center sm:rounded-2xl sm:px-0 dark:bg-[#0b0d14]/90">
          <div className="relative flex-1">
            <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input ref={searchRef} type="search" placeholder="Search by title or owner" value={query}
              onChange={(e) => setQuery(e.target.value)} className="input pl-10 pr-10" aria-label="Search documents" />
            <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-slate-200 px-1.5 text-[11px] text-slate-400 sm:block dark:border-white/10">/</kbd>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex flex-1 gap-1 overflow-x-auto rounded-xl bg-slate-200/60 p-1 scrollbar-none dark:bg-white/5" role="tablist">
              {tabs.map((t) => (
                <button key={t.key} role="tab" aria-selected={filter === t.key} onClick={() => setFilter(t.key)}
                  className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition ${filter === t.key
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-white/10 dark:text-white' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'}`}>
                  {t.label}<span className="text-xs text-slate-400">{counts[t.key]}</span>
                </button>
              ))}
            </div>
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort documents"
              className="input w-auto shrink-0 cursor-pointer py-2 pr-8">
              <option value="updated">Last edited</option>
              <option value="created">Newest</option>
              <option value="title">A–Z</option>
            </select>
          </div>
        </div>

        {error && (
          <div role="alert" className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            {error}
            <button onClick={() => setError('')} className="icon-btn h-7 w-7 text-red-500" aria-label="Dismiss"><Icon name="x" /></button>
          </div>
        )}

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="surface overflow-hidden"><div className="skeleton h-28 rounded-none" /><div className="space-y-3 p-4"><div className="skeleton h-4 w-3/4" /><div className="skeleton h-3 w-1/2" /></div></div>
            ))}
          </div>
        ) : visible.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filter !== 'shared' && !query && (
              <button onClick={createDoc} disabled={creating}
                className="hidden min-h-[13rem] flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-slate-200 text-slate-500 transition hover:border-brand-400 hover:bg-brand-50/40 hover:text-brand-700 sm:flex dark:border-white/10 dark:hover:border-brand-500/50 dark:hover:bg-brand-500/5 dark:hover:text-brand-300">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 dark:bg-white/5">{creating ? <Spinner className="h-4 w-4" /> : <Icon name="plus" className="h-5 w-5" />}</span>
                <span className="text-sm font-semibold">Blank document</span>
              </button>
            )}
            {visible.map((d) => <DocCard key={d.id} doc={d} onDelete={setPendingDelete} />)}
          </div>
        ) : (
          <div className="surface flex flex-col items-center px-6 py-16 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300">
              <Icon name={query ? 'search' : 'doc'} className="h-6 w-6" />
            </span>
            <h2 className="mt-4 text-lg font-semibold">{query ? 'No matches' : filter === 'shared' ? 'Nothing shared with you yet' : 'No documents yet'}</h2>
            <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
              {query ? `Nothing matches “${query}”. Try a different word.` : filter === 'shared'
                ? 'When someone shares a document with you, it shows up here.'
                : 'Create your first document and invite people to write with you.'}
            </p>
            {query
              ? <button className="btn-outline mt-6" onClick={() => setQuery('')}>Clear search</button>
              : filter !== 'shared' && <button className="btn-primary mt-6" onClick={createDoc} disabled={creating}><Icon name="plus" />New document</button>}
          </div>
        )}
      </main>

      {/* Mobile create button */}
      <button onClick={createDoc} disabled={creating} aria-label="New document"
        className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-5 z-30 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-lg shadow-brand-600/30 transition active:scale-95 sm:hidden">
        {creating ? <Spinner className="h-5 w-5" /> : <Icon name="plus" className="h-6 w-6" />}
      </button>

      {pendingDelete && (
        <ConfirmDelete doc={pendingDelete} busy={deleting} onCancel={() => setPendingDelete(null)} onConfirm={confirmDelete} />
      )}
    </div>
  )
}

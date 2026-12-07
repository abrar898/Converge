import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../services/api'
import { useAuth } from '../hooks/useAuth'
import { useYjs } from '../hooks/useYjs'
import CollaborativeEditor from '../components/Editor/CollaborativeEditor'
import PresenceAvatars from '../components/Presence/PresenceAvatars'
import ConnectionIndicator from '../components/Editor/ConnectionIndicator'
import ShareModal from '../components/ShareModal'
import { Icon, RoleChip, Spinner } from '../components/ui'

interface DocDetail {
  id: string
  title: string
  owner: number
  owner_username: string
  permission_level: 'owner' | 'editor' | 'viewer' | null
  collaborators: { id: number; username: string; permission_level: string }[]
}

export default function DocumentEditor() {
  const { id = '' } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [doc, setDoc] = useState<DocDetail | null>(null)
  const [title, setTitle] = useState('')
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing'>('loading')
  const [sharing, setSharing] = useState(false)
  const titleRef = useRef<HTMLInputElement>(null)
  const { ydoc, provider, connected, synced, users } = useYjs(status === 'ready' ? id : '')

  const load = useCallback(async () => {
    try {
      const { data } = await api.get<DocDetail>(`/api/documents/${id}/`)
      setDoc(data)
      setTitle(data.title)
      setStatus('ready')
    } catch {
      setStatus('missing')
    }
  }, [id])

  useEffect(() => { setStatus('loading'); load() }, [load])

  useEffect(() => {
    document.title = doc ? `${doc.title || 'Untitled'} · Converge` : 'Converge'
    return () => { document.title = 'Converge · Write together, in real time' }
  }, [doc])

  // Brand-new docs: put the cursor in the title so people can name it straight away.
  useEffect(() => {
    if (doc?.title === 'Untitled document' && doc.permission_level !== 'viewer') titleRef.current?.select()
  }, [doc?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  async function saveTitle() {
    const next = title.trim() || 'Untitled document'
    setTitle(next)
    if (!doc || next === doc.title) return
    try {
      await api.patch(`/api/documents/${id}/`, { title: next })
      setDoc({ ...doc, title: next })
    } catch {
      setTitle(doc.title)
    }
  }

  if (status === 'loading') {
    return <div className="flex min-h-[100dvh] items-center justify-center"><Spinner className="h-6 w-6 text-brand-600" /></div>
  }

  if (status === 'missing' || !doc) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center p-4">
        <div className="surface max-w-sm p-8 text-center animate-fade-in">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-white/5"><Icon name="lock" className="h-6 w-6" /></span>
          <h1 className="mt-4 text-lg font-semibold">Can’t open this document</h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">It may have been deleted, or the owner hasn’t shared it with you.</p>
          <button onClick={() => navigate('/')} className="btn-primary mt-6"><Icon name="back" />Back to documents</button>
        </div>
      </div>
    )
  }

  const canEdit = doc.permission_level === 'owner' || doc.permission_level === 'editor'

  return (
    <div className="min-h-[100dvh] bg-white dark:bg-[#0b0d14]">
      <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-white/85 backdrop-blur-lg dark:border-white/5 dark:bg-[#0b0d14]/85">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-2 sm:h-16 sm:gap-3 sm:px-4">
          <Link to="/" className="icon-btn" aria-label="Back to documents"><Icon name="back" className="h-5 w-5" /></Link>

          <div className="flex min-w-0 flex-1 items-center gap-2">
            <input ref={titleRef} value={title} onChange={(e) => setTitle(e.target.value)} onBlur={saveTitle}
              onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') { setTitle(doc.title); (e.target as HTMLInputElement).blur() } }}
              readOnly={!canEdit} aria-label="Document title" maxLength={255}
              className="min-w-0 flex-1 truncate rounded-lg border-0 bg-transparent px-2 py-1 text-[15px] font-semibold text-slate-900 hover:bg-slate-100 focus:bg-slate-100 focus:outline-none focus:ring-0 read-only:hover:bg-transparent sm:max-w-md sm:text-base dark:text-white dark:hover:bg-white/5 dark:focus:bg-white/5" />
            <span className="hidden md:inline-flex"><RoleChip role={doc.permission_level} /></span>
          </div>

          <ConnectionIndicator connected={connected} synced={synced} />
          <PresenceAvatars users={users} currentUserId={user?.id} />

          {doc.permission_level === 'owner' && (
            <button onClick={() => setSharing(true)} className="btn-primary px-3 sm:px-4" aria-label="Share">
              <Icon name="share" /><span className="hidden sm:inline">Share</span>
            </button>
          )}
        </div>
      </header>

      {!canEdit && (
        <div className="border-b border-amber-200/60 bg-amber-50 px-4 py-2.5 text-center text-sm text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200">
          <Icon name="eye" className="mr-1.5 inline h-4 w-4 -translate-y-px" />
          View only. Ask {doc.owner_username} for edit access.
        </div>
      )}

      {ydoc && provider ? (
        <CollaborativeEditor ydoc={ydoc} provider={provider} user={user} editable={canEdit} />
      ) : (
        <div className="mx-auto max-w-3xl space-y-4 px-5 pt-14 sm:px-10">
          <div className="skeleton h-9 w-2/3" />
          <div className="skeleton h-4 w-full" />
          <div className="skeleton h-4 w-11/12" />
          <div className="skeleton h-4 w-4/5" />
        </div>
      )}

      {sharing && (
        <ShareModal documentId={id} title={doc.title} owner={doc.owner_username} collaborators={doc.collaborators}
          onClose={() => setSharing(false)} onUpdate={load} />
      )}
    </div>
  )
}

import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { api } from '../services/api'
import { useAuth } from '../hooks/useAuth'
import CollaborativeEditor from '../components/Editor/CollaborativeEditor'
import PresenceAvatars from '../components/Presence/PresenceAvatars'
import ConnectionIndicator from '../components/Editor/ConnectionIndicator'
import ShareModal from '../components/ShareModal'
import { useYjs } from '../hooks/useYjs'

interface Document {
  id: string
  title: string
  owner: number
  owner_username: string
  permission_level: string
  collaborators: Array<{
    id: number
    username: string
    permission_level: string
  }>
}

export default function DocumentEditor() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [document, setDocument] = useState<Document | null>(null)
  const [title, setTitle] = useState('')
  const [loading, setLoading] = useState(true)
  const [showShareModal, setShowShareModal] = useState(false)

  const {
    ydoc,
    provider,
    connected,
    synced,
    users,
  } = useYjs(id || '')

  useEffect(() => {
    if (id) {
      fetchDocument()
    }
  }, [id])

  async function fetchDocument() {
    try {
      const response = await api.get<Document>(`/api/documents/${id}/`)
      setDocument(response.data)
      setTitle(response.data.title)
    } catch (error) {
      console.error('Failed to fetch document:', error)
      navigate('/')
    } finally {
      setLoading(false)
    }
  }

  const updateTitle = useCallback(async (newTitle: string) => {
    if (!id || !document) return

    try {
      await api.patch(`/api/documents/${id}/`, { title: newTitle })
      setDocument({ ...document, title: newTitle })
    } catch (error) {
      console.error('Failed to update title:', error)
    }
  }, [id, document])

  const handleTitleBlur = () => {
    if (title !== document?.title) {
      updateTitle(title)
    }
  }

  const handleTitleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      ;(e.target as HTMLInputElement).blur()
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <div className="text-center">
          <div className="spinner mx-auto mb-4" />
          <p className="text-[#6C757D]">Loading document...</p>
        </div>
      </div>
    )
  }

  if (!document) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <div className="text-center card p-8 max-w-md">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-red-50 flex items-center justify-center mb-4">
            <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h2 className="text-xl font-semibold text-[#343A40] mb-2">Document not found</h2>
          <p className="text-[#6C757D] mb-6">This document may have been deleted or you don't have access.</p>
          <Link to="/" className="btn-primary inline-block">
            <span className="flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              Back to Documents
            </span>
          </Link>
        </div>
      </div>
    )
  }

  const canEdit = document.permission_level === 'owner' || document.permission_level === 'editor'

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-[#E9ECEF] px-4 py-3 sticky top-0 z-20 shadow-sm">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              to="/"
              className="p-2 text-[#6C757D] hover:text-[#343A40] hover:bg-[#E9ECEF] rounded-xl transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </Link>

            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#0B5ED7] flex items-center justify-center shadow-md shadow-[#0B5ED7]/20">
                <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>

              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={handleTitleBlur}
                onKeyDown={handleTitleKeyDown}
                disabled={!canEdit}
                className="text-lg font-semibold text-[#343A40] border-none outline-none bg-transparent focus:ring-0 disabled:cursor-default max-w-xs truncate"
                placeholder="Untitled Document"
              />
            </div>

            <ConnectionIndicator connected={connected} synced={synced} />
          </div>

          <div className="flex items-center gap-4">
            <PresenceAvatars users={users} currentUserId={user?.id} />

            {document.permission_level === 'owner' && (
              <button
                onClick={() => setShowShareModal(true)}
                className="btn-secondary text-sm py-2"
              >
                <span className="flex items-center gap-2">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                  </svg>
                  Share
                </span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Editor */}
      <main className="flex-1 bg-[#F8F9FA]">
        <div className="max-w-4xl mx-auto py-8 px-4">
          <div className="card overflow-hidden">
            {ydoc && provider ? (
              <CollaborativeEditor
                ydoc={ydoc}
                provider={provider}
                user={user}
                editable={canEdit}
              />
            ) : (
              <div className="min-h-[500px] flex items-center justify-center">
                <div className="text-center">
                  <div className="spinner mx-auto mb-3" />
                  <p className="text-[#6C757D]">Initializing editor...</p>
                </div>
              </div>
            )}
          </div>

          {/* Permission notice for viewers */}
          {!canEdit && (
            <div className="mt-4 p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-3">
              <svg className="w-5 h-5 text-amber-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
              <p className="text-amber-700 text-sm">
                You have view-only access to this document. Contact the owner to request edit permissions.
              </p>
            </div>
          )}
        </div>
      </main>

      {/* Share Modal */}
      {showShareModal && (
        <ShareModal
          documentId={id!}
          collaborators={document.collaborators}
          onClose={() => setShowShareModal(false)}
          onUpdate={fetchDocument}
        />
      )}
    </div>
  )
}

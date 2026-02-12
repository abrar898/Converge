import { useState } from 'react'
import { api } from '../services/api'

interface Collaborator {
  id: number
  username: string
  permission_level: string
}

interface ShareModalProps {
  documentId: string
  collaborators: Collaborator[]
  onClose: () => void
  onUpdate: () => void
}

export default function ShareModal({
  documentId,
  collaborators,
  onClose,
  onUpdate,
}: ShareModalProps) {
  const [username, setUsername] = useState('')
  const [permission, setPermission] = useState<'viewer' | 'editor'>('editor')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleShare(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      await api.post(`/api/documents/${documentId}/share/`, {
        username,
        permission_level: permission,
      })
      setUsername('')
      onUpdate()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to share')
    } finally {
      setLoading(false)
    }
  }

  async function handleRemove(userId: number) {
    try {
      await api.delete(`/api/documents/${documentId}/share/${userId}/`)
      onUpdate()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove access')
    }
  }

  return (
    <div className="fixed inset-0 bg-[#343A40]/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 bg-[#20C997]">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                </svg>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-white">Share Document</h2>
                <p className="text-white/80 text-sm">Invite people to collaborate</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-xl transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6">
          <form onSubmit={handleShare} className="space-y-4">
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-xl text-sm flex items-center gap-2">
                <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {error}
              </div>
            )}

            <div className="flex gap-2">
              <div className="flex-1 relative">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-[#ADB5BD]">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </div>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter username"
                  className="input-field pl-10"
                />
              </div>
              <select
                value={permission}
                onChange={(e) => setPermission(e.target.value as 'viewer' | 'editor')}
                className="px-4 py-3 border-2 border-[#E9ECEF] rounded-xl focus:outline-none focus:border-[#0B5ED7] focus:ring-2 focus:ring-[#0B5ED7]/15 transition-all bg-white text-[#495057]"
              >
                <option value="editor">Editor</option>
                <option value="viewer">Viewer</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={loading || !username}
              className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span className="flex items-center justify-center gap-2">
                {loading ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Sharing...
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                    Add Collaborator
                  </>
                )}
              </span>
            </button>
          </form>

          {collaborators.length > 0 && (
            <div className="mt-6">
              <h3 className="text-sm font-semibold text-[#343A40] mb-3 flex items-center gap-2">
                <svg className="w-4 h-4 text-[#6C757D]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
                People with access ({collaborators.length})
              </h3>
              <ul className="space-y-2 max-h-48 overflow-y-auto">
                {collaborators.map((collab) => (
                  <li
                    key={collab.id}
                    className="flex items-center justify-between py-3 px-4 bg-[#F8F9FA] hover:bg-[#E9ECEF] rounded-xl transition-colors group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-[#0B5ED7] flex items-center justify-center text-white text-sm font-medium shadow-md">
                        {collab.username.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-medium text-[#343A40]">{collab.username}</p>
                        <p className="text-xs text-[#6C757D] capitalize">{collab.permission_level}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => handleRemove(collab.id)}
                      className="p-2 text-[#ADB5BD] hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {collaborators.length === 0 && (
            <div className="mt-6 text-center py-8 border-2 border-dashed border-[#E9ECEF] rounded-xl">
              <div className="w-12 h-12 mx-auto rounded-xl bg-[#E9ECEF] flex items-center justify-center mb-3">
                <svg className="w-6 h-6 text-[#ADB5BD]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              </div>
              <p className="text-[#6C757D] text-sm">No collaborators yet</p>
              <p className="text-[#ADB5BD] text-xs mt-1">Add people above to start collaborating</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

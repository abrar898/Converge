import { useState, useEffect, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { api } from '../services/api'
import { useScrollAnimation } from '../hooks/useScrollAnimation'

interface Document {
  id: string
  title: string
  owner: number
  owner_username: string
  permission_level: string
  created_at: string
  updated_at: string
}

type FilterType = 'all' | 'owned' | 'shared'
type SortType = 'updated' | 'created' | 'title'

function AnimatedSection({ children, className = '', delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const { ref, isVisible } = useScrollAnimation({ threshold: 0.1 })
  return (
    <div
      ref={ref}
      className={`animate-fade-up ${isVisible ? 'visible' : ''} ${className}`}
      style={{ transitionDelay: `${delay}s` }}
    >
      {children}
    </div>
  )
}

export default function DocumentList() {
  const [documents, setDocuments] = useState<Document[]>([])
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [filter, setFilter] = useState<FilterType>('all')
  const [sortBy, setSortBy] = useState<SortType>('updated')
  const [mounted, setMounted] = useState(false)
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    setMounted(true)
    fetchDocuments()
  }, [])

  async function fetchDocuments() {
    try {
      const response = await api.get<Document[]>('/api/documents/')
      setDocuments(response.data)
    } catch (error) {
      console.error('Failed to fetch documents:', error)
    } finally {
      setLoading(false)
    }
  }

  const filteredDocuments = useMemo(() => {
    let result = [...documents]

    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      result = result.filter(
        (doc) =>
          doc.title.toLowerCase().includes(query) ||
          doc.owner_username.toLowerCase().includes(query)
      )
    }

    if (filter === 'owned') {
      result = result.filter((doc) => doc.permission_level === 'owner')
    } else if (filter === 'shared') {
      result = result.filter((doc) => doc.permission_level !== 'owner')
    }

    result.sort((a, b) => {
      if (sortBy === 'updated') {
        return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
      } else if (sortBy === 'created') {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      } else {
        return a.title.localeCompare(b.title)
      }
    })

    return result
  }, [documents, searchQuery, filter, sortBy])

  async function createDocument() {
    setCreating(true)
    try {
      const response = await api.post<Document>('/api/documents/', {
        title: 'Untitled Document',
      })
      navigate(`/documents/${response.data.id}`)
    } catch (error) {
      console.error('Failed to create document:', error)
    } finally {
      setCreating(false)
    }
  }

  async function deleteDocument(id: string, e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    if (!confirm('Are you sure you want to delete this document?')) return

    try {
      await api.delete(`/api/documents/${id}/`)
      setDocuments(documents.filter((doc) => doc.id !== id))
    } catch (error) {
      console.error('Failed to delete document:', error)
    }
  }

  async function handleLogout() {
    await logout()
    navigate('/login')
  }

  function formatDate(dateString: string) {
    const date = new Date(dateString)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMs / 3600000)
    const diffDays = Math.floor(diffMs / 86400000)

    if (diffMins < 1) return 'Just now'
    if (diffMins < 60) return `${diffMins}m ago`
    if (diffHours < 24) return `${diffHours}h ago`
    if (diffDays < 7) return `${diffDays}d ago`

    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    })
  }

  function getPermissionBadge(level: string) {
    const styles = {
      owner: 'badge-primary',
      editor: 'badge-secondary',
      viewer: 'badge-neutral',
    }
    return styles[level as keyof typeof styles] || styles.viewer
  }

  const recentDocuments = useMemo(() => {
    return [...documents]
      .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
      .slice(0, 3)
  }, [documents])

  const stats = useMemo(() => ({
    owned: documents.filter(d => d.permission_level === 'owner').length,
    canEdit: documents.filter(d => d.permission_level === 'editor').length,
    viewOnly: documents.filter(d => d.permission_level === 'viewer').length,
    total: documents.length,
  }), [documents])

  return (
    <div className="min-h-screen bg-[#F8F9FA] relative overflow-hidden">
      {/* Decorative circles */}
      <div className="deco-circle deco-primary w-[600px] h-[600px] -top-80 -right-80 opacity-50" />
      <div className="deco-circle deco-secondary w-[500px] h-[500px] -bottom-64 -left-64 opacity-50" />
      <div className="deco-circle deco-primary w-[300px] h-[300px] top-1/3 left-1/4 opacity-30" />

      {/* Header */}
      <header className="relative z-10 bg-white/80 backdrop-blur-sm border-b border-[#E9ECEF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#0B5ED7] flex items-center justify-center shadow-lg shadow-[#0B5ED7]/25">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
              </div>
              <h1 className="text-2xl font-bold text-[#343A40]">Converge</h1>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-[#0B5ED7] flex items-center justify-center text-white text-sm font-semibold shadow-md">
                  {user?.username?.charAt(0).toUpperCase()}
                </div>
                <span className="text-[#495057] hidden sm:block font-medium">{user?.username}</span>
              </div>
              <button
                onClick={handleLogout}
                className="text-[#6C757D] hover:text-[#343A40] transition-colors p-2 rounded-lg hover:bg-[#E9ECEF]"
                title="Sign out"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Hero section */}
        <div className={`text-center mb-10 transition-all duration-700 ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
          <h2 className="text-4xl sm:text-5xl font-bold text-[#343A40] mb-4">
            Welcome back, <span className="text-gradient-primary">{user?.username}</span>
          </h2>
          <p className="text-[#6C757D] text-lg max-w-2xl mx-auto">
            Create, collaborate, and bring your ideas to life in real-time.
          </p>
        </div>

        {/* Quick actions & Recent */}
        {!loading && documents.length > 0 && (
          <AnimatedSection className="mb-10">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Quick actions */}
              <div className="card p-6">
                <h3 className="text-lg font-semibold text-[#343A40] mb-4 flex items-center gap-2">
                  <svg className="w-5 h-5 text-[#0B5ED7]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  Quick Actions
                </h3>
                <div className="space-y-3">
                  <button
                    onClick={createDocument}
                    disabled={creating}
                    className="w-full flex items-center gap-3 p-3 rounded-xl bg-[#F8F9FA] hover:bg-[#E9ECEF] transition-colors text-left group"
                  >
                    <div className="w-10 h-10 rounded-lg bg-[#0B5ED7] flex items-center justify-center shadow-md shadow-[#0B5ED7]/20 group-hover:shadow-lg group-hover:shadow-[#0B5ED7]/30 transition-shadow">
                      <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-[#343A40] font-medium">New Document</p>
                      <p className="text-[#6C757D] text-sm">Start from scratch</p>
                    </div>
                  </button>
                </div>
              </div>

              {/* Recent documents */}
              <div className="lg:col-span-2 card p-6">
                <h3 className="text-lg font-semibold text-[#343A40] mb-4 flex items-center gap-2">
                  <svg className="w-5 h-5 text-[#20C997]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Recently Edited
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {recentDocuments.map((doc) => (
                    <Link
                      key={doc.id}
                      to={`/documents/${doc.id}`}
                      className="p-4 rounded-xl bg-[#F8F9FA] hover:bg-[#E9ECEF] transition-all group hover:shadow-md"
                    >
                      <div className="w-8 h-8 rounded-lg bg-[#0B5ED7]/10 flex items-center justify-center mb-3 group-hover:bg-[#0B5ED7]/20 transition-colors">
                        <svg className="w-4 h-4 text-[#0B5ED7]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                      </div>
                      <p className="text-[#343A40] font-medium truncate group-hover:text-[#0B5ED7] transition-colors">
                        {doc.title}
                      </p>
                      <p className="text-[#ADB5BD] text-sm mt-1">{formatDate(doc.updated_at)}</p>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </AnimatedSection>
        )}

        {/* Search and filters */}
        <AnimatedSection delay={0.1} className="mb-6">
          <div className="flex flex-col sm:flex-row gap-4">
            {/* Search */}
            <div className="flex-1 relative">
              <div className="absolute left-4 top-1/2 -translate-y-1/2 text-[#ADB5BD]">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search documents..."
                className="input-field pl-12"
              />
            </div>

            {/* Filter buttons */}
            <div className="flex gap-2">
              <div className="flex rounded-xl bg-white p-1 shadow-sm border border-[#E9ECEF]">
                {(['all', 'owned', 'shared'] as FilterType[]).map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                      filter === f
                        ? 'bg-[#0B5ED7] text-white shadow-md'
                        : 'text-[#6C757D] hover:text-[#343A40] hover:bg-[#F8F9FA]'
                    }`}
                  >
                    {f.charAt(0).toUpperCase() + f.slice(1)}
                  </button>
                ))}
              </div>

              {/* Sort dropdown */}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortType)}
                className="px-4 py-2 rounded-xl bg-white border border-[#E9ECEF] text-[#495057] focus:outline-none focus:border-[#0B5ED7] focus:ring-2 focus:ring-[#0B5ED7]/15 cursor-pointer shadow-sm"
              >
                <option value="updated">Last updated</option>
                <option value="created">Date created</option>
                <option value="title">Title A-Z</option>
              </select>
            </div>

            {/* New document button */}
            <button
              onClick={createDocument}
              disabled={creating}
              className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed group whitespace-nowrap"
            >
              <span className="flex items-center gap-2">
                {creating ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5 transition-transform group-hover:rotate-90" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    New
                  </>
                )}
              </span>
            </button>
          </div>
        </AnimatedSection>

        {/* Results count */}
        <div className="flex items-center justify-between mb-4 text-[#6C757D] text-sm">
          <span>
            {filteredDocuments.length} document{filteredDocuments.length !== 1 ? 's' : ''}
            {searchQuery && ` matching "${searchQuery}"`}
          </span>
        </div>

        {/* Documents grid */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="spinner mb-4" />
            <p className="text-[#6C757D]">Loading your documents...</p>
          </div>
        ) : filteredDocuments.length === 0 ? (
          <div className="text-center py-20">
            <div className="w-24 h-24 mx-auto rounded-3xl bg-[#E9ECEF] flex items-center justify-center mb-6">
              <svg className="w-12 h-12 text-[#ADB5BD]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <h3 className="text-2xl font-semibold text-[#343A40] mb-2">
              {searchQuery ? 'No documents found' : 'No documents yet'}
            </h3>
            <p className="text-[#6C757D] mb-6">
              {searchQuery
                ? 'Try a different search term'
                : 'Create your first document to get started'}
            </p>
            {!searchQuery && (
              <button
                onClick={createDocument}
                disabled={creating}
                className="btn-primary disabled:opacity-50"
              >
                <span className="flex items-center gap-2">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Create your first document
                </span>
              </button>
            )}
          </div>
        ) : (
          <AnimatedSection delay={0.2}>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredDocuments.map((doc, index) => (
                <Link
                  key={doc.id}
                  to={`/documents/${doc.id}`}
                  className={`card p-6 group stagger-${Math.min(index + 1, 5)}`}
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="w-12 h-12 rounded-xl bg-[#0B5ED7]/10 flex items-center justify-center group-hover:bg-[#0B5ED7]/20 transition-colors">
                      <svg className="w-6 h-6 text-[#0B5ED7]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                    </div>
                    <span className={`${getPermissionBadge(doc.permission_level)}`}>
                      {doc.permission_level}
                    </span>
                  </div>

                  <h3 className="text-lg font-semibold text-[#343A40] mb-2 truncate group-hover:text-[#0B5ED7] transition-colors">
                    {doc.title}
                  </h3>

                  <div className="flex items-center gap-2 text-sm text-[#6C757D] mb-4">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                    <span>
                      {doc.permission_level === 'owner' ? 'You' : doc.owner_username}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-[#E9ECEF]">
                    <div className="flex items-center gap-2 text-sm text-[#ADB5BD]">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <span>{formatDate(doc.updated_at)}</span>
                    </div>

                    {doc.permission_level === 'owner' && (
                      <button
                        onClick={(e) => deleteDocument(doc.id, e)}
                        className="p-2 text-[#ADB5BD] hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          </AnimatedSection>
        )}

        {/* Stats section */}
        {documents.length > 0 && (
          <AnimatedSection delay={0.3} className="mt-16">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6">
              <div className="card p-6 text-center">
                <div className="text-3xl font-bold text-[#0B5ED7] mb-2">
                  {stats.owned}
                </div>
                <div className="text-[#6C757D] text-sm">Created by You</div>
              </div>
              <div className="card p-6 text-center">
                <div className="text-3xl font-bold text-[#20C997] mb-2">
                  {stats.canEdit}
                </div>
                <div className="text-[#6C757D] text-sm">Can Edit</div>
              </div>
              <div className="card p-6 text-center">
                <div className="text-3xl font-bold text-[#495057] mb-2">
                  {stats.viewOnly}
                </div>
                <div className="text-[#6C757D] text-sm">View Only</div>
              </div>
              <div className="card p-6 text-center">
                <div className="text-3xl font-bold text-gradient-primary mb-2">
                  {stats.total}
                </div>
                <div className="text-[#6C757D] text-sm">Total Documents</div>
              </div>
            </div>
          </AnimatedSection>
        )}
      </main>
    </div>
  )
}

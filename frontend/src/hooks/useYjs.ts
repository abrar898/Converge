import { useEffect, useState } from 'react'
import * as Y from 'yjs'
import { DjangoYjsProvider, PresenceUser } from '../services/yjs-provider'
import { OfflineManager } from '../services/offline-manager'

interface UseYjsResult {
  ydoc: Y.Doc | null
  provider: DjangoYjsProvider | null
  connected: boolean
  synced: boolean
  users: PresenceUser[]
}

/**
 * Creates a Y.Doc for the document, restores the offline copy from IndexedDB,
 * then connects it to the server. Everything is torn down on unmount or when
 * the document id changes.
 */
export function useYjs(documentId: string): UseYjsResult {
  const [state, setState] = useState<{ ydoc: Y.Doc; provider: DjangoYjsProvider } | null>(null)
  const [connected, setConnected] = useState(false)
  const [synced, setSynced] = useState(false)
  const [users, setUsers] = useState<PresenceUser[]>([])

  useEffect(() => {
    if (!documentId) return
    let cancelled = false
    let provider: DjangoYjsProvider | null = null
    const doc = new Y.Doc()
    const offline = new OfflineManager(documentId, doc)

    offline.initialize()
      .catch(() => undefined) // IndexedDB can be unavailable (private mode); carry on online-only.
      .then(() => {
        if (cancelled) return
        provider = new DjangoYjsProvider({
          documentId,
          doc,
          onSynced: setSynced,
          onConnectionChange: setConnected,
          onPresence: setUsers,
        })
        provider.connect()
        setState({ ydoc: doc, provider })
      })

    return () => {
      cancelled = true
      provider?.disconnect()
      offline.destroy()
      doc.destroy()
      setState(null)
      setConnected(false)
      setSynced(false)
      setUsers([])
    }
  }, [documentId])

  return { ydoc: state?.ydoc ?? null, provider: state?.provider ?? null, connected, synced, users }
}

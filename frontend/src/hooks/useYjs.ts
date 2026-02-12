import { useState, useEffect, useRef } from 'react'
import * as Y from 'yjs'
import { DjangoYjsProvider } from '../services/yjs-provider'
import { OfflineManager } from '../services/offline-manager'

interface User {
  clientId: number
  id: number
  name: string
  color: string
}

interface UseYjsResult {
  ydoc: Y.Doc | null
  provider: DjangoYjsProvider | null
  connected: boolean
  synced: boolean
  users: User[]
}

export function useYjs(documentId: string): UseYjsResult {
  const [ydoc, setYdoc] = useState<Y.Doc | null>(null)
  const [provider, setProvider] = useState<DjangoYjsProvider | null>(null)
  const [connected, setConnected] = useState(false)
  const [synced, setSynced] = useState(false)
  const [users, setUsers] = useState<User[]>([])
  const offlineManagerRef = useRef<OfflineManager | null>(null)

  useEffect(() => {
    if (!documentId) return

    const doc = new Y.Doc()
    const offlineManager = new OfflineManager(documentId, doc)
    offlineManagerRef.current = offlineManager

    async function initialize() {
      await offlineManager.initialize()

      const yjsProvider = new DjangoYjsProvider({
        documentId,
        doc,
        onSynced: setSynced,
        onConnectionChange: setConnected,
      })

      yjsProvider.awareness.on('change', () => {
        const states = yjsProvider.awareness.getStates()
        const userList: User[] = []

        states.forEach((state, clientId) => {
          const user = state.user as { id: number; name: string; color: string } | undefined
          if (user) {
            userList.push({
              clientId,
              id: user.id,
              name: user.name,
              color: user.color,
            })
          }
        })

        setUsers(userList)
      })

      yjsProvider.connect()

      setYdoc(doc)
      setProvider(yjsProvider)
    }

    initialize()

    return () => {
      if (provider) {
        provider.disconnect()
      }
      if (offlineManagerRef.current) {
        offlineManagerRef.current.destroy()
      }
      doc.destroy()
    }
  }, [documentId])

  return { ydoc, provider, connected, synced, users }
}

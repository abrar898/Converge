import * as Y from 'yjs'
import { Awareness } from 'y-protocols/awareness'
import * as encoding from 'lib0/encoding'
import * as decoding from 'lib0/decoding'
import { WebSocketManager } from './websocket-manager'

const MessageType = {
  SYNC: 0,
  AWARENESS: 1,
} as const

const SyncMessageType = {
  SYNC_STEP_1: 0,
  SYNC_STEP_2: 1,
  SYNC_UPDATE: 2,
} as const

export interface DjangoYjsProviderOptions {
  documentId: string
  doc: Y.Doc
  awareness?: Awareness
  onSynced?: (synced: boolean) => void
  onConnectionChange?: (connected: boolean) => void
}

export class DjangoYjsProvider {
  private wsManager: WebSocketManager
  private doc: Y.Doc
  private documentId: string
  awareness: Awareness
  private synced = false
  private onSynced?: (synced: boolean) => void
  private onConnectionChange?: (connected: boolean) => void

  constructor(options: DjangoYjsProviderOptions) {
    this.documentId = options.documentId
    this.doc = options.doc
    this.onSynced = options.onSynced
    this.onConnectionChange = options.onConnectionChange
    this.awareness = options.awareness ?? new Awareness(this.doc)

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const wsUrl = `${protocol}//${window.location.host}/ws/docs/${this.documentId}/`

    this.wsManager = new WebSocketManager({
      url: wsUrl,
      onMessage: this.handleMessage.bind(this),
      onStatusChange: this.handleStatusChange.bind(this),
    })

    this.doc.on('update', this.handleDocUpdate.bind(this))
    this.awareness.on('update', this.handleAwarenessUpdate.bind(this))
  }

  connect(): void {
    this.wsManager.connect()
  }

  disconnect(): void {
    this.wsManager.disconnect()
    this.awareness.destroy()
  }

  private handleStatusChange(connected: boolean): void {
    this.onConnectionChange?.(connected)

    if (connected) {
      this.sendSyncStep1()
    } else {
      this.synced = false
      this.onSynced?.(false)
    }
  }

  private handleMessage(data: ArrayBuffer | string): void {
    if (typeof data === 'string') {
      this.handleTextMessage(data)
    } else {
      this.handleBinaryMessage(new Uint8Array(data))
    }
  }

  private handleTextMessage(data: string): void {
    try {
      const message = JSON.parse(data)

      if (message.type === 'presence') {
        // Handle presence updates from server
      } else if (message.type === 'cursor') {
        // Handle cursor updates
        const { clientId, userId, username, cursor } = message
        const states = this.awareness.getStates()
        const existingState = states.get(clientId) || {}
        this.awareness.setLocalStateField('remoteUsers', {
          ...(existingState as Record<string, unknown>).remoteUsers as Record<string, unknown> || {},
          [clientId]: { userId, username, cursor },
        })
      }
    } catch {
      // Ignore invalid JSON
    }
  }

  private handleBinaryMessage(data: Uint8Array): void {
    if (data.length < 2) return

    const messageType = data[0]

    if (messageType === MessageType.SYNC) {
      this.handleSyncMessage(data)
    } else if (messageType === MessageType.AWARENESS) {
      this.handleAwarenessMessage(data)
    }
  }

  private handleSyncMessage(data: Uint8Array): void {
    const syncType = data[1]
    const payload = data.slice(2)

    if (syncType === SyncMessageType.SYNC_STEP_1) {
      // Server is requesting our state
      const stateVector = payload
      const update = Y.encodeStateAsUpdate(this.doc, stateVector)
      this.sendSyncStep2(update)
    } else if (syncType === SyncMessageType.SYNC_STEP_2) {
      // Server sent its state
      Y.applyUpdate(this.doc, payload, 'server')
      this.synced = true
      this.onSynced?.(true)
    } else if (syncType === SyncMessageType.SYNC_UPDATE) {
      // Server sent an update
      Y.applyUpdate(this.doc, payload, 'server')
    }
  }

  private handleAwarenessMessage(_data: Uint8Array): void {
    // Handle awareness protocol messages
  }

  private handleDocUpdate(update: Uint8Array, origin: unknown): void {
    if (origin === 'server') return

    const encoder = encoding.createEncoder()
    encoding.writeVarUint(encoder, MessageType.SYNC)
    encoding.writeVarUint(encoder, SyncMessageType.SYNC_UPDATE)
    encoding.writeVarUint8Array(encoder, update)

    this.wsManager.send(encoding.toUint8Array(encoder))
  }

  private handleAwarenessUpdate({ added, updated, removed }: { added: number[], updated: number[], removed: number[] }): void {
    const changedClients = [...added, ...updated, ...removed]
    if (changedClients.length === 0) return

    const message = JSON.stringify({
      type: 'awareness',
      state: this.awareness.getLocalState(),
    })
    this.wsManager.send(message)
  }

  private sendSyncStep1(): void {
    const encoder = encoding.createEncoder()
    encoding.writeVarUint(encoder, MessageType.SYNC)
    encoding.writeVarUint(encoder, SyncMessageType.SYNC_STEP_1)
    encoding.writeVarUint8Array(encoder, Y.encodeStateVector(this.doc))

    this.wsManager.send(encoding.toUint8Array(encoder))
  }

  private sendSyncStep2(update: Uint8Array): void {
    const encoder = encoding.createEncoder()
    encoding.writeVarUint(encoder, MessageType.SYNC)
    encoding.writeVarUint(encoder, SyncMessageType.SYNC_STEP_2)
    encoding.writeVarUint8Array(encoder, update)

    this.wsManager.send(encoding.toUint8Array(encoder))
  }

  sendCursorUpdate(cursor: { anchor: number; head: number } | null): void {
    const message = JSON.stringify({
      type: 'cursor',
      cursor,
    })
    this.wsManager.send(message)
  }

  setLocalUser(user: { id: number; name: string; color: string }): void {
    this.awareness.setLocalStateField('user', user)
  }
}

import * as Y from 'yjs'
import {
  Awareness,
  applyAwarenessUpdate,
  encodeAwarenessUpdate,
  removeAwarenessStates,
} from 'y-protocols/awareness'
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

export interface PresenceUser {
  clientId: number
  id: number
  name: string
  color: string
}

export interface DjangoYjsProviderOptions {
  documentId: string
  doc: Y.Doc
  awareness?: Awareness
  onSynced?: (synced: boolean) => void
  onConnectionChange?: (connected: boolean) => void
  onPresence?: (users: PresenceUser[]) => void
}

/**
 * Connects a Y.Doc to the Django Channels consumer.
 *
 * Document sync follows y-protocols framing. Awareness (cursors, selections)
 * is sent as [AWARENESS, varUint8Array(update)] and relayed by the server to
 * everyone else in the room. The server also pushes an authoritative JSON
 * presence list, which drives the avatar stack.
 */
export class DjangoYjsProvider {
  private wsManager: WebSocketManager
  private doc: Y.Doc
  private documentId: string
  awareness: Awareness
  synced = false
  private onSynced?: (synced: boolean) => void
  private onConnectionChange?: (connected: boolean) => void
  private onPresence?: (users: PresenceUser[]) => void
  private destroyed = false

  constructor(options: DjangoYjsProviderOptions) {
    this.documentId = options.documentId
    this.doc = options.doc
    this.onSynced = options.onSynced
    this.onConnectionChange = options.onConnectionChange
    this.onPresence = options.onPresence
    this.awareness = options.awareness ?? new Awareness(this.doc)

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const wsUrl = `${protocol}//${window.location.host}/ws/docs/${this.documentId}/`

    this.wsManager = new WebSocketManager({
      url: wsUrl,
      onMessage: this.handleMessage,
      onStatusChange: this.handleStatusChange,
    })

    this.doc.on('update', this.handleDocUpdate)
    this.awareness.on('update', this.handleAwarenessUpdate)
    window.addEventListener('beforeunload', this.handleUnload)
  }

  connect(): void {
    this.wsManager.connect()
  }

  disconnect(): void {
    if (this.destroyed) return
    this.destroyed = true
    removeAwarenessStates(this.awareness, [this.doc.clientID], 'local')
    this.doc.off('update', this.handleDocUpdate)
    this.awareness.off('update', this.handleAwarenessUpdate)
    window.removeEventListener('beforeunload', this.handleUnload)
    this.wsManager.disconnect()
    this.awareness.destroy()
  }

  private handleUnload = () => {
    removeAwarenessStates(this.awareness, [this.doc.clientID], 'window unload')
  }

  private handleStatusChange = (connected: boolean): void => {
    this.onConnectionChange?.(connected)

    if (connected) {
      this.sendSyncStep1()
      this.broadcastLocalAwareness()
    } else {
      this.synced = false
      this.onSynced?.(false)
      // Drop everyone else's cursors; they come back on reconnect.
      const others = Array.from(this.awareness.getStates().keys()).filter(
        (id) => id !== this.doc.clientID,
      )
      removeAwarenessStates(this.awareness, others, 'connection closed')
    }
  }

  private handleMessage = (data: ArrayBuffer | string): void => {
    if (typeof data === 'string') {
      this.handleTextMessage(data)
    } else {
      this.handleBinaryMessage(new Uint8Array(data))
    }
  }

  private handleTextMessage(data: string): void {
    try {
      const message = JSON.parse(data)
      if (message.type === 'presence' && Array.isArray(message.users)) {
        this.onPresence?.(message.users as PresenceUser[])
      }
    } catch {
      // Ignore invalid JSON
    }
  }

  private handleBinaryMessage(data: Uint8Array): void {
    if (data.length < 2) return
    const decoder = decoding.createDecoder(data)
    const messageType = decoding.readVarUint(decoder)

    try {
      if (messageType === MessageType.SYNC) {
        this.handleSyncMessage(decoder)
      } else if (messageType === MessageType.AWARENESS) {
        const update = decoding.readVarUint8Array(decoder)
        const before = new Set(this.awareness.getStates().keys())
        applyAwarenessUpdate(this.awareness, update, 'server')
        // Someone new joined: tell them about us.
        const joined = Array.from(this.awareness.getStates().keys()).some((id) => !before.has(id))
        if (joined) this.broadcastLocalAwareness()
      }
    } catch {
      // Malformed frame; ignore.
    }
  }

  private handleSyncMessage(decoder: decoding.Decoder): void {
    // Wire format (y-protocols): [SYNC, syncType, varuint(len), payload]
    const syncType = decoding.readVarUint(decoder)
    const payload = decoding.readVarUint8Array(decoder)

    if (syncType === SyncMessageType.SYNC_STEP_1) {
      // Server sent its state vector: reply with what it is missing.
      this.sendSync(SyncMessageType.SYNC_STEP_2, Y.encodeStateAsUpdate(this.doc, payload))
    } else if (syncType === SyncMessageType.SYNC_STEP_2) {
      Y.applyUpdate(this.doc, payload, 'server')
      if (!this.synced) {
        this.synced = true
        this.onSynced?.(true)
      }
    } else if (syncType === SyncMessageType.SYNC_UPDATE) {
      Y.applyUpdate(this.doc, payload, 'server')
    }
  }

  private handleDocUpdate = (update: Uint8Array, origin: unknown): void => {
    if (origin === 'server') return
    this.sendSync(SyncMessageType.SYNC_UPDATE, update)
  }

  private handleAwarenessUpdate = (
    { added, updated, removed }: { added: number[]; updated: number[]; removed: number[] },
    origin: unknown,
  ): void => {
    if (origin === 'server') return
    const changed = [...added, ...updated, ...removed]
    if (changed.length === 0) return
    this.sendAwareness(changed)
  }

  private broadcastLocalAwareness(): void {
    if (this.awareness.getLocalState() !== null) {
      this.sendAwareness([this.doc.clientID])
    }
  }

  private sendAwareness(clients: number[]): void {
    const encoder = encoding.createEncoder()
    encoding.writeVarUint(encoder, MessageType.AWARENESS)
    encoding.writeVarUint8Array(encoder, encodeAwarenessUpdate(this.awareness, clients))
    this.wsManager.send(encoding.toUint8Array(encoder))
  }

  private sendSyncStep1(): void {
    this.sendSync(SyncMessageType.SYNC_STEP_1, Y.encodeStateVector(this.doc))
  }

  private sendSync(type: number, payload: Uint8Array): void {
    const encoder = encoding.createEncoder()
    encoding.writeVarUint(encoder, MessageType.SYNC)
    encoding.writeVarUint(encoder, type)
    encoding.writeVarUint8Array(encoder, payload)
    this.wsManager.send(encoding.toUint8Array(encoder))
  }

  setLocalUser(user: { id: number; name: string; color: string }): void {
    this.awareness.setLocalStateField('user', user)
  }
}

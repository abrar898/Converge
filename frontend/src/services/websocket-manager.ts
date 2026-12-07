type MessageHandler = (data: ArrayBuffer | string) => void
type StatusHandler = (connected: boolean) => void

interface WebSocketManagerOptions {
  url: string
  onMessage: MessageHandler
  onStatusChange: StatusHandler
  maxReconnectAttempts?: number
  baseReconnectDelay?: number
}

export class WebSocketManager {
  private ws: WebSocket | null = null
  private url: string
  private onMessage: MessageHandler
  private onStatusChange: StatusHandler
  private maxReconnectAttempts: number
  private baseReconnectDelay: number
  private reconnectAttempts = 0
  private reconnectTimeout: number | null = null
  private messageQueue: (ArrayBuffer | string)[] = []
  private isConnected = false
  private shouldReconnect = true

  constructor(options: WebSocketManagerOptions) {
    this.url = options.url
    this.onMessage = options.onMessage
    this.onStatusChange = options.onStatusChange
    this.maxReconnectAttempts = options.maxReconnectAttempts ?? 10
    this.baseReconnectDelay = options.baseReconnectDelay ?? 1000
  }

  connect(): void {
    if (this.ws?.readyState === WebSocket.OPEN) return

    this.shouldReconnect = true
    window.addEventListener('online', this.handleOnline)
    this.createConnection()
  }

  private handleOnline = (): void => {
    if (!this.shouldReconnect || this.isConnected) return
    if (this.reconnectTimeout) clearTimeout(this.reconnectTimeout)
    this.reconnectAttempts = 0
    this.createConnection()
  }

  private createConnection(): void {
    try {
      this.ws = new WebSocket(this.url)
      this.ws.binaryType = 'arraybuffer'

      this.ws.onopen = () => {
        this.isConnected = true
        this.reconnectAttempts = 0
        this.onStatusChange(true)
        this.flushMessageQueue()
      }

      this.ws.onclose = (event) => {
        this.isConnected = false
        this.onStatusChange(false)

        if (this.shouldReconnect && !event.wasClean) {
          this.scheduleReconnect()
        }
      }

      this.ws.onerror = () => {
        // Error handling - connection will close and trigger onclose
      }

      this.ws.onmessage = (event) => {
        this.onMessage(event.data)
      }
    } catch {
      this.scheduleReconnect()
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      return
    }

    const delay = Math.min(
      this.baseReconnectDelay * Math.pow(2, this.reconnectAttempts),
      30000
    )
    this.reconnectAttempts++

    this.reconnectTimeout = window.setTimeout(() => {
      this.createConnection()
    }, delay)
  }

  private flushMessageQueue(): void {
    while (this.messageQueue.length > 0 && this.isConnected) {
      const message = this.messageQueue.shift()
      if (message) {
        this.send(message)
      }
    }
  }

  send(data: ArrayBuffer | Uint8Array | string): void {
    if (this.isConnected && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(data)
    } else {
      if (data instanceof Uint8Array) {
        this.messageQueue.push(data.slice().buffer as ArrayBuffer)
      } else if (data instanceof ArrayBuffer) {
        this.messageQueue.push(data)
      } else {
        this.messageQueue.push(data)
      }
    }
  }

  disconnect(): void {
    this.shouldReconnect = false

    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout)
      this.reconnectTimeout = null
    }

    window.removeEventListener('online', this.handleOnline)

    if (this.ws) {
      this.ws.onopen = null
      this.ws.onclose = null
      this.ws.onmessage = null
      this.ws.close()
      this.ws = null
    }

    this.isConnected = false
    this.messageQueue = []
  }

  getConnectionState(): boolean {
    return this.isConnected
  }
}

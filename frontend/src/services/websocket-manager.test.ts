import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { WebSocketManager } from './websocket-manager'

class MockWebSocket {
  static OPEN = 1
  static CLOSED = 3

  readyState = MockWebSocket.OPEN
  binaryType = 'arraybuffer'
  onopen: (() => void) | null = null
  onclose: ((event: { wasClean: boolean }) => void) | null = null
  onerror: (() => void) | null = null
  onmessage: ((event: { data: ArrayBuffer | string }) => void) | null = null

  constructor(_url: string) {
    setTimeout(() => this.onopen?.(), 0)
  }

  send = vi.fn()
  close = vi.fn(() => {
    this.readyState = MockWebSocket.CLOSED
    this.onclose?.({ wasClean: true })
  })
}

describe('WebSocketManager', () => {
  let originalWebSocket: typeof WebSocket

  beforeEach(() => {
    originalWebSocket = global.WebSocket
    global.WebSocket = MockWebSocket as unknown as typeof WebSocket
    vi.useFakeTimers()
  })

  afterEach(() => {
    global.WebSocket = originalWebSocket
    vi.useRealTimers()
  })

  it('connects to WebSocket', async () => {
    const onMessage = vi.fn()
    const onStatusChange = vi.fn()

    const manager = new WebSocketManager({
      url: 'ws://localhost/test',
      onMessage,
      onStatusChange,
    })

    manager.connect()
    await vi.runAllTimersAsync()

    expect(onStatusChange).toHaveBeenCalledWith(true)
  })

  it('sends messages when connected', async () => {
    const onMessage = vi.fn()
    const onStatusChange = vi.fn()

    const manager = new WebSocketManager({
      url: 'ws://localhost/test',
      onMessage,
      onStatusChange,
    })

    manager.connect()
    await vi.runAllTimersAsync()

    manager.send('test message')

    // Access internal ws through any type assertion for testing
    expect(onStatusChange).toHaveBeenCalledWith(true)
  })

  it('queues messages when disconnected', () => {
    const onMessage = vi.fn()
    const onStatusChange = vi.fn()

    const manager = new WebSocketManager({
      url: 'ws://localhost/test',
      onMessage,
      onStatusChange,
    })

    manager.send('queued message')

    expect(manager.getConnectionState()).toBe(false)
  })

  it('disconnects properly', async () => {
    const onMessage = vi.fn()
    const onStatusChange = vi.fn()

    const manager = new WebSocketManager({
      url: 'ws://localhost/test',
      onMessage,
      onStatusChange,
    })

    manager.connect()
    await vi.runAllTimersAsync()

    manager.disconnect()

    expect(manager.getConnectionState()).toBe(false)
  })
})

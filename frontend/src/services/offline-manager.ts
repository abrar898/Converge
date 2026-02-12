import * as Y from 'yjs'
import { IndexeddbPersistence } from 'y-indexeddb'

export class OfflineManager {
  private persistence: IndexeddbPersistence | null = null
  private documentId: string
  private doc: Y.Doc

  constructor(documentId: string, doc: Y.Doc) {
    this.documentId = documentId
    this.doc = doc
  }

  async initialize(): Promise<void> {
    this.persistence = new IndexeddbPersistence(
      `converge-doc-${this.documentId}`,
      this.doc
    )

    return new Promise((resolve) => {
      this.persistence!.once('synced', () => {
        resolve()
      })
    })
  }

  destroy(): void {
    if (this.persistence) {
      this.persistence.destroy()
      this.persistence = null
    }
  }

  async clearLocalData(): Promise<void> {
    if (this.persistence) {
      await this.persistence.clearData()
    }
  }
}

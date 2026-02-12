import { useEffect } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Collaboration from '@tiptap/extension-collaboration'
import CollaborationCursor from '@tiptap/extension-collaboration-cursor'
import Placeholder from '@tiptap/extension-placeholder'
import * as Y from 'yjs'
import { DjangoYjsProvider } from '../../services/yjs-provider'
import EditorToolbar from './EditorToolbar'

interface User {
  id?: number
  username?: string
}

interface CollaborativeEditorProps {
  ydoc: Y.Doc
  provider: DjangoYjsProvider
  user: User | null
  editable?: boolean
}

const COLORS = [
  '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4',
  '#FFEAA7', '#DDA0DD', '#98D8C8', '#F7DC6F',
  '#BB8FCE', '#85C1E9', '#F8B500', '#00CED1',
]

function getUserColor(userId: number | undefined): string {
  if (!userId) return COLORS[0]
  return COLORS[userId % COLORS.length]
}

export default function CollaborativeEditor({
  ydoc,
  provider,
  user,
  editable = true,
}: CollaborativeEditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        history: false,
      }),
      Placeholder.configure({
        placeholder: ({ node }) => {
          if (node.type.name === 'heading') {
            return "What's the title?"
          }
          return 'Start writing something amazing...'
        },
      }),
      Collaboration.configure({
        document: ydoc,
      }),
      CollaborationCursor.configure({
        provider: provider as unknown as { awareness: { setLocalStateField: (key: string, value: unknown) => void } },
        user: {
          name: user?.username || 'Anonymous',
          color: getUserColor(user?.id),
        },
      }),
    ],
    editable,
    editorProps: {
      attributes: {
        class: 'prose prose-sm sm:prose lg:prose-lg max-w-none focus:outline-none min-h-[400px] px-8 py-6',
      },
    },
  })

  useEffect(() => {
    if (editor) {
      editor.setEditable(editable)
    }
  }, [editor, editable])

  useEffect(() => {
    if (provider && user) {
      provider.setLocalUser({
        id: user.id || 0,
        name: user.username || 'Anonymous',
        color: getUserColor(user.id),
      })
    }
  }, [provider, user])

  return (
    <div className="flex flex-col h-full">
      {editable && <EditorToolbar editor={editor} />}
      <div className="flex-1 overflow-auto">
        <EditorContent editor={editor} />
      </div>
      {/* Word count */}
      <div className="px-4 py-2 border-t border-gray-200 bg-gray-50 text-xs text-gray-500 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <span>
            {editor?.storage.characterCount?.words?.() || 0} words
          </span>
          <span>
            {editor?.storage.characterCount?.characters?.() || 0} characters
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-gray-400">Collaborative editing enabled</span>
          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
        </div>
      </div>
    </div>
  )
}

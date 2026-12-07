import { useEffect, useState } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Collaboration from '@tiptap/extension-collaboration'
import CollaborationCursor from '@tiptap/extension-collaboration-cursor'
import Placeholder from '@tiptap/extension-placeholder'
import * as Y from 'yjs'
import { DjangoYjsProvider } from '../../services/yjs-provider'
import EditorToolbar from './EditorToolbar'
import { colorFor } from '../ui'

interface Props {
  ydoc: Y.Doc
  provider: DjangoYjsProvider
  user: { id: number; username: string } | null
  editable: boolean
}

function countWords(text: string) {
  const words = text.trim().match(/\S+/g)
  return words ? words.length : 0
}

export default function CollaborativeEditor({ ydoc, provider, user, editable }: Props) {
  const [stats, setStats] = useState({ words: 0, chars: 0 })
  const name = user?.username ?? 'Guest'

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ history: false }), // Yjs provides collaborative undo.
      Placeholder.configure({
        placeholder: ({ node }) => (node.type.name === 'heading' ? 'Heading' : 'Start writing, or paste something in…'),
      }),
      Collaboration.configure({ document: ydoc }),
      CollaborationCursor.configure({ provider, user: { name, color: colorFor(name) } }),
    ],
    editable,
    editorProps: {
      attributes: {
        class: 'prose prose-slate max-w-none dark:prose-invert prose-headings:font-semibold prose-a:text-brand-600 prose-blockquote:border-brand-400 sm:prose-lg focus:outline-none',
        'aria-label': 'Document body',
      },
    },
    onCreate: ({ editor }) => setStats({ words: countWords(editor.getText()), chars: editor.getText().length }),
    onUpdate: ({ editor }) => setStats({ words: countWords(editor.getText()), chars: editor.getText().length }),
  }, [ydoc, provider])

  useEffect(() => { editor?.setEditable(editable) }, [editor, editable])

  useEffect(() => {
    if (user) provider.setLocalUser({ id: user.id, name, color: colorFor(name) })
  }, [provider, user, name])

  const minutes = Math.max(1, Math.round(stats.words / 220))

  return (
    <>
      {editable && (
        <div className="sticky top-14 z-10 border-b border-slate-200/70 bg-white/85 backdrop-blur-lg sm:top-16 dark:border-white/5 dark:bg-[#0b0d14]/85">
          <EditorToolbar editor={editor} />
        </div>
      )}
      <div className="mx-auto w-full max-w-3xl px-5 pb-28 pt-8 sm:px-10 sm:pt-14">
        <EditorContent editor={editor} />
      </div>
      <footer className="pointer-events-none fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-10 -translate-x-1/2">
        <div className="pointer-events-auto flex items-center gap-3 rounded-full border border-slate-200/80 bg-white/90 px-4 py-1.5 text-xs text-slate-500 shadow-soft backdrop-blur dark:border-white/10 dark:bg-[#12151f]/90 dark:text-slate-400">
          <span><b className="font-semibold text-slate-700 dark:text-slate-200">{stats.words.toLocaleString()}</b> words</span>
          <span className="hidden sm:inline">{stats.chars.toLocaleString()} characters</span>
          <span>{minutes} min read</span>
        </div>
      </footer>
    </>
  )
}

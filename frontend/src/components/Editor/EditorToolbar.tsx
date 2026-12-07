import { Editor } from '@tiptap/react'
import { Icon, IconName } from '../ui'

type Tool = {
  icon?: IconName
  text?: string
  label: string
  run: (e: Editor) => void
  active?: (e: Editor) => boolean
  disabled?: (e: Editor) => boolean
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
const mod = isMac ? '⌘' : 'Ctrl+'

const GROUPS: Tool[][] = [
  [
    { icon: 'undo', label: `Undo (${mod}Z)`, run: (e) => e.chain().focus().undo().run(), disabled: (e) => !e.can().undo() },
    { icon: 'redo', label: `Redo (${mod}Shift+Z)`, run: (e) => e.chain().focus().redo().run(), disabled: (e) => !e.can().redo() },
  ],
  [
    { text: 'H1', label: 'Heading 1', run: (e) => e.chain().focus().toggleHeading({ level: 1 }).run(), active: (e) => e.isActive('heading', { level: 1 }) },
    { text: 'H2', label: 'Heading 2', run: (e) => e.chain().focus().toggleHeading({ level: 2 }).run(), active: (e) => e.isActive('heading', { level: 2 }) },
    { text: 'H3', label: 'Heading 3', run: (e) => e.chain().focus().toggleHeading({ level: 3 }).run(), active: (e) => e.isActive('heading', { level: 3 }) },
  ],
  [
    { icon: 'bold', label: `Bold (${mod}B)`, run: (e) => e.chain().focus().toggleBold().run(), active: (e) => e.isActive('bold') },
    { icon: 'italic', label: `Italic (${mod}I)`, run: (e) => e.chain().focus().toggleItalic().run(), active: (e) => e.isActive('italic') },
    { icon: 'strike', label: 'Strikethrough', run: (e) => e.chain().focus().toggleStrike().run(), active: (e) => e.isActive('strike') },
    { icon: 'code', label: 'Inline code', run: (e) => e.chain().focus().toggleCode().run(), active: (e) => e.isActive('code') },
  ],
  [
    { icon: 'list', label: 'Bulleted list', run: (e) => e.chain().focus().toggleBulletList().run(), active: (e) => e.isActive('bulletList') },
    { icon: 'olist', label: 'Numbered list', run: (e) => e.chain().focus().toggleOrderedList().run(), active: (e) => e.isActive('orderedList') },
    { icon: 'quote', label: 'Quote', run: (e) => e.chain().focus().toggleBlockquote().run(), active: (e) => e.isActive('blockquote') },
    { icon: 'codeblock', label: 'Code block', run: (e) => e.chain().focus().toggleCodeBlock().run(), active: (e) => e.isActive('codeBlock') },
    { icon: 'hr', label: 'Divider', run: (e) => e.chain().focus().setHorizontalRule().run() },
  ],
]

export default function EditorToolbar({ editor }: { editor: Editor | null }) {
  if (!editor) return null
  return (
    <div role="toolbar" aria-label="Formatting"
      className="flex items-center gap-1 overflow-x-auto px-2 py-1.5 scrollbar-none sm:justify-center">
      {GROUPS.map((group, gi) => (
        <div key={gi} className="flex shrink-0 items-center gap-0.5">
          {gi > 0 && <span className="mx-1 h-5 w-px bg-slate-200 dark:bg-white/10" aria-hidden="true" />}
          {group.map((tool) => {
            const active = tool.active?.(editor) ?? false
            return (
              <button key={tool.label} type="button" title={tool.label} aria-label={tool.label} aria-pressed={tool.active ? active : undefined}
                onMouseDown={(ev) => ev.preventDefault()} onClick={() => tool.run(editor)} disabled={tool.disabled?.(editor)}
                className={`flex h-9 min-w-9 shrink-0 items-center justify-center rounded-lg px-2 text-sm font-semibold transition disabled:opacity-30 ${active
                  ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5'}`}>
                {tool.icon ? <Icon name={tool.icon} /> : tool.text}
              </button>
            )
          })}
        </div>
      ))}
    </div>
  )
}

import { PresenceUser } from '../../services/yjs-provider'
import { Avatar, colorFor } from '../ui'

/** Avatar stack of people currently in the document (one per person, even with several tabs). */
export default function PresenceAvatars({ users, currentUserId }: { users: PresenceUser[]; currentUserId?: number }) {
  const unique = Array.from(new Map(users.map((u) => [u.id, u])).values())
  const others = unique.filter((u) => u.id !== currentUserId)
  if (others.length === 0) return null

  const shown = others.slice(0, 3)
  const extra = others.length - shown.length
  const names = others.map((u) => u.name).join(', ')

  return (
    <div className="flex items-center" title={`Also here: ${names}`} aria-label={`Also editing: ${names}`}>
      <div className="flex -space-x-2">
        {shown.map((u) => (
          <span key={u.id} className="relative animate-pop-in">
            <Avatar name={u.name} color={colorFor(u.name)} ring />
            <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#0b0d14]" />
          </span>
        ))}
        {extra > 0 && (
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-600 ring-2 ring-white dark:bg-white/10 dark:text-slate-300 dark:ring-[#0b0d14]">+{extra}</span>
        )}
      </div>
    </div>
  )
}

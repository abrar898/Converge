interface User {
  clientId: number
  id: number
  name: string
  color: string
}

interface PresenceAvatarsProps {
  users: User[]
  currentUserId?: number
}

export default function PresenceAvatars({ users, currentUserId }: PresenceAvatarsProps) {
  const otherUsers = users.filter((u) => u.id !== currentUserId)

  if (otherUsers.length === 0) {
    return (
      <div className="flex items-center gap-2 text-[#ADB5BD] text-sm">
        <div className="w-6 h-6 rounded-full bg-[#E9ECEF] flex items-center justify-center">
          <svg className="w-3 h-3 text-[#ADB5BD]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
        </div>
        <span className="hidden sm:inline">Only you</span>
      </div>
    )
  }

  const displayUsers = otherUsers.slice(0, 4)
  const remainingCount = otherUsers.length - 4

  return (
    <div className="flex items-center">
      <div className="flex -space-x-2">
        {displayUsers.map((user) => (
          <div
            key={user.clientId}
            className="relative group"
          >
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-medium ring-2 ring-white shadow-sm transition-transform hover:scale-110 hover:z-10"
              style={{ backgroundColor: user.color }}
            >
              {user.name.charAt(0).toUpperCase()}
            </div>
            {/* Tooltip */}
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-[#343A40] text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-20">
              {user.name}
              <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-[#343A40]" />
            </div>
            {/* Online indicator */}
            <div className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-[#20C997] rounded-full ring-2 ring-white" />
          </div>
        ))}
        {remainingCount > 0 && (
          <div className="w-8 h-8 rounded-full flex items-center justify-center bg-[#E9ECEF] text-[#495057] text-xs font-medium ring-2 ring-white">
            +{remainingCount}
          </div>
        )}
      </div>
      <span className="ml-3 text-sm text-[#6C757D] hidden sm:inline">
        {otherUsers.length} {otherUsers.length === 1 ? 'collaborator' : 'collaborators'} online
      </span>
    </div>
  )
}

interface ConnectionIndicatorProps {
  connected: boolean
  synced: boolean
}

export default function ConnectionIndicator({ connected, synced }: ConnectionIndicatorProps) {
  let status: string
  let dotClass: string
  let bgClass: string

  if (!connected) {
    status = 'Offline'
    dotClass = 'bg-red-500'
    bgClass = 'bg-red-50 text-red-700 border-red-200'
  } else if (!synced) {
    status = 'Syncing'
    dotClass = 'bg-amber-500 animate-pulse'
    bgClass = 'bg-amber-50 text-amber-700 border-amber-200'
  } else {
    status = 'Synced'
    dotClass = 'bg-[#20C997]'
    bgClass = 'bg-[#20C997]/10 text-[#199d76] border-[#20C997]/30'
  }

  return (
    <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border ${bgClass} transition-all duration-300`}>
      <div className={`w-2 h-2 rounded-full ${dotClass}`} />
      <span>{status}</span>
    </div>
  )
}

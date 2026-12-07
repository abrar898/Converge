import { Icon } from '../ui'

export default function ConnectionIndicator({ connected, synced }: { connected: boolean; synced: boolean }) {
  const state = !connected ? 'offline' : synced ? 'saved' : 'syncing'
  const label = { offline: 'Offline · saved on this device', syncing: 'Syncing…', saved: 'All changes saved' }[state]
  const short = { offline: 'Offline', syncing: 'Syncing', saved: 'Saved' }[state]

  return (
    <span role="status" aria-live="polite" title={label}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium ${{
        offline: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300',
        syncing: 'text-slate-500 dark:text-slate-400',
        saved: 'text-slate-500 dark:text-slate-400',
      }[state]}`}>
      {state === 'offline' && <Icon name="wifiOff" className="h-3.5 w-3.5" />}
      {state === 'syncing' && <span className="h-2 w-2 animate-pulse rounded-full bg-amber-400" />}
      {state === 'saved' && <Icon name="check" className="h-3.5 w-3.5 text-emerald-500" />}
      <span className="sm:hidden">{short}</span>
      <span className="hidden sm:inline">{label}</span>
    </span>
  )
}

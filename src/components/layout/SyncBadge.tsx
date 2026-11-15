import { Link } from 'react-router-dom'
import { Cloud, CloudOff } from 'lucide-react'
import { useSync } from '../../lib/sync'
import { cn } from '../ui/cn'

/** Small sync status in the sidebar. Hidden until sync is set up. */
export function SyncBadge() {
  const s = useSync()
  if (s.status === 'off' || !s.userId) return null
  const label =
    s.status === 'offline' ? 'Offline, saved here' : s.status === 'syncing' ? 'Syncing…' : 'Synced'
  return (
    <Link
      to="/settings#account"
      className={cn(
        'flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-colors hover:bg-surface',
        s.status === 'synced' || s.status === 'syncing' ? 'text-muted' : 'text-brand-700',
      )}
    >
      {s.status === 'offline' ? <CloudOff size={14} /> : <Cloud size={14} className={s.status === 'syncing' ? 'animate-pulse' : ''} />}
      {label}
    </Link>
  )
}

import { Link } from 'react-router-dom'
import { Timer } from 'lucide-react'
import { formatClock, remainingOf, useTimer } from '../../features/exams/store'
import { useNow } from '../../hooks/useNow'
import { cn } from '../ui/cn'

/** Small live timer shown in the navigation while a focus session runs. */
export function TimerPill({ className }: { className?: string }) {
  const [t] = useTimer()
  const now = useNow(t.status === 'running')
  if (t.status === 'idle') return null
  return (
    <Link
      to="/exams"
      className={cn(
        'flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-100',
        className,
      )}
    >
      <Timer size={16} className={t.status === 'running' ? 'text-brand-500' : 'text-muted'} />
      <span className="tabular-nums">{formatClock(remainingOf(t, now))}</span>
      <span className="font-medium text-muted">{t.mode === 'focus' ? 'focus' : 'break'}</span>
    </Link>
  )
}

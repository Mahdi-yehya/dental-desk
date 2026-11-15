import { AnimatePresence, motion } from 'motion/react'
import { useThreads } from '../../features/chat/unread'
import { useReportCount } from '../../features/admin/useReports'
import { cn } from '../ui/cn'

/** A dot on Chat in the menu when someone replied in your threads. */
export function UnreadDot({ className }: { className?: string }) {
  const { unread } = useThreads()
  return <Dot show={unread.length > 0} label={`${unread.length} with new replies`} className={className} />
}

/** A dot on Admin in the menu when something was reported or new feedback came in. */
export function ReportsDot({ className }: { className?: string }) {
  const n = useReportCount()
  return <Dot show={n > 0} label={`${n} waiting`} className={className} />
}

function Dot({ show, label, className }: { show: boolean; label: string; className?: string }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.span
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          exit={{ scale: 0 }}
          transition={{ type: 'spring', damping: 14, stiffness: 420 }}
          aria-label={label}
          className={cn('size-2 rounded-full bg-brand-500 ring-2 ring-paper', className)}
        />
      )}
    </AnimatePresence>
  )
}

import { AnimatePresence, motion } from 'motion/react'
import { useThreads } from '../../features/chat/unread'
import { cn } from '../ui/cn'

/** A dot on Chat in the menu when someone replied in your threads. */
export function UnreadDot({ className }: { className?: string }) {
  const { unread } = useThreads()
  return (
    <AnimatePresence>
      {unread.length > 0 && (
        <motion.span
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          exit={{ scale: 0 }}
          transition={{ type: 'spring', damping: 14, stiffness: 420 }}
          aria-label={`${unread.length} with new replies`}
          className={cn('size-2 rounded-full bg-brand-500 ring-2 ring-paper', className)}
        />
      )}
    </AnimatePresence>
  )
}

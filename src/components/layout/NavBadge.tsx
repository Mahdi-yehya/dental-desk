import { AnimatePresence, motion } from 'motion/react'
import { cn } from '../ui/cn'

/** A small count on a menu item, e.g. shares waiting for review. Pops in, hidden at zero. */
export function NavBadge({ count, className }: { count: number; className?: string }) {
  return (
    <AnimatePresence>
      {count > 0 && (
        <motion.span
          key={count}
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.4, opacity: 0 }}
          transition={{ type: 'spring', damping: 16, stiffness: 400 }}
          aria-label={`${count} waiting`}
          className={cn('flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-500 px-1.5 text-[11px] font-bold text-on-brand tabular-nums', className)}
        >
          {count > 99 ? '99+' : count}
        </motion.span>
      )}
    </AnimatePresence>
  )
}

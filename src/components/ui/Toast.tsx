import { useSyncExternalStore } from 'react'
import { AnimatePresence, motion, useIsPresent } from 'motion/react'
import { RotateCcw, X } from 'lucide-react'
import { dismissToast, getToast, subscribeToast, TOAST_MS, type Toast } from '../../lib/toast'
import { cn } from './cn'

export function ToastHost() {
  const toast = useSyncExternalStore(subscribeToast, getToast)
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-40 z-[60] flex justify-center px-4 lg:bottom-6">
      <AnimatePresence>
        {toast && <ToastBar key={toast.id} toast={toast} />}
      </AnimatePresence>
    </div>
  )
}

/** One bar. While it's leaving (a newer one replaced it) it can't be tapped, so Undo always means the latest change. */
function ToastBar({ toast }: { toast: Toast }) {
  const present = useIsPresent()
  return (
    <motion.div
      role="status"
      initial={{ opacity: 0, y: 20, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 12, scale: 0.98 }}
      transition={{ type: 'spring', damping: 26, stiffness: 340 }}
      aria-hidden={!present}
      className={cn(
        'relative flex max-w-md items-center gap-3 overflow-hidden rounded-2xl bg-ink py-2.5 pr-2 pl-4 text-sm text-paper shadow-lift',
        present ? 'pointer-events-auto' : 'pointer-events-none',
      )}
    >
      <span className="min-w-0 flex-1 truncate">{toast.message}</span>
      {toast.undo && (
        <button
          onClick={toast.undo}
          className="flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 font-bold text-brand-300 transition-colors hover:bg-paper/10 dark:text-brand-500"
        >
          <RotateCcw size={14} /> Undo
        </button>
      )}
      <button onClick={dismissToast} aria-label="Dismiss" className="flex size-8 cursor-pointer items-center justify-center rounded-xl opacity-60 hover:opacity-100">
        <X size={14} />
      </button>
      {/* time left to undo */}
      <motion.span
        className="absolute bottom-0 left-0 h-0.5 bg-brand-400"
        initial={{ width: '100%' }}
        animate={{ width: '0%' }}
        transition={{ duration: TOAST_MS / 1000, ease: 'linear' }}
      />
    </motion.div>
  )
}

import { motion } from 'motion/react'
import { Check, Trash2 } from 'lucide-react'
import { format } from 'date-fns'
import { IconButton } from '../../components/ui/Button'
import { cn } from '../../components/ui/cn'
import { daysUntil, fromKey } from '../../lib/dates'
import type { Todo } from './store'

export function TodoItem({ todo, onToggle, onDelete }: { todo: Todo; onToggle: () => void; onDelete?: () => void }) {
  const d = todo.due ? daysUntil(todo.due) : null
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 30 }}
      className="group flex items-center gap-3 py-2.5"
    >
      <button
        onClick={onToggle}
        aria-label={todo.done ? 'Mark as not done' : 'Mark as done'}
        className={cn(
          'flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-lg border-2 transition-all active:scale-90',
          todo.done ? 'border-brand-500 bg-brand-500 text-on-brand' : 'border-brand-200 hover:border-brand-400',
        )}
      >
        {todo.done && (
          <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', damping: 12 }}>
            <Check size={14} strokeWidth={3} />
          </motion.span>
        )}
      </button>
      <span className={cn('min-w-0 flex-1 text-sm transition-colors', todo.done && 'text-muted line-through decoration-brand-300')}>{todo.text}</span>
      {todo.due && !todo.done && (
        <span className={cn('shrink-0 text-xs font-semibold', d !== null && d < 0 ? 'text-brand-700' : 'text-muted')}>
          {d === 0 ? 'today' : d === 1 ? 'tomorrow' : d !== null && d < 0 ? 'overdue' : format(fromKey(todo.due), 'd MMM')}
        </span>
      )}
      {onDelete && (
        <IconButton label="Delete" className="size-7 opacity-100 sm:opacity-0 sm:group-hover:opacity-100" onClick={onDelete}>
          <Trash2 size={13} />
        </IconButton>
      )}
    </motion.li>
  )
}

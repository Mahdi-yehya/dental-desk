import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '../../components/ui/cn'

interface Props {
  to: string
  icon: ReactNode
  label: string
  value: string
  depth: number
  delay: number
  show: boolean
  className?: string
}

/** A small live card floating in front of the photo at its own depth. */
export function FloatingChip({ to, icon, label, value, depth, delay, show, className }: Props) {
  return (
    <motion.div
      className={cn('absolute preserve-3d', className)}
      style={{ z: depth }}
      initial={{ opacity: 0, scale: 0.85 }}
      animate={show ? { opacity: 1, scale: 1 } : {}}
      transition={{ delay, type: 'spring', damping: 18, stiffness: 160 }}
    >
      <Link
        to={to}
        className="group flex max-w-[165px] items-center gap-2.5 rounded-2xl border border-line bg-surface px-3 py-2.5 shadow-lift transition-all duration-300 hover:-translate-y-1 hover:border-brand-300 sm:max-w-[250px] sm:gap-3 sm:px-4 sm:py-3"
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-500 transition-colors group-hover:bg-brand-500 group-hover:text-on-brand sm:size-9">
          {icon}
        </span>
        <span className="min-w-0">
          <span className="block text-[10px] font-bold tracking-[0.12em] text-muted uppercase">{label}</span>
          <span className="block truncate text-xs font-semibold text-ink sm:text-sm">{value}</span>
        </span>
      </Link>
    </motion.div>
  )
}

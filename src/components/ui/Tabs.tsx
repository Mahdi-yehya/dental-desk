import { motion } from 'motion/react'
import { useId } from 'react'
import { cn } from './cn'

interface Props<T extends string> {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string }[]
  className?: string
}

export function Tabs<T extends string>({ value, onChange, options, className }: Props<T>) {
  const id = useId()
  return (
    <div role="tablist" className={cn('inline-flex rounded-2xl bg-brand-50 p-1', className)}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            // never submits a form it sits in (e.g. switching Question / Past exam while writing a post)
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={cn(
              'relative cursor-pointer rounded-xl px-4 py-2 text-sm font-semibold transition-colors',
              active ? 'text-ink' : 'text-muted hover:text-ink',
            )}
          >
            {active && (
              <motion.span
                layoutId={`tab-${id}`}
                className="absolute inset-0 rounded-xl bg-surface shadow-soft"
                transition={{ type: 'spring', damping: 30, stiffness: 400 }}
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

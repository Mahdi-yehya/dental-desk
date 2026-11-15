import { useRef, useState } from 'react'
import { motion } from 'motion/react'
import { cn } from '../../components/ui/cn'

/**
 * A one-time code typed into a row of boxes. One real input sits on top (invisible), so
 * typing, pasting and the phone's "code from Mail/Messages" suggestion all just work.
 */
export function CodeInput({
  length = 6,
  value,
  onChange,
  onComplete,
  disabled,
  invalid,
}: {
  length?: number
  value: string
  onChange: (v: string) => void
  onComplete: (v: string) => void
  disabled?: boolean
  invalid?: boolean
}) {
  const ref = useRef<HTMLInputElement>(null)
  const [focused, setFocused] = useState(false)

  const set = (raw: string) => {
    const v = raw.replace(/\D/g, '').slice(0, length)
    onChange(v)
    if (v.length === length) onComplete(v)
  }

  return (
    <motion.div
      animate={invalid ? { x: [0, -8, 8, -5, 5, 0] } : { x: 0 }}
      transition={{ duration: 0.35 }}
      className="relative mx-auto flex w-full max-w-xs justify-between gap-2"
      onClick={() => ref.current?.focus()}
    >
      {Array.from({ length }, (_, i) => {
        const active = focused && (i === value.length || (i === length - 1 && value.length === length))
        return (
          <div
            key={i}
            className={cn(
              'flex aspect-[4/5] flex-1 items-center justify-center rounded-xl border bg-paper/60 font-display text-2xl tabular-nums text-ink transition-all duration-200',
              active ? 'scale-105 border-brand-500 bg-surface shadow-sm' : value[i] ? 'border-brand-300' : 'border-line',
              invalid && 'border-brand-700',
            )}
          >
            {value[i] ? (
              <motion.span initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', damping: 16, stiffness: 400 }}>
                {value[i]}
              </motion.span>
            ) : active ? (
              <span className="h-6 w-0.5 animate-pulse rounded bg-brand-500" />
            ) : null}
          </div>
        )
      })}
      <input
        ref={ref}
        value={value}
        onChange={(e) => set(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={length}
        disabled={disabled}
        autoFocus
        aria-label={`${length}-digit code`}
        className="absolute inset-0 h-full w-full cursor-pointer bg-transparent text-base text-transparent caret-transparent opacity-0 outline-none"
      />
    </motion.div>
  )
}

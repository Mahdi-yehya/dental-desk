import type { HTMLAttributes } from 'react'
import { cn } from './cn'

interface Props extends HTMLAttributes<HTMLDivElement> {
  interactive?: boolean
}

export function Card({ interactive, className, ...rest }: Props) {
  return (
    <div
      className={cn(
        'rounded-3xl border border-line bg-surface p-5 shadow-soft sm:p-6',
        interactive && 'transition-all duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-lift',
        className,
      )}
      {...rest}
    />
  )
}

export function CardTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="text-xs font-bold tracking-[0.14em] text-muted uppercase">{children}</h2>
      {action}
    </div>
  )
}

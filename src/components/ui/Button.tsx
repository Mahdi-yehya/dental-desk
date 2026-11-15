import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { cn } from './cn'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'destructive'
type Size = 'sm' | 'md' | 'lg'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  icon?: ReactNode
}

const variants: Record<Variant, string> = {
  primary: 'bg-brand-500 text-on-brand hover:bg-brand-600 shadow-[0_6px_16px_-8px_rgb(28_26_23/0.45)]',
  secondary: 'bg-surface text-ink border border-line hover:border-brand-300 hover:text-brand-700',
  ghost: 'text-muted hover:text-ink hover:bg-brand-50',
  /** red outline: sign out, delete */
  danger: 'text-danger-700 border border-danger-200 bg-surface hover:bg-danger-50 hover:border-danger-600',
  /** solid red: the final "yes, delete" */
  destructive: 'bg-danger-600 text-white hover:brightness-110 shadow-[0_6px_16px_-8px_rgb(201_42_42/0.55)]',
}

const sizes: Record<Size, string> = {
  sm: 'h-8 px-3 text-sm gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-xl',
  lg: 'h-12 px-6 text-base gap-2 rounded-2xl',
}

export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { variant = 'primary', size = 'md', icon, className, children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      className={cn(
        'inline-flex items-center justify-center font-semibold whitespace-nowrap transition-all duration-200 active:scale-[0.97] disabled:opacity-40 disabled:pointer-events-none cursor-pointer',
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </button>
  )
})

export function IconButton({ label, className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex size-9 items-center justify-center rounded-xl text-muted transition-all hover:bg-brand-50 hover:text-brand-700 active:scale-90 cursor-pointer',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

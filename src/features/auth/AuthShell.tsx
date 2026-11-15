import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { site } from '../../data/site'
import { ToothIcon } from '../../components/ui/ToothIcon'
import { ThemeToggle } from '../../components/layout/ThemeToggle'
import { cn } from '../../components/ui/cn'

const swap = { type: 'spring', damping: 32, stiffness: 240 } as const

/**
 * Two-panel page for the sign-in screens. On desktop the rose brand panel and the form
 * trade places: brand on the left for "Sign in", on the right for "Create account".
 */
export function AuthShell({ children, brandSide = 'left' }: { children: ReactNode; brandSide?: 'left' | 'right' }) {
  const signup = brandSide === 'right'
  return (
    <div className={cn('flex min-h-dvh overflow-hidden bg-paper', signup && 'flex-row-reverse')}>
      {/* always in the top-right corner, whichever side the panels are on */}
      <ThemeToggle className="fixed top-6 right-5 z-30 sm:right-10" />
      <motion.aside
        layout
        transition={swap}
        className="relative hidden w-[42%] flex-col justify-between overflow-hidden bg-brand-500 p-10 text-on-brand lg:flex"
      >
        <Link to="/" className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-on-brand/15">
            <ToothIcon size={18} />
          </span>
          <span className="font-display text-xl">{site.appName}</span>
        </Link>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={signup ? 'join' : 'back'}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.3, delay: 0.1 }}
          >
            <ToothIcon size={72} className="mb-8 text-on-brand/90" />
            <p className="font-display text-5xl leading-[1.05] tracking-tight">{signup ? 'Your year, in one place.' : 'Dentistry, organized.'}</p>
            <p className="mt-4 max-w-sm text-on-brand/80">
              {signup ? 'Grades from your marks, flashcards that remember for you, and every exam in one place.' : site.tagline}
            </p>
          </motion.div>
        </AnimatePresence>
        <Link to="/privacy" className="text-xs text-on-brand/80 underline-offset-2 hover:underline">Your grades and notes stay private to your account.</Link>
      </motion.aside>

      <motion.main layout transition={swap} className="flex flex-1 flex-col px-5 py-6 sm:px-10">
        <header className="flex h-10 items-center lg:hidden">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-brand-500 text-on-brand">
              <ToothIcon size={18} />
            </span>
            <span className="font-display text-xl whitespace-nowrap">{site.appName}</span>
          </Link>
        </header>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">{children}</div>
      </motion.main>
    </div>
  )
}

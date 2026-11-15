import { NavLink, useLocation } from 'react-router-dom'
import { motion } from 'motion/react'
import { nav } from '../../data/site'
import { NavGlyph } from '../ui/NavGlyph'
import { Brand } from './Brand'
import { TimerPill } from './TimerPill'
import { ThemeToggle } from './ThemeToggle'
import { cn } from '../ui/cn'
import { ReportsDot, UnreadDot } from './UnreadDot'
import { useAdmin } from '../../features/chat/admin'

export function MobileTopBar() {
  const { admin } = useAdmin()
  const extras = nav.filter((n) => !n.mobile && (!n.adminOnly || admin))
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-paper/95 px-4 py-3 lg:hidden">
      <Brand />
      <div className="flex items-center gap-1">
        <TimerPill className="px-2.5 py-1.5" />
        {extras.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            aria-label={item.label}
            className={({ isActive }) =>
              cn('relative flex size-9 items-center justify-center rounded-xl transition-colors', isActive ? 'bg-surface text-brand-600 shadow-soft' : 'text-muted')
            }
          >
            <NavGlyph icon={item.icon} size={18} />
            {item.adminOnly && <ReportsDot className="absolute top-1 right-1" />}
          </NavLink>
        ))}
        <ThemeToggle className="ml-1 size-9 shadow-none" />
      </div>
    </header>
  )
}

/** Conversations (a question thread, a live room) take the whole screen, like a messaging app. */
export const isConversation = (path: string) => path.startsWith('/chat/post/') || /^\/chat\/[^/]+\/live$/.test(path)

export function BottomNav() {
  const { pathname } = useLocation()
  const items = nav.filter((n) => n.mobile && !n.featured)
  if (isConversation(pathname)) return null
  const featured = nav.find((n) => n.featured)
  // the featured item (Grades) sits in the middle of the bar
  const ordered = featured ? [...items.slice(0, Math.ceil(items.length / 2)), featured, ...items.slice(Math.ceil(items.length / 2))] : items

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
      <div className="mx-auto flex max-w-md items-end justify-around px-2">
        {ordered.map((item) =>
          item.featured ? (
            <NavLink key={item.to} to={item.to} className="relative flex flex-1 flex-col items-center pb-2" aria-label={item.label}>
              {({ isActive }) => (
                <>
                  <motion.span
                    whileTap={{ scale: 0.9 }}
                    animate={{ y: isActive ? -3 : 0 }}
                    transition={{ type: 'spring', damping: 18, stiffness: 300 }}
                    className={cn(
                      'relative -mt-7 flex size-[3.75rem] items-center justify-center overflow-hidden rounded-full text-on-brand shadow-lift ring-[5px] ring-paper transition-colors',
                      isActive ? 'bg-brand-600' : 'bg-brand-500',
                    )}
                  >
                    <NavGlyph icon={item.icon} size={26} />
                    {/* a single sweep of light when the app opens, so the eye lands on Grades first */}
                    <motion.span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-0 w-1/3 -skew-x-12 bg-white/35 dark:bg-white/80"
                      initial={{ x: '-150%' }}
                      animate={{ x: '400%' }}
                      transition={{ delay: 1.4, duration: 0.9, ease: [0.65, 0, 0.35, 1] }}
                    />
                  </motion.span>
                  <span className={cn('mt-1 text-[11px] font-bold', isActive ? 'text-brand-700' : 'text-brand-600')}>{item.label}</span>
                </>
              )}
            </NavLink>
          ) : (
            <NavLink key={item.to} to={item.to} className="relative flex flex-1 flex-col items-center gap-1 py-2.5">
              {({ isActive }) => (
                <>
                  {isActive && <motion.span layoutId="bottom-active" className="absolute top-0 h-0.5 w-8 rounded-full bg-brand-500" />}
                  <span className={cn('relative transition-all duration-200', isActive ? '-translate-y-0.5 text-brand-600' : 'text-muted')}>
                    <NavGlyph icon={item.icon} size={20} />
                    {item.to === '/chat' && <UnreadDot className="absolute -top-0.5 -right-1" />}
                  </span>
                  <span className={cn('text-[10px] font-semibold', isActive ? 'text-brand-700' : 'text-muted')}>{item.label.split(' ')[0]}</span>
                </>
              )}
            </NavLink>
          ),
        )}
      </div>
    </nav>
  )
}

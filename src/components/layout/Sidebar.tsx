import { NavLink } from 'react-router-dom'
import { motion } from 'motion/react'
import { nav } from '../../data/site'
import { NavGlyph } from '../ui/NavGlyph'
import { Brand } from './Brand'
import { TimerPill } from './TimerPill'
import { SyncBadge } from './SyncBadge'
import { cn } from '../ui/cn'
import { ReportsDot, UnreadDot } from './UnreadDot'
import { useAdmin } from '../../features/chat/admin'

export function Sidebar() {
  const { admin } = useAdmin()
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-paper px-5 py-7 lg:flex">
      <Brand />
      <nav className="mt-10 flex flex-col gap-1">
        {nav.filter((n) => !n.adminOnly || admin).map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              cn(
                'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors',
                isActive ? 'text-brand-700' : 'text-muted hover:text-ink',
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="sidebar-active"
                    className="absolute inset-0 rounded-xl bg-surface shadow-soft"
                    transition={{ type: 'spring', damping: 30, stiffness: 380 }}
                  />
                )}
                <span className="relative transition-transform duration-200 group-hover:translate-x-0.5">
                  <NavGlyph icon={item.icon} size={18} />
                </span>
                <span className="relative">{item.label}</span>
                {item.to === '/chat' && <UnreadDot className="relative ml-auto" />}
                {item.adminOnly && <ReportsDot className="relative ml-auto" />}
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto space-y-2">
        <TimerPill />
        <SyncBadge />
      </div>
    </aside>
  )
}

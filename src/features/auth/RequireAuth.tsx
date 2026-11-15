import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { motion } from 'motion/react'
import { ToothIcon } from '../../components/ui/ToothIcon'
import { useSync } from '../../lib/sync'

/** Every app page sits behind this: no account, no entry. */
export function RequireAuth() {
  const s = useSync()
  const { pathname, search, hash } = useLocation()
  if (s.status === 'off') return <Outlet /> // accounts not configured (local development)
  if (s.status === 'loading') return <Splash />
  // keep #error=… from email links so the sign-in page can explain it
  if (!s.userId) return <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}${hash.includes('error=') ? hash : ''}`} replace />
  if (!s.ready) return <Splash label="Loading your desk…" />
  return <Outlet />
}

function Splash({ label }: { label?: string }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-paper">
      <motion.span
        className="flex size-12 items-center justify-center rounded-2xl bg-brand-500 text-on-brand"
        animate={{ scale: [1, 1.08, 1] }}
        transition={{ duration: 1.2, repeat: 2 }}
      >
        <ToothIcon size={22} />
      </motion.span>
      {label && <p className="text-sm text-muted">{label}</p>}
    </div>
  )
}

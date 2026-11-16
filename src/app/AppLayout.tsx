import { Outlet, useLocation } from 'react-router-dom'
import { motion } from 'motion/react'
import { useEffect } from 'react'
import { Sidebar } from '../components/layout/Sidebar'
import { BottomNav, MobileTopBar } from '../components/layout/MobileNav'
import { TimerWatcher } from '../components/layout/TimerWatcher'
import { QuickAdd } from '../components/layout/QuickAdd'
import { InstallNudge } from '../components/layout/InstallNudge'
import { ThemeToggle } from '../components/layout/ThemeToggle'
import { GradesAssistant } from '../features/grades/assistant/GradesAssistant'
import { closeAssistant, useAssistantOpen } from '../lib/ui'

export function AppLayout() {
  const { pathname } = useLocation()
  const assistantOpen = useAssistantOpen()
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [pathname])

  return (
    <div className="relative min-h-dvh">
      <TimerWatcher />
      <Sidebar />
      <ThemeToggle className="absolute top-4 right-6 z-20 hidden lg:flex" />
      <MobileTopBar />
      <main className="px-4 pt-6 pb-44 sm:px-8 sm:pt-10 lg:ml-64 lg:px-12 lg:pt-14 lg:pb-16">
        <motion.div
          key={pathname}
          className="mx-auto max-w-6xl"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        >
          <Outlet />
        </motion.div>
      </main>
      <BottomNav />
      <QuickAdd />
      <InstallNudge />
      <GradesAssistant open={assistantOpen} onClose={closeAssistant} />
    </div>
  )
}

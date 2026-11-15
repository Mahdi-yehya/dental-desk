import { AnimatePresence, motion } from 'motion/react'
import { Moon, Sun } from 'lucide-react'
import { useIsDark, useThemeSetting } from '../../hooks/useTheme'
import { cn } from '../ui/cn'
import { venom } from '../../lib/venom'

/** Sun/moon switch, always at the top right. Follows the phone’s setting until tapped; tapping it floods the screen with the new theme. */
export function ThemeToggle({ className }: { className?: string }) {
  const dark = useIsDark()
  const [, setTheme] = useThemeSetting()
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode'
  return (
    <button
      onClick={(e) => {
        // the goo bursts out of the button itself
        const r = e.currentTarget.getBoundingClientRect()
        venom(r.left + r.width / 2, r.top + r.height / 2, !dark, () => setTheme(dark ? 'light' : 'dark'))
      }}
      aria-label={label}
      title={label}
      className={cn(
        'flex size-10 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-line bg-surface text-ink shadow-soft transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:text-brand-600 active:scale-90',
        className,
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={dark ? 'moon' : 'sun'}
          initial={{ y: 14, rotate: -60, opacity: 0 }}
          animate={{ y: 0, rotate: 0, opacity: 1 }}
          exit={{ y: -14, rotate: 60, opacity: 0 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="flex"
        >
          {dark ? <Moon size={18} /> : <Sun size={18} />}
        </motion.span>
      </AnimatePresence>
    </button>
  )
}

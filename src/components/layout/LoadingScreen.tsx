import { useEffect } from 'react'
import { motion } from 'motion/react'
import { TOOTH_PATH } from '../ui/ToothIcon'
import { site } from '../../data/site'

/** Tooth outline draws itself, the app name writes in, "Made by Mahdi Yehya" slides up, then the screen lifts away. ~2.4s total. */
export function LoadingScreen({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    // long enough to read the name; the whole screen stays under 2.5s
    const t = setTimeout(onDone, 2250)
    return () => clearTimeout(t)
  }, [onDone])

  const letters = site.appName.split('')

  return (
    <motion.div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-paper"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, y: -24, transition: { duration: 0.4, ease: [0.65, 0, 0.35, 1] } }}
      aria-label="Loading"
    >
      <svg width="64" height="77" viewBox="0 0 100 120" aria-hidden="true">
        <motion.path
          d={TOOTH_PATH}
          fill="none"
          stroke="var(--color-brand-500)"
          strokeWidth={4}
          strokeLinejoin="round"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.1, ease: [0.65, 0, 0.35, 1] }}
        />
        <motion.path
          d={TOOTH_PATH}
          fill="var(--color-brand-500)"
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.18 }}
          transition={{ delay: 1, duration: 0.4 }}
        />
      </svg>
      <div className="mt-6 flex font-display text-5xl tracking-tight text-ink" aria-hidden="true">
        {letters.map((l, i) => (
          <motion.span
            key={i}
            initial={{ opacity: 0, y: 14, filter: 'blur(4px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ delay: 0.45 + i * 0.08, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            {l === ' ' ? '\u00A0' : l}
          </motion.span>
        ))}
      </div>
      <motion.div
        className="mt-5 h-px w-24 origin-left bg-brand-300"
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ delay: 0.9, duration: 0.8, ease: [0.65, 0, 0.35, 1] }}
      />
      {/* the maker's name: the line above draws, then the name rises out from under it */}
      <div className="mt-5 overflow-hidden text-center" aria-label={`Made by ${site.author}`}>
        <motion.p
          className="text-[11px] font-bold tracking-[0.3em] text-muted uppercase"
          initial={{ y: '110%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 1.15, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          Made by
        </motion.p>
      </div>
      <div className="overflow-hidden pb-1 text-center" aria-hidden="true">
        <motion.p
          className="font-display text-3xl tracking-tight text-ink"
          initial={{ y: '110%' }}
          animate={{ y: 0 }}
          transition={{ delay: 1.3, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        >
          {site.author}
        </motion.p>
      </div>
    </motion.div>
  )
}

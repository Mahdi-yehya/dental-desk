import { useEffect } from 'react'
import { motion } from 'motion/react'
import { TOOTH_PATH } from '../ui/ToothIcon'
import { site } from '../../data/site'

/** Tooth outline draws itself, the app name writes in, then the screen lifts away. ~2.2s total. */
export function LoadingScreen({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 1900)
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
    </motion.div>
  )
}

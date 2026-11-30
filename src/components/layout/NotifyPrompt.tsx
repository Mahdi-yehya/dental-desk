import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Bell, Check, Share, SquarePlus, Smartphone } from 'lucide-react'
import { notifyText as t } from '../../data/notify'
import { pushState, turnOnReminders, type PushState } from '../../lib/notifications'
import { showToast } from '../../lib/toast'
import { useSync } from '../../lib/sync'
import { supabase } from '../../lib/supabase'

// a local preview without a database has no sign-in: show the pop-up anyway so it can be checked
const preview = import.meta.env.DEV && !supabase

// per device: how many times it was shown and when, so it asks at most 3 times, 4 days apart
const KEY = 'dental-desk:notify-prompt'
const GAP = 4 * 86_400_000
const MAX = 3

function seen(): { n: number; last: number } {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '') as { n: number; last: number }
  } catch {
    return { n: 0, last: 0 }
  }
}
function remember() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ n: seen().n + 1, last: Date.now() }))
  } catch {
    /* private mode */
  }
}

/**
 * On Today, for signed-in students without notifications: a pop-up asking to turn them on
 * (or, on iPhone in Safari, how to add the app to the home screen first). Waits for any other
 * pop-up, like the quiz one, to close.
 */
export function NotifyPrompt() {
  const { pathname } = useLocation()
  const { userId } = useSync()
  const [state, setState] = useState<PushState>()
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if ((!userId && !preview) || pathname !== '/today') return
    const s = seen()
    if (s.n >= MAX || Date.now() - s.last < GAP) return
    let live = true
    let timer: ReturnType<typeof setInterval> | undefined
    pushState().then((p) => {
      if (!live || (p !== 'off' && p !== 'needs-install')) return
      setState(p)
      // after Today has drawn, and once no other pop-up is open
      const start = Date.now()
      timer = setInterval(() => {
        if (Date.now() - start < 2500 || document.querySelector('[role="dialog"]')) return
        clearInterval(timer)
        if (live) {
          setShow(true)
          remember()
        }
      }, 500)
    })
    return () => {
      live = false
      if (timer) clearInterval(timer)
    }
  }, [userId, pathname])

  const on = async () => {
    setBusy(true)
    const err = await turnOnReminders()
    setBusy(false)
    setShow(false)
    showToast(err ?? t.done)
  }

  const ios = state === 'needs-install'
  return (
    <AnimatePresence>
      {show && state && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center bg-scrim p-4 sm:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShow(false)}>
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={ios ? t.iosTitle : t.title}
            onClick={(e) => e.stopPropagation()}
            initial={{ y: 40, scale: 0.96, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 30, opacity: 0 }}
            transition={{ type: 'spring', damping: 24, stiffness: 300 }}
            className="w-full max-w-sm rounded-3xl border border-line bg-surface p-6 shadow-lift"
          >
            <motion.div
              initial={{ rotate: 0 }}
              animate={{ rotate: [0, -14, 12, -8, 6, 0] }}
              transition={{ delay: 0.35, duration: 0.8 }}
              className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-brand-500 text-on-brand"
            >
              {ios ? <Smartphone size={28} /> : <Bell size={28} />}
            </motion.div>
            <h2 className="mt-5 text-center font-display text-3xl leading-tight">{ios ? t.iosTitle : t.title}</h2>
            <p className="mt-2 text-center text-sm text-muted">{ios ? t.iosHint : t.hint}</p>

            <ul className="mt-5 space-y-2.5">
              {(ios ? t.iosSteps : t.perks).map((line, i) => (
                <motion.li key={line} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.07 }} className="flex items-start gap-3 text-sm">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                    {ios ? i === 0 ? <Share size={14} /> : i === 1 ? <SquarePlus size={14} /> : <Bell size={14} /> : <Check size={14} />}
                  </span>
                  <span className="pt-1">{line}</span>
                </motion.li>
              ))}
            </ul>

            {ios ? (
              <button onClick={() => setShow(false)} className="mt-6 flex h-12 w-full cursor-pointer items-center justify-center rounded-2xl bg-brand-500 text-sm font-bold text-on-brand transition-transform active:scale-[0.98]">
                {t.iosOk}
              </button>
            ) : (
              <>
                <button
                  onClick={on}
                  disabled={busy}
                  className="mt-6 flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-brand-500 text-sm font-bold text-on-brand transition-transform active:scale-[0.98] disabled:opacity-60"
                >
                  <Bell size={17} /> {t.turnOn}
                </button>
                <button onClick={() => setShow(false)} className="mt-2 h-10 w-full cursor-pointer text-sm font-semibold text-muted hover:text-ink">
                  {t.later}
                </button>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

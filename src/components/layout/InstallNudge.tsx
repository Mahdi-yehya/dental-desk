import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Download, Share, X } from 'lucide-react'
import { Button } from '../ui/Button'
import { installNudgeText as t } from '../../data/grades'
import { isInstalled, isIOS, promptInstall, useInstallPrompt } from '../../lib/install'
import { useSemesters } from '../../features/grades/store'
import { hasAnyMark } from '../../features/grades/FirstMarkCard'

// per device, not synced: installing is about this phone
const SEEN = 'dental-desk:install-nudge-seen'
const seen = () => {
  try {
    return localStorage.getItem(SEEN) === '1'
  } catch {
    return true
  }
}

/**
 * Once a student has added a mark, ask once on a phone to put the app on the home screen.
 * Students who install it come back far more often than ones who used a browser tab.
 */
export function InstallNudge() {
  const [semesters] = useSemesters()
  const prompt = useInstallPrompt()
  const { pathname } = useLocation()
  const [show, setShow] = useState(false)
  const wanted = hasAnyMark(semesters) && !seen() && !isInstalled() && !pathname.startsWith('/chat/post/') && !pathname.startsWith('/quiz/')

  // wait until the mark sheet (or any other sheet) has closed
  useEffect(() => {
    if (!wanted || show) return
    const phone = window.matchMedia('(max-width: 1023px)').matches
    if (!phone) return
    const id = setInterval(() => {
      if (!document.querySelector('[role="dialog"]')) setShow(true)
    }, 1200)
    return () => clearInterval(id)
  }, [wanted, show])

  const close = () => {
    setShow(false)
    try {
      localStorage.setItem(SEEN, '1')
    } catch {
      /* private mode: it just shows again next time */
    }
  }

  return (
    <AnimatePresence>
      {show && (
        <motion.aside
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ type: 'spring', damping: 24, stiffness: 300 }}
          className="fixed inset-x-4 bottom-44 z-40 rounded-3xl border border-line bg-surface p-4 shadow-lift lg:hidden"
          aria-label={t.title}
        >
          <button onClick={close} aria-label={t.later} className="absolute top-3 right-3 flex size-8 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-brand-50 hover:text-ink">
            <X size={16} />
          </button>
          <p className="pr-8 text-sm font-semibold">{t.title}</p>
          <p className="mt-1 text-xs text-muted">{t.hint}</p>
          {prompt ? (
            <Button
              size="sm"
              className="mt-3"
              icon={<Download size={14} />}
              onClick={async () => {
                await promptInstall()
                close()
              }}
            >
              {t.install}
            </Button>
          ) : (
            <p className="mt-3 flex items-center gap-2 text-xs font-semibold">
              {isIOS() && (
                <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                  <Share size={14} />
                </span>
              )}
              {isIOS() ? t.ios : t.other}
            </p>
          )}
        </motion.aside>
      )}
    </AnimatePresence>
  )
}

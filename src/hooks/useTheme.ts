import { useEffect, useState } from 'react'
import { usePersistentState } from './usePersistentState'

export type Theme = 'system' | 'light' | 'dark'

export const useThemeSetting = () => usePersistentState<Theme>('theme', 'system')

const prefersDark = () => {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  } catch {
    return false
  }
}

/** Puts the "dark" class on <html> from the student's setting (or the phone's, on "system") and keeps it in sync. */
export function useApplyTheme() {
  const [theme] = useThemeSetting()
  useEffect(() => {
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && prefersDark())
      document.documentElement.classList.toggle('dark', dark)
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#141311' : '#f7f3ec')
    }
    apply()
    if (theme !== 'system') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
}

/** Whether the site is showing dark right now (their choice, or the phone's when they haven't picked). */
export function useIsDark() {
  const [theme] = useThemeSetting()
  const [systemDark, setSystemDark] = useState(prefersDark)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const on = () => setSystemDark(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return theme === 'dark' || (theme === 'system' && systemDark)
}

import { usePersistentState } from '../../hooks/usePersistentState'
import { getValue, setValue } from '../../lib/storage'
import { todayKey } from '../../lib/dates'
import { uid } from '../../lib/id'
import { DEFAULT_FOCUS, type FocusSettings } from '../settings/store'

export interface Exam {
  id: string
  title: string
  subject: string
  date: string
}

export interface StudySession {
  id: string
  subject: string
  minutes: number
  date: string
}

export type TimerMode = 'focus' | 'break'

export interface TimerState {
  mode: TimerMode
  status: 'idle' | 'running' | 'paused'
  endsAt: number | null
  remainingMs: number
  durationMs: number
  subject: string
}

export const useExams = () => usePersistentState<Exam[]>('exams', [])
export const useSessions = () => usePersistentState<StudySession[]>('sessions', [])

const TIMER_KEY = 'timer'
const minutes = (m: number) => m * 60_000
const settings = () => getValue<FocusSettings>('focusSettings', DEFAULT_FOCUS)
const idleTimer = (mode: TimerMode, subject: string): TimerState => {
  const ms = minutes(mode === 'focus' ? settings().focus : settings().brk)
  return { mode, status: 'idle', endsAt: null, remainingMs: ms, durationMs: ms, subject }
}

export const defaultTimer = (): TimerState => idleTimer('focus', '')
export const useTimer = () => usePersistentState<TimerState>(TIMER_KEY, defaultTimer())

const getTimer = () => getValue<TimerState>(TIMER_KEY, defaultTimer())
const setTimer = (t: TimerState) => setValue(TIMER_KEY, t)

export function remainingOf(t: TimerState, now = Date.now()) {
  return t.status === 'running' && t.endsAt ? Math.max(0, t.endsAt - now) : t.remainingMs
}

function logSession(subject: string, ms: number) {
  const mins = Math.round(ms / 60_000)
  if (mins < 1) return
  const sessions = getValue<StudySession[]>('sessions', [])
  setValue('sessions', [...sessions, { id: uid(), subject: subject || 'General', minutes: mins, date: todayKey() }])
}

export const timer = {
  start() {
    const t = getTimer()
    if (t.status === 'running') return
    setTimer({ ...t, status: 'running', endsAt: Date.now() + t.remainingMs })
  },
  pause() {
    const t = getTimer()
    if (t.status !== 'running') return
    setTimer({ ...t, status: 'paused', remainingMs: remainingOf(t), endsAt: null })
  },
  /** Stops the timer, saving any focus minutes already studied. */
  stop() {
    const t = getTimer()
    if (t.mode === 'focus') logSession(t.subject, t.durationMs - remainingOf(t))
    setTimer(idleTimer(t.mode, t.subject))
  },
  setMode(mode: TimerMode) {
    const t = getTimer()
    if (t.status !== 'idle') return
    setTimer(idleTimer(mode, t.subject))
  },
  setSubject(subject: string) {
    setTimer({ ...getTimer(), subject })
  },
  /** Re-reads durations after settings change. */
  refresh() {
    const t = getTimer()
    if (t.status === 'idle') setTimer(idleTimer(t.mode, t.subject))
  },
  /** Called by the watcher when a running timer reaches zero. Returns true if it completed. */
  tick(now = Date.now()) {
    const t = getTimer()
    if (t.status !== 'running' || !t.endsAt || now < t.endsAt) return false
    if (t.mode === 'focus') logSession(t.subject, t.durationMs)
    setTimer(idleTimer(t.mode === 'focus' ? 'break' : 'focus', t.subject))
    return true
  },
}

export function formatClock(ms: number) {
  const total = Math.ceil(ms / 1000)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

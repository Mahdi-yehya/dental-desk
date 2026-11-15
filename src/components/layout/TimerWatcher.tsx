import { useEffect } from 'react'
import { formatClock, remainingOf, timer, useTimer } from '../../features/exams/store'
import { site } from '../../data/site'

function chime() {
  try {
    const ctx = new AudioContext()
    ;[660, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.frequency.value = freq
      osc.type = 'sine'
      const t = ctx.currentTime + i * 0.22
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(0.2, t + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.55)
    })
  } catch {
    // audio not available
  }
}

/** Finishes focus sessions on any page and shows the countdown in the tab title. */
export function TimerWatcher() {
  const [t] = useTimer()
  useEffect(() => {
    if (t.status !== 'running') {
      document.title = site.appName
      return
    }
    const id = setInterval(() => {
      if (timer.tick()) chime()
      else document.title = `${formatClock(remainingOf(t))} · ${t.mode === 'focus' ? 'Focus' : 'Break'}`
    }, 500)
    return () => clearInterval(id)
  }, [t])
  return null
}

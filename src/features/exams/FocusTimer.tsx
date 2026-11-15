import { Pause, Play, Square } from 'lucide-react'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { ProgressRing } from '../../components/ui/ProgressRing'
import { Select } from '../../components/ui/Field'
import { Tabs } from '../../components/ui/Tabs'
import { useNow } from '../../hooks/useNow'
import { useSubjects } from '../settings/store'
import { formatClock, remainingOf, timer, useTimer, type TimerMode } from './store'

export function FocusTimer() {
  const [t] = useTimer()
  const [subjects] = useSubjects()
  const now = useNow(t.status === 'running')
  const remaining = remainingOf(t, now)
  const progress = t.durationMs ? 1 - remaining / t.durationMs : 0

  return (
    <Card className="flex flex-col items-center text-center">
      <Tabs<TimerMode>
        value={t.mode}
        onChange={(m) => timer.setMode(m)}
        options={[
          { value: 'focus', label: 'Focus' },
          { value: 'break', label: 'Break' },
        ]}
        className={t.status !== 'idle' ? 'pointer-events-none opacity-60' : ''}
      />
      <div className="my-7">
        <ProgressRing value={progress} size={220} stroke={10}>
          <span className="font-display text-6xl tabular-nums">{formatClock(remaining)}</span>
          <span className="mt-1 text-xs font-semibold text-muted">
            {t.status === 'running' ? (t.mode === 'focus' ? 'focusing' : 'resting') : t.status === 'paused' ? 'paused' : 'ready'}
          </span>
        </ProgressRing>
      </div>
      {t.mode === 'focus' && (
        <Select
          value={t.subject}
          onChange={(e) => timer.setSubject(e.target.value)}
          className="mb-5 max-w-60 text-center"
          aria-label="Subject"
        >
          <option value="">General study</option>
          {subjects.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
      )}
      <div className="flex gap-2">
        {t.status === 'running' ? (
          <Button size="lg" variant="secondary" icon={<Pause size={18} />} onClick={timer.pause}>
            Pause
          </Button>
        ) : (
          <Button size="lg" icon={<Play size={18} />} onClick={timer.start}>
            {t.status === 'paused' ? 'Resume' : 'Start'}
          </Button>
        )}
        {t.status !== 'idle' && (
          <Button size="lg" variant="ghost" icon={<Square size={16} />} onClick={timer.stop}>
            {t.mode === 'focus' ? 'Stop & save' : 'Skip'}
          </Button>
        )}
      </div>
    </Card>
  )
}

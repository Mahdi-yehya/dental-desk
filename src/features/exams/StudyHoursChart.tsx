import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { Card, CardTitle } from '../../components/ui/Card'
import { currentWeek, formatDuration, toKey, todayKey, WEEKDAYS } from '../../lib/dates'
import { useSessions } from './store'

export function StudyHoursChart() {
  const [sessions] = useSessions()
  const [hover, setHover] = useState<number | null>(null)

  const { days, total, bySubject, max } = useMemo(() => {
    const week = currentWeek().map(toKey)
    const inWeek = sessions.filter((s) => week.includes(s.date))
    const days = week.map((k) => ({ key: k, minutes: inWeek.filter((s) => s.date === k).reduce((a, s) => a + s.minutes, 0) }))
    const subj = new Map<string, number>()
    inWeek.forEach((s) => subj.set(s.subject, (subj.get(s.subject) ?? 0) + s.minutes))
    const bySubject = [...subj.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4)
    const total = days.reduce((a, d) => a + d.minutes, 0)
    return { days, total, bySubject, max: Math.max(60, ...days.map((d) => d.minutes)) }
  }, [sessions])

  const today = todayKey()
  const H = 140

  return (
    <Card>
      <CardTitle action={<span className="font-display text-2xl">{formatDuration(total)}</span>}>This week</CardTitle>
      <svg viewBox={`0 0 280 ${H + 24}`} className="w-full" role="img" aria-label={`Study time this week: ${formatDuration(total)}`}>
        {days.map((d, i) => {
          const h = (d.minutes / max) * H
          const x = i * 40 + 8
          const isToday = d.key === today
          return (
            <g key={d.key} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)} className="cursor-default">
              <rect x={x - 4} y={0} width={32} height={H + 24} fill="transparent" />
              <rect x={x} y={0} width={24} height={H} rx={8} className="fill-brand-50" />
              <motion.rect
                x={x}
                width={24}
                rx={8}
                initial={{ height: 0, y: H }}
                animate={{ height: h, y: H - h }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: i * 0.04 }}
                className={isToday || hover === i ? 'fill-brand-500' : 'fill-brand-300'}
              />
              <text x={x + 12} y={H + 18} textAnchor="middle" className={`text-[10px] font-semibold ${isToday ? 'fill-brand-600' : 'fill-muted'}`}>
                {WEEKDAYS[i][0]}
              </text>
              {hover === i && (
                <text x={x + 12} y={Math.max(12, H - h - 6)} textAnchor="middle" className="fill-ink text-[10px] font-bold">
                  {formatDuration(d.minutes)}
                </text>
              )}
            </g>
          )
        })}
      </svg>
      {bySubject.length > 0 && (
        <ul className="mt-5 space-y-2.5">
          {bySubject.map(([subject, m]) => (
            <li key={subject} className="text-sm">
              <div className="mb-1 flex justify-between">
                <span className="font-medium">{subject}</span>
                <span className="text-muted tabular-nums">{formatDuration(m)}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-brand-50">
                <motion.div className="h-full rounded-full bg-brand-400" initial={{ width: 0 }} animate={{ width: `${(m / total) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

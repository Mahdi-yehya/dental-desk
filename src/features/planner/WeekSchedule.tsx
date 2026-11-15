import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { MapPin, Plus } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { cn } from '../../components/ui/cn'
import { weekdayIndex, WEEKDAYS } from '../../lib/dates'
import { uid } from '../../lib/id'
import { blockStyle, toMinutes, useBlocks, type ScheduleBlock } from './store'
import { BlockForm } from './BlockForm'
import { undoable } from '../../lib/toast'

const HOUR = 48
const pad = (n: number) => String(n).padStart(2, '0')

type Draft = Omit<ScheduleBlock, 'id'> & { id?: string }

export function WeekSchedule() {
  const [blocks, setBlocks] = useBlocks()
  const [draft, setDraft] = useState<Draft | null>(null)
  const today = weekdayIndex(new Date())
  const [mobileDay, setMobileDay] = useState(today)

  const [startH, endH] = useMemo(() => {
    const starts = blocks.map((b) => Math.floor(toMinutes(b.start) / 60))
    const ends = blocks.map((b) => Math.ceil(toMinutes(b.end) / 60))
    return [Math.min(8, ...starts), Math.max(18, ...ends)]
  }, [blocks])
  const hours = Array.from({ length: endH - startH }, (_, i) => startH + i)

  const newAt = (day: number, hour = 9): Draft => ({ title: '', day, start: `${pad(hour)}:00`, end: `${pad(hour + 1)}:00`, kind: 'lecture' })

  const save = (b: Omit<ScheduleBlock, 'id'>) => {
    if (draft?.id) setBlocks((all) => all.map((x) => (x.id === draft.id ? { ...b, id: draft.id! } : x)))
    else setBlocks((all) => [...all, { ...b, id: uid() }])
    setDraft(null)
  }

  const dayBlocks = (d: number) => blocks.filter((b) => b.day === d).sort((a, b) => a.start.localeCompare(b.start))

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-muted">Repeats every week.<span className="hidden md:inline"> Click an empty hour to add.</span></p>
        <Button size="sm" icon={<Plus size={14} />} onClick={() => setDraft(newAt(today))}>
          Block
        </Button>
      </div>

      {/* desktop week grid */}
      <div className="hidden overflow-hidden rounded-3xl border border-line bg-surface shadow-soft md:block">
        <div className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))] border-b border-line">
          <div />
          {WEEKDAYS.map((d, i) => (
            <div key={d} className={cn('py-3 text-center text-xs font-bold tracking-wider uppercase', i === today ? 'text-brand-600' : 'text-muted')}>
              {d}
              {i === today && <span className="mx-auto mt-1 block size-1 rounded-full bg-brand-500" />}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))]">
          <div>
            {hours.map((h) => (
              <div key={h} className="pr-2 text-right text-[10px] font-semibold text-muted" style={{ height: HOUR }}>
                <span className="relative -top-1.5">{pad(h)}:00</span>
              </div>
            ))}
          </div>
          {WEEKDAYS.map((_, day) => (
            <div key={day} className={cn('relative border-l border-line', day === today && 'bg-brand-50/40')}>
              {hours.map((h) => (
                <button
                  key={h}
                  aria-label={`Add block ${WEEKDAYS[day]} ${h}:00`}
                  onClick={() => setDraft(newAt(day, h))}
                  className="group block w-full cursor-pointer border-b border-line/70 transition-colors hover:bg-brand-50"
                  style={{ height: HOUR }}
                >
                  <Plus size={14} className="mx-auto text-brand-400 opacity-0 transition-opacity group-hover:opacity-100" />
                </button>
              ))}
              {dayBlocks(day).map((b) => {
                const top = ((toMinutes(b.start) - startH * 60) / 60) * HOUR
                const height = Math.max(22, ((toMinutes(b.end) - toMinutes(b.start)) / 60) * HOUR - 3)
                return (
                  <motion.button
                    key={b.id}
                    layout
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    whileHover={{ scale: 1.03, zIndex: 5 }}
                    onClick={() => setDraft(b)}
                    className={cn('absolute inset-x-1 cursor-pointer overflow-hidden rounded-xl px-2 py-1.5 text-left shadow-soft', blockStyle[b.kind])}
                    style={{ top: top + 1, height }}
                  >
                    <p className="truncate text-xs font-bold">{b.title}</p>
                    {height > 40 && (
                      <p className="truncate text-[10px] opacity-80">
                        {b.start}–{b.end}
                        {b.place && ` · ${b.place}`}
                      </p>
                    )}
                  </motion.button>
                )
              })}
            </div>
          ))}
        </div>
      </div>

      {/* mobile day list */}
      <div className="md:hidden">
        <div className="mb-4 grid grid-cols-7 gap-1">
          {WEEKDAYS.map((d, i) => (
            <button
              key={d}
              onClick={() => setMobileDay(i)}
              className={cn(
                'relative cursor-pointer rounded-xl py-2 text-xs font-bold transition-colors',
                mobileDay === i ? 'bg-brand-500 text-on-brand' : 'bg-surface text-muted',
              )}
            >
              {d}
              {i === today && mobileDay !== i && <span className="absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full bg-brand-500" />}
            </button>
          ))}
        </div>
        <motion.ul key={mobileDay} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-2">
          {dayBlocks(mobileDay).length === 0 && (
            <li>
              <button onClick={() => setDraft(newAt(mobileDay))} className="w-full cursor-pointer rounded-2xl border border-dashed border-brand-200 py-8 text-sm text-muted">
                Free day. Tap to add something.
              </button>
            </li>
          )}
          {dayBlocks(mobileDay).map((b) => (
            <li key={b.id}>
              <button onClick={() => setDraft(b)} className={cn('flex w-full cursor-pointer items-center gap-4 rounded-2xl px-4 py-3 text-left shadow-soft', blockStyle[b.kind])}>
                <span className="w-12 shrink-0 text-xs font-bold tabular-nums">
                  {b.start}
                  <br />
                  <span className="opacity-70">{b.end}</span>
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{b.title}</span>
                  {b.place && (
                    <span className="flex items-center gap-1 text-xs opacity-80">
                      <MapPin size={11} /> {b.place}
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </motion.ul>
      </div>

      <Modal open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? 'Edit block' : 'New block'}>
        {draft && (
          <BlockForm
            key={draft.id ?? `${draft.day}-${draft.start}`}
            initial={draft}
            onSubmit={save}
            onDelete={
              draft.id
                ? () => {
                    undoable(`Deleted ${draft.title}`, ['blocks'], () => setBlocks((all) => all.filter((x) => x.id !== draft.id)))
                    setDraft(null)
                  }
                : undefined
            }
          />
        )}
      </Modal>
    </div>
  )
}

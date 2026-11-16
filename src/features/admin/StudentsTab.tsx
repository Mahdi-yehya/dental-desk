import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { ChevronRight, Search, ShieldCheck, Volume2, VolumeX } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { Input, Label, Textarea } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { cn } from '../../components/ui/cn'
import { adminText, muteLengths } from '../../data/admin'
import { showToast } from '../../lib/toast'
import { timeAgo } from '../chat/logic'
import { mute, students, unmute, type Student } from './api'
import { StudentDetailSheet, timeSpent } from './StudentDetailSheet'

const PAGE = 50
const muteEnd = (s: Student) => (s.muted_until ? `until ${new Date(s.muted_until).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : 'until unmuted')

/** Every student: who they are, time in the app, how much they post. Tap one for their courses and marks; mute or unmute from Chat. */
export function StudentsTab() {
  const [query, setQuery] = useState('')
  const [rows, setRows] = useState<Student[]>()
  const [failed, setFailed] = useState(false)
  const [more, setMore] = useState(false)
  const [muting, setMuting] = useState<Student>()
  const [viewing, setViewing] = useState<Student>()
  const req = useRef(0)

  const load = (offset = 0) => {
    const id = ++req.current
    setFailed(false)
    students(query, offset, PAGE)
      .then((list) => {
        if (id !== req.current) return
        setRows((prev) => (offset ? [...(prev ?? []), ...list] : list))
        setMore(list.length === PAGE)
      })
      .catch(() => id === req.current && setFailed(true))
  }
  useEffect(() => {
    const t = setTimeout(() => load(), query ? 300 : 0)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query])

  const doUnmute = async (s: Student) => {
    try {
      await unmute(s.id)
      setRows((rs) => rs?.map((r) => (r.id === s.id ? { ...r, muted: false, muted_until: null, mute_reason: null } : r)))
      showToast(`${s.name ?? s.email} can post again`)
    } catch {
      showToast('Couldn’t unmute. Try again.')
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative sm:w-80">
          <Search size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={adminText.students.search} className="pl-10" aria-label={adminText.students.search} />
        </div>
        <p className="text-xs text-muted">{adminText.students.privacy}</p>
      </div>

      {failed ? (
        <EmptyState
          icon={<Search size={22} />}
          title="Couldn’t load"
          action={
            <Button variant="secondary" onClick={() => load()}>
              Try again
            </Button>
          }
        />
      ) : !rows ? (
        <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-2xl bg-brand-50" />)}</div>
      ) : rows.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted">{adminText.students.empty}</p>
      ) : (
        <>
          <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface">
            {rows.map((s, i) => (
              <motion.li
                key={s.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: Math.min(i, 12) * 0.02 }}
                className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-brand-50/50 sm:flex-row sm:items-center"
              >
                <button onClick={() => setViewing(s)} className="group min-w-0 flex-1 cursor-pointer text-left" aria-label={`Open ${s.name ?? s.email}`}>
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                    <span className={cn(!s.name && 'text-muted italic')}>{s.name ?? adminText.students.noName}</span>
                    {s.year && <span className="rounded-md bg-brand-50 px-1.5 py-0.5 text-[11px] font-bold text-brand-700">Year {s.year}</span>}
                    {s.is_admin && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-brand-500 px-1.5 py-0.5 text-[11px] font-bold text-on-brand">
                        <ShieldCheck size={11} /> Admin
                      </span>
                    )}
                    {s.muted && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-ink px-1.5 py-0.5 text-[11px] font-bold text-paper">
                        <VolumeX size={11} /> Muted {muteEnd(s)}
                      </span>
                    )}
                  </p>
                  <p className="truncate text-xs text-muted">{s.email}</p>
                  <p className="mt-1 text-xs text-muted">
                    Joined {timeAgo(s.joined)} · active {s.last_active ? timeAgo(s.last_active) : adminText.students.never} · {s.questions} questions · {s.replies} replies · {s.messages} messages
                  </p>
                  <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-ink">
                    {timeSpent(s.seconds_total)} in the app · {timeSpent(s.seconds_week)} this week · {s.courses} course{s.courses === 1 ? '' : 's'}
                    <ChevronRight size={14} className="text-muted transition-transform group-hover:translate-x-0.5" />
                  </p>
                  {s.muted && s.mute_reason && <p className="mt-1 text-xs text-muted">Reason: “{s.mute_reason}”</p>}
                </button>
                {!s.is_admin &&
                  (s.muted ? (
                    <Button size="sm" variant="secondary" icon={<Volume2 size={14} />} onClick={() => doUnmute(s)}>
                      {adminText.students.unmute}
                    </Button>
                  ) : (
                    <Button size="sm" variant="ghost" icon={<VolumeX size={14} />} onClick={() => setMuting(s)}>
                      {adminText.students.mute}
                    </Button>
                  ))}
              </motion.li>
            ))}
          </ul>
          {more && (
            <div className="mt-4 text-center">
              <Button variant="secondary" onClick={() => load(rows.length)}>
                {adminText.students.more}
              </Button>
            </div>
          )}
        </>
      )}

      <StudentDetailSheet student={viewing} onClose={() => setViewing(undefined)} />
      <MuteSheet
        student={muting}
        onClose={() => setMuting(undefined)}
        onDone={(s) => setRows((rs) => rs?.map((r) => (r.id === s.id ? s : r)))}
      />
    </div>
  )
}

/** Pick how long and why; the student sees both. */
export function MuteSheet({ student, onClose, onDone }: { student?: Student; onClose: () => void; onDone: (s: Student) => void }) {
  const [days, setDays] = useState<number | null>(7)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!student) return
    setDays(7)
    setReason('')
  }, [student])

  const submit = async () => {
    if (!student) return
    setBusy(true)
    const until = days === null ? null : new Date(Date.now() + days * 86_400_000)
    try {
      await mute(student.id, until, reason)
      onDone({ ...student, muted: true, muted_until: until?.toISOString() ?? null, mute_reason: reason.trim() || null })
      showToast(`${student.name ?? student.email} is muted`)
      onClose()
    } catch {
      showToast('Couldn’t mute. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={!!student} onClose={onClose} title={adminText.mute.title}>
      {student && (
        <div className="space-y-5">
          <p className="text-sm">
            <span className="font-semibold">{student.name ?? student.email}</span>
            <span className="block text-xs text-muted">{adminText.mute.hint}</span>
          </p>
          <div className="grid grid-cols-2 gap-2">
            {muteLengths.map((m) => (
              <button
                key={m.label}
                type="button"
                onClick={() => setDays(m.days)}
                aria-pressed={days === m.days}
                className={cn(
                  'h-11 cursor-pointer rounded-xl border text-sm font-semibold transition-colors active:scale-95',
                  days === m.days ? 'border-brand-500 bg-brand-500 text-on-brand' : 'border-line bg-surface hover:border-brand-300',
                )}
              >
                {m.label}
              </button>
            ))}
          </div>
          <Label label={adminText.mute.reason}>
            <Textarea value={reason} onChange={(e) => setReason(e.target.value.slice(0, 300))} placeholder={adminText.mute.reasonPlaceholder} className="min-h-20" />
          </Label>
          <Button className="w-full" icon={<VolumeX size={16} />} onClick={submit} disabled={busy}>
            {adminText.mute.confirm}
          </Button>
        </div>
      )}
    </Modal>
  )
}

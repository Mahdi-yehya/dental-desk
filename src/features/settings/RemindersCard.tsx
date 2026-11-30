import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { Bell, BellOff, Send, Share, SquarePlus } from 'lucide-react'
import { Card, CardTitle } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Select } from '../../components/ui/Field'
import { cn } from '../../components/ui/cn'
import { pushState, sendTestReminder, turnOffReminders, turnOnReminders, type PushState } from '../../lib/notifications'
import { useReminderPrefs } from './store'

const HOURS = Array.from({ length: 16 }, (_, i) => i + 6) // 6:00 to 21:00

function Switch({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint: string }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 py-3">
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        <span className="block text-xs text-muted">{hint}</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        onClick={() => onChange(!on)}
        className={cn('relative mt-0.5 h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors', on ? 'bg-brand-500' : 'bg-line')}
      >
        <motion.span
          className="absolute top-0.5 left-0.5 size-5 rounded-full bg-surface shadow-soft"
          animate={{ x: on ? 20 : 0 }}
          transition={{ type: 'spring', damping: 26, stiffness: 400 }}
        />
      </button>
    </label>
  )
}

export function RemindersCard() {
  const [state, setState] = useState<PushState>('loading')
  const [prefs, setPrefs] = useReminderPrefs()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')

  useEffect(() => {
    void pushState().then(setState)
  }, [])

  const on = async () => {
    setBusy(true)
    setNote('')
    const err = await turnOnReminders()
    setBusy(false)
    if (err) setNote(err)
    setState(await pushState())
  }
  const off = async () => {
    setBusy(true)
    await turnOffReminders()
    setBusy(false)
    setNote('')
    setState(await pushState())
  }
  const test = async () => {
    setBusy(true)
    setNote(await sendTestReminder())
    setBusy(false)
  }

  return (
    <Card id="reminders">
      <CardTitle>Reminders</CardTitle>

      {state === 'needs-install' && (
        <div className="space-y-2 text-sm">
          <p className="text-muted">On iPhone, reminders work in the home-screen app:</p>
          <p className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
              <Share size={14} />
            </span>
            In Safari, tap Share
          </p>
          <p className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
              <SquarePlus size={14} />
            </span>
            Add to Home Screen, open it from there, then come back here
          </p>
        </div>
      )}
      {state === 'unsupported' && <p className="text-sm text-muted">This browser can’t show notifications. Use Chrome on Android, or the home-screen app on iPhone.</p>}
      {state === 'blocked' && (
        <p className="text-sm text-muted">Notifications are blocked for this app. Allow them in your browser or phone settings, then reload.</p>
      )}
      {(state === 'off' || state === 'loading') && (
        <>
          <p className="mb-4 text-sm text-muted">Get a nudge before exams, when someone replies to you in Chat, and for important announcements.</p>
          <Button icon={<Bell size={16} />} onClick={on} disabled={busy || state === 'loading'}>
            {busy ? 'Turning on…' : 'Turn on reminders'}
          </Button>
        </>
      )}
      {state === 'on' && (
        <>
          <p className="mb-4 flex items-center gap-2 text-sm font-semibold">
            <span className="flex size-7 items-center justify-center rounded-lg bg-brand-500 text-on-brand">
              <Bell size={14} />
            </span>
            Reminders are on for this device
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" icon={<Send size={14} />} onClick={test} disabled={busy}>
              Send a test
            </Button>
            <Button size="sm" variant="ghost" icon={<BellOff size={14} />} onClick={off} disabled={busy}>
              Turn off
            </Button>
          </div>
        </>
      )}
      {note && <p className="mt-3 text-sm text-brand-700">{note}</p>}

      <div className="mt-4 divide-y divide-line border-t border-line">
        <Switch
          on={prefs.email !== false}
          onChange={(v) => setPrefs({ ...prefs, email: v })}
          label="Emails"
          hint="Before and after your exams, a Sunday summary, and one nudge after a quiet week"
        />
        <Switch
          on={prefs.daily !== false}
          onChange={(v) => setPrefs({ ...prefs, daily: v })}
          label="Question of the day"
          hint="At 9 am, until you’ve answered it"
        />
        <Switch on={prefs.exams} onChange={(v) => setPrefs({ ...prefs, exams: v })} label="Exams" hint="A week before, 3 days before, the day before, and on the day" />
        <Switch on={prefs.chat !== false} onChange={(v) => setPrefs({ ...prefs, chat: v })} label="Chat replies" hint="When someone replies in a thread you asked or answered in" />
        <Switch on={prefs.announcements !== false} onChange={(v) => setPrefs({ ...prefs, announcements: v })} label="Announcements" hint="Only for important news from the app" />
        <label className="flex items-center justify-between gap-4 py-3">
          <span className="text-sm font-semibold whitespace-nowrap">Send at</span>
          <Select value={prefs.hour} onChange={(e) => setPrefs({ ...prefs, hour: Number(e.target.value) })} className="w-28" aria-label="Reminder time">
            {HOURS.map((h) => (
              <option key={h} value={h}>
                {String(h).padStart(2, '0')}:00
              </option>
            ))}
          </Select>
        </label>
      </div>
    </Card>
  )
}

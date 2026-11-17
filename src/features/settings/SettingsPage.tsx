import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Download, Plus, Upload, X } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { PageHeader } from '../../components/ui/PageHeader'
import { Card, CardTitle } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Input, Label } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { clearAll, exportAll, importAll } from '../../lib/storage'
import { undoable } from '../../lib/toast'
import { todayKey } from '../../lib/dates'
import { timer } from '../exams/store'
import { useFocusSettings, useSubjects } from './store'
import { InstallCard } from './InstallCard'
import { invite, site } from '../../data/site'
import { useProfile, YEARS } from '../profile/store'
import { cn } from '../../components/ui/cn'
import { AccountActions, AccountCard } from './AccountCard'
import { RemindersCard } from './RemindersCard'
import { FeedbackForm } from '../feedback/FeedbackForm'
import { InviteButton } from '../invite/InviteButton'
import { ReferralCount } from '../invite/ReferralCount'
import { feedbackText } from '../../data/feedback'
import { useSync } from '../../lib/sync'

export function SettingsPage() {
  const [subjects, setSubjects] = useSubjects()
  const [focus, setFocus] = useFocusSettings()
  const sync = useSync()
  const [profile, setProfile] = useProfile()
  const { hash } = useLocation()
  useEffect(() => {
    if (hash) setTimeout(() => document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 400)
  }, [hash])
  const synced = sync.status !== 'off' && sync.status !== 'signed-out'
  const [newSubject, setNewSubject] = useState('')
  const [message, setMessage] = useState('')
  const [confirmReset, setConfirmReset] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const addSubject = (e: FormEvent) => {
    e.preventDefault()
    const s = newSubject.trim()
    if (!s || subjects.includes(s)) return
    setSubjects([...subjects, s])
    setNewSubject('')
  }

  const setDuration = (k: 'focus' | 'brk', v: number) => {
    if (!(v >= 1 && v <= 180)) return
    setFocus({ ...focus, [k]: v })
    timer.refresh()
  }

  const download = () => {
    const blob = new Blob([JSON.stringify({ app: 'fatima-desk', version: 1, data: exportAll() }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${site.appName.toLowerCase().replace(/\s+/g, '-')}-backup-${todayKey()}.json`
    a.click()
    URL.revokeObjectURL(url)
    setMessage('Backup saved.')
  }

  const restore = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text())
      if (parsed?.app !== 'fatima-desk' || typeof parsed.data !== 'object') throw new Error('not a backup')
      importAll(parsed.data)
      setMessage('Backup restored.')
    } catch {
      setMessage(`That file isn’t a ${site.appName} backup.`)
    }
  }

  return (
    <>
      <PageHeader eyebrow="Settings" title="Make it yours" />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <Card>
          <CardTitle>You</CardTitle>
          <Label label="Your name">
            <Input value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} placeholder="Your first name" autoComplete="given-name" />
          </Label>
          <p className="mt-4 mb-1.5 text-xs font-semibold text-muted">Year</p>
          <div className="flex gap-2" role="radiogroup" aria-label="Year">
            {YEARS.map((y) => (
              <button
                key={y}
                role="radio"
                aria-checked={profile.year === y}
                onClick={() => setProfile({ ...profile, year: y })}
                className={cn(
                  'size-11 cursor-pointer rounded-xl border text-sm font-bold transition-all active:scale-90',
                  profile.year === y ? 'border-brand-500 bg-brand-500 text-on-brand' : 'border-line bg-paper hover:border-brand-300',
                )}
              >
                {y}
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted">Used for greetings. Only you see it.</p>
        </Card>

        <Card>
          <CardTitle>{invite.button}</CardTitle>
          <p className="-mt-1 mb-4 text-sm text-muted">{invite.hint}</p>
          <InviteButton />
          <ReferralCount />
        </Card>
        <AccountCard />
        <RemindersCard />
        <Card id="feedback">
          <CardTitle>{feedbackText.title}</CardTitle>
          <p className="-mt-1 mb-4 text-sm text-muted">{feedbackText.intro}</p>
          <FeedbackForm />
        </Card>
        <Card>
          <CardTitle>Subjects</CardTitle>
          <div className="flex flex-wrap gap-2">
            <AnimatePresence initial={false}>
              {subjects.map((s) => (
                <motion.span
                  key={s}
                  layout
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  className="group inline-flex items-center gap-1 rounded-xl bg-brand-50 py-1.5 pr-1.5 pl-3 text-sm font-semibold text-brand-800"
                >
                  {s}
                  <button
                    aria-label={`Remove ${s}`}
                    onClick={() => undoable(`Removed ${s}`, ['subjects'], () => setSubjects(subjects.filter((x) => x !== s)))}
                    className="flex size-5 cursor-pointer items-center justify-center rounded-md text-brand-400 transition-colors hover:bg-brand-200 hover:text-brand-800"
                  >
                    <X size={12} />
                  </button>
                </motion.span>
              ))}
            </AnimatePresence>
          </div>
          <form onSubmit={addSubject} className="mt-4 flex gap-2">
            <Input value={newSubject} onChange={(e) => setNewSubject(e.target.value)} placeholder="Add a subject" />
            <Button type="submit" variant="secondary" icon={<Plus size={16} />} disabled={!newSubject.trim()}>
              Add
            </Button>
          </form>
        </Card>

        <InstallCard />

        <Card>
          <CardTitle>New semester</CardTitle>
          <p className="mb-4 text-sm text-muted">Starting a new semester? Pick its courses and credits in a few taps.</p>
          <Link to="/setup" className="group inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700">
            Set up a semester <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
          </Link>
        </Card>

        <Card>
          <CardTitle>Focus timer</CardTitle>
          <div className="grid grid-cols-2 gap-3">
            <Label label="Focus (minutes)">
              <Input type="number" min={1} max={180} defaultValue={focus.focus} onChange={(e) => setDuration('focus', e.target.valueAsNumber)} />
            </Label>
            <Label label="Break (minutes)">
              <Input type="number" min={1} max={180} defaultValue={focus.brk} onChange={(e) => setDuration('brk', e.target.valueAsNumber)} />
            </Label>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardTitle>Backup</CardTitle>
          <p className="mb-4 text-sm text-muted">{synced ? 'Everything also syncs to your account. A backup file is an extra copy you keep yourself (uploaded files stay in your account and aren’t included).' : 'Everything is saved in this browser only. Download a backup now and then, or to move to another device.'}</p>
          <div className="flex flex-wrap gap-2">
            <Button icon={<Download size={16} />} onClick={download}>
              Download backup
            </Button>
            <Button variant="secondary" icon={<Upload size={16} />} onClick={() => fileRef.current?.click()}>
              Restore from file
            </Button>
            <Button variant="ghost" onClick={() => setConfirmReset(true)}>
              Erase everything
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) restore(f)
                e.target.value = ''
              }}
            />
          </div>
          <AnimatePresence>
            {message && (
              <motion.p initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 text-sm font-semibold text-brand-700">
                {message}
              </motion.p>
            )}
          </AnimatePresence>
        </Card>
      </div>

      <AccountActions />

      <Modal open={confirmReset} onClose={() => setConfirmReset(false)} title="Erase everything?">
        <p className="text-sm text-muted">{synced ? 'All your exams, grades, notes and plans will be deleted on every device signed in to your account.' : 'All exams, grades, notes and plans in this browser will be deleted.'} Download a backup first if you might want them back.</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmReset(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              clearAll()
              setConfirmReset(false)
              setMessage('Everything was erased.')
            }}
          >
            Erase
          </Button>
        </div>
      </Modal>
    </>
  )
}

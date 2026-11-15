import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { formatDistanceToNowStrict } from 'date-fns'
import { Cloud, CloudOff, LogOut, RefreshCw, Trash2 } from 'lucide-react'
import { Card, CardTitle } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Input, Label } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { cn } from '../../components/ui/cn'
import { deleteAccount, hasUnsynced, signOut, sync, useSync } from '../../lib/sync'
import { turnOffReminders } from '../../lib/notifications'

/** Who's signed in and whether everything is saved. */
export function AccountCard() {
  const s = useSync()
  if (s.status === 'off' || !s.userId) return null
  const offline = s.status === 'offline'

  return (
    <Card id="account">
      <CardTitle>Account</CardTitle>
      <div className="flex items-center gap-3">
        <span className={cn('flex size-10 items-center justify-center rounded-xl', offline ? 'bg-paper text-muted' : 'bg-brand-50 text-brand-600')}>
          {offline ? <CloudOff size={18} /> : <Cloud size={18} />}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{s.email}</p>
          <p className="text-xs text-muted">
            {offline
              ? 'Offline: saved on this device, will sync when you’re back online'
              : s.status === 'syncing'
                ? 'Syncing…'
                : s.lastSynced
                  ? `Everything saved to your account · ${formatDistanceToNowStrict(s.lastSynced, { addSuffix: true })}`
                  : 'Everything saved to your account'}
          </p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button variant="secondary" size="sm" icon={<RefreshCw size={14} className={s.status === 'syncing' ? 'animate-spin' : ''} />} onClick={() => void sync()}>
          Sync now
        </Button>
        <Link to="/privacy" className="text-xs font-semibold text-brand-700 hover:underline">
          Privacy
        </Link>
      </div>
    </Card>
  )
}

/** Sign out and Delete account: red, at the very bottom of Settings, each behind a confirmation. */
export function AccountActions() {
  const s = useSync()
  const navigate = useNavigate()
  const [confirmOut, setConfirmOut] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (s.status === 'off' || !s.userId) return null

  const doSignOut = async () => {
    setBusy(true)
    await turnOffReminders()
    await signOut()
    navigate('/login', { replace: true })
  }
  const doDelete = async () => {
    setBusy(true)
    setError('')
    await turnOffReminders()
    const err = await deleteAccount()
    setBusy(false)
    if (err) return setError(err)
    navigate('/', { replace: true })
  }

  return (
    <section aria-label="Sign out or delete account" className="mt-10 border-t border-line pt-8">
      <div className="mx-auto grid max-w-xl gap-3 sm:grid-cols-2">
        <Button variant="danger" size="lg" className="w-full" icon={<LogOut size={18} />} onClick={() => (hasUnsynced() ? setConfirmOut(true) : void doSignOut())} disabled={busy}>
          Sign out
        </Button>
        <Button variant="destructive" size="lg" className="w-full" icon={<Trash2 size={18} />} onClick={() => setConfirmDelete(true)}>
          Delete account
        </Button>
      </div>
      <p className="mt-3 text-center text-xs text-muted">Signing out removes your data from this device. It stays safe in your account.</p>

      <Modal open={confirmOut} onClose={() => setConfirmOut(false)} title="Sign out now?">
        <p className="text-sm text-muted">Some recent changes haven’t reached your account yet (you may be offline). If you sign out now, they’ll be lost.</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmOut(false)}>
            Stay signed in
          </Button>
          <Button variant="destructive" onClick={doSignOut} disabled={busy}>
            Sign out anyway
          </Button>
        </div>
      </Modal>

      <Modal
        open={confirmDelete}
        onClose={() => {
          setConfirmDelete(false)
          setTyped('')
          setError('')
        }}
        title="Delete your account?"
      >
        <p className="text-sm text-muted">This permanently deletes your account and everything in it (grades, exams, plans, and your Chat posts and photos) on every device. It can’t be undone.</p>
        <Label label="Type delete to confirm">
          <Input value={typed} onChange={(e) => setTyped(e.target.value)} className="mt-1" autoComplete="off" />
        </Label>
        {error && <p className="mt-3 text-sm text-danger-700">{error}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
            Keep my account
          </Button>
          <Button variant="destructive" onClick={doDelete} disabled={busy || typed.trim().toLowerCase() !== 'delete'}>
            {busy ? 'Deleting…' : 'Delete forever'}
          </Button>
        </div>
      </Modal>
    </section>
  )
}

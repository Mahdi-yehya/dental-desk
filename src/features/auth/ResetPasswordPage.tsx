import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Label } from '../../components/ui/Field'
import { showToast } from '../../lib/toast'
import { updatePassword, useSync } from '../../lib/sync'
import { AuthShell } from './AuthShell'
import { PasswordInput } from './PasswordInput'

/** Opened from the reset email: the link signs the student in, then they choose a new password. */
export function ResetPasswordPage() {
  const sync = useSync()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (password.length < 8) return setError('Use at least 8 characters.')
    if (password !== again) return setError('The two passwords don’t match.')
    setBusy(true)
    const err = await updatePassword(password)
    setBusy(false)
    if (err) return setError(err)
    showToast('Password changed')
    navigate('/today', { replace: true })
  }

  return (
    <AuthShell>
      {sync.status === 'loading' ? (
        <p className="text-sm text-muted">One moment…</p>
      ) : !sync.userId ? (
        <>
          <h1 className="font-display text-4xl tracking-tight">Link expired</h1>
          <p className="mt-2 text-sm text-muted">This reset link is no longer valid. Ask for a new one.</p>
          <Link to="/login" className="mt-6 inline-block text-sm font-semibold text-brand-700 hover:underline">
            Back to sign in
          </Link>
        </>
      ) : (
        <>
          <h1 className="font-display text-4xl tracking-tight">Choose a new password</h1>
          <p className="mt-2 text-sm text-muted">For {sync.email}</p>
          <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
            <Label label="New password">
              <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" placeholder="At least 8 characters" autoFocus />
            </Label>
            <Label label="Type it again">
              <PasswordInput value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" />
            </Label>
            {error && <p role="alert" className="text-sm text-brand-700">{error}</p>}
            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy ? 'Saving…' : 'Save new password'}
            </Button>
          </form>
        </>
      )}
    </AuthShell>
  )
}

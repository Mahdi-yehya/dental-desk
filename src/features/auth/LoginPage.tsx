import { useRef, useState, type FormEvent } from 'react'

/** Email links that were already used or expired come back as #error=… in the address. */
function linkProblem(): string {
  try {
    const h = new URLSearchParams(location.hash.slice(1))
    if (!h.get('error')) return ''
    history.replaceState(null, '', location.pathname + location.search)
    const code = h.get('error_code') ?? ''
    if (code === 'otp_expired' || /expired|invalid/i.test(h.get('error_description') ?? ''))
      return 'This link was already used or has expired. Your email may already be confirmed: just sign in.'
    return 'That link didn’t work. Try signing in, or ask for a new email.'
  } catch {
    return ''
  }
}
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, Check, MailCheck } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Input, Label } from '../../components/ui/Field'
import { Tabs } from '../../components/ui/Tabs'
import { NOT_CONFIRMED, resendConfirmation, sendPasswordReset, signIn, signUp, useSync, verifyResetCode, verifySignupCode } from '../../lib/sync'
import { CodeInput } from './CodeInput'
import { AuthShell } from './AuthShell'
import { PasswordInput } from './PasswordInput'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { suggestEmail } from '../../lib/emailTypos'

type Mode = 'signin' | 'signup' | 'forgot' | 'confirm' | 'reset-code'

const emailOk = (e: string) => /^\S+@\S+\.\S+$/.test(e.trim())

export function LoginPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const sync = useSync()
  const next = params.get('next') || '/today'
  const [mode, setMode] = useState<Mode>(params.get('mode') === 'signup' ? 'signup' : 'signin')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [code, setCode] = useState('')
  const [codeBad, setCodeBad] = useState(false)
  const [linkNote] = useState(linkProblem)
  const desktop = useMediaQuery('(min-width: 1024px)')
  const resetting = useRef(false)
  // a mistyped domain means the code never arrives: suggest the fix, and stop the first submit
  const fixed = suggestEmail(email)
  const [typoSeen, setTypoSeen] = useState('')

  // a right reset code signs the student in: stay on the way to choosing a new password
  if (sync.userId && !resetting.current) return <Navigate to={next} replace />

  const switchTo = (m: Mode) => {
    setMode(m)
    setError('')
    setNote('')
    setCode('')
    setCodeBad(false)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (!emailOk(email)) return setError('That email doesn’t look right.')
    if (fixed && mode !== 'signin' && typoSeen !== email) {
      setTypoSeen(email)
      return setError('Check your email first. If it’s right as it is, tap the button again.')
    }
    if (mode === 'forgot') {
      setBusy(true)
      const err = await sendPasswordReset(email.trim())
      setBusy(false)
      return err ? setError(err) : setMode('reset-code')
    }
    if (mode === 'signup' && !name.trim()) return setError('Add your name.')
    if (password.length < 8) return setError(mode === 'signup' ? 'Use at least 8 characters for the password.' : 'Wrong email or password.')
    setBusy(true)
    if (mode === 'signup') {
      const r = await signUp(name.trim(), email.trim(), password)
      setBusy(false)
      if (r.error) return setError(r.error)
      if (r.needsConfirm) return setMode('confirm')
      navigate(next, { replace: true })
    } else {
      const err = await signIn(email.trim(), password)
      if (err === NOT_CONFIRMED) {
        // signed up but never typed the code: send a fresh one and ask for it
        await resendConfirmation(email.trim())
        setBusy(false)
        switchTo('confirm')
        return setNote('We sent you a new code.')
      }
      setBusy(false)
      if (err) return setError(err)
      navigate(next, { replace: true })
    }
  }

  const resend = async () => {
    setBusy(true)
    const err = mode === 'reset-code' ? await sendPasswordReset(email.trim()) : await resendConfirmation(email.trim())
    setBusy(false)
    setCode('')
    setCodeBad(false)
    setError('')
    setNote(err ?? 'New code sent. Check your inbox and spam.')
  }

  const confirmCode = async (value: string) => {
    setBusy(true)
    setError('')
    setNote('')
    const reset = mode === 'reset-code'
    resetting.current = reset
    const err = reset ? await verifyResetCode(email.trim(), value) : await verifySignupCode(email.trim(), value)
    setBusy(false)
    if (err) {
      resetting.current = false
      setCodeBad(true)
      setCode('')
      return setError(err)
    }
    navigate(reset ? '/reset-password' : next, { replace: true })
  }

  return (
    <AuthShell brandSide={mode === 'signup' ? 'right' : 'left'}>
      <AnimatePresence mode="wait">
        <motion.div
          key={mode}
          custom={mode}
          initial={desktop ? { opacity: 0 } : { opacity: 0, x: mode === 'signup' ? 48 : mode === 'signin' ? -48 : 0, y: mode === 'signup' || mode === 'signin' ? 0 : 12 }}
          animate={{ opacity: 1, x: 0, y: 0 }}
          exit={desktop ? { opacity: 0 } : { opacity: 0, x: mode === 'signup' ? 48 : -48 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        >
          {(mode === 'signin' || mode === 'signup') && (
            <>
              <h1 className="font-display text-4xl tracking-tight">{mode === 'signin' ? 'Welcome back' : 'Create your account'}</h1>
              <p className="mt-2 text-sm text-muted">{mode === 'signin' ? 'Sign in to your desk.' : 'Free for dentistry students. Takes a minute.'}</p>
              <Tabs
                value={mode}
                onChange={switchTo}
                options={[
                  { value: 'signin', label: 'Sign in' },
                  { value: 'signup', label: 'Create account' },
                ]}
                className="mt-6 w-full [&>button]:flex-1"
              />
              {linkNote && (
                <p role="status" className="mt-5 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800">
                  {linkNote}
                </p>
              )}
              <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
                {mode === 'signup' && (
                  <Label label="Your name">
                    <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" placeholder="First name" />
                  </Label>
                )}
                <div>
                  <Label label="Email">
                    <Input type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" />
                  </Label>
                  <EmailFix suggestion={fixed} onFix={(v) => (setEmail(v), setError(''))} />
                </div>
                <Label label="Password">
                  <PasswordInput
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'}
                  />
                </Label>
                {mode === 'signin' && (
                  <button type="button" onClick={() => switchTo('forgot')} className="-mt-1 cursor-pointer text-sm font-semibold text-brand-700 hover:underline">
                    Forgot password?
                  </button>
                )}
                <AnimatePresence>
                  {error && (
                    <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} role="alert" className="text-sm text-brand-700">
                      {error}
                    </motion.p>
                  )}
                </AnimatePresence>
                <Button type="submit" size="lg" className="w-full" disabled={busy}>
                  {busy ? 'One moment…' : mode === 'signin' ? 'Sign in' : 'Create account'}
                </Button>
                {mode === 'signup' && (
                  <p className="text-center text-xs text-muted">
                    Only you can see your data.{' '}
                    <Link to="/privacy" className="font-semibold text-brand-700 hover:underline">
                      How we handle it
                    </Link>
                  </p>
                )}
              </form>
            </>
          )}

          {mode === 'forgot' && (
            <>
              <BackLink onClick={() => switchTo('signin')} />
              <h1 className="font-display text-4xl tracking-tight">Reset your password</h1>
              <p className="mt-2 text-sm text-muted">We’ll email you a code to choose a new one.</p>
              <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
                <div>
                  <Label label="Email">
                    <Input type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" autoFocus />
                  </Label>
                  <EmailFix suggestion={fixed} onFix={(v) => (setEmail(v), setError(''))} />
                </div>
                {error && <p role="alert" className="text-sm text-brand-700">{error}</p>}
                <Button type="submit" size="lg" className="w-full" disabled={busy}>
                  {busy ? 'Sending…' : 'Email me a code'}
                </Button>
              </form>
            </>
          )}

          {(mode === 'confirm' || mode === 'reset-code') && (
            <div className="text-center">
              <motion.div
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', damping: 14 }}
                className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-600"
              >
                <MailCheck size={28} />
              </motion.div>
              <h1 className="mt-6 font-display text-4xl tracking-tight">Enter your code</h1>
              <p className="mt-3 text-sm text-muted">
                {mode === 'reset-code' ? 'To reset your password, enter the 6-digit code we sent to ' : 'We sent a 6-digit code to '}
                <span className="font-semibold text-ink">{email}</span>. Check spam if it’s not there.
              </p>
              <div className="mt-8">
                <CodeInput
                  value={code}
                  onChange={(v) => {
                    setCode(v)
                    if (codeBad) setCodeBad(false)
                  }}
                  onComplete={confirmCode}
                  disabled={busy}
                  invalid={codeBad}
                />
              </div>
              <AnimatePresence>
                {error && (
                  <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} role="alert" className="mt-4 text-sm text-brand-700">
                    {error}
                  </motion.p>
                )}
              </AnimatePresence>
              <Button size="lg" className="mt-6 w-full" onClick={() => confirmCode(code)} disabled={busy || code.length < 6}>
                {busy ? 'Checking…' : 'Confirm'}
              </Button>
              <p className="mt-4 text-sm text-muted">
                No code?{' '}
                <button onClick={resend} disabled={busy} className="cursor-pointer font-semibold text-brand-700 hover:underline disabled:opacity-50">
                  Send a new one
                </button>
              </p>
              {note && <p className="mt-2 text-sm text-muted">{note}</p>}
              <button onClick={() => switchTo('signin')} className="mt-6 block w-full cursor-pointer text-sm font-semibold text-brand-700 hover:underline">
                Back to sign in
              </button>
            </div>
          )}

        </motion.div>
      </AnimatePresence>
    </AuthShell>
  )
}

/** "Did you mean …@student.bau.edu.lb?" under the email field; one tap puts it in. */
function EmailFix({ suggestion, onFix }: { suggestion?: string; onFix: (email: string) => void }) {
  return (
    <AnimatePresence>
      {suggestion && (
        <motion.button
          type="button"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          onClick={() => onFix(suggestion)}
          className="group mt-2 flex w-full cursor-pointer items-center gap-2 overflow-hidden rounded-xl bg-brand-50 px-3 py-2 text-left text-sm text-brand-800 transition-colors hover:bg-brand-100"
        >
          <span className="min-w-0 flex-1">
            Did you mean <span className="font-semibold break-all">{suggestion}</span>?
          </span>
          <span className="flex shrink-0 items-center gap-1 font-semibold">
            Fix it <Check size={14} className="transition-transform group-hover:scale-110" />
          </span>
        </motion.button>
      )}
    </AnimatePresence>
  )
}

function BackLink({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="mb-6 flex cursor-pointer items-center gap-1 text-sm font-semibold text-muted hover:text-ink">
      <ArrowLeft size={14} /> Back to sign in
    </button>
  )
}

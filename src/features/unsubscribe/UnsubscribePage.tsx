import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { MailX } from 'lucide-react'
import { Brand } from '../../components/layout/Brand'
import { supabase } from '../../lib/supabase'

type State = 'working' | 'done' | 'failed'

/** "Stop these emails" from a reminder email: works without signing in, using the link's token. */
export function UnsubscribePage() {
  const [params] = useSearchParams()
  const [state, setState] = useState<State>('working')

  useEffect(() => {
    const u = params.get('u')
    const t = params.get('t')
    if (!supabase || !u || !t) return setState('failed')
    supabase.functions
      .invoke('send-reminders', { body: { action: 'unsubscribe', u, t } })
      .then(({ error }) => setState(error ? 'failed' : 'done'), () => setState('failed'))
  }, [params])

  return (
    <div className="flex min-h-dvh flex-col bg-paper px-5 py-6 sm:px-10">
      <Brand />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center text-center">
        <motion.div
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', damping: 14 }}
          className="flex size-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-600"
        >
          <MailX size={28} />
        </motion.div>
        <h1 className="mt-6 font-display text-4xl tracking-tight">
          {state === 'working' ? 'One moment…' : state === 'done' ? 'No more emails' : 'That didn’t work'}
        </h1>
        <p className="mt-3 text-sm text-muted">
          {state === 'done'
            ? 'You won’t get reminder emails anymore. You can turn them back on any time in Settings → Reminders.'
            : state === 'failed'
              ? 'The link may be broken. Turn emails off in Settings → Reminders instead.'
              : 'Turning off reminder emails.'}
        </p>
        {state !== 'working' && (
          <Link to="/settings#reminders" className="mt-6 text-sm font-semibold text-brand-700 hover:underline">
            Open Settings
          </Link>
        )}
      </main>
    </div>
  )
}

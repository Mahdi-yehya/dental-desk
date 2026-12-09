// Sends exam reminders, Chat reply alerts and announcements as web push notifications,
// and reminder emails through Resend (emails.ts: exams, marks to add, a Sunday summary, one nudge).
// Called every hour by the database scheduler (with the cron secret), by the database when
// someone replies in Chat (with the cron secret), by the app's "Send a test" button
// (with the student's sign-in), and by the admin page for announcements (with the admin's sign-in). Each exam reminder goes out once, at the student's chosen
// local hour (8 am by default).
import webpush from 'npm:web-push@3.6.7'
import { createClient } from 'npm:@supabase/supabase-js@2.119.0'
import { localNow, prefsFrom, remindersFor, replyAlert } from './reminders.ts'
import { APP_URL, dailyLaunchEmail, emailsFor, inviteEmail, PRIORITY, quizEmail, quizLastCall, renderEmail, renderNote, renderPlain, type Email } from './emails.ts'

const FUNCTION_URL = `${Deno.env.get('SUPABASE_URL')}/functions/v1/send-reminders`
/** Resend's free plan sends 100 a day, and sign-up codes use the same account: keep room for them. */
const EMAILS_PER_DAY = 80
const FROM = 'Dental Desk <reminders@thedentaldesk.app>'
/** local hour the question of the day is sent as a notification */
const DAILY_HOUR = 9

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

interface Device {
  endpoint: string
  user_id: string
  p256dh: string
  auth: string
  time_zone: string
}

/** The sending keys. Made once, kept in the private schema; only the public half ever leaves. */
async function keys() {
  const { data, error } = await admin.rpc('reminder_secrets')
  // never make new keys after a failed read: new keys cut off every phone that signed up with the old ones
  if (error || !data) throw new Error(`couldn't read the sending keys: ${error?.message ?? 'empty'}`)
  const s = data as Record<string, string>
  if (!s.vapid_public || !s.vapid_private) {
    const k = webpush.generateVAPIDKeys()
    await admin.rpc('set_reminder_secret', { k: 'vapid_public', v: k.publicKey })
    await admin.rpc('set_reminder_secret', { k: 'vapid_private', v: k.privateKey })
    s.vapid_public = k.publicKey
    s.vapid_private = k.privateKey
  }
  if (!s.unsubscribe_secret) {
    const v = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('')
    await admin.rpc('set_reminder_secret', { k: 'unsubscribe_secret', v })
    s.unsubscribe_secret = v
  }
  webpush.setVapidDetails('https://thedentaldesk.app', s.vapid_public, s.vapid_private)
  return s
}

/** The token in a student's "Stop these emails" link: proves the link was made here, for that student. */
async function unsubscribeToken(secret: string, userId: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(userId)))
  return [...sig.slice(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Turns reminder emails off in the student's own settings (synced to the app like any change). */
async function emailsOff(userId: string) {
  const { data } = await admin.from('user_data').select('value').eq('user_id', userId).eq('key', 'reminders').maybeSingle()
  const old = data?.value && typeof data.value === 'object' && !Array.isArray(data.value) && !(data.value as { $deleted?: boolean }).$deleted ? data.value : {}
  const { error } = await admin
    .from('user_data')
    .upsert({ user_id: userId, key: 'reminders', value: { ...prefsFrom(old), ...old, email: false }, updated_at: new Date().toISOString() })
  return error
}

interface Student {
  id: string
  email: string
  joined: string
  name?: string
  data: Record<string, unknown>
  lastActive?: string
  timeZone: string
}

/** Every confirmed student with what the email rules need. */
async function students(): Promise<Student[]> {
  const users: { id: string; email?: string; email_confirmed_at?: string | null; created_at: string }[] = []
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 })
    if (error) throw error
    users.push(...data.users)
    if (data.users.length < 1000) break
  }
  const confirmed = users.filter((u) => u.email && u.email_confirmed_at)
  if (!confirmed.length) return []
  const ids = confirmed.map((u) => u.id)
  const [{ data: rows }, { data: usage }, { data: devices }] = await Promise.all([
    admin.from('user_data').select('user_id, key, value').in('user_id', ids).in('key', ['exams', 'reminders', 'semesters', 'profile']),
    admin.from('app_usage').select('user_id, day').in('user_id', ids),
    admin.from('push_subscriptions').select('user_id, time_zone').in('user_id', ids),
  ])
  const data = new Map<string, Record<string, unknown>>()
  for (const r of rows ?? []) data.set(r.user_id, { ...(data.get(r.user_id) ?? {}), [r.key]: r.value })
  const last = new Map<string, string>()
  for (const u of usage ?? []) if (!last.has(u.user_id) || u.day > last.get(u.user_id)!) last.set(u.user_id, u.day)
  const zone = new Map<string, string>()
  for (const d of devices ?? []) if (d.time_zone) zone.set(d.user_id, d.time_zone)
  return confirmed.map((u) => {
    const d = data.get(u.id) ?? {}
    const timeZone = zone.get(u.id) ?? 'Asia/Beirut'
    return {
      id: u.id,
      email: u.email!,
      joined: localNow(timeZone, new Date(u.created_at)).date,
      name: (d.profile as { name?: string } | undefined)?.name,
      data: d,
      lastActive: last.get(u.id),
      timeZone,
    }
  })
}

const due = (s: Student, now = new Date()) => {
  const { date, hour } = localNow(s.timeZone, now)
  return emailsFor({ name: s.name, exams: s.data.exams, reminders: s.data.reminders, semesters: s.data.semesters, today: date, hour, lastActive: s.lastActive, joined: s.joined })
}

/** card: the designed reminder; plain: a note typed by hand; note: a note with one button (no bulk-mail header, so it reads like a person's email) */
type EmailStyle = 'card' | 'plain' | 'note'

async function sendEmail(apiKey: string, unsubscribeSecret: string, s: Student, e: Email, style: EmailStyle | boolean = 'card') {
  const how: EmailStyle = style === true ? 'plain' : style === false ? 'card' : style
  const t = await unsubscribeToken(unsubscribeSecret, s.id)
  const render = how === 'note' ? renderNote : how === 'plain' ? renderPlain : renderEmail
  const { html, text } = render(e, `${APP_URL}/unsubscribe?u=${s.id}&t=${t}`)
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: how === 'card' ? FROM : 'Mahdi from Dental Desk <reminders@thedentaldesk.app>',
      to: [s.email],
      subject: e.subject,
      html,
      text,
      // one tap "Unsubscribe" in Gmail and Apple Mail; left off personal notes, which have the link in the text
      ...(how === 'note' ? {} : { headers: { 'List-Unsubscribe': `<${FUNCTION_URL}?unsubscribe=1&u=${s.id}&t=${t}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } }),
    }),
  })
  if (!r.ok) console.error('email failed', r.status, (await r.text()).slice(0, 300))
  return r.ok
}

/** The hourly email run: what's due for each student right now, most useful first, within the day's limit. */
async function runEmails(secrets: Record<string, string>) {
  const apiKey = Deno.env.get('RESEND_API_KEY')
  if (!apiKey) return { skipped: 'no RESEND_API_KEY secret' }
  const queue = (await students()).flatMap((s) => due(s).map((e) => ({ s, e }))).sort((a, b) => PRIORITY[a.e.kind] - PRIORITY[b.e.kind])
  if (!queue.length) return { sent: 0 }
  const since = new Date()
  since.setUTCHours(0, 0, 0, 0)
  const { count } = await admin.from('notification_log').select('key', { count: 'exact', head: true }).like('key', 'email:%').gte('sent_at', since.toISOString())
  let sentToday = count ?? 0
  let sent = 0
  let held = 0
  for (const { s, e } of queue) {
    if (sentToday >= EMAILS_PER_DAY) {
      held++
      continue
    }
    // the log's key is unique per student: a second insert fails, so nothing is sent twice
    const { error } = await admin.from('notification_log').insert({ user_id: s.id, key: e.key })
    if (error) continue
    if (await sendEmail(apiKey, secrets.unsubscribe_secret, s, e)) {
      sent++
      sentToday++
    } else await admin.from('notification_log').delete().eq('user_id', s.id).eq('key', e.key)
    await new Promise((r) => setTimeout(r, 600)) // Resend allows 2 a second
  }
  return { sent, held }
}

async function send(device: Device, payload: Record<string, string>) {
  try {
    await webpush.sendNotification(
      { endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } },
      JSON.stringify(payload),
      { TTL: 60 * 60 * 12 },
    )
    return 'sent'
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode
    console.error('push failed', status, (e as { body?: string }).body ?? String(e))
    // the device turned notifications off, the app was removed, or it signed up with an older sending key
    // (the app signs it up again with the current key the next time it opens): forget it
    const body = String((e as { body?: string }).body ?? '')
    if (status === 404 || status === 410 || /VapidPkHashMismatch|do not correspond/.test(body)) {
      await admin.from('push_subscriptions').delete().eq('endpoint', device.endpoint)
      return 'removed'
    }
    return `failed ${status ?? ''}`.trim()
  }
}

/** The hourly push run: each student's exam reminders, at their chosen hour, on every device they turned on. */
async function runPush(force?: boolean) {
  const { data: devices } = await admin.from('push_subscriptions').select('*')
  const byUser = new Map<string, Device[]>()
  for (const d of (devices ?? []) as Device[]) byUser.set(d.user_id, [...(byUser.get(d.user_id) ?? []), d])
  if (!byUser.size) return { users: 0, sent: 0 }

  const { data: rows } = await admin
    .from('user_data')
    .select('user_id, key, value')
    .in('user_id', [...byUser.keys()])
    .in('key', ['exams', 'reminders'])
  const dataByUser = new Map<string, Record<string, unknown>>()
  for (const r of rows ?? []) dataByUser.set(r.user_id, { ...(dataByUser.get(r.user_id) ?? {}), [r.key]: r.value })

  // the question of the day goes out at 9 am to everyone who hasn't answered it yet
  const today = localNow('Asia/Beirut').date
  const [{ data: dq }, { data: answeredRows }] = await Promise.all([
    admin.from('daily_questions').select('q').eq('day', today).maybeSingle(),
    admin.from('daily_answers').select('user_id').eq('day', today),
  ])
  const answered = new Set((answeredRows ?? []).map((a) => a.user_id))

  let sent = 0
  let alreadySent = 0
  for (const [userId, userDevices] of byUser) {
    const data = dataByUser.get(userId) ?? {}
    const { date, hour } = localNow(userDevices[0].time_zone)
    if (dq && hour === DAILY_HOUR && prefsFrom(data.reminders).daily !== false && !answered.has(userId)) {
      const { error } = await admin.from('notification_log').insert({ user_id: userId, key: `daily:${date}` })
      if (!error) {
        const q = dq.q.length > 120 ? `${dq.q.slice(0, 117)}…` : dq.q
        await Promise.all(userDevices.map((d) => send(d, { title: 'Question of the day', body: q, url: '/today', tag: `daily:${date}` })))
        sent++
      }
    }
    if (!force && hour !== prefsFrom(data.reminders).hour) continue
    for (const r of remindersFor(data, date)) {
      // the log's key is unique per student: a second insert fails, so nothing is sent twice
      const { error } = await admin.from('notification_log').insert({ user_id: userId, key: r.key })
      if (error) {
        alreadySent++
        continue
      }
      await Promise.all(userDevices.map((d) => send(d, { title: r.title, body: r.body, url: r.url, tag: r.key })))
      sent++
    }
  }
  return { users: byUser.size, sent, alreadySent }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const secrets = await keys()
  const body = (await req.json().catch(() => ({}))) as { action?: string; force?: boolean; reply_id?: string; announcement_id?: string; u?: string; t?: string; quiz_id?: string; send?: boolean; user_id?: string; variant?: string; campaign?: string; subject?: string; lines?: string[]; cta?: { label: string; path: string } }

  // "Stop these emails": from the link in an email (via the app's /unsubscribe page) or the mail app's one-tap Unsubscribe
  const query = new URL(req.url).searchParams
  if (query.get('unsubscribe') || body.action === 'unsubscribe') {
    const u = query.get('u') ?? body.u ?? ''
    const t = query.get('t') ?? body.t ?? ''
    if (!/^[0-9a-f-]{36}$/.test(u) || t !== (await unsubscribeToken(secrets.unsubscribe_secret, u))) return json({ error: 'This link doesn’t work' }, 400)
    const error = await emailsOff(u)
    return error ? json({ error: 'Try again' }, 500) : json({ ok: true })
  }

  // "Send a test" from Settings: only to the signed-in student's own devices
  if (body.action === 'test') {
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
    const { data } = await admin.auth.getUser(token)
    if (!data.user) return json({ error: 'Sign in first' }, 401)
    const { data: devices } = await admin.from('push_subscriptions').select('*').eq('user_id', data.user.id)
    if (!devices?.length) return json({ results: [], reason: 'no devices' })
    const results = await Promise.all(
      (devices as Device[]).map((d) => send(d, { title: 'Notifications are on', body: 'This is how your exam reminders and Chat replies will look.', url: '/today' })),
    )
    console.log('test send', JSON.stringify(results))
    return json({ results })
  }

  // an announcement: only the admin can send one, to everyone who hasn't turned announcement alerts off
  if (body.action === 'announce' && body.announcement_id) {
    // from the admin page (admin's sign-in) or from the scheduler / database (cron secret)
    if (req.headers.get('x-cron-secret') !== secrets.cron_secret) {
      const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
      const { data } = await admin.auth.getUser(token)
      if (!data.user) return json({ error: 'Sign in first' }, 401)
      const { data: isAdmin } = await admin.from('admins').select('user_id').eq('user_id', data.user.id).maybeSingle()
      if (!isAdmin) return json({ error: 'Not allowed' }, 403)
    }
    const { data: a } = await admin.from('announcements').select('id, body').eq('id', body.announcement_id).maybeSingle()
    if (!a) return json({ error: 'No such announcement' }, 404)
    const [{ data: devices }, { data: prefs }] = await Promise.all([
      admin.from('push_subscriptions').select('*'),
      admin.from('user_data').select('user_id, value').eq('key', 'reminders'),
    ])
    const off = new Set((prefs ?? []).filter((p) => !prefsFrom(p.value).announcements).map((p) => p.user_id))
    const text = a.body.length > 160 ? `${a.body.slice(0, 157)}…` : a.body
    const results = await Promise.all(
      ((devices ?? []) as Device[]).filter((d) => !off.has(d.user_id)).map((d) => send(d, { title: 'Dental Desk', body: text, url: '/today', tag: `announce:${a.id}` })),
    )
    return json({ sent: results.filter((r) => r === 'sent').length, devices: results.length })
  }

  // the hourly run: only the scheduler knows this secret
  if (req.headers.get('x-cron-secret') !== secrets.cron_secret) return json({ error: 'Not allowed' }, 401)

  // maintenance: which emails are due right now, without sending anything
  if (body.action === 'email-preview') {
    const all = await students()
    return json({ students: all.length, due: all.flatMap((s) => due(s).map((e) => ({ kind: e.kind, subject: e.subject }))), hasKey: !!Deno.env.get('RESEND_API_KEY') })
  }

  // maintenance: one of each email, sent only to the admins, with made-up exams; nothing is logged
  if (body.action === 'email-test') {
    const apiKey = Deno.env.get('RESEND_API_KEY')
    if (!apiKey) return json({ error: 'no RESEND_API_KEY secret' }, 400)
    const { data: admins } = await admin.from('admins').select('user_id')
    const ids = new Set((admins ?? []).map((a) => a.user_id))
    const results = []
    for (const s of (await students()).filter((x) => ids.has(x.id))) {
      const today = localNow(s.timeZone).date
      const plus = (n: number) => new Date(Date.parse(`${today}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
      const sunday = plus((7 - new Date(`${today}T12:00:00Z`).getUTCDay()) % 7)
      const fake = (date: string) => [{ id: 'sample', title: 'Oral Biology midterm', subject: 'Oral Biology I', date }]
      const prefs = { ...prefsFrom(s.data.reminders), email: true, exams: true }
      const base = { name: s.name, reminders: prefs, semesters: s.data.semesters, joined: '2026-01-01' }
      const samples = [
        ...emailsFor({ ...base, exams: fake(plus(3)), today, hour: prefs.hour, lastActive: today }),
        ...emailsFor({ ...base, exams: fake(plus(-1)), today, hour: prefs.hour, lastActive: today }),
        ...emailsFor({ ...base, exams: [], today, hour: prefs.hour, lastActive: plus(-7) }),
        ...emailsFor({ ...base, exams: fake(new Date(Date.parse(`${sunday}T12:00:00Z`) + 3 * 86_400_000).toISOString().slice(0, 10)), today: sunday, hour: 19, lastActive: sunday }),
      ]
      for (const e of samples) {
        results.push({ kind: e.kind, ok: await sendEmail(apiKey, secrets.unsubscribe_secret, s, { ...e, subject: `[Test] ${e.subject}` }) })
        await new Promise((r) => setTimeout(r, 600))
      }
    }
    return json({ results })
  }

  // the admin's one-off "a challenge is open" email: without send, only to the admins as a test;
  // with send, once to each student the quiz is for who hasn't played and hasn't turned emails off
  if (body.action === 'quiz-email' && body.quiz_id) {
    const apiKey = Deno.env.get('RESEND_API_KEY')
    if (!apiKey) return json({ error: 'no RESEND_API_KEY secret' }, 400)
    const { data: q } = await admin.from('quizzes').select('id, title, questions, time_limit_seconds, closes_at').eq('id', body.quiz_id).maybeSingle()
    if (!q) return json({ error: 'No such quiz' }, 404)
    const quiz = { ...q, questions: (q.questions as unknown[]).length }
    const all = await students()
    let targets: Student[]
    if (body.send) {
      const { data: audience, error } = await admin.rpc('quiz_audience', { p_quiz: quiz.id })
      if (error) return json({ error: error.message }, 500)
      const want = new Set(((audience ?? []) as { user_id: string; played: boolean }[]).filter((a) => !a.played).map((a) => a.user_id))
      targets = all.filter((s) => want.has(s.id) && prefsFrom(s.data.reminders).email !== false)
    } else {
      const { data: admins } = await admin.from('admins').select('user_id')
      const ids = new Set((admins ?? []).map((a) => a.user_id))
      targets = all.filter((s) => ids.has(s.id))
    }
    let sent = 0
    let skipped = 0
    // variant "last": the evening plain-text note from Mahdi (its own key, so it can follow the first email)
    const last = body.variant === 'last'
    for (const s of targets) {
      const e = last ? quizLastCall(quiz, s.name) : quizEmail(quiz, s.name)
      if (body.send) {
        const { error } = await admin.from('notification_log').insert({ user_id: s.id, key: e.key })
        if (error) {
          skipped++
          continue
        }
      }
      const ok = await sendEmail(apiKey, secrets.unsubscribe_secret, s, body.send ? e : { ...e, subject: `[Test] ${e.subject}` }, last)
      if (ok) sent++
      else if (body.send) await admin.from('notification_log').delete().eq('user_id', s.id).eq('key', e.key)
      await new Promise((r) => setTimeout(r, 600))
    }
    return json({ to: targets.length, sent, alreadySent: skipped, test: !body.send })
  }

  // "Bring your class": a plain note from Mahdi with each student's own invite link.
  // Without send, only to the admins as a test; with send, once per campaign to every student with emails on.
  if (body.action === 'invite-email' && body.campaign && /^[a-z0-9-]{1,40}$/.test(body.campaign)) {
    const apiKey = Deno.env.get('RESEND_API_KEY')
    if (!apiKey) return json({ error: 'no RESEND_API_KEY secret' }, 400)
    const all = await students()
    const { data: admins } = await admin.from('admins').select('user_id')
    const adminIds = new Set((admins ?? []).map((a) => a.user_id))
    const targets = body.send ? all.filter((s) => prefsFrom(s.data.reminders).email !== false) : all.filter((s) => adminIds.has(s.id))
    let sent = 0
    let skipped = 0
    for (const s of targets) {
      const e = inviteEmail(s.id, body.campaign, s.name)
      if (body.send) {
        const { error } = await admin.from('notification_log').insert({ user_id: s.id, key: e.key })
        if (error) {
          skipped++
          continue
        }
      }
      const ok = await sendEmail(apiKey, secrets.unsubscribe_secret, s, body.send ? e : { ...e, subject: `[Test] ${e.subject}` }, true)
      if (ok) sent++
      else if (body.send) await admin.from('notification_log').delete().eq('user_id', s.id).eq('key', e.key)
      await new Promise((r) => setTimeout(r, 600))
    }
    return json({ to: targets.length, sent, alreadySent: skipped, test: !body.send })
  }

  // "New: a question every day": a note from Mahdi with today's question and one button to it.
  // Without send, only to the admins as a test; with send, once per campaign to every student with emails on.
  if (body.action === 'daily-email' && body.campaign && /^[a-z0-9-]{1,40}$/.test(body.campaign)) {
    const apiKey = Deno.env.get('RESEND_API_KEY')
    if (!apiKey) return json({ error: 'no RESEND_API_KEY secret' }, 400)
    const today = localNow('Asia/Beirut').date
    const { data: q } = await admin.from('daily_questions').select('q').eq('day', today).maybeSingle()
    if (!q) return json({ error: 'No question today' }, 404)
    const all = await students()
    const { data: admins } = await admin.from('admins').select('user_id')
    const adminIds = new Set((admins ?? []).map((a) => a.user_id))
    const targets = body.send ? all.filter((s) => prefsFrom(s.data.reminders).email !== false) : all.filter((s) => adminIds.has(s.id))
    let sent = 0
    let skipped = 0
    for (const s of targets) {
      const e = dailyLaunchEmail(q.q, body.campaign, s.name)
      if (body.send) {
        const { error } = await admin.from('notification_log').insert({ user_id: s.id, key: e.key })
        if (error) {
          skipped++
          continue
        }
      }
      const ok = await sendEmail(apiKey, secrets.unsubscribe_secret, s, body.send ? e : { ...e, subject: `[Test] ${e.subject}` }, 'note')
      if (ok) sent++
      else if (body.send) await admin.from('notification_log').delete().eq('user_id', s.id).eq('key', e.key)
      await new Promise((r) => setTimeout(r, 600))
    }
    return json({ to: targets.length, sent, alreadySent: skipped, test: !body.send })
  }

  // a one-off personal note from Mahdi (finals, news): the words come in the request, one button, "Hi <name>,".
  // Without send, only to the admins as a test; with send, once per campaign to every student with emails on.
  if (body.action === 'note-email' && body.campaign && /^[a-z0-9-]{1,40}$/.test(body.campaign) && body.subject && body.lines?.length && body.cta?.path?.startsWith('/')) {
    const apiKey = Deno.env.get('RESEND_API_KEY')
    if (!apiKey) return json({ error: 'no RESEND_API_KEY secret' }, 400)
    const all = await students()
    const { data: admins } = await admin.from('admins').select('user_id')
    const adminIds = new Set((admins ?? []).map((a) => a.user_id))
    const targets = body.send ? all.filter((s) => prefsFrom(s.data.reminders).email !== false) : all.filter((s) => adminIds.has(s.id))
    let sent = 0
    let skipped = 0
    for (const s of targets) {
      const hi = s.name?.trim().split(/\s+/)[0]
      const e: Email = { key: `email:${body.campaign}`, kind: 'week', subject: body.subject, heading: hi ? `Hi ${hi},` : 'Hi,', lines: body.lines, cta: body.cta }
      if (body.send) {
        const { error } = await admin.from('notification_log').insert({ user_id: s.id, key: e.key })
        if (error) {
          skipped++
          continue
        }
      }
      const ok = await sendEmail(apiKey, secrets.unsubscribe_secret, s, body.send ? e : { ...e, subject: `[Test] ${e.subject}` }, 'note')
      if (ok) sent++
      else if (body.send) await admin.from('notification_log').delete().eq('user_id', s.id).eq('key', e.key)
      await new Promise((r) => setTimeout(r, 600))
    }
    return json({ to: targets.length, sent, alreadySent: skipped, test: !body.send })
  }

  // someone handed in a quiz (from the database): tell the admins on their phones, with the score and rank
  if (body.action === 'quiz-played' && body.quiz_id && body.user_id) {
    const [{ data: q }, { data: a }, { data: prof }, { data: admins }] = await Promise.all([
      admin.from('quizzes').select('title, questions').eq('id', body.quiz_id).maybeSingle(),
      admin.from('quiz_attempts').select('score, seconds').eq('quiz_id', body.quiz_id).eq('user_id', body.user_id).maybeSingle(),
      admin.from('user_data').select('value').eq('user_id', body.user_id).eq('key', 'profile').maybeSingle(),
      admin.from('admins').select('user_id'),
    ])
    if (!q || !a || a.score === null) return json({ sent: 0, reason: 'nothing to tell' })
    const { data: board } = await admin.from('quiz_attempts').select('score, seconds').eq('quiz_id', body.quiz_id).not('finished_at', 'is', null)
    const all = (board ?? []) as { score: number; seconds: number }[]
    const rank = all.filter((o) => o.score > a.score || (o.score === a.score && o.seconds < a.seconds)).length + 1
    const name = ((prof?.value as { name?: string } | null)?.name ?? '').trim() || 'A student'
    const s = Math.round(Number(a.seconds))
    const alert = {
      title: `${name} played the quiz`,
      body: `${q.title}: ${a.score}/${(q.questions as unknown[]).length} in ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} · #${rank} of ${all.length}`,
      url: '/admin?tab=quizzes',
      tag: `quiz-played:${body.quiz_id}:${body.user_id}`,
    }
    const ids = (admins ?? []).map((x) => x.user_id)
    const { data: devices } = await admin.from('push_subscriptions').select('*').in('user_id', ids.length ? ids : ['00000000-0000-0000-0000-000000000000'])
    const results = await Promise.all(((devices ?? []) as Device[]).map((d) => send(d, alert)))
    return json({ sent: results.filter((r) => r === 'sent').length, devices: results.length })
  }

  // a new Chat reply: alert the asker and everyone else who replied, except the person who just wrote
  if (body.action === 'reply' && body.reply_id) {
    const { data: reply } = await admin.from('chat_replies').select('id, post_id, body, photos, author_name').eq('id', body.reply_id).maybeSingle()
    if (!reply) return json({ sent: 0, reason: 'no reply' })
    const { data: post } = await admin.from('chat_posts').select('id, course_code').eq('id', reply.post_id).single()
    const [{ data: writer }, { data: asker }, { data: others }] = await Promise.all([
      admin.from('chat_reply_owners').select('owner_id').eq('reply_id', reply.id).maybeSingle(),
      admin.from('chat_post_owners').select('owner_id').eq('post_id', reply.post_id).maybeSingle(),
      admin.from('chat_replies').select('chat_reply_owners(owner_id)').eq('post_id', reply.post_id),
    ])
    const people = new Set<string>()
    if (asker?.owner_id) people.add(asker.owner_id)
    for (const r of (others ?? []) as { chat_reply_owners: { owner_id: string } | { owner_id: string }[] | null }[]) {
      const o = r.chat_reply_owners
      for (const x of Array.isArray(o) ? o : o ? [o] : []) people.add(x.owner_id)
    }
    if (writer?.owner_id) people.delete(writer.owner_id)
    if (!people.size) return json({ sent: 0 })
    const [{ data: devices }, { data: prefs }] = await Promise.all([
      admin.from('push_subscriptions').select('*').in('user_id', [...people]),
      admin.from('user_data').select('user_id, value').eq('key', 'reminders').in('user_id', [...people]),
    ])
    const off = new Set((prefs ?? []).filter((p) => !prefsFrom(p.value).chat).map((p) => p.user_id))
    const alert = replyAlert(reply as { body: string; photos: unknown[]; author_name: string | null }, post!)
    const results = await Promise.all(((devices ?? []) as Device[]).filter((d) => !off.has(d.user_id)).map((d) => send(d, alert)))
    return json({ sent: results.filter((r) => r === 'sent').length })
  }

  // maintenance: send a test to every device and report what each push service answered
  if (body.action === 'diagnose') {
    const { data: all } = await admin.from('push_subscriptions').select('*')
    const report = []
    for (const d of (all ?? []) as Device[]) {
      try {
        const r = await webpush.sendNotification(
          { endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } },
          JSON.stringify({ title: 'Reminders test', body: 'If you see this, reminders work on this device.', url: '/settings' }),
          { TTL: 600 },
        )
        report.push({ service: new URL(d.endpoint).host, status: r.statusCode })
      } catch (e) {
        report.push({ service: new URL(d.endpoint).host, status: (e as { statusCode?: number }).statusCode, error: String((e as { body?: string }).body ?? e).slice(0, 200) })
      }
    }
    return json({ report })
  }

  // phone notifications first, then emails (which wait between sends)
  const push = await runPush(body.force)
  const emails = await runEmails(secrets).catch((e) => ({ error: String(e) }))
  return json({ ...push, emails })
})

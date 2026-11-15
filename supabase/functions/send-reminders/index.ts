// Sends exam reminders, Chat reply alerts and announcements as web push notifications.
// Called every hour by the database scheduler (with the cron secret), by the database when
// someone replies in Chat (with the cron secret), by the app's "Send a test" button
// (with the student's sign-in), and by the admin page for announcements (with the admin's sign-in). Each exam reminder goes out once, at the student's chosen
// local hour (8 am by default).
import webpush from 'npm:web-push@3.6.7'
import { createClient } from 'npm:@supabase/supabase-js@2.119.0'
import { localNow, prefsFrom, remindersFor, replyAlert } from './reminders.ts'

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
  const { data } = await admin.rpc('reminder_secrets')
  const s = (data ?? {}) as Record<string, string>
  if (!s.vapid_public || !s.vapid_private) {
    const k = webpush.generateVAPIDKeys()
    await admin.rpc('set_reminder_secret', { k: 'vapid_public', v: k.publicKey })
    await admin.rpc('set_reminder_secret', { k: 'vapid_private', v: k.privateKey })
    s.vapid_public = k.publicKey
    s.vapid_private = k.privateKey
  }
  webpush.setVapidDetails('https://dent-desk.netlify.app', s.vapid_public, s.vapid_private)
  return s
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
    // the device turned notifications off or the app was removed: forget it
    if (status === 404 || status === 410) {
      await admin.from('push_subscriptions').delete().eq('endpoint', device.endpoint)
      return 'removed'
    }
    return `failed ${status ?? ''}`.trim()
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const secrets = await keys()
  const body = (await req.json().catch(() => ({}))) as { action?: string; force?: boolean; reply_id?: string; announcement_id?: string }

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
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
    const { data } = await admin.auth.getUser(token)
    if (!data.user) return json({ error: 'Sign in first' }, 401)
    const { data: isAdmin } = await admin.from('admins').select('user_id').eq('user_id', data.user.id).maybeSingle()
    if (!isAdmin) return json({ error: 'Not allowed' }, 403)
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

  const { data: devices } = await admin.from('push_subscriptions').select('*')
  const byUser = new Map<string, Device[]>()
  for (const d of (devices ?? []) as Device[]) byUser.set(d.user_id, [...(byUser.get(d.user_id) ?? []), d])
  if (!byUser.size) return json({ users: 0, sent: 0 })

  const { data: rows } = await admin
    .from('user_data')
    .select('user_id, key, value')
    .in('user_id', [...byUser.keys()])
    .in('key', ['exams', 'reminders'])
  const dataByUser = new Map<string, Record<string, unknown>>()
  for (const r of rows ?? []) dataByUser.set(r.user_id, { ...(dataByUser.get(r.user_id) ?? {}), [r.key]: r.value })

  let sent = 0
  let alreadySent = 0
  for (const [userId, userDevices] of byUser) {
    const data = dataByUser.get(userId) ?? {}
    const { date, hour } = localNow(userDevices[0].time_zone)
    if (!body.force && hour !== prefsFrom(data.reminders).hour) continue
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
  return json({ users: byUser.size, sent, alreadySent })
})

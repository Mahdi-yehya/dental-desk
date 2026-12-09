import { supabase } from './sync'
import { isInstalled, isIOS } from './install'

/**
 * Reminder notifications (web push). The phone gives us an address to deliver to;
 * the send-reminders function on Supabase uses it for exam reminders and Chat reply alerts.
 */
export type PushState = 'loading' | 'needs-install' | 'unsupported' | 'blocked' | 'off' | 'on'

const supported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

async function registration(timeout = 4000) {
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), timeout)),
  ])
}

export async function pushState(): Promise<PushState> {
  if (isIOS() && !isInstalled()) return 'needs-install'
  if (!supported()) return 'unsupported'
  if (Notification.permission === 'denied') return 'blocked'
  const reg = await navigator.serviceWorker.getRegistration()
  const sub = await reg?.pushManager.getSubscription()
  return sub ? 'on' : 'off'
}

function keyBytes(base64url: string) {
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4)
  const raw = atob((base64url + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

const sameKey = (a: ArrayBuffer | null | undefined, b: Uint8Array) => !!a && a.byteLength === b.length && new Uint8Array(a).every((x, i) => x === b[i])

/**
 * This device's subscription, made with the service's current sending key. A subscription made with an
 * older key can't receive anything, so it's replaced (and the old address forgotten).
 */
async function subscribe(reg: ServiceWorkerRegistration, key: Uint8Array) {
  const old = await reg.pushManager.getSubscription()
  if (old && sameKey(old.options.applicationServerKey, key)) return old
  if (old) {
    await supabase?.from('push_subscriptions').delete().eq('endpoint', old.endpoint)
    await old.unsubscribe()
  }
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key as BufferSource })
}

async function save(sub: PushSubscription) {
  const j = sub.toJSON()
  const { error } = await supabase!.from('push_subscriptions').upsert({
    endpoint: j.endpoint,
    p256dh: j.keys?.p256dh,
    auth: j.keys?.auth,
    time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Beirut',
  })
  return error
}

/** Asks permission, subscribes this device, and saves it to the student's account. */
export async function turnOnReminders(): Promise<string | undefined> {
  if (!supabase) return 'Accounts aren’t set up yet.'
  if (!supported()) return 'This browser can’t show notifications.'
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return 'Notifications weren’t allowed. You can allow them in your browser or phone settings.'
  const reg = await registration()
  if (!reg) return 'Reminders only work on the live app (thedentaldesk.app), not this test version.'
  const { data: key, error: keyError } = await supabase.rpc('vapid_public_key')
  if (keyError || !key) return 'Couldn’t reach the reminder service. Try again in a moment.'
  try {
    if (await save(await subscribe(reg, keyBytes(key as string)))) return 'Couldn’t save this device. Try again.'
  } catch {
    return 'This device couldn’t turn on notifications. Try again, or check your phone’s notification settings.'
  }
}

/**
 * On app start, for a signed-in student who already has notifications on: makes sure this device is
 * subscribed with the current sending key and saved to their account. Silent; never asks permission.
 */
export async function refreshReminders() {
  if (!supabase || !supported() || Notification.permission !== 'granted') return
  try {
    const reg = await navigator.serviceWorker.getRegistration()
    if (!reg || !(await reg.pushManager.getSubscription())) return
    const { data: key, error } = await supabase.rpc('vapid_public_key')
    if (error || !key) return
    await save(await subscribe(reg, keyBytes(key as string)))
  } catch {
    // try again next time the app opens
  }
}

/** Stops reminders on this device (also used when signing out). */
export async function turnOffReminders() {
  if (!supported()) return
  try {
    const reg = await navigator.serviceWorker.getRegistration()
    const sub = await reg?.pushManager.getSubscription()
    if (!sub) return
    await supabase?.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
    await sub.unsubscribe()
  } catch {
    // ignore
  }
}

/** Sends a test notification to this student's devices. */
export async function sendTestReminder(): Promise<string> {
  if (!supabase) return 'Accounts aren’t set up yet.'
  const { data, error } = await supabase.functions.invoke('send-reminders', { body: { action: 'test' } })
  if (error) return 'Couldn’t send a test. Try again.'
  const results = (data?.results ?? []) as string[]
  if (!results.length) return 'No devices with reminders turned on yet.'
  return results.includes('sent') ? 'Sent. It should appear in a few seconds.' : 'The phone didn’t accept it. Turn reminders off and on again.'
}

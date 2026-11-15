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

/** Asks permission, subscribes this device, and saves it to the student's account. */
export async function turnOnReminders(): Promise<string | undefined> {
  if (!supabase) return 'Accounts aren’t set up yet.'
  if (!supported()) return 'This browser can’t show notifications.'
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return 'Notifications weren’t allowed. You can allow them in your browser or phone settings.'
  const reg = await registration()
  if (!reg) return 'Reminders only work on the live app (dent-desk.netlify.app), not this test version.'
  const { data: key, error: keyError } = await supabase.rpc('vapid_public_key')
  if (keyError || !key) return 'Couldn’t reach the reminder service. Try again in a moment.'
  try {
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key as string) }))
    const j = sub.toJSON()
    const { error } = await supabase.from('push_subscriptions').upsert({
      endpoint: j.endpoint,
      p256dh: j.keys?.p256dh,
      auth: j.keys?.auth,
      time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Beirut',
    })
    if (error) return 'Couldn’t save this device. Try again.'
  } catch {
    return 'This device couldn’t turn on notifications. Try again, or check your phone’s notification settings.'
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

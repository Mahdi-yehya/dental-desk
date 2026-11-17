import { type AuthError, type RealtimeChannel, type Session } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'
import { applyRemote, changedAt, clearAll, onLocalChange, peekValue, setValue, trackedKeys } from './storage'
import { isTombstone, planMerge, TOMBSTONE, type RemoteRow, type Side } from './merge'

/**
 * Accounts and cloud sync with Supabase.
 * Every student signs in with email + password. Their data is saved on the device first
 * (instant, works offline) and synced to their account, so it follows them to any device.
 * The publishable key is safe in the browser: Row Level Security only lets each student see their own rows.
 */
import { supabase } from './supabase'
import { removeAllMyFiles } from './files'
import { removeAllMyPhotos } from '../features/chat/photos'
export { supabase }

/** Device-only data that shouldn't follow the student around. */
const SKIP = new Set(['timer'])
/** belong to one person: never inherited by a brand-new account from leftover device data */
const FRESH_ACCOUNT_KEYS = ['setupVersion', 'setupDone', 'profile']
const TABLE = 'user_data'
const CLEAR_FLAG = 'fatima-desk:clear-pending'
/** which account's data this device holds */
const OWNER = 'fatima-desk:synced-with'

export type SyncStatus = 'off' | 'loading' | 'signed-out' | 'syncing' | 'synced' | 'offline'
export interface SyncState {
  status: SyncStatus
  userId?: string
  email?: string
  lastSynced?: number
  /** the student's data is on this device (cached, or the first download finished) */
  ready: boolean
}

let state: SyncState = { status: supabase ? 'loading' : 'off', ready: !supabase }
const listeners = new Set<() => void>()
const setState = (patch: Partial<SyncState>) => {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

/** The sync state right now, outside React (e.g. the signed-in account for an invite link). */
export const syncState = () => state

export const useSync = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => {
        listeners.delete(l)
      }
    },
    () => state,
  )

let userId: string | null = null
let channel: RealtimeChannel | null = null
const dirty = new Set<string>()
let flushTimer: ReturnType<typeof setTimeout> | undefined
let retryTimer: ReturnType<typeof setTimeout> | undefined
let pulling = false
/** the name given when the account was created, saved to the profile on first sync */
let signupName: string | undefined

const read = (k: string) => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
const write = (k: string, v: string | null) => {
  try {
    if (v === null) localStorage.removeItem(k)
    else localStorage.setItem(k, v)
  } catch {
    // ignore
  }
}

function scheduleFlush(ms = 800) {
  clearTimeout(flushTimer)
  flushTimer = setTimeout(flush, ms)
}

function offline() {
  setState({ status: 'offline', ready: true })
  clearTimeout(retryTimer)
  retryTimer = setTimeout(() => void sync(), 15_000)
}

/** Sends this device's changes up. */
async function flush() {
  if (!supabase || !userId) return
  if (read(CLEAR_FLAG) === '1') {
    // "Erase everything": mark every key in the cloud as deleted, so other devices erase too
    const { data, error } = await supabase.from(TABLE).select('key')
    if (error) return offline()
    const now = new Date().toISOString()
    const rows = (data ?? []).map((r) => ({ user_id: userId!, key: r.key as string, value: TOMBSTONE, updated_at: now }))
    if (rows.length) {
      const { error: e } = await supabase.from(TABLE).upsert(rows)
      if (e) return offline()
    }
    write(CLEAR_FLAG, null)
  }
  if (!dirty.size) return setState({ status: 'synced', lastSynced: Date.now() })

  const keys = [...dirty]
  dirty.clear()
  setState({ status: 'syncing' })
  const rows = keys.map((k) => {
    const v = peekValue(k)
    return { user_id: userId!, key: k, value: v === undefined ? TOMBSTONE : v, updated_at: new Date(changedAt(k) || Date.now()).toISOString() }
  })
  const { error } = await supabase.from(TABLE).upsert(rows)
  if (error) {
    keys.forEach((k) => dirty.add(k))
    return offline()
  }
  setState({ status: dirty.size ? 'syncing' : 'synced', lastSynced: Date.now() })
  if (dirty.size) scheduleFlush()
}

/** Full two-way sync: download what's newer in the cloud, upload what's newer here. */
export async function sync() {
  if (!supabase || !userId || pulling) return
  pulling = true
  setState({ status: 'syncing' })
  try {
    if (read(CLEAR_FLAG) === '1') await flush()
    const { data, error } = await supabase.from(TABLE).select('key, value, updated_at')
    if (error) return offline()
    // a brand-new account on a device with data from before accounts existed: keep that data,
    // but not someone's leftover setup progress or name, so every new account gets its own setup
    if (!read(OWNER) && (data ?? []).length === 0) {
      for (const k of FRESH_ACCOUNT_KEYS) if (peekValue(k) !== undefined) applyRemote(k, undefined, 0)
    }
    const local = new Map<string, Side>()
    for (const k of trackedKeys()) local.set(k, { exists: peekValue(k) !== undefined, t: changedAt(k) })
    // first sync of this account on this device: the account's data wins
    const plan = planMerge(local, (data ?? []) as RemoteRow[], SKIP, read(OWNER) !== userId)
    for (const p of plan.pull) if (!dirty.has(p.key)) applyRemote(p.key, p.value, p.t)
    plan.push.forEach((k) => dirty.add(k))
    write(OWNER, userId)
    const profile = peekValue('profile') as { name?: string } | undefined
    if (signupName && !profile?.name) setValue('profile', { ...(profile ?? {}), name: signupName })
    await flush()
    setState({ ready: true })
  } catch {
    offline()
  } finally {
    pulling = false
  }
}

function listen(uid: string) {
  if (!supabase) return
  channel?.unsubscribe()
  channel = supabase
    .channel(`user_data:${uid}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: TABLE, filter: `user_id=eq.${uid}` }, (payload) => {
      const row = payload.new as Partial<RemoteRow> | undefined
      if (!row?.key || SKIP.has(row.key) || dirty.has(row.key)) return
      const t = Date.parse(row.updated_at ?? '')
      if (!(t > changedAt(row.key))) return // our own echo, or older
      applyRemote(row.key, isTombstone(row.value) ? undefined : row.value, t)
      setState({ status: 'synced', lastSynced: Date.now() })
    })
    .subscribe()
}

/** Empties this device without touching anyone's cloud data. */
function wipeDevice() {
  const uid = userId
  userId = null // so the wipe isn't sent to the cloud
  dirty.clear()
  clearAll()
  write(CLEAR_FLAG, null)
  write(OWNER, null)
  userId = uid
}

function start(session: Session) {
  const uid = session.user.id
  if (userId === uid) return
  const owner = read(OWNER)
  // this device holds another student's data: start clean before loading this account
  if (owner && owner !== uid) {
    userId = null
    wipeDevice()
  }
  userId = uid
  setState({ status: 'syncing', userId: uid, email: session.user.email, ready: owner === uid })
  signupName = session.user.user_metadata?.name as string | undefined
  listen(uid)
  void sync()
}

function stop() {
  userId = null
  channel?.unsubscribe()
  channel = null
  dirty.clear()
  setState({ status: supabase ? 'signed-out' : 'off', userId: undefined, email: undefined, lastSynced: undefined, ready: !supabase })
}

/** Called once at startup. */
export function initSync() {
  if (!supabase) return
  onLocalChange((c) => {
    if (!userId) return
    if (c.type === 'clear') {
      dirty.clear()
      write(CLEAR_FLAG, '1')
    } else if (!SKIP.has(c.key)) {
      dirty.add(c.key)
    }
    scheduleFlush()
  })
  supabase.auth.getSession().then(({ data }) => (data.session ? start(data.session) : stop()))
  supabase.auth.onAuthStateChange((_event, session) => (session ? start(session) : stop()))
  const again = () => userId && void sync()
  window.addEventListener('online', again)
  window.addEventListener('focus', again)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && again())
}

/* ---------- accounts ---------- */

/** Signing in before typing the email code: the login page then asks for the code. */
export const NOT_CONFIRMED = 'Confirm your email first: enter the code we sent you.'

/** Supabase's messages, in words a student understands. */
export function friendlyError(e: AuthError | Error | null | undefined): string | undefined {
  if (!e) return undefined
  const m = e.message.toLowerCase()
  if (m.includes('invalid login credentials')) return 'Wrong email or password.'
  if (m.includes('email not confirmed')) return NOT_CONFIRMED
  if (m.includes('token has expired') || m.includes('otp') || m.includes('token is invalid') || m.includes('invalid token')) return 'That code is wrong or has expired. Check the latest email, or send a new code.'
  if (m.includes('already registered') || m.includes('already been registered')) return 'An account with this email already exists. Sign in instead.'
  if (m.includes('password should be') || m.includes('weak')) return 'Choose a longer password: at least 8 characters.'
  if (m.includes('rate limit') || m.includes('security purposes') || m.includes('too many')) return 'Too many tries. Wait a minute and try again.'
  if (m.includes('fetch') || m.includes('network')) return 'Can’t reach the server. Check your connection.'
  if (m.includes('invalid email') || m.includes('unable to validate email')) return 'That email doesn’t look right.'
  return e.message
}

const notConfigured = 'Accounts aren’t set up yet.'

export async function signUp(name: string, email: string, password: string): Promise<{ error?: string; needsConfirm?: boolean }> {
  if (!supabase) return { error: notConfigured }
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { name }, emailRedirectTo: `${location.origin}/today` },
  })
  if (error) return { error: friendlyError(error) }
  // Supabase hides whether an email is taken; an empty identities list means it is
  if (data.user && data.user.identities?.length === 0) return { error: 'An account with this email already exists. Sign in instead.' }
  return { needsConfirm: !data.session }
}

/** The 6-digit code from the sign-up email. Signs the student in when it's right. */
export async function verifySignupCode(email: string, code: string) {
  if (!supabase) return notConfigured
  const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'signup' })
  return friendlyError(error)
}

/** The 6-digit code from the password reset email. Signs the student in so they can choose a new password. */
export async function verifyResetCode(email: string, code: string) {
  if (!supabase) return notConfigured
  const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'recovery' })
  return friendlyError(error)
}

export async function signIn(email: string, password: string) {
  if (!supabase) return notConfigured
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  return friendlyError(error)
}

export async function resendConfirmation(email: string) {
  if (!supabase) return notConfigured
  const { error } = await supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: `${location.origin}/today` } })
  return friendlyError(error)
}

export async function sendPasswordReset(email: string) {
  if (!supabase) return notConfigured
  const { error } = await supabase.auth.resetPasswordForEmail(email)
  return friendlyError(error)
}

export async function updatePassword(password: string) {
  if (!supabase) return notConfigured
  const { error } = await supabase.auth.updateUser({ password })
  return friendlyError(error)
}

/** Changes made here that haven't reached the cloud yet. */
export const hasUnsynced = () => dirty.size > 0 || read(CLEAR_FLAG) === '1'

/** Signs out and removes this student's data from the device (it stays safe in their account). */
export async function signOut() {
  if (!supabase) return
  await flush().catch(() => undefined)
  channel?.unsubscribe()
  wipeDevice()
  stop()
  await supabase.auth.signOut()
}

/** Deletes the account and everything in it, everywhere. */
export async function deleteAccount() {
  if (!supabase) return notConfigured
  // uploaded files first: storage can't be emptied from the database side
  const filesError = (await removeAllMyFiles()) ?? (await removeAllMyPhotos())
  if (filesError) return filesError
  const { error } = await supabase.rpc('delete_my_account')
  if (error) return friendlyError(error)
  channel?.unsubscribe()
  wipeDevice()
  stop()
  await supabase.auth.signOut()
}

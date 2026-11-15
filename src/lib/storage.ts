/**
 * Versioned localStorage wrapper with an in-memory cache and change
 * subscriptions, so every component reading a key stays in sync.
 * All storage access is wrapped: the app keeps working if storage is blocked.
 *
 * It also records when each key last changed, and tells the cloud sync
 * (lib/sync.ts) about local changes. Changes that arrive from the cloud go
 * through applyRemote(), which updates the screen without echoing them back.
 */
const PREFIX = 'fatima-desk:v1:'
const META_KEY = 'fatima-desk:meta'

const cache = new Map<string, unknown>()
const listeners = new Map<string, Set<() => void>>()

export type LocalChange = { type: 'set' | 'remove'; key: string } | { type: 'clear' }
const changeListeners = new Set<(c: LocalChange) => void>()

/** key → when it last changed (ms). Kept outside the backup keys. */
let meta: Record<string, number> = (() => {
  try {
    return JSON.parse(localStorage.getItem(META_KEY) ?? '{}')
  } catch {
    return {}
  }
})()

function saveMeta() {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta))
  } catch {
    // ignore
  }
}

const notify = (key: string) => listeners.get(key)?.forEach((l) => l())
const emit = (c: LocalChange) => changeListeners.forEach((l) => l(c))

function readRaw<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

function writeRaw(key: string, value: unknown) {
  try {
    if (value === undefined) localStorage.removeItem(PREFIX + key)
    else localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    // storage full or blocked: keep the in-memory value
  }
}

export function getValue<T>(key: string, fallback: T): T {
  if (!cache.has(key)) cache.set(key, readRaw(key, fallback))
  return cache.get(key) as T
}

export function setValue<T>(key: string, value: T) {
  cache.set(key, value)
  writeRaw(key, value)
  meta[key] = Date.now()
  saveMeta()
  notify(key)
  emit({ type: 'set', key })
}

/** Reads a key without caching it (used by undo snapshots and sync). undefined = never saved. */
export function peekValue(key: string): unknown {
  return cache.has(key) ? cache.get(key) : readRaw<unknown>(key, undefined)
}

/** Forgets a key entirely, so its default comes back. */
export function removeValue(key: string) {
  cache.delete(key)
  writeRaw(key, undefined)
  meta[key] = Date.now()
  saveMeta()
  notify(key)
  emit({ type: 'remove', key })
}

/** A change from another device: update the screen, don't send it back. */
export function applyRemote(key: string, value: unknown, updatedAt: number) {
  if (value === undefined) cache.delete(key)
  else cache.set(key, value)
  writeRaw(key, value)
  meta[key] = updatedAt
  saveMeta()
  notify(key)
}

export const changedAt = (key: string) => meta[key] ?? 0

/** Keys saved now, plus keys deleted since the last sync (so deletes reach other devices). */
export const trackedKeys = () => [...new Set([...savedKeys(), ...Object.keys(meta)])]

export function onLocalChange(l: (c: LocalChange) => void) {
  changeListeners.add(l)
  return () => {
    changeListeners.delete(l)
  }
}

export function subscribe(key: string, listener: () => void) {
  if (!listeners.has(key)) listeners.set(key, new Set())
  listeners.get(key)!.add(listener)
  return () => {
    listeners.get(key)?.delete(listener)
  }
}

/** Every saved key name. */
export function savedKeys(): string[] {
  const out: string[] = []
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const full = localStorage.key(i)
      if (full?.startsWith(PREFIX)) out.push(full.slice(PREFIX.length))
    }
  } catch {
    cache.forEach((_, k) => out.push(k))
  }
  return out
}

/** Every saved key and value, for the backup file. */
export function exportAll(): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const k of savedKeys()) out[k] = peekValue(k)
  return out
}

export function importAll(data: Record<string, unknown>) {
  clearAll()
  Object.entries(data).forEach(([key, value]) => setValue(key, value))
}

export function clearAll() {
  const keys = new Set([...savedKeys(), ...cache.keys()])
  keys.forEach((k) => writeRaw(k, undefined))
  cache.clear()
  meta = {}
  saveMeta()
  keys.forEach(notify)
  emit({ type: 'clear' })
}

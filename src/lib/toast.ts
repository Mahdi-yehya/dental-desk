import { peekValue, removeValue, setValue } from './storage'

/**
 * One undo bar at a time: "Removed Quiz 2 · Undo".
 * undoable() snapshots the storage keys a delete touches, applies the delete,
 * and Undo puts the snapshot back.
 */
export interface Toast {
  id: number
  message: string
  undo?: () => void
}

let current: Toast | null = null
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export const TOAST_MS = 6000

export function showToast(message: string, undo?: () => void) {
  clearTimeout(timer)
  current = { id: Date.now(), message, undo }
  emit()
  timer = setTimeout(dismissToast, TOAST_MS)
}

export function dismissToast() {
  clearTimeout(timer)
  current = null
  emit()
}

export const getToast = () => current
export const subscribeToast = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

/** Runs a delete across one or more storage keys, with an Undo that restores them. */
export function undoable(label: string, keys: string[], apply: () => void) {
  const snapshot = keys.map((k) => [k, peekValue(k)] as const)
  apply()
  showToast(label, () => {
    snapshot.forEach(([k, v]) => (v === undefined ? removeValue(k) : setValue(k, v)))
    dismissToast()
  })
}

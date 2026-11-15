import { useCallback, useSyncExternalStore } from 'react'
import { getValue, setValue, subscribe } from '../lib/storage'

type Updater<T> = T | ((prev: T) => T)

export function usePersistentState<T>(key: string, fallback: T) {
  const value = useSyncExternalStore(
    (cb) => subscribe(key, cb),
    () => getValue(key, fallback),
  )
  const set = useCallback(
    (next: Updater<T>) => {
      const prev = getValue(key, fallback)
      const resolved = typeof next === 'function' ? (next as (p: T) => T)(prev) : next
      setValue(key, resolved)
    },
    // fallback is only used for the first read of a key
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  )
  return [value, set] as const
}

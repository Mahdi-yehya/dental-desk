import { usePersistentState } from '../../hooks/usePersistentState'

/**
 * Bump this when setup asks something new (2 = name, 3 = year).
 * Anyone who finished an older setup is walked through the new one once; their data stays.
 */
export const SETUP_VERSION = 3

export function useSetupDone() {
  const [version, setVersion] = usePersistentState<number>('setupVersion', 0)
  return [version >= SETUP_VERSION, (done: boolean) => setVersion(done ? SETUP_VERSION : 0)] as const
}

import { usePersistentState } from '../../hooks/usePersistentState'

/** Each student's own details, set in setup and editable in Settings. Synced with their account. */
export interface Profile {
  name: string
  /** year of the dentistry program, 1–5 */
  year?: number
}

export const YEARS = [1, 2, 3, 4, 5]

export const useProfile = () => usePersistentState<Profile>('profile', { name: '' })

/** "Sara Haddad" → "Sara" for greetings. */
export const firstName = (p: Profile) => p.name.trim().split(/\s+/)[0] ?? ''

import { usePersistentState } from '../../hooks/usePersistentState'
import type { Semester } from '../../lib/gpa'

export const useSemesters = () => usePersistentState<Semester[]>('semesters', [])

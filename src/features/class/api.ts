import { supabase } from '../../lib/supabase'
import type { SharedCard } from './payload'

/**
 * The class library on Supabase: shared decks and past questions, by course code.
 * The database decides who sees what: classmates only get approved items, authors also
 * see their own, and the admin sees everything (see supabase/class-sharing.sql).
 */
export type ShareStatus = 'pending' | 'approved' | 'rejected'

export interface SharedDeckRow {
  id: string
  owner_id: string
  author_name: string | null
  course_code: string
  course_name: string
  title: string
  card_count: number
  version: number
  status: ShareStatus
  review_note: string | null
  saves: number
  created_at: string
  updated_at: string
}

export interface SharedDeck extends SharedDeckRow {
  cards: SharedCard[]
}

export interface SharedQuestion {
  id: string
  owner_id: string
  author_name: string | null
  course_code: string
  course_name: string
  question: string
  /** multiple choice options; null for a written answer */
  options: string[] | null
  correct: number | null
  answer: string | null
  status: ShareStatus
  review_note: string | null
  created_at: string
}

export const classAvailable = () => !!supabase

const db = () => {
  if (!supabase) throw new Error('offline')
  return supabase
}

/** Throws a plain error the UI can show. */
function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data
}

const DECK_LIST = 'id, owner_id, author_name, course_code, course_name, title, card_count, version, status, review_note, saves, created_at, updated_at'

/** Approved decks (and the student's own), most saved first. */
export async function listDecks(): Promise<SharedDeckRow[]> {
  const res = await db().from('shared_decks').select(DECK_LIST).order('saves', { ascending: false }).order('updated_at', { ascending: false }).limit(300)
  return check(res) as SharedDeckRow[]
}

export async function getDeck(id: string): Promise<SharedDeck | null> {
  const res = await db().from('shared_decks').select(`${DECK_LIST}, cards`).eq('id', id).maybeSingle()
  return check(res) as SharedDeck | null
}

/** Just the status and version, for a deck page's banner. */
export async function deckStatus(id: string): Promise<Pick<SharedDeckRow, 'id' | 'status' | 'review_note' | 'saves' | 'version'> | null> {
  const res = await db().from('shared_decks').select('id, status, review_note, saves, version').eq('id', id).maybeSingle()
  return check(res)
}

export interface DeckShare {
  title: string
  course_code: string
  course_name: string
  author_name: string | null
  cards: SharedCard[]
}

/** Shares a deck for the first time; it starts as waiting for approval. */
export async function shareDeck(sourceDeckId: string, share: DeckShare): Promise<string> {
  const res = await db()
    .from('shared_decks')
    .insert({ source_deck_id: sourceDeckId, ...share })
    .select('id')
    .single()
  return (check(res) as { id: string }).id
}

/** Sends the author's edits. Approved decks stay live; savers are offered the update. */
export async function updateSharedDeck(id: string, share: Pick<DeckShare, 'title' | 'cards'>) {
  check(await db().from('shared_decks').update(share).eq('id', id))
}

export async function deleteSharedDeck(id: string) {
  check(await db().from('shared_decks').delete().eq('id', id))
}

/** Counts the student once in the deck's saves (saving twice is fine). */
export async function recordSave(deckId: string) {
  const res = await db().from('deck_saves').upsert({ deck_id: deckId }, { onConflict: 'deck_id,user_id', ignoreDuplicates: true })
  if (res.error) console.warn('save not counted', res.error.message)
}

const QUESTION_COLS = 'id, owner_id, author_name, course_code, course_name, question, options, correct, answer, status, review_note, created_at'

export async function listQuestions(courseCode: string): Promise<SharedQuestion[]> {
  const res = await db().from('shared_questions').select(QUESTION_COLS).eq('course_code', courseCode).order('created_at', { ascending: false }).limit(500)
  return check(res) as SharedQuestion[]
}

export type QuestionInput = Pick<SharedQuestion, 'course_code' | 'course_name' | 'question' | 'options' | 'correct' | 'answer' | 'author_name'>

export async function addQuestion(q: QuestionInput) {
  check(await db().from('shared_questions').insert(q))
}

export async function updateQuestion(id: string, q: QuestionInput) {
  check(await db().from('shared_questions').update(q).eq('id', id))
}

export async function deleteQuestion(id: string) {
  check(await db().from('shared_questions').delete().eq('id', id))
}

// ---- admin ----

export async function checkAdmin(): Promise<boolean> {
  if (!supabase) return false
  const res = await supabase.rpc('is_admin')
  return !res.error && res.data === true
}

export async function pendingCount(): Promise<number> {
  const [d, q] = await Promise.all([
    db().from('shared_decks').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    db().from('shared_questions').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
  ])
  if (d.error || q.error) throw new Error((d.error ?? q.error)!.message)
  return (d.count ?? 0) + (q.count ?? 0)
}

export async function listPending(): Promise<{ decks: SharedDeck[]; questions: SharedQuestion[] }> {
  const [d, q] = await Promise.all([
    db().from('shared_decks').select(`${DECK_LIST}, cards`).eq('status', 'pending').order('updated_at'),
    db().from('shared_questions').select(QUESTION_COLS).eq('status', 'pending').order('created_at'),
  ])
  return { decks: check(d) as SharedDeck[], questions: check(q) as SharedQuestion[] }
}

export async function review(table: 'shared_decks' | 'shared_questions', id: string, status: 'approved' | 'rejected', note?: string) {
  check(await db().from(table).update({ status, review_note: status === 'rejected' ? note?.trim() || null : null }).eq('id', id))
}

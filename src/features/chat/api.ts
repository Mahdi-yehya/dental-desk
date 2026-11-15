import { supabase } from '../../lib/supabase'
import { chatRules } from '../../data/chat'

/**
 * Chat on Supabase: per course code, a Questions board (posts with flat replies) and a live room.
 * The database guards everything (see supabase/chat.sql): who wrote what is kept in owner
 * tables only the author and the admin can read, so anonymous posts stay anonymous.
 */
export interface ChatPost {
  id: string
  course_code: string
  course_name: string
  body: string
  photos: string[]
  author_name: string | null
  deleted: boolean
  hidden: boolean
  reply_count: number
  last_reply_at: string | null
  created_at: string
  edited_at: string | null
}

export interface ChatReply {
  id: string
  post_id: string
  body: string
  photos: string[]
  author_name: string | null
  hidden: boolean
  created_at: string
  edited_at: string | null
}

export interface Thread {
  post_id: string
  course_code: string
  body: string
  deleted: boolean
  reply_count: number
  last_reply_at: string | null
  created_at: string
}

export const chatAvailable = () => !!supabase

const db = () => {
  if (!supabase) throw new Error('offline')
  return supabase
}

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data
}

const POST = 'id, course_code, course_name, body, photos, author_name, deleted, hidden, reply_count, last_reply_at, created_at, edited_at'
const REPLY = 'id, post_id, body, photos, author_name, hidden, created_at, edited_at'

/** A course's posts, newest activity first. Deleted posts only show while they still have replies. */
export async function listPosts(code: string, opts: { search?: string; before?: string } = {}): Promise<ChatPost[]> {
  let q = db().from('chat_posts').select(POST).eq('course_code', code).or('deleted.eq.false,reply_count.gt.0')
  const term = opts.search?.trim().replace(/[%_,()]/g, ' ')
  if (term) q = q.ilike('body', `%${term}%`)
  if (opts.before) q = q.lt('created_at', opts.before)
  const res = await q.order('created_at', { ascending: false }).limit(chatRules.pageSize)
  return check(res) as ChatPost[]
}

export async function getPost(id: string): Promise<ChatPost | null> {
  return check(await db().from('chat_posts').select(POST).eq('id', id).maybeSingle()) as ChatPost | null
}

export async function listReplies(postId: string): Promise<ChatReply[]> {
  return check(await db().from('chat_replies').select(REPLY).eq('post_id', postId).order('created_at').limit(500)) as ChatReply[]
}

/** Which of these posts and replies the student wrote. (The admin can read every owner row, so filter by the student too.) */
export async function mine(me: string, postIds: string[], replyIds: string[]) {
  const [p, r] = await Promise.all([
    postIds.length ? db().from('chat_post_owners').select('post_id').eq('owner_id', me).in('post_id', postIds) : Promise.resolve({ data: [], error: null }),
    replyIds.length ? db().from('chat_reply_owners').select('reply_id').eq('owner_id', me).in('reply_id', replyIds) : Promise.resolve({ data: [], error: null }),
  ])
  return {
    posts: new Set(((check(p) ?? []) as { post_id: string }[]).map((x) => x.post_id)),
    replies: new Set(((check(r) ?? []) as { reply_id: string }[]).map((x) => x.reply_id)),
  }
}

export interface PostInput {
  course_code: string
  course_name: string
  body: string
  photos: string[]
  author_name: string | null
}

export async function createPost(input: PostInput): Promise<string> {
  return (check(await db().from('chat_posts').insert(input).select('id').single()) as { id: string }).id
}

export async function editPost(id: string, patch: Pick<PostInput, 'body' | 'photos'>) {
  check(await db().from('chat_posts').update(patch).eq('id', id))
}

/** Deleting erases the content; replies stay under "[deleted]". The admin's Remove is the same. */
export async function deletePost(id: string) {
  check(await db().from('chat_posts').update({ deleted: true }).eq('id', id))
}

export async function createReply(postId: string, body: string, photos: string[], authorName: string | null): Promise<ChatReply> {
  return check(await db().from('chat_replies').insert({ post_id: postId, body, photos, author_name: authorName }).select(REPLY).single()) as ChatReply
}

export async function editReply(id: string, body: string, photos: string[]) {
  check(await db().from('chat_replies').update({ body, photos }).eq('id', id))
}

export async function deleteReply(id: string) {
  check(await db().from('chat_replies').delete().eq('id', id))
}

/** Reporting twice is fine: it still counts once. */
export type ReportTarget = { post_id: string } | { reply_id: string } | { message_id: string }

export async function report(target: ReportTarget, reason?: string) {
  const res = await db().from('chat_reports').insert({ ...target, reason: reason?.trim().slice(0, 300) || null })
  if (res.error && !/duplicate|unique/i.test(res.error.message)) throw new Error(res.error.message)
}

export async function myThreads(): Promise<Thread[]> {
  return (check(await db().rpc('my_chat_threads')) ?? []) as Thread[]
}

/** Students per course (from everyone's plans). Only courses with 5+ come back, except for the admin. */
export async function classSizes(): Promise<Map<string, number>> {
  const rows = (check(await db().rpc('course_class_sizes')) ?? []) as { course_code: string; students: number }[]
  return new Map(rows.map((r) => [r.course_code, Number(r.students)]))
}

export async function courseStats(): Promise<Map<string, { posts: number; last: string }>> {
  const rows = (check(await db().rpc('chat_course_stats')) ?? []) as { course_code: string; posts: number; last_activity: string }[]
  return new Map(rows.map((r) => [r.course_code, { posts: Number(r.posts), last: r.last_activity }]))
}

// ---- live chat ----

export interface ChatMessage {
  id: string
  course_code: string
  owner_id: string
  author_name: string
  body: string
  photos: string[]
  hidden: boolean
  created_at: string
}

const MESSAGE = 'id, course_code, owner_id, author_name, body, photos, hidden, created_at'

/** The latest messages in a room (oldest first), or the ones before a time when scrolling back. */
export async function listMessages(code: string, before?: string): Promise<ChatMessage[]> {
  let q = db().from('chat_messages').select(MESSAGE).eq('course_code', code)
  if (before) q = q.lt('created_at', before)
  const rows = check(await q.order('created_at', { ascending: false }).limit(chatRules.messagePage)) as ChatMessage[]
  return rows.reverse()
}

/** The database fills in the name from the student's profile. */
export async function sendMessage(code: string, body: string, photos: string[]): Promise<ChatMessage> {
  const res = await db().from('chat_messages').insert({ course_code: code, body, photos, author_name: '-' }).select(MESSAGE).single()
  if (res.error) throw new Error(/name in Settings/.test(res.error.message) ? 'no-name' : /Slow down/.test(res.error.message) ? 'slow' : /muted/.test(res.error.message) ? 'muted' : res.error.message)
  return res.data as ChatMessage
}

export async function deleteMessage(id: string) {
  check(await db().from('chat_messages').delete().eq('id', id))
}

/** When each room last had a message, for the unread dots. */
export async function roomStats(): Promise<Map<string, string>> {
  const rows = (check(await db().rpc('chat_room_stats')) ?? []) as { course_code: string; last_message_at: string }[]
  return new Map(rows.map((r) => [r.course_code, r.last_message_at]))
}

// ---- admin ----

export async function checkAdmin(): Promise<boolean> {
  if (!supabase) return false
  const res = await supabase.rpc('is_admin')
  return !res.error && res.data === true
}

export async function whoWrote(target: { post?: string; reply?: string }): Promise<{ name?: string; email?: string } | null> {
  return check(await db().rpc('chat_author', { p_post: target.post ?? null, p_reply: target.reply ?? null })) as { name?: string; email?: string } | null
}

export async function restore(target: { post?: string; reply?: string; message?: string }) {
  check(await db().rpc('chat_restore', { p_post: target.post ?? null, p_reply: target.reply ?? null, p_message: target.message ?? null }))
}

export interface ReportRow {
  id: string
  post_id: string | null
  reply_id: string | null
  message_id: string | null
  reason: string | null
  created_at: string
  chat_posts: ChatPost | null
  chat_replies: ChatReply | null
  chat_messages: ChatMessage | null
}

export async function listReports(): Promise<ReportRow[]> {
  const res = await db().from('chat_reports').select(`id, post_id, reply_id, message_id, reason, created_at, chat_posts(${POST}), chat_replies(${REPLY}), chat_messages(${MESSAGE})`).order('created_at', { ascending: false }).limit(300)
  return check(res) as unknown as ReportRow[]
}

export async function reportCount(): Promise<number> {
  const res = await db().from('chat_reports').select('id', { count: 'exact', head: true })
  if (res.error) throw new Error(res.error.message)
  return res.count ?? 0
}

/**
 * Which reminder emails a student gets this hour, and how they look. Pure logic, tested in the app
 * (src/lib/emails.test.ts). The hourly run in index.ts sends them through Resend.
 *
 *   exam   3 days before and the day before an exam the student added
 *   mark   the day after an exam: add the mark you got
 *   week   Sunday 7 pm: this week's exams and the current SGPA / CGPA
 *   nudge  once ever, a week after the student last opened the app
 */
import { cgpa, formatGpa, sgpa, type Semester } from './gpa.ts'
import { daysBetween, prefsFrom } from './reminders.ts'

export const APP_URL = 'https://thedentaldesk.app'
const WEEKLY_HOUR = 19

export type EmailKind = 'exam' | 'mark' | 'nudge' | 'week' | 'quiz'

export interface Email {
  /** unique per student, so each email is only ever sent once */
  key: string
  kind: EmailKind
  subject: string
  heading: string
  lines: string[]
  cta: { label: string; path: string }
}

export interface StudentNow {
  name?: string
  exams?: unknown
  reminders?: unknown
  semesters?: unknown
  /** "yyyy-MM-dd" and hour in the student's time zone */
  today: string
  hour: number
  /** day the student last used the app, and the day they joined, "yyyy-MM-dd" */
  lastActive?: string
  joined: string
}

interface Exam {
  id: string
  title: string
  subject?: string
  date: string
}

/** Sends go out in this order when the day's limit is close: the most useful first. */
export const PRIORITY: Record<EmailKind, number> = { quiz: 0, exam: 0, mark: 1, week: 2, nudge: 3 }

const isDeleted = (v: unknown) => typeof v === 'object' && v !== null && (v as { $deleted?: boolean }).$deleted === true
const list = <T>(v: unknown): T[] => (Array.isArray(v) && !isDeleted(v) ? (v as T[]) : [])

/** "Thursday 20 November" */
export const longDate = (date: string) =>
  new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`))

const weekday = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay()
const firstName = (name?: string) => name?.trim().split(/\s+/)[0] || ''
const hasMarks = (semesters: Semester[]) => semesters.some((s) => s.courses.some((c) => (c.mode === 'marks' ? (c.assessments?.length ?? 0) > 0 : true)))

export function emailsFor(s: StudentNow): Email[] {
  const prefs = prefsFrom(s.reminders)
  if (prefs.email === false) return []
  const out: Email[] = []
  const hi = firstName(s.name)
  const exams = list<Exam>(s.exams).filter((e) => e?.id && e.title && /^\d{4}-\d{2}-\d{2}$/.test(e.date))
  const semesters = list<Semester>(s.semesters).filter((x) => Array.isArray(x?.courses))

  // the daily ones go out at the student's chosen reminder hour (8 am unless they changed it)
  if (s.hour === prefs.hour && prefs.exams !== false) {
    for (const e of exams) {
      const d = daysBetween(s.today, e.date)
      if (d === 3 || d === 1) {
        out.push({
          key: `email:exam:${e.id}:${e.date}:${d}`,
          kind: 'exam',
          subject: d === 1 ? `${e.title} is tomorrow` : `${e.title} is in 3 days`,
          heading: d === 1 ? `${e.title} is tomorrow` : `${e.title} is in 3 days`,
          lines: [
            `${longDate(e.date)}${e.subject && e.subject !== e.title ? ` · ${e.subject}` : ''}.`,
            d === 1 ? `Good luck${hi ? `, ${hi}` : ''}. You’ve got this.` : 'Open Dental Desk to see what you need on it and start a focus session.',
          ],
          cta: { label: d === 1 ? 'Open my exams' : 'Plan my revision', path: '/exams' },
        })
      }
      if (d === -1) {
        out.push({
          key: `email:mark:${e.id}:${e.date}`,
          kind: 'mark',
          subject: `How did ${e.title} go?`,
          heading: `How did ${e.title} go?`,
          lines: ['When you get your mark back, add it. You’ll see your new grade and what you need on the final.'],
          cta: { label: 'Add my mark', path: '/grades' },
        })
      }
    }
  }

  // one nudge, ever: a week after they last opened the app (or joined and never came back)
  const last = s.lastActive ?? s.joined
  if (s.hour === prefs.hour && daysBetween(last, s.today) === 7 && daysBetween(s.joined, s.today) >= 7) {
    out.push({
      key: 'email:nudge',
      kind: 'nudge',
      subject: hi ? `${hi}, your marks are waiting` : 'Your marks are waiting',
      heading: 'It’s been a week',
      lines: hasMarks(semesters)
        ? ['Got any quizzes back since? Add them and see where your GPA stands now.']
        : ['Add a quiz or exam mark you got back. Your GPA and what you need on the final show up right away.'],
      cta: { label: 'Open Dental Desk', path: '/grades' },
    })
  }

  // Sunday evening: the week ahead
  const current = [...semesters].reverse().find((x) => x.courses.length)
  if (current && weekday(s.today) === 0 && s.hour === WEEKLY_HOUR) {
    const week = exams
      .map((e) => ({ e, d: daysBetween(s.today, e.date) }))
      .filter(({ d }) => d >= 1 && d <= 7)
      .sort((a, b) => a.d - b.d)
    const marked = hasMarks(semesters)
    const lines = [
      week.length
        ? `This week: ${week.map(({ e }) => `${e.title} (${longDate(e.date).split(' ')[0]})`).join(', ')}.`
        : 'No exams in your app this week. Add any that are coming so you get a reminder.',
      marked
        ? `${current.name}: SGPA ${formatGpa(sgpa(current))} · CGPA ${formatGpa(cgpa(semesters))}.`
        : 'No marks yet. Add the ones you got back to see your SGPA.',
    ]
    const n = week.length
    out.push({
      key: `email:week:${s.today}`,
      kind: 'week',
      subject: n ? `Your week: ${n} exam${n === 1 ? '' : 's'}` : marked ? `Your week · SGPA ${formatGpa(sgpa(current))}` : 'Your week on Dental Desk',
      heading: hi ? `Your week, ${hi}` : 'Your week',
      lines,
      cta: { label: n ? 'See my exams' : 'Open Dental Desk', path: n ? '/exams' : '/today' },
    })
  }

  return out
}

/** The one-off "a challenge is open" email, sent by the admin to the students the quiz is for. */
export function quizEmail(
  quiz: { id: string; title: string; questions: number; time_limit_seconds: number; closes_at: string | null },
  name?: string,
): Email {
  const hi = firstName(name)
  // "Wednesday at 08:00", Beirut time
  const at = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { ...o, timeZone: 'Asia/Beirut' }).format(new Date(quiz.closes_at!))
  const closes = quiz.closes_at ? `${at({ weekday: 'long' })} at ${at({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}` : undefined
  return {
    key: `email:quiz:${quiz.id}`,
    kind: 'quiz',
    subject: `Test yourself: ${quiz.title}`,
    heading: hi ? `Ready, ${hi}?` : 'Ready for the exam?',
    lines: [
      `${quiz.questions} hard questions on ${quiz.title}. ${Math.round(quiz.time_limit_seconds / 60)} minutes, one try, and a leaderboard for your class.`,
      closes ? `It closes ${closes}, before the exam.` : 'See where you rank before the exam.',
    ],
    cta: { label: 'Take the challenge', path: `/quiz/${quiz.id}` },
  }
}

/**
 * The evening "last call" for a quiz: a short personal note from Mahdi in plain text, no design,
 * so mail apps treat it like a message from a person rather than a newsletter.
 */
export function quizLastCall(quiz: { id: string; title: string; questions: number; time_limit_seconds: number; closes_at: string | null }, name?: string): Email {
  const hi = firstName(name)
  const at = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { ...o, timeZone: 'Asia/Beirut' }).format(new Date(quiz.closes_at!))
  const closes = quiz.closes_at ? at({ hour: 'numeric', minute: '2-digit', hourCycle: 'h12' }).replace(':00', '') : undefined
  const topic = quiz.title.split('·').pop()!.trim()
  return {
    key: `email:quiz-last:${quiz.id}`,
    kind: 'quiz',
    subject: `Before tomorrow’s exam`,
    heading: hi ? `Hi ${hi},` : 'Hi,',
    lines: [
      `The ${topic} challenge on Dental Desk closes${closes ? ` at ${closes}` : ''}, before your exam. It’s ${quiz.questions} questions from the ${topic} lectures, takes ${Math.round(quiz.time_limit_seconds / 60)} minutes, and shows you straight away which topics you still need to revise.`,
      'Worth one try tonight:',
    ],
    cta: { label: 'Good luck tomorrow,\nMahdi', path: `/quiz/${quiz.id}` },
  }
}

/**
 * "Bring your class": a plain note from Mahdi with the student's own invite link
 * (?ref= the first 8 characters of their account id; supabase/referrals.sql credits whoever joins).
 */
export function inviteEmail(userId: string, campaign: string, name?: string): Email {
  const hi = firstName(name)
  return {
    key: `email:${campaign}`,
    kind: 'week',
    subject: 'A small favour',
    heading: hi ? `Hi ${hi},` : 'Hi,',
    lines: [
      'Thanks for using Dental Desk. It gets better with every classmate who joins: more people in Chat to answer questions, and a bigger leaderboard on the exam quizzes.',
      'If you have a minute, send your class this link. It’s yours, so everyone who joins with it shows up as invited by you in Settings:',
    ],
    cta: { label: 'Thanks,\nMahdi', path: `/?ref=${userId.slice(0, 8)}` },
  }
}

/** "New: a question every day": a short note from Mahdi with today's question as a teaser and one button to it. */
export function dailyLaunchEmail(question: string, campaign: string, name?: string): Email {
  const hi = firstName(name)
  return {
    key: `email:${campaign}`,
    kind: 'week',
    subject: 'Can you get this one right?',
    heading: hi ? `Hi ${hi},` : 'Hi,',
    lines: [
      'New on Dental Desk: one hard dentistry question every day. Answer it daily to keep your streak and climb the board.',
      `Today’s question: ${question}`,
    ],
    cta: { label: 'Answer today’s question', path: '/today' },
  }
}

/** A personal note with one good-looking button instead of a bare link, signed by Mahdi. */
export function renderNote(e: Email, unsubscribeUrl: string) {
  const url = `${APP_URL}${e.cta.path}`
  const text = `${e.heading}\n\n${e.lines.join('\n\n')}\n\n${e.cta.label}: ${url}\n\nMahdi\n\n--\nDon’t want these emails? ${unsubscribeUrl}`
  const html = `<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.55;color:#222;max-width:520px">
<p>${esc(e.heading)}</p>
${e.lines.map((l) => `<p>${esc(l)}</p>`).join('\n')}
<p style="margin:24px 0"><a href="${url}" style="display:inline-block;background:#2b2723;color:#f7f3ec;text-decoration:none;font-weight:600;font-size:15px;padding:14px 24px;border-radius:14px">${esc(e.cta.label)} &rarr;</a></p>
<p>Mahdi</p>
<p style="font-size:12px;color:#888;margin-top:28px">Don’t want these emails? <a href="${unsubscribeUrl}" style="color:#888">Stop them</a></p>
</div>`
  return { html, text }
}

/** The plain version: just the words and the link, like an email typed by hand. */
export function renderPlain(e: Email, unsubscribeUrl: string) {
  const url = `${APP_URL}${e.cta.path}`
  const sign = e.cta.label.split('\n')
  const text = `${e.heading}\n\n${e.lines.join('\n\n')}\n${url}\n\n${sign.join('\n')}\n\n--\nDon’t want these emails? ${unsubscribeUrl}`
  const html = `<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.55;color:#222">
<p>${esc(e.heading)}</p>
${e.lines.map((l) => `<p>${esc(l)}${l.endsWith(':') ? `<br><a href="${url}">${url}</a>` : ''}</p>`).join('\n')}
<p>${sign.map(esc).join('<br>')}</p>
<p style="font-size:12px;color:#888">Don’t want these emails? <a href="${unsubscribeUrl}" style="color:#888">Stop them</a></p>
</div>`
  return { html, text }
}

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** A plain, light email in the app's colours: one heading, a line or two, one button. */
export function renderEmail(e: Email, unsubscribeUrl: string) {
  const url = `${APP_URL}${e.cta.path}`
  const html = `<!doctype html><html><body style="margin:0;background:#f7f3ec;padding:32px 16px;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#2b2723">
<div style="display:none;max-height:0;overflow:hidden">${esc(e.lines[0] ?? '')}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px">
<tr><td style="padding:0 4px 20px"><img src="${APP_URL}/icon-192.png" width="40" height="40" alt="" style="border-radius:12px;vertical-align:middle"> <span style="font-family:Georgia,serif;font-size:18px;vertical-align:middle;margin-left:8px">Dental Desk</span></td></tr>
<tr><td style="background:#fffdf8;border:1px solid #e7dfd2;border-radius:24px;padding:28px">
<h1 style="margin:0 0 12px;font-family:Georgia,serif;font-weight:normal;font-size:28px;line-height:1.15">${esc(e.heading)}</h1>
${e.lines.map((l) => `<p style="margin:0 0 10px;font-size:15px;line-height:1.5;color:#4a443e">${esc(l)}</p>`).join('\n')}
<a href="${url}" style="display:inline-block;margin-top:14px;background:#2b2723;color:#f7f3ec;text-decoration:none;font-weight:600;font-size:15px;padding:13px 22px;border-radius:14px">${esc(e.cta.label)}</a>
</td></tr>
<tr><td style="padding:18px 4px 0;font-size:12px;line-height:1.5;color:#9a9188">You get these because reminder emails are on in Dental Desk. <a href="${unsubscribeUrl}" style="color:#6f675f">Stop these emails</a> · or change it in Settings.</td></tr>
</table></td></tr></table></body></html>`
  const text = `${e.heading}\n\n${e.lines.join('\n\n')}\n\n${e.cta.label}: ${url}\n\n—\nStop these emails: ${unsubscribeUrl}`
  return { html, text }
}

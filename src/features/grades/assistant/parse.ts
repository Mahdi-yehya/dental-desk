/**
 * Reads marks out of everyday sentences:
 * "18/20 physio quiz 2", "got 25 over 30 in the anatomy midterm", "85% on the final".
 */
const NUM = '(\\d+(?:[.,]\\d+)?)'
export const toNum = (s: string) => Number(s.replace(',', '.'))

export function parseScore(text: string): { score?: number; max?: number; rest: string } {
  let m = text.match(new RegExp(`${NUM}\\s*(?:\\/|over|out\\s+of|of|on|sur)\\s*${NUM}`, 'i'))
  if (m) return { score: toNum(m[1]), max: toNum(m[2]), rest: text.replace(m[0], ' ') }
  m = text.match(new RegExp(`${NUM}\\s*(?:%|percent)`, 'i'))
  if (m) return { score: toNum(m[1]), max: 100, rest: text.replace(m[0], ' ') }
  return { rest: text }
}

/** Canonical names for the kinds of assessments a course has. Order matters: "midterm exam" is a Midterm. */
const KINDS: [string, string][] = [
  ['mid[\\s-]?terms?|mid', 'Midterm'],
  ['finals?', 'Final'],
  ['quiz(?:zes)?|quizz', 'Quiz'],
  ['practicals?|prac', 'Practical'],
  ['labs?', 'Lab'],
  ['assignments?|homework|hw', 'Assignment'],
  ['projects?', 'Project'],
  ['orals?', 'Oral'],
  ['presentations?', 'Presentation'],
  ['reports?', 'Report'],
  ['tests?', 'Test'],
  ['exams?', 'Exam'],
]

/** Kinds that usually come in a numbered series (Quiz 1, Quiz 2…). */
export const SERIES = new Set(['Quiz', 'Lab', 'Practical', 'Assignment', 'Test', 'Report'])

export function parseName(text: string): { name?: string; rest: string } {
  for (const [src, label] of KINDS) {
    const m = text.match(new RegExp(`\\b(?:${src})\\b(?:\\s*(?:#|no\\.?|number)?\\s*(\\d{1,2})\\b)?`, 'i'))
    if (m) return { name: m[1] ? `${label} ${Number(m[1])}` : label, rest: text.replace(m[0], ' ') }
  }
  return { rest: text }
}

export function loneNumber(text: string): number | undefined {
  const m = text.match(/(?:^|\s)(\d+(?:[.,]\d+)?)(?=\s|$|[?.!,])/)
  return m ? toNum(m[1]) : undefined
}

const STOP = new Set(
  'the and for out over got get had did was were with this that what when how much need needs final finals quiz quizzes midterm exam exams test tests lab labs practical mark marks score scored grade grades course courses semester today yesterday just about into from your mine have then also want know tell show please thanks thank you another'.split(
    ' ',
  ),
)

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()

/**
 * Finds which course a message is talking about: full names, or the start of a word in it
 * ("physio" → Physiology, "histo" → Oral Histology, "biochem" → Biochemistry).
 */
export function matchName(text: string, names: string[]): string | undefined {
  const t = norm(text)
  const words = t.split(' ').filter((w) => w.length >= 3 && !STOP.has(w) && !/^\d/.test(w))
  let best: string | undefined
  let bestScore = 0
  for (const name of names) {
    const n = norm(name)
    if (!n) continue
    let score = 0
    if (n.length >= 3 && ` ${t} `.includes(` ${n} `)) score = 100 + n.length
    else {
      for (const w of words) for (const cw of n.split(' ')) if (cw.startsWith(w)) score = Math.max(score, w.length)
    }
    if (score > bestScore) {
      bestScore = score
      best = name
    }
  }
  return best
}

/** "to get an A", "for a B+", "to pass" → the letter they're aiming for. */
export function parseTarget(text: string): string | undefined {
  if (/\bto\s+pass\b|\bpass(?:ing)?\b/i.test(text)) return 'D'
  const m =
    text.match(/\b(?:get|for|reach|keep|want)\s+an?\s+([abcdf][+-]?)(?=$|\s|[?.!,])/i) ??
    text.match(/\b(?:get|for|reach|keep|want)\s+([abcdf][+-]?)(?=$|[?.!,]|\s+(?:in|on|for|this|at)\b)/i)
  return m ? m[1].toUpperCase() : undefined
}

export const sentence = (s: string) => {
  const t = s.trim().replace(/\s+/g, ' ').slice(0, 40)
  return t.charAt(0).toUpperCase() + t.slice(1)
}

export const is = {
  cancel: (t: string) => /^\s*(cancel|stop|never\s?mind|nvm|forget it|start over|reset)\b/i.test(t),
  help: (t: string) => /^\s*(help|\?|what can you do|how does this work)/i.test(t),
  undo: (t: string) => /\b(undo|remove (?:the |that )?last|delete (?:the |that )?last|oops|that was wrong)\b/i.test(t),
  yes: (t: string) => /^\s*(y|yes|yeah|yep|ok|okay|sure|add( it)?|yes,? add it|do it|correct|right)\b/i.test(t),
  no: (t: string) => /^\s*(n|no|nope|nah|don'?t|not)\b/i.test(t),
  need: (t: string) => /\bneed\b|\bto get an?\s+[abcdf]\b|\bto pass\b|\bhow much\b.*\bfinal\b/i.test(t),
  gpa: (t: string) => /\b(c?gpa|sgpa|average|overall|how am i doing|my grades|lowest|weakest|pulling|summary)\b/i.test(t),
  list: (t: string) => /\b(list|which courses|my courses|show courses)\b/i.test(t),
  another: (t: string) => /\b(?:another|new|add(?:\s+an?(?:other)?)?)\s+mark\b|^\s*add\s*$/i.test(t),
  otherCourse: (t: string) => /\b(another|other|new|different)\s+course\b/i.test(t),
}

/** "worth 30%", "counts for 20%", "weight 25%" → 30. Taken out first so "30%" isn't read as a score. */
export function parseWeight(text: string): { weight?: number; rest: string } {
  const m = text.match(/\b(?:worth|counts?(?:\s+for)?|weight(?:ed)?(?:\s+of)?)\s+(\d+(?:[.,]\d+)?)\s*(?:%|percent)/i)
  if (!m) return { rest: text }
  return { weight: toNum(m[1]), rest: text.replace(m[0], ' ') }
}

export const skipsWeight = (t: string) => /\b(skip|don'?t know|dont know|not sure|no idea|idk|later)\b/i.test(t)

/**
 * Catches mistyped email domains before an account is made, so the confirmation code can arrive.
 * At launch a student signed up as …@student.edu.bau.lb, which doesn't exist, and never got her code.
 */
const KNOWN = [
  'student.bau.edu.lb',
  'bau.edu.lb',
  'gmail.com',
  'hotmail.com',
  'outlook.com',
  'live.com',
  'icloud.com',
  'yahoo.com',
  'me.com',
]

/** Real domains that are only a letter or two away from one above: never "correct" these. */
const ALSO_REAL = new Set([
  'mail.com', 'ymail.com', 'msn.com', 'aol.com', 'gmx.com', 'proton.me', 'protonmail.com', 'mac.com',
  'yahoo.fr', 'hotmail.fr', 'outlook.fr', 'live.fr', 'hotmail.co.uk', 'yahoo.co.uk', 'live.co.uk', 'outlook.sa', 'hotmail.it',
])

/** How many single-letter edits turn a into b (adds, removes, changes, or two letters swapped). */
function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
    }
  return d[a.length][b.length]
}

/** The corrected address when the domain looks like a typo of a common one, otherwise undefined. */
export function suggestEmail(email: string): string | undefined {
  const at = email.trim().lastIndexOf('@')
  if (at < 1) return undefined
  const user = email.trim().slice(0, at)
  const domain = email.trim().slice(at + 1).toLowerCase()
  if (!domain.includes('.') || KNOWN.includes(domain) || ALSO_REAL.has(domain)) return undefined

  // BAU addresses with the parts in the wrong order or a part missing: student.edu.bau.lb, bau.edu, bau.lb…
  const parts = domain.split('.')
  if (parts.includes('bau')) return `${user}@${parts.includes('student') ? 'student.' : ''}bau.edu.lb`

  let best: string | undefined
  let bestDistance = Infinity
  for (const k of KNOWN) {
    const n = distance(domain, k)
    if (n < bestDistance) [best, bestDistance] = [k, n]
  }
  return best && bestDistance <= 2 ? `${user}@${best}` : undefined
}

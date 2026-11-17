import { quizText as t } from '../../data/quiz'
import { personalLink } from '../../lib/referral'
import { showToast } from '../../lib/toast'
import { clock, type QuizResult, type QuizSummary } from './api'

/**
 * "Share my score": a story-sized gold card with the score and rank, sent through the phone's share
 * sheet (WhatsApp, Instagram…) with the student's own invite link, so classmates who join are credited to them.
 */

const W = 1080
const H = 1920
const GOLD = '#e0a93b'
const INK = '#1c1a17'

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line)
      line = word
    } else line = next
  }
  if (line) lines.push(line)
  return lines
}

/** Draws the card. Fonts are the app's own, loaded before drawing. */
export async function scoreCard(quiz: QuizSummary, result: QuizResult): Promise<Blob> {
  await Promise.all(['500 120px Fraunces', '400 120px Fraunces', '800 40px Manrope', '700 40px Manrope'].map((f) => document.fonts.load(f).catch(() => undefined)))
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = GOLD
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = INK
  ctx.textAlign = 'center'

  // brand
  ctx.font = '500 52px Fraunces, Georgia, serif'
  ctx.fillText('Dental Desk', W / 2, 230)

  // what
  ctx.globalAlpha = 0.7
  ctx.font = '800 34px Manrope, system-ui, sans-serif'
  ctx.fillText(`${t.heroEyebrow.toUpperCase()}${quiz.course_code ? ` · ${quiz.course_code}` : ''}`, W / 2, 400)
  ctx.globalAlpha = 1
  ctx.font = '500 86px Fraunces, Georgia, serif'
  wrap(ctx, quiz.title, W - 200).forEach((l, i) => ctx.fillText(l, W / 2, 510 + i * 100))

  // the score
  ctx.font = '500 400px Fraunces, Georgia, serif'
  const big = String(result.score)
  const bigW = ctx.measureText(big).width
  ctx.font = '400 140px Fraunces, Georgia, serif'
  const small = `/${result.total}`
  const smallW = ctx.measureText(small).width
  const left = W / 2 - (bigW + smallW) / 2
  ctx.textAlign = 'left'
  ctx.font = '500 400px Fraunces, Georgia, serif'
  ctx.fillText(big, left, 1080)
  ctx.globalAlpha = 0.6
  ctx.font = '400 140px Fraunces, Georgia, serif'
  ctx.fillText(small, left + bigW + 8, 1080)
  ctx.globalAlpha = 1
  ctx.textAlign = 'center'
  ctx.font = '700 54px Manrope, system-ui, sans-serif'
  ctx.fillText(`#${result.rank} of ${result.players}  ·  ${clock(result.seconds)}`, W / 2, 1200)

  // the dare
  ctx.fillStyle = INK
  ctx.beginPath()
  ctx.roundRect(80, 1390, W - 160, 340, 56)
  ctx.fill()
  ctx.fillStyle = GOLD
  ctx.font = '500 104px Fraunces, Georgia, serif'
  ctx.fillText('Can you beat me?', W / 2, 1545)
  ctx.font = '700 44px Manrope, system-ui, sans-serif'
  ctx.fillText('thedentaldesk.app/quiz', W / 2, 1640)

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('no image'))), 'image/png'))
}

export type ScoreShare = 'shared' | 'saved' | 'cancelled' | 'failed'

/** Share sheet with the image where the phone allows it; on a computer, save the image and copy the link. */
export async function shareScore(quiz: QuizSummary, result: QuizResult): Promise<ScoreShare> {
  const url = personalLink(`/quiz/${quiz.id}`)
  const text = t.shareText(result.score, result.total, quiz.title, result.rank, result.players)
  let file: File | undefined
  try {
    file = new File([await scoreCard(quiz, result)], 'dental-desk-score.png', { type: 'image/png' })
  } catch {
    /* no image: share the words only */
  }
  try {
    if (file && navigator.canShare?.({ files: [file] })) {
      // with a file, many apps drop the separate url: keep it in the text
      await navigator.share({ files: [file], text: `${text} ${url}` })
      return 'shared'
    }
    if (typeof navigator.share === 'function') {
      await navigator.share({ text, url })
      return 'shared'
    }
  } catch (e) {
    if ((e as DOMException)?.name === 'AbortError') return 'cancelled'
  }
  // computer: download the card and copy the message
  try {
    if (file) {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(file)
      a.download = file.name
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 5000)
    }
    await navigator.clipboard.writeText(`${text} ${url}`)
    showToast(t.shareSaved)
    return 'saved'
  } catch {
    showToast(`${text} ${url}`)
    return 'failed'
  }
}

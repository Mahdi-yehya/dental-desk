import { describe, expect, it } from 'vitest'
import { quizEmail, renderEmail } from '../../supabase/functions/send-reminders/emails'

describe('quiz email', () => {
  it('says what, how long, and when it closes (Beirut time)', () => {
    const e = quizEmail({ id: 'q1', title: 'Oral Biology I · Dentin', questions: 15, time_limit_seconds: 480, closes_at: '2026-11-18T06:00:00Z' }, 'Nour Saheli')
    expect(e.subject).toBe('Test yourself: Oral Biology I · Dentin')
    expect(e.heading).toBe('Ready, Nour?')
    expect(e.lines.join(' ')).toContain('15 hard questions')
    expect(e.lines.join(' ')).toContain('8 minutes')
    expect(e.lines.join(' ')).toContain('Wednesday at 08:00')
    expect(e.cta.path).toBe('/quiz/q1')
    expect(renderEmail(e, 'https://x').html).toContain('/quiz/q1')
  })
})

describe('quiz last call', () => {
  it('reads like a short personal note with the link and deadline', async () => {
    const { quizLastCall, renderPlain } = await import('../../supabase/functions/send-reminders/emails')
    const e = quizLastCall({ id: 'q1', title: 'Oral Biology I · Dentin', questions: 15, time_limit_seconds: 480, closes_at: '2026-11-18T06:00:00Z' }, 'Nour Saheli')
    expect(e.key).toBe('email:quiz-last:q1')
    expect(e.subject).toBe('Before tomorrow’s exam')
    const { text, html } = renderPlain(e, 'https://x/unsub')
    expect(text).toContain('Hi Nour,')
    expect(text).toContain('closes at 8 am')
    expect(text).toContain('15 questions from the Dentin lectures')
    expect(text).toContain('https://thedentaldesk.app/quiz/q1')
    expect(text).toContain('Mahdi')
    expect(html).not.toContain('<img')
    console.log('\n' + text)
  })
})

describe('invite email', () => {
  it('carries the student’s own link and reads like a note', async () => {
    const { inviteEmail, renderPlain } = await import('../../supabase/functions/send-reminders/emails')
    const e = inviteEmail('9bfd711d-68dc-4cfe-af03-4186554d304a', 'invite-1', 'Nour Saheli')
    expect(e.key).toBe('email:invite-1')
    const { text } = renderPlain(e, 'https://x/unsub')
    expect(text).toContain('Hi Nour,')
    expect(text).toContain('https://thedentaldesk.app/?ref=9bfd711d')
    expect(text).toContain('Mahdi')
  })
})

describe('daily launch email', () => {
  it('teases today’s question and has one styled button to the app', async () => {
    const { dailyLaunchEmail, renderNote } = await import('../../supabase/functions/send-reminders/emails')
    const e = dailyLaunchEmail('Which muscle protrudes the mandible?', 'daily-launch', 'Nour Saheli')
    const { html, text } = renderNote(e, 'https://x/unsub')
    expect(text).toContain('Hi Nour,')
    expect(text).toContain('Today’s question: Which muscle protrudes the mandible?')
    expect(html).toContain('href="https://thedentaldesk.app/today" style="display:inline-block;background:#2b2723')
    expect(html).toContain('Mahdi')
  })
})

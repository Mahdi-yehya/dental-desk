/** Words for the feedback form, the student's own list, and the admin's Feedback tab. */
export const feedbackKinds = [
  { value: 'idea', label: 'Idea' },
  { value: 'bug', label: 'Something’s broken' },
  { value: 'other', label: 'Other' },
] as const

export type FeedbackKind = (typeof feedbackKinds)[number]['value']

export const feedbackText = {
  title: 'Feedback',
  intro: 'What should the app do better? Ideas, bugs, anything. Every message is read.',
  placeholder: {
    idea: 'e.g. Let us share exam dates with everyone in the course',
    bug: 'What happened, and what did you expect? e.g. The timer stops when I lock my phone',
    other: 'Anything you want to tell us',
  },
  linked: 'Sent with your name and email, so we can follow up.',
  send: 'Send feedback',
  sent: 'Thanks! We read every message.',
  limit: 'That’s a lot of feedback for one day. Try again tomorrow.',
  yours: 'Your feedback',
  status: { new: 'Received', done: 'Done' },
  todayLink: 'Have an idea for the app?',
  admin: { filters: { new: 'New', done: 'Done', all: 'All' }, empty: 'No feedback here.', markDone: 'Mark done', markNew: 'Mark new' },
}

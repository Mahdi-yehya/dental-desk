/** Words for the admin page, plus the mute lengths and announcement lengths it offers. */
export const adminText = {
  eyebrow: 'Admin',
  title: 'Run the app',
  tabs: { overview: 'Overview', students: 'Students', moderation: 'Moderation', announcements: 'Announcements', feedback: 'Feedback' },
  overview: {
    students: 'Students',
    newWeek: 'New this week',
    activeToday: 'Active today',
    activeWeek: 'Active this week',
    signups: 'Sign-ups',
    signupsHint: 'Last 30 days',
    chat: 'Chat activity',
    chatHint: 'Questions, replies and live messages per day, last 14 days',
    busiest: 'Busiest courses this week',
    quiet: 'No Chat activity this week yet.',
    classes: 'Class sizes',
    classesHint: 'Students with each course in their plan. Students only see a number once it reaches 5.',
    noClasses: 'No one has added courses to their plan yet.',
    table: 'See the numbers',
  },
  students: {
    search: 'Search by name or email',
    empty: 'No students match.',
    never: 'never',
    noName: 'No name set',
    mute: 'Mute from Chat',
    unmute: 'Unmute',
    more: 'More students',
    privacy: 'Grades, notes, files, exams and plans are never shown here.',
  },
  mute: {
    title: 'Mute from Chat',
    hint: 'They can still read Chat and use the rest of the app. They see the reason and when it ends.',
    reason: 'Reason (they’ll see this)',
    reasonPlaceholder: 'e.g. Posted a patient photo',
    confirm: 'Mute',
  },
  moderation: { reported: 'Reported', latest: 'Latest in Chat', muted: 'Muted students', noneMuted: 'Nobody is muted.' },
  announce: {
    new: 'New announcement',
    placeholder: 'e.g. Midterm week: good luck everyone. Chat will be quieter at night.',
    showFor: 'Show for',
    push: 'Also send a phone notification',
    pushHint: 'Only for important ones. Students can turn these off in Settings.',
    send: 'Post announcement',
    current: 'Showing now',
    past: 'Ended',
    end: 'End now',
    none: 'No announcements yet.',
  },
}

export const muteLengths = [
  { label: '1 day', days: 1 },
  { label: '1 week', days: 7 },
  { label: '1 month', days: 30 },
  { label: 'Until I unmute', days: null },
] as const

export const announcementLengths = [
  { label: '1 day', days: 1 },
  { label: '3 days', days: 3 },
  { label: '1 week', days: 7 },
  { label: 'Until I end it', days: null },
] as const

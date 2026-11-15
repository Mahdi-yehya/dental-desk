/** Words and limits for Chat: per course, a Questions board and a live chat room. */
export const chatText = {
  title: 'Chat',
  home: {
    eyebrow: 'Chat',
    title: 'Ask your class',
    threads: 'Your threads',
    mine: 'Your courses',
    all: 'All courses',
    search: 'Find a course',
    quiet: 'No posts yet',
    students: (n: number) => `${n} student${n === 1 ? '' : 's'}`,
  },
  tabs: { questions: 'Questions', live: 'Live chat' },
  board: {
    ask: 'Ask',
    search: 'Search this course',
    emptyTitle: 'Nothing here yet',
    emptyHint: 'Be the first to ask. Someone in your class probably wonders the same thing.',
    noMatch: 'No posts match.',
  },
  compose: {
    newTitle: 'New post',
    editTitle: 'Edit post',
    question: 'Your question',
    questionPlaceholder: 'e.g. How do I tell a 14 from a 15 on a model?',
    anonymous: 'Post anonymously',
    anonymousHint: 'Classmates see “A classmate”.',
    post: 'Post',
    save: 'Save',
  },
  live: {
    placeholder: 'Message',
    empty: 'No messages yet. Say hi to your class.',
    earlier: 'Earlier messages',
    newBelow: 'New messages',
    noName: 'Add your name in Settings first, so classmates know who’s talking.',
    slow: 'You’re sending a lot. Wait a few seconds.',
    names: 'Everyone sees your name here.',
  },
  reply: {
    placeholder: 'Write a reply',
    send: 'Send',
    empty: 'No replies yet. Know the answer? Help out.',
    closed: 'This post was deleted, so it can’t take new replies.',
  },
  photos: {
    add: 'Add photos',
    max: 4,
    rule: 'No patient faces, names or charts in photos.',
  },
  menu: {
    edit: 'Edit',
    delete: 'Delete',
    report: 'Report',
    remove: 'Remove',
    restore: 'Show again',
    who: 'Who posted this?',
  },
  report: {
    title: 'Report this?',
    hint: 'If 3 classmates report it, it’s hidden until it’s checked.',
    reason: 'What’s wrong? (optional)',
    send: 'Report',
    done: 'Reported. Thanks for keeping Chat friendly.',
  },
  reported: { title: 'Reported', empty: 'Nothing reported.', link: 'Reported posts' },
  deleted: '[deleted]',
  hidden: 'Hidden after reports',
  anonymous: 'A classmate',
  edited: 'edited',
  offline: 'Chat needs an internet connection.',
  signedOut: 'Sign in to chat with your class.',
  failed: 'Couldn’t reach Chat. Check your connection and try again.',
}

/**
 * The rules every student agrees to before using Chat. Bump `version` when they change,
 * so everyone sees and agrees to the new ones.
 */
export const chatCode = {
  version: 1,
  title: 'Chat rules',
  intro: 'Chat is for helping each other. A few rules keep it that way:',
  rules: [
    { title: 'No patient information', text: 'No faces, names, charts, X-rays or anything else that could identify a patient.' },
    { title: 'Be kind', text: 'No insults, harassment or making fun of anyone’s question. Every question is a fair question.' },
    { title: 'Keep it about studying', text: 'No spam, ads or selling.' },
    { title: 'No cheating', text: 'Don’t share questions or answers from an exam while it’s still going on.' },
    { title: 'Anonymous isn’t untraceable', text: 'Classmates can’t see who posted anonymously, but the person who runs the app can.' },
  ],
  outro: 'Posts that break the rules are removed, and accounts that keep breaking them can be removed too.',
  agree: 'I agree',
  link: 'Chat rules',
}

export const chatRules = {
  maxPhotos: 4,
  photoMaxPx: 1600,
  photoQuality: 0.8,
  /** the bucket's own limit is 3 MB */
  maxPhotoMB: 3,
  maxBody: 4000,
  maxMessage: 2000,
  pageSize: 30,
  messagePage: 50,
}

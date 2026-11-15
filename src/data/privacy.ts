/**
 * The privacy page's text. Keep it true to how the app works: update it whenever
 * what we store, where, or who can see it changes (and bump `updated`).
 */
export const privacy = {
  updated: '15 November 2026',
  intro:
    'This page explains, in plain words, what the app saves, where it’s kept, and who can see it. The short version: your study data is yours, only you can see it, and you can delete it any time.',
  sections: [
    {
      title: 'What we save',
      points: [
        'Your account: your email address and a password. Your password is stored scrambled (hashed) by our sign-in provider, so nobody, including us, can read it.',
        'Your profile: the name you give and your year.',
        'What you add to the app: courses, marks and grades, course notes, preclinic requirements, flashcards, exams, to-dos, your weekly schedule, focus-timer sessions, your settings, and your conversation with the grades assistant.',
        'Files you upload to a course (slides, PDFs, photos). Photos are made smaller before upload to save space.',
        'If you share with your class: the deck’s cards (not your study progress) or the past question, its course, and your name unless you choose to share without it.',
        'If you turn on reminders: this device’s notification address and your time zone, so we can send exam and flashcard reminders. Turn them off any time in Settings → Reminders.',
      ],
    },
    {
      title: 'Where it’s kept',
      points: [
        'On your device, so the app is fast and works offline.',
        'In your account on Supabase, our database provider, on servers in Frankfurt, Germany (EU). This is what lets your data follow you to your other devices.',
        'Uploaded files are kept in private storage on Supabase, also in Frankfurt. They’re not on your device; each one opens through a private link that stops working after an hour.',
        'The website itself is delivered by Netlify, and the fonts by Google Fonts. Like any website host, they may briefly log technical details such as your IP address to deliver the page. They don’t receive your study data.',
      ],
    },
    {
      title: 'Who can see it',
      points: [
        'Only you. The database checks every request and only ever returns your own data to your own account. Other students can’t see anything of yours, including your files.',
        'The one exception is what you choose to share with your class (a deck or a past question). Every signed-in student can see it straight away, with your name unless you shared without it. Mahdi Yehya can remove anything shared that breaks the rules. Classmates can save a copy of a shared deck. Stop sharing or delete it any time; copies already saved stay with those students.',
        'Mahdi Yehya, who runs the app, has administrator access to the database to keep it working. We don’t look through your content, and we never share it.',
        'The grades assistant runs entirely on your device. Your marks are not sent to any AI service.',
        'Reminders are sent by our server using your exam dates and how many flashcards are due. Your phone’s notification service (Apple or Google) delivers them.',
      ],
    },
    {
      title: 'What we don’t do',
      points: [
        'No ads.',
        'No selling or sharing your data with anyone.',
        'No tracking or analytics tools following you around.',
        'No tracking cookies. The app uses your browser’s storage only to keep you signed in and to save your data.',
      ],
    },
    {
      title: 'Your choices',
      points: [
        'Download a copy of everything: Settings → Backup → Download backup. (Uploaded files aren’t in the backup file; open them from the course to save them.)',
        'Sign out to remove your data from a device. It stays safe in your account.',
        'Delete your account: Settings → Account → Delete account. This permanently erases your account and everything in it, including your files and everything you shared with your class, on every device. It can’t be undone.',
      ],
    },
    {
      title: 'Changes',
      points: ['If we change how the app handles your data, we’ll update this page and the date at the top.'],
    },
  ],
}

/**
 * The privacy page's text. Keep it true to how the app works: update it whenever
 * what we store, where, or who can see it changes (and bump `updated`).
 */
export const privacy = {
  updated: '15 November 2026',
  intro:
    'This page explains, in plain words, what the app saves, where it’s kept, and who can see it. The short version: your study data is yours and only you can see it. What you post in Chat is the one thing your classmates see. You can delete any of it any time.',
  sections: [
    {
      title: 'What we save',
      points: [
        'Your account: your email address and a password. Your password is stored scrambled (hashed) by our sign-in provider, so nobody, including us, can read it.',
        'Your profile: the name you give and your year.',
        'What you add to the app: courses, marks and grades, course notes, preclinic requirements, exams, to-dos, your weekly schedule, focus-timer sessions, your settings, and your conversation with the grades assistant.',
        'Files you upload to a course (slides, PDFs, photos). Photos are made smaller before upload to save space.',
        'What you post in Chat: your questions, replies, live chat messages and photos, the course they’re in, and your name (on questions and replies you can post anonymously instead; live chat messages always show your name). Which questions and replies are yours is saved separately (see “Who can see it”). If you report something, we save the report and your reason.',
        'Feedback you send: your message, what kind it is (idea, problem, other), the kind of device you were on (like “iPhone”), and your account, so Mahdi Yehya can follow up. Only he sees it.',
        'If you turn on reminders: this device’s notification address and your time zone, so we can send exam reminders, Chat reply alerts and the occasional important announcement. Turn any of them off in Settings → Reminders.',
      ],
    },
    {
      title: 'Where it’s kept',
      points: [
        'On your device, so the app is fast and works offline.',
        'In your account on Supabase, our database provider, on servers in Frankfurt, Germany (EU). This is what lets your data follow you to your other devices.',
        'Uploaded course files are kept in private storage on Supabase, also in Frankfurt. They’re not on your device; each one opens through a private link that stops working after an hour.',
        'Chat photos are kept on Supabase in Frankfurt too, under random names. Each opens through a long link that can’t be guessed, and that link doesn’t say who posted it. Anyone who has a photo’s link can open it, so only post photos you’d be fine with classmates sharing. Never post patient faces, names or records.',
        'The website itself is delivered by Netlify, and the fonts by Google Fonts. Like any website host, they may briefly log technical details such as your IP address to deliver the page. They don’t receive your study data.',
      ],
    },
    {
      title: 'Who can see it',
      points: [
        'Your study data: only you. The database checks every request and only ever returns your own data to your own account. Other students can’t see your grades, notes, files, exams or plans.',
        'Chat: every signed-in student can read what you post, straight away, with your name. In Questions you can post anonymously: classmates see “A classmate” and can’t find out it was you. Mahdi Yehya, who runs the app, can see who wrote an anonymous post, so harassment can be traced. Live chat messages always show your name.',
        'Reports: only Mahdi Yehya sees who reported what. When 3 different students report a question, reply or message, it’s hidden until he checks it. He can remove anything in Chat that breaks the rules.',
        'Mahdi Yehya, who runs the app, has administrator access to the database to keep it working. His admin page shows each student’s name, email, year, when they joined, when their account last saved something, and how many Chat posts they’ve made, plus app-wide totals. It never shows your grades, notes, files, exams or plans. We don’t look through your content, and we never share it.',
        'If you break the Chat rules, you can be muted from posting in Chat for a while. You’ll see why and until when, and you can still read Chat and use everything else.',
        'The grades assistant runs entirely on your device. Your marks are not sent to any AI service.',
        'Reminders and alerts are sent by our server using your exam dates and replies to your Chat threads. Your phone’s notification service (Apple or Google) delivers them.',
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
        'Download a copy of everything: Settings → Backup → Download backup. (Uploaded files and Chat posts aren’t in the backup file.)',
        'Edit or delete your questions and replies, and delete your live chat messages, from their … menu. Deleting a question that has replies erases your text and photos and leaves “[deleted]”, so the answers others wrote stay.',
        'Sign out to remove your data from a device. It stays safe in your account.',
        'Delete your account: Settings → Account → Delete account. This permanently erases your account and everything in it, including your files and your Chat questions, replies, messages and photos, on every device. It can’t be undone.',
      ],
    },
    {
      title: 'Changes',
      points: ['If we change how the app handles your data, we’ll update this page and the date at the top.'],
    },
  ],
}

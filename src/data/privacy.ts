/**
 * The privacy page's text. Keep it true to how the app works: update it whenever
 * what we store, where, or who can see it changes (and bump `updated`).
 */
export const privacy = {
  updated: '17 November 2026',
  intro:
    'This page explains, in plain words, what the app saves, where it’s kept, and who can see it. The short version: your study data is yours, and other students can’t see it. What you post in Chat is the one thing your classmates see. Mahdi Yehya, who runs the app, can see your courses and marks and how long you use the app. You can delete any of it any time.',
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
        'How long you use the app: the minutes per day it’s open on your screen and in use. Not what you do in it.',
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
        'The website itself is delivered by Cloudflare, and the fonts by Google Fonts. Like any website host, they may briefly log technical details such as your IP address to deliver the page. They don’t receive your study data.',
      ],
    },
    {
      title: 'Who can see it',
      points: [
        'Your study data: other students can’t see it. The database checks every request and only ever returns your own data to your own account, so classmates can’t see your grades, notes, files, exams or plans.',
        'Chat: every signed-in student can read what you post, straight away, with your name. In Questions you can post anonymously: classmates see “A classmate” and can’t find out it was you. Mahdi Yehya, who runs the app, can see who wrote an anonymous post, so harassment can be traced. Live chat messages always show your name.',
        'Reports: only Mahdi Yehya sees who reported what. When 3 different students report a question, reply or message, it’s hidden until he checks it. He can remove anything in Chat that breaks the rules.',
        'Mahdi Yehya, who runs the app, has administrator access to the database to keep it working. His admin page shows each student’s name, email, year, when they joined, when they were last active, how many Chat posts they’ve made, their courses and marks (with SGPA and CGPA), their quiz challenge scores and answers, and how many minutes a day they use the app, plus app-wide totals. It never shows your notes, files, exams, to-dos or plans. He uses this to understand how the app is used and to improve it, and never shares it with anyone.',
        'Quiz challenges: when you take one, your full name, score and time show on its leaderboard to every signed-in student (the quiz says so before you start). Your individual answers are only shown to you and to Mahdi Yehya.',
        'Question of the day: once you’re on a streak, your full name and streak length show on the streak leaderboard to every signed-in student. Which answer you picked is only shown to you and to Mahdi Yehya.',
        'Invite links: your invite link carries a short code from your account. When a classmate makes an account through it, you see their first name under “You brought” in Settings. Nothing else about them is shown to you.',
        'If you break the Chat rules, you can be muted from posting in Chat for a while. You’ll see why and until when, and you can still read Chat and use everything else.',
        'The grades assistant runs entirely on your device. Your marks are not sent to any AI service.',
        'Reminders and alerts are sent by our server using your exam dates and replies to your Chat threads. Your phone’s notification service (Apple or Google) delivers notifications.',
        'Reminder emails go to your account email: before and after exams you added, a Sunday summary with your SGPA and CGPA, and one reminder if you haven’t opened the app for a week. Our server writes them from your exams and marks, and Resend, our email provider, delivers them. Nobody reads them.',
      ],
    },
    {
      title: 'What we don’t do',
      points: [
        'No ads.',
        'No selling or sharing your data with anyone.',
        'No outside tracking or analytics tools. The only thing counted is how many minutes a day you use the app.',
        'No tracking cookies. The app uses your browser’s storage only to keep you signed in and to save your data.',
      ],
    },
    {
      title: 'Your choices',
      points: [
        'Download a copy of everything: Settings → Backup → Download backup. (Uploaded files and Chat posts aren’t in the backup file.)',
        'Edit or delete your questions and replies, and delete your live chat messages, from their … menu. Deleting a question that has replies erases your text and photos and leaves “[deleted]”, so the answers others wrote stay.',
        'Turn reminder emails off in Settings → Reminders, or with the “Stop these emails” link at the bottom of any of them.',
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

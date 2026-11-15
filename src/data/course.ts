/** Words and limits for a course's page: its tabs, empty states and file rules. */
export const courseTabs = [
  { value: 'marks', label: 'Marks' },
  { value: 'notes', label: 'Notes & files' },
  { value: 'requirements', label: 'Requirements' },
  { value: 'questions', label: 'Questions' },
] as const

export type CourseTab = (typeof courseTabs)[number]['value']

export const courseText = {
  notes: {
    title: 'Notes',
    empty: 'Lecture points, what the doctor said will come in the exam, anything.',
    newNote: 'New note',
  },
  files: {
    title: 'Files',
    empty: 'Slides, PDFs and photos of the board, kept with this course.',
    offline: 'Files need an internet connection. Your notes still work offline.',
    noAccount: 'Files are saved to your account, so they need you to be signed in.',
    deleteConfirm: 'It can’t be undone.',
  },
  requirements: {
    title: 'Requirements',
    empty: 'Add the lab or clinic work this course asks for, like “Class I preparation ×5”, and tick each one off as it’s signed.',
    add: 'Add requirement',
  },
}

export const fileRules = {
  /** biggest single upload; the storage bucket enforces the same limit */
  maxFileMB: 15,
  /** total space per student (the free plan's storage is shared by everyone) */
  perStudentMB: 150,
  /** photos are shrunk to this size before upload */
  photoMaxPx: 2000,
  photoQuality: 0.8,
  accept: '.pdf,.docx,.pptx,image/*',
  mimeTypes: [
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/heic',
    'image/heif',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  ],
}

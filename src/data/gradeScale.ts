/**
 * The university's grading system (from the course slides). Everyone using the app is at this university.
 * Used for GPA, SGPA (semester) and CGPA (cumulative).
 * Edit here if the scale ever changes.
 */
export interface GradeBand {
  letter: string
  min: number
  max: number
  points: number
  mustRepeat?: boolean
}

export const gradeScale: GradeBand[] = [
  { letter: 'A+', min: 95, max: 100, points: 4.0 },
  { letter: 'A', min: 90, max: 94, points: 4.0 },
  { letter: 'A-', min: 86, max: 89, points: 3.67 },
  { letter: 'B+', min: 83, max: 85, points: 3.33 },
  { letter: 'B', min: 80, max: 82, points: 3.0 },
  { letter: 'B-', min: 76, max: 79, points: 2.67 },
  { letter: 'C+', min: 73, max: 75, points: 2.33 },
  { letter: 'C', min: 70, max: 72, points: 2.0 },
  { letter: 'C-', min: 65, max: 69, points: 1.67 },
  { letter: 'D', min: 60, max: 64, points: 1.33 },
  { letter: 'F', min: 0, max: 59, points: 0, mustRepeat: true },
]

export const MAX_GPA = 4

/** Words for the question of the day: one hard dentistry question a day, a streak, a leaderboard. */
export const dailyText = {
  eyebrow: 'Question of the day',
  streak: (n: number) => (n === 1 ? '1-day streak' : `${n}-day streak`),
  noStreak: 'Start a streak',
  hint: 'One question a day. Answer every day to keep your streak.',
  oneTry: (players: number) => (players ? `One try · ${players} classmate${players === 1 ? '' : 's'} answered today` : 'One try · be the first to answer today'),
  streakLabel: (n: number) => (n === 1 ? 'day streak' : 'day streak'),
  nextIn: (left: string) => `New question in ${left}`,
  rightTitle: 'Correct!',
  wrongTitle: 'Not quite',
  right: 'Right!',
  wrong: 'Not quite',
  todayStats: (right: number, players: number) => `${Math.round((right / players) * 100)}% of ${players} got it right today`,
  board: 'Longest streaks',
  boardHint: 'Your name shows here once you’re on a streak',
  tomorrow: 'Next question tomorrow',
  admin: {
    title: 'Question of the day',
    empty: 'No daily questions yet.',
    noAnswers: 'Nobody has answered yet.',
    right: (r: number, p: number) => `${r}/${p} right`,
  },
}

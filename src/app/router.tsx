import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppLayout } from './AppLayout'
import { LandingPage } from '../features/landing/LandingPage'
import { LoginPage } from '../features/auth/LoginPage'
import { ResetPasswordPage } from '../features/auth/ResetPasswordPage'
import { RequireAuth } from '../features/auth/RequireAuth'
import { PrivacyPage } from '../features/legal/PrivacyPage'
import { TodayPage } from '../features/today/TodayPage'
import { DecksPage } from '../features/flashcards/DecksPage'
import { DeckPage } from '../features/flashcards/DeckPage'
import { StudySession } from '../features/flashcards/StudySession'
import { ExamsPage } from '../features/exams/ExamsPage'
import { GradesPage } from '../features/grades/GradesPage'
import { CoursePage } from '../features/course/CoursePage'
import { PlannerPage } from '../features/planner/PlannerPage'
import { SettingsPage } from '../features/settings/SettingsPage'
import { SetupPage } from '../features/setup/SetupPage'
import { ReviewPage } from '../features/class/ReviewPage'

export const router = createBrowserRouter([
  // public: the front page and the sign-in screens
  { path: '/', element: <LandingPage /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/reset-password', element: <ResetPasswordPage /> },
  { path: '/privacy', element: <PrivacyPage /> },

  // everything else needs an account
  {
    element: <RequireAuth />,
    children: [
      { path: '/setup', element: <SetupPage /> },
      {
        element: <AppLayout />,
        children: [
          { path: '/today', element: <TodayPage /> },
          { path: '/flashcards', element: <DecksPage /> },
          { path: '/flashcards/:deckId', element: <DeckPage /> },
          { path: '/flashcards/:deckId/study', element: <StudySession /> },
          { path: '/exams', element: <ExamsPage /> },
          { path: '/grades', element: <GradesPage /> },
          { path: '/grades/:courseId', element: <CoursePage /> },
          { path: '/planner', element: <PlannerPage /> },
          { path: '/review', element: <ReviewPage /> },
          { path: '/settings', element: <SettingsPage /> },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])

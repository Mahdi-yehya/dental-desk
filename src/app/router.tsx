import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppLayout } from './AppLayout'
import { LandingPage } from '../features/landing/LandingPage'
import { LoginPage } from '../features/auth/LoginPage'
import { ResetPasswordPage } from '../features/auth/ResetPasswordPage'
import { RequireAuth } from '../features/auth/RequireAuth'
import { PrivacyPage } from '../features/legal/PrivacyPage'
import { UnsubscribePage } from '../features/unsubscribe/UnsubscribePage'
import { QuizListPage } from '../features/quiz/QuizListPage'
import { QuizPage } from '../features/quiz/QuizPage'
import { TodayPage } from '../features/today/TodayPage'
import { ChatHome } from '../features/chat/ChatHome'
import { CourseBoard } from '../features/chat/CourseBoard'
import { ThreadPage } from '../features/chat/ThreadPage'
import { AdminPage } from '../features/admin/AdminPage'
import { ExamsPage } from '../features/exams/ExamsPage'
import { GradesPage } from '../features/grades/GradesPage'
import { CoursePage } from '../features/course/CoursePage'
import { PlannerPage } from '../features/planner/PlannerPage'
import { SettingsPage } from '../features/settings/SettingsPage'
import { SetupPage } from '../features/setup/SetupPage'

export const router = createBrowserRouter([
  // public: the front page and the sign-in screens
  { path: '/', element: <LandingPage /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/reset-password', element: <ResetPasswordPage /> },
  { path: '/privacy', element: <PrivacyPage /> },
  { path: '/unsubscribe', element: <UnsubscribePage /> },

  // everything else needs an account
  {
    element: <RequireAuth />,
    children: [
      { path: '/setup', element: <SetupPage /> },
      {
        element: <AppLayout />,
        children: [
          { path: '/today', element: <TodayPage /> },
          { path: '/chat', element: <ChatHome /> },
          { path: '/chat/reported', element: <Navigate to="/admin?tab=moderation" replace /> },
          { path: '/admin', element: <AdminPage /> },
          { path: '/chat/post/:postId', element: <ThreadPage /> },
          { path: '/chat/:code', element: <CourseBoard view="questions" /> },
          { path: '/chat/:code/live', element: <CourseBoard view="live" /> },
          // old links from before Chat
          { path: '/flashcards/*', element: <Navigate to="/chat" replace /> },
          { path: '/exams', element: <ExamsPage /> },
          { path: '/grades', element: <GradesPage /> },
          { path: '/grades/:courseId', element: <CoursePage /> },
          { path: '/planner', element: <PlannerPage /> },
          { path: '/quiz', element: <QuizListPage /> },
          { path: '/quiz/:quizId', element: <QuizPage /> },
          { path: '/settings', element: <SettingsPage /> },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])

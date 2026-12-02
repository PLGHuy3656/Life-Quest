import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/shell/AppShell'
import { AlbumPage } from '@/features/album/AlbumPage'
import { AiStudioPage } from '@/features/ai-studio/AiStudioPage'
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage'
import { LoginPage } from '@/features/auth/LoginPage'
import { ProtectedRoute } from '@/features/auth/ProtectedRoute'
import { RegisterPage } from '@/features/auth/RegisterPage'
import { ResetPasswordPage } from '@/features/auth/ResetPasswordPage'
import { CalendarPage } from '@/features/calendar/CalendarPage'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { FriendsHubPage } from '@/features/friends/FriendsHubPage'
import { LandingPage } from '@/features/landing/LandingPage'
import { LoadingPage } from '@/features/loading/LoadingPage'
import { MessagesPage } from '@/features/messages/MessagesPage'
import { NotificationsPage } from '@/features/notifications/NotificationsPage'
import { ProfileBoundaryPage } from '@/features/profile/ProfileBoundaryPage'
import { PostDetailPage } from '@/features/dashboard/PostDetailPage'
import { SettingsPage } from '@/features/settings/SettingsPage'
import { ShopHubPage } from '@/features/shop/ShopHubPage'
import { ShopTopUpPage } from '@/features/shop/ShopTopUpPage'
import { WardrobePage } from '@/features/wardrobe/WardrobePage'
import { FocusModePage } from '@/features/work/FocusModePage'
import { HabitsPage } from '@/features/work/HabitsPage'
import { QuestDetailPage } from '@/features/work/QuestDetailPage'
import { QuestsPage } from '@/features/work/QuestsPage'
import { TaskDetailPage } from '@/features/work/TaskDetailPage'
import { WorkPage } from '@/features/work/WorkPage'

export function AppRoutes() {
  return (
    <Routes>
      {/* Public Auth Routes (outside AppShell; no FloatingChatHost or ChibiFox) */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/loading" element={<LoadingPage />} />
      <Route path="/welcome" element={<LandingPage />} />
      <Route path="/index" element={<LandingPage />} />

      <Route
        path="/work/tasks/:taskId/focus"
        element={
          <ProtectedRoute mode="workspace">
            <FocusModePage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/*"
        element={
          <AppShell>
            <Routes>
              <Route
                path="/"
                element={
                  <ProtectedRoute mode="workspace">
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/work" element={<Navigate to="/work/tasks" replace />} />
              <Route
                path="/work/tasks"
                element={
                  <ProtectedRoute mode="workspace">
                    <WorkPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/work/tasks/:taskId"
                element={
                  <ProtectedRoute mode="workspace">
                    <TaskDetailPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/work/habits"
                element={
                  <ProtectedRoute mode="workspace">
                    <HabitsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/work/quests"
                element={
                  <ProtectedRoute mode="workspace">
                    <QuestsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/work/quests/:questId"
                element={
                  <ProtectedRoute mode="workspace">
                    <QuestDetailPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/ai-studio"
                element={
                  <ProtectedRoute mode="workspace">
                    <AiStudioPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/calendar"
                element={
                  <ProtectedRoute mode="workspace">
                    <CalendarPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute mode="workspace">
                    <ProfileBoundaryPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile/:userId"
                element={
                  <ProtectedRoute mode="workspace">
                    <ProfileBoundaryPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/posts/:postId"
                element={
                  <ProtectedRoute mode="workspace">
                    <PostDetailPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/friends"
                element={
                  <ProtectedRoute mode="workspace">
                    <FriendsHubPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/friends/requests"
                element={
                  <ProtectedRoute mode="workspace">
                    <FriendsHubPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/friends/suggestions"
                element={
                  <ProtectedRoute mode="workspace">
                    <FriendsHubPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/notifications"
                element={
                  <ProtectedRoute mode="workspace">
                    <NotificationsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/challenges" element={<Navigate to="/work/habits" replace />} />
              <Route path="/challenges/*" element={<Navigate to="/work/habits" replace />} />
              <Route
                path="/album"
                element={
                  <ProtectedRoute mode="workspace">
                    <AlbumPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/album/gallery"
                element={
                  <ProtectedRoute mode="workspace">
                    <AlbumPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/album/timeline"
                element={
                  <ProtectedRoute mode="workspace">
                    <AlbumPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/album/shared/:albumId"
                element={
                  <ProtectedRoute mode="workspace">
                    <AlbumPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/album/:albumId"
                element={
                  <ProtectedRoute mode="workspace">
                    <AlbumPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/settings"
                element={
                  <ProtectedRoute mode="workspace">
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/messages"
                element={
                  <ProtectedRoute mode="workspace">
                    <MessagesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/messages/*"
                element={
                  <ProtectedRoute mode="workspace">
                    <MessagesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/wardrobe/*"
                element={
                  <ProtectedRoute mode="workspace">
                    <WardrobePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/shop"
                element={
                  <ProtectedRoute mode="workspace">
                    <ShopHubPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/shop/wallet"
                element={
                  <ProtectedRoute mode="workspace">
                    <ShopHubPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/shop/topup"
                element={
                  <ProtectedRoute mode="workspace">
                    <ShopTopUpPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/shop/profile"
                element={
                  <ProtectedRoute mode="workspace">
                    <ShopHubPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/shop/fox" element={<Navigate to="/wardrobe/shop" replace />} />
              <Route path="/preview/social-first" element={<Navigate to="/" replace />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AppShell>
        }
      />
    </Routes>
  )
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}

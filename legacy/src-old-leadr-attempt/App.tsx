import { Routes, Route, Navigate } from 'react-router-dom'
import { useStore } from './store'
import { AppLayout } from './components/layout/AppLayout'
import { Login } from './pages/Login'
import { Dashboard } from './pages/Dashboard'
import { Meetings } from './pages/Meetings'
import { Goals } from './pages/Goals'
import { Feedback } from './pages/Feedback'
import { Recognition } from './pages/Recognition'
import { Team } from './pages/Team'
import { Surveys } from './pages/Surveys'
import { Analytics } from './pages/Analytics'
import { Development } from './pages/Development'
import { Announcements } from './pages/Announcements'
import { LearningHub } from './pages/LearningHub'
import { Prayer } from './pages/Prayer'
import { Profile } from './pages/Profile'
import { Admin } from './pages/Admin'
import { Settings } from './pages/Settings'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useStore((s) => s.isAuthenticated)
  if (!isAuthenticated) return <Navigate to="/login" replace />
  return <>{children}</>
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useStore((s) => s.isAuthenticated)
  if (isAuthenticated) return <Navigate to="/dashboard" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />

      <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/meetings" element={<Meetings />} />
        <Route path="/goals" element={<Goals />} />
        <Route path="/feedback" element={<Feedback />} />
        <Route path="/recognition" element={<Recognition />} />
        <Route path="/team" element={<Team />} />
        <Route path="/surveys" element={<Surveys />} />
        <Route path="/analytics" element={<Analytics />} />
        <Route path="/development" element={<Development />} />
        <Route path="/announcements" element={<Announcements />} />
        <Route path="/learning" element={<LearningHub />} />
        <Route path="/prayer" element={<Prayer />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/settings" element={<Settings />} />
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}

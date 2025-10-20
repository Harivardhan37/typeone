import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { Toaster } from 'react-hot-toast'

// Auth Pages
import Login from './pages/Login'
import AdminLogin from './pages/auth/AdminLogin'
import TrainerLogin from './pages/auth/TrainerLogin'
import LandingPage from './pages/auth/LandingPage'
import Register from './pages/Register'

// Member Pages
import MemberDashboard from './pages/member/Dashboard'
import Workouts from './pages/member/Workouts'
import Goals from './pages/member/Goals'
import Health from './pages/member/Health'
import MemberBookings from './pages/member/Bookings'

// Trainer Pages
import TrainerDashboard from './pages/trainer/Dashboard'
import Members from './pages/trainer/Members'
import Schedule from './pages/trainer/Schedule'
import SessionParticipants from './pages/trainer/SessionParticipants'

// Admin Pages
import AdminDashboard from './pages/admin/Dashboard'
import Users from './pages/admin/Users'
import Slots from './pages/admin/Slots'
import Reports from './pages/admin/Reports'
import AdminBookings from './pages/admin/Bookings'
import Settings from './pages/admin/Settings'

// Layout
import Layout from './components/Layout'
import RoleRedirect from './components/RoleRedirect'

// Protected Route Component
const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-primary-600 mx-auto mb-4"></div>
          <p className="text-gray-600 font-medium">Loading...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/" replace />
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />
  }

  return children
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Toaster position="top-right" />
        <Routes>
          {/* Landing Page */}
          <Route path="/" element={<LandingPage />} />
          
          {/* Auth Routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/trainer/login" element={<TrainerLogin />} />
          <Route path="/register" element={<Register />} />

          {/* Role-based redirect for authenticated users */}
          <Route
            path="/redirect"
            element={
              <ProtectedRoute>
                <RoleRedirect />
              </ProtectedRoute>
            }
          />

          {/* Member Routes */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute allowedRoles={['member']}>
                <Layout>
                  <MemberDashboard />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/workouts"
            element={
              <ProtectedRoute allowedRoles={['member']}>
                <Layout>
                  <Workouts />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/goals"
            element={
              <ProtectedRoute allowedRoles={['member']}>
                <Layout>
                  <Goals />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/health"
            element={
              <ProtectedRoute allowedRoles={['member']}>
                <Layout>
                  <Health />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/bookings"
            element={
              <ProtectedRoute allowedRoles={['member']}>
                <Layout>
                  <MemberBookings />
                </Layout>
              </ProtectedRoute>
            }
          />

          {/* Trainer Routes */}
          <Route
            path="/trainer/dashboard"
            element={
              <ProtectedRoute allowedRoles={['trainer']}>
                <Layout>
                  <TrainerDashboard />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/trainer/members"
            element={
              <ProtectedRoute allowedRoles={['trainer']}>
                <Layout>
                  <Members />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/trainer/schedule"
            element={
              <ProtectedRoute allowedRoles={['trainer']}>
                <Layout>
                  <Schedule />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/trainer/sessions/:slot_instance_id/participants"
            element={
              <ProtectedRoute allowedRoles={['trainer']}>
                <Layout>
                  <SessionParticipants />
                </Layout>
              </ProtectedRoute>
            }
          />

          {/* Admin Routes */}
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <Layout>
                  <AdminDashboard />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <Layout>
                  <Users />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/slots"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <Layout>
                  <Slots />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/reports"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <Layout>
                  <Reports />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/bookings"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <Layout>
                  <AdminBookings />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/settings"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <Layout>
                  <Settings />
                </Layout>
              </ProtectedRoute>
            }
          />

          {/* Error Routes */}
          <Route
            path="/unauthorized"
            element={
              <div className="min-h-screen flex items-center justify-center bg-gray-100">
                <div className="text-center">
                  <h1 className="text-6xl font-bold text-red-600 mb-4">403</h1>
                  <p className="text-xl text-gray-700 mb-4">Access Denied</p>
                  <p className="text-gray-600 mb-8">
                    You don't have permission to access this page.
                  </p>
                  <a
                    href="/"
                    className="inline-block px-6 py-3 bg-primary-600 hover:bg-primary-700 text-white font-medium rounded-lg transition-colors"
                  >
                    Go to Home
                  </a>
                </div>
              </div>
            }
          />

          <Route
            path="*"
            element={
              <div className="min-h-screen flex items-center justify-center bg-gray-100">
                <div className="text-center">
                  <h1 className="text-6xl font-bold text-gray-800 mb-4">404</h1>
                  <p className="text-xl text-gray-700 mb-4">Page Not Found</p>
                  <a
                    href="/"
                    className="inline-block px-6 py-3 bg-primary-600 hover:bg-primary-700 text-white font-medium rounded-lg transition-colors"
                  >
                    Go Home
                  </a>
                </div>
              </div>
            }
          />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
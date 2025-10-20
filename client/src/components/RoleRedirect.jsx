import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

const RoleRedirect = () => {
  const { user, loading } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (!loading && user) {
      // Redirect based on user role
      switch (user.role) {
        case 'member':
          navigate('/dashboard', { replace: true })
          break
        case 'trainer':
          navigate('/trainer/dashboard', { replace: true })
          break
        case 'admin':
          navigate('/admin/dashboard', { replace: true })
          break
        default:
          navigate('/', { replace: true })
      }
    } else if (!loading && !user) {
      navigate('/', { replace: true })
    }
  }, [user, loading, navigate])

  // Show loading while redirecting
  return (
    <div className="flex items-center justify-center h-screen bg-gray-100">
      <div className="text-center">
        <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-primary-600 mx-auto mb-4"></div>
        <p className="text-gray-600 font-medium">Redirecting...</p>
      </div>
    </div>
  )
}

export default RoleRedirect

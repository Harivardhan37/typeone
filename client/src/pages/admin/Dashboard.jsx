import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom' // Import Link for SPA navigation
import { api } from '../../services/api'
import { 
  UsersIcon, 
  CalendarIcon, 
  BarChart3,
  TrendingUp,
  BarChartIcon
} from 'lucide-react'

const AdminDashboard = () => {
  const [dashboardData, setDashboardData] = useState({
    stats: {
      users: [],
      todayBookings: 0,
      activeSlots: 0,
      gymCapacity: { total_capacity: 0, booked_spots: 0 }
    },
    recentBookings: []
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchDashboardData()
  }, [])

  const fetchDashboardData = async () => {
    try {
      // No need to set loading(true) here, it's already true on mount
      const response = await api.get('/admin/dashboard')
      setDashboardData(response.data)
    } catch (error) {
      console.error('Failed to fetch admin dashboard:', error)
    } finally {
      setLoading(false)
    }
  }

  // Memoize the total users calculation
  const totalUsers = useMemo(() => {
    return dashboardData.stats.users.reduce((sum, user) => sum + parseInt(user.count, 10), 0)
  }, [dashboardData.stats.users])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
        <p className="text-gray-600">Overview of your fitness center</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-blue-100 rounded-lg">
              <UsersIcon className="h-6 w-6 text-blue-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Total Users</p>
              <p className="text-2xl font-bold text-gray-900">
                {totalUsers}
              </p>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-green-100 rounded-lg">
              <CalendarIcon className="h-6 w-6 text-green-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Today's Bookings</p>
              <p className="text-2xl font-bold text-gray-900">{dashboardData.stats.todayBookings}</p>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-purple-100 rounded-lg">
              <BarChart3 className="h-6 w-6 text-purple-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Active Slots</p>
              <p className="text-2xl font-bold text-gray-900">{dashboardData.stats.activeSlots}</p>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-orange-100 rounded-lg">
              <TrendingUp className="h-6 w-6 text-orange-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Gym Capacity</p>
              <p className="text-2xl font-bold text-gray-900">
                {dashboardData.stats.gymCapacity.booked_spots}/{dashboardData.stats.gymCapacity.total_capacity}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* User Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">User Distribution</h3>
          <div className="space-y-3">
            {dashboardData.stats.users.map((user) => (
              <div key={user.role} className="flex items-center justify-between">
                <div className="flex items-center">
                  <div className={`p-2 rounded-lg ${
                    user.role === 'member' ? 'bg-blue-100' :
                    user.role === 'trainer' ? 'bg-green-100' :
                    'bg-purple-100'
                  }`}>
                    <UsersIcon className={`h-5 w-5 ${
                      user.role === 'member' ? 'text-blue-600' :
                      user.role === 'trainer' ? 'text-green-600' :
                      'text-purple-600'
                    }`} />
                  </div>
                  <div className="ml-3">
                    <p className="font-medium text-gray-900 capitalize">{user.role}s</p>
                  </div>
                </div>
                <span className="text-2xl font-bold text-gray-900">{user.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Recent Bookings</h3>
          {dashboardData.recentBookings.length === 0 ? (
            <div className="text-center py-8">
              <CalendarIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600">No recent bookings</p>
            </div>
          ) : (
            <div className="space-y-3">
              {dashboardData.recentBookings.slice(0, 5).map((booking) => (
                <div key={booking.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div>
                    <p className="font-medium text-gray-900">{booking.slot_name}</p>
                    <p className="text-sm text-gray-600">{booking.member_name}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-gray-600">
                      {new Date(booking.date).toLocaleDateString()}
                    </p>
                    <p className="text-sm text-gray-600">{booking.start_time}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link
            to="/admin/users"
            className="flex items-center p-4 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
          >
            <UsersIcon className="h-8 w-8 text-blue-600 mr-3" />
            <div>
              <p className="font-medium text-blue-900">Manage Users</p>
              <p className="text-sm text-blue-700">Add, edit, or remove users</p>
            </div>
          </Link>
          
          <Link
            to="/admin/slots"
            className="flex items-center p-4 bg-green-50 rounded-lg hover:bg-green-100 transition-colors"
          >
            <CalendarIcon className="h-8 w-8 text-green-600 mr-3" />
            <div>
              <p className="font-medium text-green-900">Manage Slots</p>
              <p className="text-sm text-green-700">Create and schedule sessions</p>
            </div>
          </Link>
          
          <Link
            to="/admin/reports"
            className="flex items-center p-4 bg-purple-50 rounded-lg hover:bg-purple-100 transition-colors"
          >
            <BarChartIcon className="h-8 w-8 text-purple-600 mr-3" />
            <div>
              <p className="font-medium text-purple-900">View Reports</p>
              <p className="text-sm text-purple-700">Analytics and insights</p>
            </div>
          </Link>
        </div>
      </div>
    </div>
  )
}

export default AdminDashboard
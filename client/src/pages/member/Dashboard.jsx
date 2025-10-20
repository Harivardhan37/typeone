import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../services/api'
import toast from 'react-hot-toast'
import { 
  BarChart3, 
  Target, 
  Heart, 
  Calendar,
  TrendingUp,
  Clock,
  Flame
} from 'lucide-react'
import HealthFacts from '../../components/HealthFacts'
import { Line } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js'

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
)

const Dashboard = () => {
  const [stats, setStats] = useState({
    workouts: {},
    goals: {},
    health: null,
    bookings: []
  })
  const [bmiTrend, setBmiTrend] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchDashboardData()
  }, [])

  const fetchDashboardData = async () => {
    try {
      setLoading(true)
      
      // Fetch all dashboard data in parallel
      const [workoutsRes, goalsRes, healthRes, bookingsRes, bmiRes] = await Promise.all([
        api.get('/workouts/stats/summary'),
        api.get('/goals/stats/summary'),
        api.get('/health/latest'),
        api.get('/bookings?limit=5'),
        api.get('/health/bmi-trend?period=30')
      ])

      setStats({
        workouts: workoutsRes.data.stats,
        goals: goalsRes.data.stats,
        health: healthRes.data.metric,
        bookings: bookingsRes.data.bookings
      })
      setBmiTrend(bmiRes.data.trend)
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error)
      toast.error('Failed to load dashboard data')
    } finally {
      setLoading(false)
    }
  }

  // Helper function to safely display BMI
  const displayBMI = (bmi) => {
    if (bmi === null || bmi === undefined) {
      return 'N/A'
    }
    const bmiNum = parseFloat(bmi)
    return isNaN(bmiNum) ? 'N/A' : bmiNum.toFixed(1)
  }

  // Memoize chart data and options
  const bmiChartData = useMemo(() => ({
    labels: bmiTrend.map(item => new Date(item.date).toLocaleDateString()),
    datasets: [
      {
        label: 'BMI',
        data: bmiTrend.map(item => item.bmi),
        borderColor: 'rgb(20, 184, 166)',
        backgroundColor: 'rgba(20, 184, 166, 0.1)',
        tension: 0.1
      }
    ]
  }), [bmiTrend])

  const bmiChartOptions = useMemo(() => ({
    responsive: true,
    plugins: {
      legend: {
        position: 'top',
      },
      title: {
        display: true,
        text: 'BMI Trend (Last 30 Days)'
      }
    },
    scales: {
      y: {
        beginAtZero: false
      }
    }
  }), [])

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
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-600">Welcome back! Here's your fitness overview.</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-primary-100 rounded-lg">
              <BarChart3 className="h-6 w-6 text-primary-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Total Workouts</p>
              <p className="text-2xl font-bold text-gray-900">{stats.workouts.total_workouts || 0}</p>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-accent-100 rounded-lg">
              <Target className="h-6 w-6 text-accent-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Goals Achieved</p>
              <p className="text-2xl font-bold text-gray-900">{stats.goals.achieved_goals || 0}</p>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-red-100 rounded-lg">
              <Heart className="h-6 w-6 text-red-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Current BMI</p>
              <p className="text-2xl font-bold text-gray-900">
                {displayBMI(stats.health?.bmi)}
              </p>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-green-100 rounded-lg">
              <Calendar className="h-6 w-6 text-green-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Upcoming Sessions</p>
              <p className="text-2xl font-bold text-gray-900">{stats.bookings.length}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* BMI Trend Chart */}
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">BMI Trend</h3>
          {bmiTrend.length > 0 ? (
            <Line data={bmiChartData} options={bmiChartOptions} />
          ) : (
            <div className="flex items-center justify-center h-64 text-gray-500">
              <div className="text-center">
                <Heart className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                <p>No BMI data available</p>
                <Link to="/health" className="text-primary-600 hover:text-primary-500">
                  Add your first health metric
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Quick Actions */}
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
          <div className="space-y-3">
            <Link
              to="/workouts"
              className="flex items-center p-3 bg-primary-50 rounded-lg hover:bg-primary-100 transition-colors"
            >
              <BarChart3 className="h-5 w-5 text-primary-600 mr-3" />
              <span className="text-primary-700 font-medium">Log a Workout</span>
            </Link>
            
            <Link
              to="/goals"
              className="flex items-center p-3 bg-accent-50 rounded-lg hover:bg-accent-100 transition-colors"
            >
              <Target className="h-5 w-5 text-accent-600 mr-3" />
              <span className="text-accent-700 font-medium">Set a Goal</span>
            </Link>
            
            <Link
              to="/health"
              className="flex items-center p-3 bg-red-50 rounded-lg hover:bg-red-100 transition-colors"
            >
              <Heart className="h-5 w-5 text-red-600 mr-3" />
              <span className="text-red-700 font-medium">Update Health Metrics</span>
            </Link>
            
            <Link
              to="/bookings"
              className="flex items-center p-3 bg-green-50 rounded-lg hover:bg-green-100 transition-colors"
            >
              <Calendar className="h-5 w-5 text-green-600 mr-3" />
              <span className="text-green-700 font-medium">Book a Session</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Recent Bookings */}
      {stats.bookings.length > 0 && (
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Upcoming Sessions</h3>
            <Link to="/bookings" className="text-primary-600 hover:text-primary-500 text-sm">
              View all
            </Link>
          </div>
          <div className="space-y-3">
            {stats.bookings.map((booking) => (
              <div key={booking.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div>
                  <p className="font-medium text-gray-900">{booking.slot_name}</p>
                  <p className="text-sm text-gray-600">
                    {new Date(booking.date).toLocaleDateString()} at {booking.start_time}
                  </p>
                </div>
                <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                  booking.status === 'confirmed' 
                    ? 'bg-green-100 text-green-800' 
                    : 'bg-yellow-100 text-yellow-800'
                }`}>
                  {booking.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Workout Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="card">
          <div className="flex items-center">
            <Flame className="h-8 w-8 text-red-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-gray-600">Cardio Workouts</p>
              <p className="text-xl font-bold text-gray-900">{stats.workouts.cardio_workouts || 0}</p>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center">
            <TrendingUp className="h-8 w-8 text-blue-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-gray-600">Strength Workouts</p>
              <p className="text-xl font-bold text-gray-900">{stats.workouts.strength_workouts || 0}</p>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center">
            <Clock className="h-8 w-8 text-purple-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-gray-600">Total Duration</p>
              <p className="text-xl font-bold text-gray-900">{stats.workouts.total_duration || 0} min</p>
            </div>
          </div>
        </div>
      </div>

      {/* Health Facts Section */}
      <div className="mt-8">
        <HealthFacts />
      </div>
    </div>
  )
}

export default Dashboard
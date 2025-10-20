import { useState, useEffect, useMemo } from 'react'
import { api } from '../../services/api'
import toast from 'react-hot-toast' // Import toast
import { 
  BarChartIcon,
  TrendingUpIcon,
  UsersIcon,
  CalendarIcon,
  DownloadIcon
} from 'lucide-react'
import { Line, Bar } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js'

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend
)

const Reports = () => {
  const [reports, setReports] = useState({
    bookings: [],
    classes: [],
    attendance: []
  })
  const [loading, setLoading] = useState(true)
  const [dateRange, setDateRange] = useState({
    startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0]
  })

  useEffect(() => {
    fetchReports()
  }, [dateRange])

  const fetchReports = async () => {
    try {
      setLoading(true)
      
      const [bookingsRes, classesRes, attendanceRes] = await Promise.all([
        api.get(`/admin/reports/bookings?startDate=${dateRange.startDate}&endDate=${dateRange.endDate}`),
        api.get(`/admin/reports/classes?startDate=${dateRange.startDate}&endDate=${dateRange.endDate}`),
        api.get(`/admin/reports/attendance?startDate=${dateRange.startDate}&endDate=${dateRange.endDate}`)
      ])

      setReports({
        bookings: bookingsRes.data.report,
        classes: classesRes.data.report,
        attendance: attendanceRes.data.report
      })
    } catch (error) {
      console.error('Failed to fetch reports:', error)
      toast.error('Failed to fetch reports') // Add user feedback
    } finally {
      setLoading(false)
    }
  }

  // Memoize chart data
  const bookingsChartData = useMemo(() => ({
    labels: reports.bookings.map(item => new Date(item.period).toLocaleDateString()),
    datasets: [
      {
        label: 'Total Bookings',
        data: reports.bookings.map(item => item.total_bookings),
        borderColor: 'rgb(20, 184, 166)',
        backgroundColor: 'rgba(20, 184, 166, 0.1)',
        tension: 0.1
      },
      {
        label: 'Confirmed',
        data: reports.bookings.map(item => item.confirmed_bookings),
        borderColor: 'rgb(34, 197, 94)',
        backgroundColor: 'rgba(34, 197, 94, 0.1)',
        tension: 0.1
      },
      {
        label: 'Cancelled',
        data: reports.bookings.map(item => item.cancelled_bookings),
        borderColor: 'rgb(239, 68, 68)',
        backgroundColor: 'rgba(239, 68, 68, 0.1)',
        tension: 0.1
      }
    ]
  }), [reports.bookings])

  // Memoize chart data
  const classesChartData = useMemo(() => ({
    labels: reports.classes.map(item => item.class_name),
    datasets: [
      {
        label: 'Total Bookings',
        data: reports.classes.map(item => item.total_bookings),
        backgroundColor: 'rgba(20, 184, 166, 0.8)'
      },
      {
        label: 'Confirmed',
        data: reports.classes.map(item => item.confirmed_bookings),
        backgroundColor: 'rgba(34, 197, 94, 0.8)'
      }
    ]
  }), [reports.classes])

  // Memoize summary statistics
  const totalBookings = useMemo(() => 
    reports.bookings.reduce((sum, item) => sum + item.total_bookings, 0),
  [reports.bookings])

  const confirmedBookings = useMemo(() =>
    reports.bookings.reduce((sum, item) => sum + item.confirmed_bookings, 0),
  [reports.bookings])

  const cancelledBookings = useMemo(() =>
    reports.bookings.reduce((sum, item) => sum + item.cancelled_bookings, 0),
  [reports.bookings])

  const activeClasses = useMemo(() => reports.classes.length, [reports.classes])

  const chartOptions = {
    responsive: true,
    plugins: {
      legend: {
        position: 'top',
      },
      title: {
        display: true,
        text: 'Booking Trends'
      }
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Reports</h1>
          <p className="text-gray-600">Analytics and insights for your fitness center</p>
        </div>
        <button className="btn-primary flex items-center">
          <DownloadIcon className="h-5 w-5 mr-2" />
          Export Report
        </button>
      </div>

      {/* Date Range Filter */}
      <div className="card">
        <div className="flex flex-col md:flex-row gap-4">
          <div>
            <label className="label">Start Date</label>
            <input
              type="date"
              value={dateRange.startDate}
              onChange={(e) => setDateRange({...dateRange, startDate: e.target.value})}
              className="input-field"
            />
          </div>
          <div>
            <label className="label">End Date</label>
            <input
              type="date"
              value={dateRange.endDate}
              onChange={(e) => setDateRange({...dateRange, endDate: e.target.value})}
              className="input-field"
            />
          </div>
        </div>
      </div>

      {/* Booking Trends Chart */}
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Booking Trends</h3>
        {reports.bookings.length > 0 ? (
          <Line data={bookingsChartData} options={chartOptions} />
        ) : (
          <div className="text-center py-8">
            <BarChartIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600">No booking data available for the selected period</p>
          </div>
        )}
      </div>

      {/* Class Popularity Chart */}
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Class Popularity</h3>
        {reports.classes.length > 0 ? (
          <Bar data={classesChartData} options={{
            ...chartOptions,
            plugins: {
              ...chartOptions.plugins,
              title: {
                display: true,
                text: 'Class Booking Statistics'
              }
            }
          }} />
        ) : (
          <div className="text-center py-8">
            <CalendarIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600">No class data available for the selected period</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Classes Table */}
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Top Classes</h3>
          {reports.classes.length === 0 ? (
            <div className="text-center py-8">
              <CalendarIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600">No class data available</p>
            </div>
          ) : (
            <div className="space-y-3">
              {reports.classes.slice(0, 5).map((classItem, index) => (
                <div key={classItem.class_name} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center space-x-3">
                    <span className="text-lg font-bold text-primary-600">#{index + 1}</span>
                    <div>
                      <p className="font-medium text-gray-900">{classItem.class_name}</p>
                      <p className="text-sm text-gray-600 capitalize">{classItem.type}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-gray-900">{classItem.total_bookings}</p>
                    <p className="text-sm text-gray-600">bookings</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Attendance Summary */}
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Member Attendance</h3>
          {reports.attendance.length === 0 ? (
            <div className="text-center py-8">
              <UsersIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600">No attendance data available</p>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Use a safer key like email or id if available */}
              {reports.attendance.slice(0, 5).map((member) => (
                <div key={member.email} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div>
                    <p className="font-medium text-gray-900">{member.member_name}</p>
                    <p className="text-sm text-gray-600">{member.email}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-gray-900">{member.attendance_rate}%</p>
                    <p className="text-sm text-gray-600">
                      {member.attended_sessions}/{member.total_bookings}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Summary Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-blue-100 rounded-lg">
              <CalendarIcon className="h-6 w-6 text-blue-600" />
            </div>
            <div className="ml-4">
              {/* THIS IS THE CORRECTED LINE */}
              <p className="text-sm font-medium text-gray-600">Total Bookings</p>
              <p className="text-2xl font-bold text-gray-900">
                {totalBookings}
              </p>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-green-100 rounded-lg">
              <TrendingUpIcon className="h-6 w-6 text-green-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Confirmed</p>
              <p className="text-2xl font-bold text-gray-900">
                {confirmedBookings}
              </p>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-red-100 rounded-lg">
              <BarChartIcon className="h-6 w-6 text-red-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Cancelled</p>
              <p className="text-2xl font-bold text-gray-900">
                {cancelledBookings}
              </p>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-purple-100 rounded-lg">
              <UsersIcon className="h-6 w-6 text-purple-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Active Classes</p>
              <p className="text-2xl font-bold text-gray-900">{activeClasses}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Reports
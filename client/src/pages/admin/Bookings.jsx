import { useState, useEffect, useMemo } from 'react'
import { api } from '../../services/api'
import toast from 'react-hot-toast'
import { 
  CalendarIcon, 
  ClockIcon, 
  UserIcon,
  SearchIcon
} from 'lucide-react'

// A simple debounce hook
function useDebounce(value, delay) {
  const [debouncedValue, setDebouncedValue] = useState(value)

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value)
    }, delay)

    return () => {
      clearTimeout(handler)
    }
  }, [value, delay])

  return debouncedValue
}

const Bookings = () => {
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [dateFilter, setDateFilter] = useState('')

  // Use the debounced search term for the API request
  const debouncedSearchTerm = useDebounce(searchTerm, 500)

  useEffect(() => {
    fetchBookings()
  }, [debouncedSearchTerm, statusFilter, dateFilter]) // Dependency array now uses the debounced term

  const fetchBookings = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams()
      if (debouncedSearchTerm) params.append('search', debouncedSearchTerm)
      if (statusFilter) params.append('status', statusFilter)
      if (dateFilter) params.append('startDate', dateFilter)
      
      const response = await api.get(`/bookings/all?${params.toString()}`)
      setBookings(response.data.bookings)
    } catch (error) {
      toast.error('Failed to fetch bookings')
    } finally {
      setLoading(false)
    }
  }

  const handleCancelBooking = async (bookingId) => {
    if (window.confirm('Are you sure you want to cancel this booking?')) {
      try {
        await api.patch(`/bookings/${bookingId}/cancel`)
        toast.success('Booking cancelled successfully')
        fetchBookings() // Re-fetch to update the list
      } catch (error) {
        toast.error('Failed to cancel booking')
      }
    }
  }

  const getStatusColor = (status) => {
    switch (status) {
      case 'confirmed':
        return 'bg-green-100 text-green-800'
      case 'cancelled':
        return 'bg-red-100 text-red-800'
      case 'completed':
        return 'bg-blue-100 text-blue-800'
      case 'no_show':
        return 'bg-yellow-100 text-yellow-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  // Calculate statistics only when bookings array changes
  const bookingStats = useMemo(() => {
    return {
      confirmed: bookings.filter(b => b.status === 'confirmed').length,
      cancelled: bookings.filter(b => b.status === 'cancelled').length,
      completed: bookings.filter(b => b.status === 'completed').length,
      noShow: bookings.filter(b => b.status === 'no_show').length,
    }
  }, [bookings])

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
        <h1 className="text-2xl font-bold text-gray-900">Bookings</h1>
        <p className="text-gray-600">Manage all system bookings</p>
      </div>

      {/* Filters */}
      <div className="card">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1">
            <div className="relative">
              <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <input
                type="text"
                placeholder="Search bookings..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="input-field pl-10"
              />
            </div>
          </div>
          <div className="md:w-48">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input-field"
            >
              <option value="">All Status</option>
              <option value="confirmed">Confirmed</option>
              <option value="cancelled">Cancelled</option>
              <option value="completed">Completed</option>
              <option value="no_show">No Show</option>
            </select>
          </div>
          <div className="md:w-48">
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="input-field"
              placeholder="Filter by date"
            />
          </div>
        </div>
      </div>

      {/* Bookings List */}
      <div className="space-y-4">
        {bookings.length === 0 ? (
          <div className="text-center py-12">
            <CalendarIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No bookings found</h3>
            <p className="text-gray-600">Bookings will appear here when members make reservations</p>
          </div>
        ) : (
          bookings.map((booking) => (
            <div key={booking.id} className="card">
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <div className="flex items-center space-x-3 mb-2">
                    <h4 className="font-medium text-gray-900">{booking.slot_name}</h4>
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(booking.status)}`}>
                      {booking.status}
                    </span>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-gray-600 mb-2">
                    <div>
                      <p className="font-medium text-gray-900">Member</p>
                      <p>{booking.member_name}</p>
                      <p className="text-xs text-gray-500">{booking.member_email}</p>
                    </div>
                    
                    <div>
                      <p className="font-medium text-gray-900">Session Details</p>
                      <div className="flex items-center space-x-2">
                        <CalendarIcon className="h-4 w-4" />
                        <span>{new Date(booking.date).toLocaleDateString()}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <ClockIcon className="h-4 w-4" />
                        <span>{booking.start_time} - {booking.end_time}</span>
                      </div>
                      {booking.trainer_name && (
                        <div className="flex items-center space-x-2">
                          <UserIcon className="h-4 w-4" />
                          <span>{booking.trainer_name}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-4 text-sm text-gray-500">
                    <span>Booked: {new Date(booking.booking_date).toLocaleDateString()}</span>
                    {booking.cancelled_at && (
                      <span>Cancelled: {new Date(booking.cancelled_at).toLocaleDateString()}</span>
                    )}
                  </div>
                  
                  {booking.notes && (
                    <p className="text-sm text-gray-600 mt-2 bg-gray-50 p-2 rounded">
                      <strong>Notes:</strong> {booking.notes}
                    </p>
                  )}
                </div>
                
                <div className="flex space-x-2">
                  {booking.status === 'confirmed' && (
                    <button
                      onClick={() => handleCancelBooking(booking.id)}
                      className="text-red-600 hover:text-red-800 text-sm"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Booking Statistics */}
      {bookings.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="card">
            <div className="text-center">
              <p className="text-2xl font-bold text-gray-900">
                {bookingStats.confirmed}
              </p>
              <p className="text-sm text-gray-600">Confirmed</p>
            </div>
          </div>
          
          <div className="card">
            <div className="text-center">
              <p className="text-2xl font-bold text-gray-900">
                {bookingStats.cancelled}
              </p>
              <p className="text-sm text-gray-600">Cancelled</p>
            </div>
          </div>
          
          <div className="card">
            <div className="text-center">
              <p className="text-2xl font-bold text-gray-900">
                {bookingStats.completed}
              </p>
              <p className="text-sm text-gray-600">Completed</p>
            </div>
          </div>
          
          <div className="card">
            <div className="text-center">
              <p className="text-2xl font-bold text-gray-900">
                {bookingStats.noShow}
              </p>
              <p className="text-sm text-gray-600">No Shows</p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Bookings
import { useState, useEffect } from 'react'
import { api } from '../../services/api'
import toast from 'react-hot-toast'
import { 
  UsersIcon, 
  BarChartIcon, // Corrected: Was ChartBarIcon
  TargetIcon,
  TrendingUpIcon,
  XCircleIcon   // Added: Was missing
} from 'lucide-react'

const Members = () => {
  const [members, setMembers] = useState([])
  const [selectedMember, setSelectedMember] = useState(null)
  const [memberWorkouts, setMemberWorkouts] = useState([])
  const [loading, setLoading] = useState(true)
  const [showMemberDetails, setShowMemberDetails] = useState(false)

  useEffect(() => {
    fetchMembers()
  }, [])

  const fetchMembers = async () => {
    try {
      setLoading(true)
      const response = await api.get('/users/trainer/members')
      setMembers(response.data.members)
    } catch (error) {
      toast.error('Failed to fetch members')
    } finally {
      setLoading(false)
    }
  }

  const fetchMemberWorkouts = async (memberId) => {
    try {
      const response = await api.get(`/workouts/member/${memberId}`)
      setMemberWorkouts(response.data.workouts)
    } catch (error) {
      toast.error('Failed to fetch member workouts')
    }
  }

  const handleViewMember = async (member) => {
    setSelectedMember(member)
    await fetchMemberWorkouts(member.id)
    setShowMemberDetails(true)
  }

  const getWorkoutTypeColor = (type) => {
    switch (type) {
      case 'cardio':
        return 'bg-red-100 text-red-800'
      case 'strength':
        return 'bg-blue-100 text-blue-800'
      case 'flexibility':
        return 'bg-purple-100 text-purple-800'
      default:
        return 'bg-gray-100 text-gray-800'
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
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Your Members</h1>
        <p className="text-gray-600">Manage and track your assigned members</p>
      </div>

      {/* Members List */}
      <div className="space-y-4">
        {members.length === 0 ? (
          <div className="text-center py-12">
            <UsersIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No members assigned</h3>
            <p className="text-gray-600">Members will appear here when they book sessions with you</p>
          </div>
        ) : (
          members.map((member) => (
            <div key={member.id} className="card">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <div className="flex-shrink-0">
                    {member.profile_picture_url ? (
                      <img
                        src={member.profile_picture_url}
                        alt={member.name}
                        className="h-12 w-12 rounded-full"
                      />
                    ) : (
                      <div className="h-12 w-12 rounded-full bg-primary-100 flex items-center justify-center">
                        <span className="text-lg font-medium text-primary-600">
                          {member.name.charAt(0)}
                        </span>
                      </div>
                    )}
                  </div>
                  <div>
                    <h4 className="font-medium text-gray-900">{member.name}</h4>
                    <p className="text-sm text-gray-600">{member.email}</p>
                  </div>
                </div>
                
                <button
                  onClick={() => handleViewMember(member)}
                  className="btn-primary text-sm px-4 py-2"
                >
                  View Profile
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Member Details Modal */}
      {showMemberDetails && selectedMember && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-4xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-lg font-semibold text-gray-900">
                Member Profile - {selectedMember.name}
              </h3>
              <button
                onClick={() => setShowMemberDetails(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <XCircleIcon className="h-6 w-6" />
              </button>
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Member Info */}
              <div className="lg:col-span-1">
                <div className="card">
                  <div className="text-center">
                    {selectedMember.profile_picture_url ? (
                      <img
                        src={selectedMember.profile_picture_url}
                        alt={selectedMember.name}
                        className="h-20 w-20 rounded-full mx-auto mb-4"
                      />
                    ) : (
                      <div className="h-20 w-20 rounded-full bg-primary-100 flex items-center justify-center mx-auto mb-4">
                        <span className="text-2xl font-medium text-primary-600">
                          {selectedMember.name.charAt(0)}
                        </span>
                      </div>
                    )}
                    <h4 className="font-medium text-gray-900">{selectedMember.name}</h4>
                    <p className="text-sm text-gray-600">{selectedMember.email}</p>
                  </div>
                </div>
              </div>

              {/* Workout History */}
              <div className="lg:col-span-2">
                <div className="card">
                  <h4 className="text-lg font-semibold text-gray-900 mb-4">Recent Workouts</h4>
                  {memberWorkouts.length === 0 ? (
                    <div className="text-center py-8">
                      {/* Corrected: Was ChartBarIcon */}
                      <BarChartIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-600">No workouts recorded yet</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {memberWorkouts.slice(0, 5).map((workout) => (
                        <div key={workout.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                          <div className="flex-1">
                            <div className="flex items-center space-x-3 mb-1">
                              <span className={`px-2 py-1 text-xs font-medium rounded-full ${getWorkoutTypeColor(workout.type)}`}>
                                {workout.type}
                              </span>
                              <span className="text-sm text-gray-500">
                                {new Date(workout.date).toLocaleDateString()}
                              </span>
                            </div>
                            <div className="flex items-center space-x-4 text-sm text-gray-600">
                              {workout.duration && (
                                <span>{workout.duration} min</span>
                              )}
                              {workout.sets && (
                                <span>{workout.sets} sets</span>
                              )}
                              {workout.reps && (
                                <span>{workout.reps} reps</span>
                              )}
                              {workout.weight && (
                                <span>{workout.weight} kg</span>
                              )}
                            </div>
                            {workout.notes && (
                              <p className="text-sm text-gray-600 mt-1">{workout.notes}</p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
              <div className="card">
                <div className="flex items-center">
                  <div className="p-2 bg-red-100 rounded-lg">
                    {/* Corrected: Was ChartBarIcon */}
                    <BarChartIcon className="h-6 w-6 text-red-600" />
                  </div>
                  <div className="ml-3">
                    <p className="text-sm font-medium text-gray-600">Total Workouts</p>
                    <p className="text-xl font-bold text-gray-900">{memberWorkouts.length}</p>
                  </div>
                </div>
              </div>

              <div className="card">
                <div className="flex items-center">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <TrendingUpIcon className="h-6 w-6 text-blue-600" />
                  </div>
                  <div className="ml-3">
                    <p className="text-sm font-medium text-gray-600">This Month</p>
                    <p className="text-xl font-bold text-gray-900">
                      {memberWorkouts.filter(w => {
                        const workoutDate = new Date(w.date)
                        const now = new Date()
                        return workoutDate.getMonth() === now.getMonth() && 
                               workoutDate.getFullYear() === now.getFullYear()
                      }).length}
                    </p>
                  </div>
                </div>
              </div>

              <div className="card">
                <div className="flex items-center">
                  <div className="p-2 bg-green-100 rounded-lg">
                    <TargetIcon className="h-6 w-6 text-green-600" />
                  </div>
                  <div className="ml-3">
                    <p className="text-sm font-medium text-gray-600">Avg Duration</p>
                    <p className="text-xl font-bold text-gray-900">
                      {memberWorkouts.length > 0 
                        ? Math.round(memberWorkouts.reduce((sum, w) => sum + (w.duration || 0), 0) / memberWorkouts.length)
                        : 0} min
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Members
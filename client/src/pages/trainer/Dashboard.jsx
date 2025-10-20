import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom'; // Import Link
import { api } from '../../services/api';
import toast from 'react-hot-toast'; // Import toast
import {
  CalendarIcon,
  UsersIcon,
  ClockIcon,
  // Removed unused CheckCircleIcon, XCircleIcon
  TrendingUpIcon,
} from 'lucide-react';

const TrainerDashboard = () => {
  const [dashboardData, setDashboardData] = useState({
    todaySessions: [],
    weekSchedule: [],
    assignedMembers: [],
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const response = await api.get('/admin/trainer/dashboard'); // Ensure endpoint is correct
      // Provide default empty arrays if data is missing
      setDashboardData({
        todaySessions: response.data.todaySessions || [],
        weekSchedule: response.data.weekSchedule || [],
        assignedMembers: response.data.assignedMembers || [],
      });
    } catch (error) {
      console.error('Failed to fetch trainer dashboard:', error);
      toast.error('Failed to load dashboard data'); // Add user feedback
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Trainer Dashboard</h1>
        <p className="text-gray-600">Manage your sessions and members</p>
      </div>

      {/* Today's Sessions */}
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">
          Today's Sessions
        </h3>
        {dashboardData.todaySessions.length === 0 ? (
          <div className="text-center py-8">
            <CalendarIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600">No sessions scheduled for today</p>
          </div>
        ) : (
          <div className="space-y-3">
            {dashboardData.todaySessions.map((session) => (
              <div
                key={session.id}
                className="flex items-center justify-between p-4 bg-primary-50 rounded-lg"
              >
                <div className="flex-1">
                  <h4 className="font-medium text-gray-900">
                    {session.slot_name}
                  </h4>
                  <div className="flex items-center space-x-4 text-sm text-gray-600 mt-1">
                    <span className="flex items-center">
                      <ClockIcon className="h-4 w-4 mr-1" />
                      {session.start_time} - {session.end_time}
                    </span>
                    <span className="px-2 py-1 bg-primary-100 text-primary-800 text-xs rounded-full">
                      {session.type}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 mt-1">
                    {session.bookings_count} participant(s)
                  </p>
                </div>
                <div className="flex space-x-2">
                  <Link 
                    to={`/trainer/sessions/${session.id}/participants`}
                    className="btn-primary text-sm px-3 py-1"
                  >
                    View Participants
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* This Week's Schedule */}
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            This Week's Schedule
          </h3>
          {dashboardData.weekSchedule.length === 0 ? (
            <div className="text-center py-8">
              <CalendarIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600">No sessions scheduled this week</p>
            </div>
          ) : (
            <div className="space-y-3">
              {dashboardData.weekSchedule.map((session) => (
                <div
                  key={session.id} // Assuming session.id is unique for weekly schedule items
                  className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                >
                  <div className="flex-1">
                    <h4 className="font-medium text-gray-900">
                      {session.slot_name}
                    </h4>
                    <div className="flex items-center space-x-4 text-sm text-gray-600 mt-1">
                      <span>{new Date(session.date).toLocaleDateString()}</span>
                      <span className="flex items-center">
                        <ClockIcon className="h-4 w-4 mr-1" />
                        {session.start_time} - {session.end_time}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 mt-1">
                      {session.bookings_count} participant(s)
                    </p>
                  </div>
                  <span className="px-2 py-1 bg-primary-100 text-primary-800 text-xs rounded-full">
                    {session.type}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Assigned Members */}
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            Your Members
          </h3>
          {dashboardData.assignedMembers.length === 0 ? (
            <div className="text-center py-8">
              <UsersIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600">No members assigned yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              {dashboardData.assignedMembers.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center p-3 bg-gray-50 rounded-lg"
                >
                  <div className="flex-shrink-0">
                    {member.profile_picture_url ? (
                      <img
                        src={member.profile_picture_url}
                        alt={member.name}
                        className="h-10 w-10 rounded-full"
                      />
                    ) : (
                      <div className="h-10 w-10 rounded-full bg-primary-100 flex items-center justify-center">
                        <span className="text-sm font-medium text-primary-600">
                          {member.name.charAt(0)}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="ml-3 flex-1">
                    <p className="font-medium text-gray-900">{member.name}</p>
                    <p className="text-sm text-gray-600">{member.email}</p>
                  </div>
                  {/* Use Link for navigation */}
                  <Link
                    to="/admin/users"
                    className="text-primary-600 hover:text-primary-500 text-sm"
                  >
                    View Profile
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-blue-100 rounded-lg">
              <CalendarIcon className="h-6 w-6 text-blue-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">
                Today's Sessions
              </p>
              <p className="text-2xl font-bold text-gray-900">
                {dashboardData.todaySessions.length}
              </p>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-green-100 rounded-lg">
              <UsersIcon className="h-6 w-6 text-green-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">
                Assigned Members
              </p>
              <p className="text-2xl font-bold text-gray-900">
                {dashboardData.assignedMembers.length}
              </p>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-purple-100 rounded-lg">
              <TrendingUpIcon className="h-6 w-6 text-purple-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">
                This Week's Sessions
              </p>
              <p className="text-2xl font-bold text-gray-900">
                {dashboardData.weekSchedule.length}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TrainerDashboard;  
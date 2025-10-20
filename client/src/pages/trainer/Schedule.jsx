import { useState, useEffect } from 'react';
import { api } from '../../services/api';
import toast from 'react-hot-toast';
import {
  CalendarIcon,
  ClockIcon,
  UsersIcon,
  CheckCircleIcon,
  XCircleIcon,
  // Removed unused UserIcon
} from 'lucide-react';

const Schedule = () => {
  const [sessions, setSessions] = useState([]);
  const [selectedSession, setSelectedSession] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [loading, setLoading] = useState(true); // Main page loading
  const [loadingModal, setLoadingModal] = useState(false); // Modal loading
  const [showParticipants, setShowParticipants] = useState(false);

  useEffect(() => {
    fetchSessions();
  }, []);

  const fetchSessions = async () => {
    try {
      setLoading(true);
      // Consider using a more specific endpoint if available, e.g., /admin/trainer/schedule
      const response = await api.get('/admin/trainer/dashboard');
      setSessions(response.data.weekSchedule || []); // Ensure it's an array
    } catch (error) {
      toast.error('Failed to fetch sessions');
      setSessions([]); // Reset on error
    } finally {
      setLoading(false);
    }
  };

  const fetchParticipants = async (slotInstanceId) => {
    try {
      setLoadingModal(true); // Start modal loading
      setShowParticipants(true); // Show modal immediately
      const response = await api.get(
        `/admin/trainer/sessions/${slotInstanceId}/participants`
      );
      setParticipants(response.data.participants || []); // Ensure array
      setSelectedSession(response.data.session); // Set session details
    } catch (error) {
      toast.error('Failed to fetch participants');
      setParticipants([]); // Reset participants on error
      setSelectedSession(null); // Reset session on error
      setShowParticipants(false); // Close modal if fetch fails initially
    } finally {
      setLoadingModal(false); // Stop modal loading
    }
  };

  const markAttendance = async (bookingId, status, notes = '') => {
    // Prevent marking if modal is still loading previous data
    if (loadingModal) return;

    try {
      setLoadingModal(true); // Indicate loading within the modal
      await api.post('/admin/trainer/attendance', {
        booking_id: bookingId,
        status,
        notes,
      });
      toast.success('Attendance marked successfully');
      // Refetch participants for the currently selected session to update UI
      if (selectedSession) {
         await fetchParticipants(selectedSession.id); // Re-await fetch after marking
      }
    } catch (error) {
      toast.error('Failed to mark attendance');
      setLoadingModal(false); // Ensure loading stops on error
    }
    // setLoadingModal(false) // This was moved to fetchParticipants' finally block
  };

  const handleCloseModal = () => {
    setShowParticipants(false);
    setSelectedSession(null);
    setParticipants([]);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'attended':
        return 'bg-green-100 text-green-800';
      case 'no_show':
        return 'bg-red-100 text-red-800';
      default: // Handles 'confirmed' or null/undefined
        return 'bg-gray-100 text-gray-800';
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
        <h1 className="text-2xl font-bold text-gray-900">Schedule</h1>
        <p className="text-gray-600">Manage your training sessions</p>
      </div>

      {/* Sessions List */}
      <div className="space-y-4">
        {sessions.length === 0 ? (
          <div className="text-center py-12">
            <CalendarIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              No sessions scheduled
            </h3>
            <p className="text-gray-600">
              Your upcoming sessions will appear here
            </p>
          </div>
        ) : (
          sessions.map((session) => (
            <div key={session.id} className="card">
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <div className="flex items-center space-x-3 mb-2">
                    <h4 className="font-medium text-gray-900">
                      {session.slot_name}
                    </h4>
                    <span className="px-2 py-1 bg-primary-100 text-primary-800 text-xs rounded-full">
                      {session.type}
                    </span>
                  </div>

                  <div className="flex items-center space-x-4 text-sm text-gray-600 mb-2">
                    <span className="flex items-center">
                      <CalendarIcon className="h-4 w-4 mr-1" />
                      {new Date(session.date).toLocaleDateString()}
                    </span>
                    <span className="flex items-center">
                      <ClockIcon className="h-4 w-4 mr-1" />
                      {session.start_time} - {session.end_time}
                    </span>
                    <span className="flex items-center">
                      <UsersIcon className="h-4 w-4 mr-1" />
                      {session.bookings_count} participant(s)
                    </span>
                  </div>
                </div>

                <div className="flex space-x-2">
                  <button
                    onClick={() => fetchParticipants(session.id)}
                    className="btn-primary text-sm px-3 py-1"
                  >
                    View Participants
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Participants Modal */}
      {showParticipants && ( // Render modal wrapper only when needed
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-4xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold text-gray-900">
                {/* Show session name only if session data loaded */}
                Participants - {selectedSession?.slot_name || 'Loading...'}
              </h3>
              <button
                onClick={handleCloseModal}
                className="text-gray-400 hover:text-gray-600"
              >
                <XCircleIcon className="h-6 w-6" />
              </button>
            </div>

            {/* Show session details only if session data is loaded */}
            {selectedSession && !loadingModal && (
              <div className="mb-4 p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center space-x-4 text-sm text-gray-600">
                  <span className="flex items-center">
                    <CalendarIcon className="h-4 w-4 mr-1" />
                    {new Date(selectedSession.date).toLocaleDateString()}
                  </span>
                  <span className="flex items-center">
                    <ClockIcon className="h-4 w-4 mr-1" />
                    {selectedSession.start_time} - {selectedSession.end_time}
                  </span>
                  <span className="px-2 py-1 bg-primary-100 text-primary-800 text-xs rounded-full">
                    {selectedSession.type}
                  </span>
                </div>
              </div>
            )}

            {/* Handle loading state within the modal */}
            {loadingModal ? (
              <div className="flex items-center justify-center h-48">
                 <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-primary-600"></div>
              </div>
            ) : participants.length === 0 ? (
              <div className="text-center py-8">
                <UsersIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600">No participants for this session</p>
              </div>
            ) : (
              <div className="space-y-3">
                {participants.map((participant) => (
                  <div
                    key={participant.id} // Assuming participant.id is the booking ID
                    className="flex items-center justify-between p-4 border border-gray-200 rounded-lg"
                  >
                    <div className="flex items-center space-x-3">
                      <div className="flex-shrink-0">
                        {participant.profile_picture_url ? (
                          <img
                            src={participant.profile_picture_url}
                            alt={participant.member_name}
                            className="h-10 w-10 rounded-full object-cover" // Added object-cover
                          />
                        ) : (
                          <div className="h-10 w-10 rounded-full bg-primary-100 flex items-center justify-center">
                            <span className="text-sm font-medium text-primary-600">
                              {participant.member_name.charAt(0)}
                            </span>
                          </div>
                        )}
                      </div>
                      <div>
                        <p className="font-medium text-gray-900">
                          {participant.member_name}
                        </p>
                        <p className="text-sm text-gray-600">
                          {participant.member_email}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center space-x-3">
                      {participant.attendance_status ? (
                        <span
                          className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(
                            participant.attendance_status
                          )}`}
                        >
                          {participant.attendance_status}
                        </span>
                      ) : (
                        <div className="flex space-x-2">
                          <button
                            onClick={() => markAttendance(participant.id, 'attended')} // participant.id is booking_id
                            className="flex items-center text-green-600 hover:text-green-800 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                            disabled={loadingModal} // Disable while marking
                          >
                            <CheckCircleIcon className="h-4 w-4 mr-1" />
                            Attended
                          </button>
                          <button
                            onClick={() => markAttendance(participant.id, 'no_show')} // participant.id is booking_id
                            className="flex items-center text-red-600 hover:text-red-800 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                            disabled={loadingModal} // Disable while marking
                          >
                            <XCircleIcon className="h-4 w-4 mr-1" />
                            No Show
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Schedule;
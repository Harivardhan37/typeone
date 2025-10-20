import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import toast from 'react-hot-toast';
import { ArrowLeft, Users, CheckCircle, XCircle, Clock } from 'lucide-react';

const SessionParticipants = () => {
  const { slot_instance_id } = useParams();
  const navigate = useNavigate();
  const [sessionData, setSessionData] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [markingAttendance, setMarkingAttendance] = useState(false);

  useEffect(() => {
    if (slot_instance_id) {
      fetchSessionParticipants();
    }
  }, [slot_instance_id]);

  const fetchSessionParticipants = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/admin/trainer/sessions/${slot_instance_id}/participants`);
      setSessionData(response.data.session);
      setParticipants(response.data.participants);
    } catch (error) {
      console.error('Failed to fetch session participants:', error);
      toast.error('Failed to load session participants');
    } finally {
      setLoading(false);
    }
  };

  const markAttendance = async (bookingId, status, notes = '') => {
    try {
      setMarkingAttendance(true);
      await api.post('/admin/trainer/attendance', {
        booking_id: bookingId,
        status,
        notes
      });
      
      toast.success(`Attendance marked as ${status === 'attended' ? 'attended' : 'no show'}`);
      
      // Refresh the participants list
      await fetchSessionParticipants();
    } catch (error) {
      console.error('Failed to mark attendance:', error);
      toast.error('Failed to mark attendance');
    } finally {
      setMarkingAttendance(false);
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'attended':
        return <CheckCircle className="h-5 w-5 text-green-500" />;
      case 'no_show':
        return <XCircle className="h-5 w-5 text-red-500" />;
      default:
        return <Clock className="h-5 w-5 text-gray-400" />;
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'attended':
        return 'Attended';
      case 'no_show':
        return 'No Show';
      default:
        return 'Pending';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (!sessionData) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500">Session not found</p>
        <button 
          onClick={() => navigate('/trainer/dashboard')}
          className="btn-primary mt-4"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <button
            onClick={() => navigate('/trainer/dashboard')}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Session Participants</h1>
            <p className="text-gray-600">{sessionData.slot_name} - {sessionData.type}</p>
          </div>
        </div>
      </div>

      {/* Session Details */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <h3 className="font-semibold text-gray-700">Date</h3>
            <p className="text-gray-900">{new Date(sessionData.date).toLocaleDateString()}</p>
          </div>
          <div>
            <h3 className="font-semibold text-gray-700">Time</h3>
            <p className="text-gray-900">{sessionData.start_time} - {sessionData.end_time}</p>
          </div>
          <div>
            <h3 className="font-semibold text-gray-700">Participants</h3>
            <p className="text-gray-900">{participants.length}</p>
          </div>
        </div>
      </div>

      {/* Participants List */}
      <div className="bg-white rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900 flex items-center">
            <Users className="h-5 w-5 mr-2" />
            Participants ({participants.length})
          </h2>
        </div>
        
        <div className="divide-y divide-gray-200">
          {participants.length === 0 ? (
            <div className="px-6 py-8 text-center text-gray-500">
              No participants found for this session
            </div>
          ) : (
            participants.map((participant) => (
              <div key={participant.id} className="px-6 py-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4">
                    <div className="flex-shrink-0">
                      {participant.profile_picture_url ? (
                        <img
                          src={participant.profile_picture_url}
                          alt={participant.member_name}
                          className="h-10 w-10 rounded-full object-cover"
                        />
                      ) : (
                        <div className="h-10 w-10 rounded-full bg-gray-300 flex items-center justify-center">
                          <span className="text-sm font-medium text-gray-700">
                            {participant.member_name.charAt(0).toUpperCase()}
                          </span>
                        </div>
                      )}
                    </div>
                    <div>
                      <h3 className="text-sm font-medium text-gray-900">
                        {participant.member_name}
                      </h3>
                      <p className="text-sm text-gray-500">{participant.member_email}</p>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-4">
                    {/* Attendance Status */}
                    <div className="flex items-center space-x-2">
                      {getStatusIcon(participant.attendance_status)}
                      <span className="text-sm text-gray-700">
                        {getStatusText(participant.attendance_status)}
                      </span>
                    </div>
                    
                    {/* Attendance Actions */}
                    {!participant.attendance_status && (
                      <div className="flex space-x-2">
                        <button
                          onClick={() => markAttendance(participant.id, 'attended')}
                          disabled={markingAttendance}
                          className="px-3 py-1 text-xs bg-green-100 text-green-700 rounded-md hover:bg-green-200 disabled:opacity-50"
                        >
                          Mark Attended
                        </button>
                        <button
                          onClick={() => markAttendance(participant.id, 'no_show')}
                          disabled={markingAttendance}
                          className="px-3 py-1 text-xs bg-red-100 text-red-700 rounded-md hover:bg-red-200 disabled:opacity-50"
                        >
                          Mark No Show
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                
                {/* Attendance Notes */}
                {participant.attendance_notes && (
                  <div className="mt-2 pl-14">
                    <p className="text-sm text-gray-600 italic">
                      "{participant.attendance_notes}"
                    </p>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default SessionParticipants;

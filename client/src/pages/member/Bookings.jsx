import { useState, useEffect } from 'react';
import { api } from '../../services/api.js';
import toast from 'react-hot-toast';
import {
  Calendar,
  Clock,
  User,
  X,
  Plus,
  AlertCircle,
  BookOpen,
  History,
} from 'lucide-react';

const Bookings = () => {
  const [bkgs, setBkgs] = useState([]);
  const [slots, setSlots] = useState([]);
  const [load, setLoad] = useState(true); // Main page load
  const [loadSlots, setLoadSlots] = useState(false); // Modal load
  const [showForm, setShowForm] = useState(false);
  const [date, setDate] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [cnclId, setCnclId] = useState(null);
  const [activeTab, setActiveTab] = useState('book'); // 'book' or 'my-bookings'

  const fetchBkgs = async () => {
    try {
      const resp = await api.get('/bookings');
      setBkgs(resp.data.bookings);
    } catch (err) {
      toast.error('Failed to fetch bookings');
    }
  };

  const fetchSlots = async () => {
    try {
      const resp = await api.get(`/slots/available?date=${date}`);
      setSlots(resp.data.slots);
    } catch (err) {
      console.error('Failed to fetch available slots:', err);
      toast.error('Failed to fetch available slots');
    }
  };

  // Refetches all data and manages main loading state
  const refreshData = () => {
    setLoad(true);
    const bkgPromise = fetchBkgs();
    const slotPromise = fetchSlots(); // Refreshes slots for the current date
    Promise.all([bkgPromise, slotPromise]).finally(() => setLoad(false));
  };

  // Fetch bookings only on initial mount
  useEffect(() => {
    setLoad(true);
    fetchBkgs().finally(() => setLoad(false));
  }, []);

  // Fetch slots only when modal is open or date changes
  useEffect(() => {
    if (showForm) {
      setLoadSlots(true);
      fetchSlots().finally(() => setLoadSlots(false));
    }
  }, [date, showForm]);

  const bookSlot = async (slotId) => {
    try {
      await api.post('/bookings', { slot_instance_id: slotId });
      toast.success('Slot booked successfully!');
      setShowForm(false);
      refreshData(); // Refresh all data
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to book slot');
    }
  };

  const cancelBkg = async (bkgId) => {
    try {
      await api.patch(`/bookings/${bkgId}/cancel`);
      toast.success('Booking cancelled successfully');
      setCnclId(null);
      refreshData(); // Refresh all data
    } catch (err) {
      toast.error('Failed to cancel booking');
    }
  };

  const joinWait = async (slotId) => {
    try {
      await api.post('/bookings/waitlist', { slot_instance_id: slotId });
      toast.success('Added to waitlist!');
      fetchSlots(); // Only refresh slots to update waitlist button
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to join waitlist');
    }
  };

  const getStatColor = (stat) => {
    switch (stat) {
      case 'confirmed':
        return 'bg-green-100 text-green-800';
      case 'cancelled':
        return 'bg-red-100 text-red-800';
      case 'completed':
        return 'bg-blue-100 text-blue-800';
      case 'no_show':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (load) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Bookings</h1>
          <p className="text-gray-600">Manage your gym sessions and classes</p>
        </div>
        {activeTab === 'book' && (
          <button
            onClick={() => setShowForm(true)}
            className="btn-primary flex items-center"
          >
            <Plus className="h-5 w-5 mr-2" />
            Book Session
          </button>
        )}
      </div>

      {/* Tab Navigation */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          <button
            onClick={() => setActiveTab('book')}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'book'
                ? 'border-primary-500 text-primary-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            <BookOpen className="h-4 w-4 inline mr-2" />
            Book Slot
          </button>
          <button
            onClick={() => setActiveTab('my-bookings')}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'my-bookings'
                ? 'border-primary-500 text-primary-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            <History className="h-4 w-4 inline mr-2" />
            My Bookings
          </button>
        </nav>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-2xl w-full p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold text-gray-900">
                Book a Session
              </h3>
              <button
                onClick={() => setShowForm(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="h-6 w-6" />
              </button>
            </div>
            <div className="mb-4">
              <label className="label">Select Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="input-field"
                min={new Date().toISOString().split('T')[0]}
              />
            </div>
            <div className="max-h-96 overflow-y-auto">
              {loadSlots ? (
                <div className="flex items-center justify-center h-48">
                  <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-primary-600"></div>
                </div>
              ) : slots.length === 0 ? (
                <div className="text-center py-8">
                  <Calendar className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600">
                    No available slots for this date
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {slots.map((s) => (
                    <div
                      key={s.id}
                      className="border border-gray-200 rounded-lg p-4"
                    >
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <h4 className="font-medium text-gray-900">
                            {s.slot_name}
                          </h4>
                          <div className="flex items-center space-x-4 text-sm text-gray-600 mt-1">
                            <span className="flex items-center">
                              <Clock className="h-4 w-4 mr-1" />
                              {s.start_time} - {s.end_time}
                            </span>
                            <span className="flex items-center">
                              <User className="h-4 w-4 mr-1" />
                              {s.trainer_name || 'No trainer'}
                            </span>
                            <span className="px-2 py-1 bg-primary-100 text-primary-800 text-xs rounded-full">
                              {s.type}
                            </span>
                          </div>
                          <div className="mt-2 text-sm text-gray-600">
                            {s.available_spots} spots available
                          </div>
                        </div>
                        <div className="flex space-x-2">
                          {s.available_spots > 0 ? (
                            <button
                              onClick={() => bookSlot(s.id)}
                              className="btn-primary text-sm px-3 py-1"
                            >
                              Book
                            </button>
                          ) : s.on_waitlist ? ( // Assumes API returns 'on_waitlist'
                            <button
                              className="btn-secondary text-sm px-3 py-1"
                              disabled
                            >
                              On Waitlist
                            </button>
                          ) : (
                            <button
                              onClick={() => joinWait(s.id)}
                              className="btn-accent text-sm px-3 py-1"
                            >
                              Join Waitlist
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab Content */}
      {activeTab === 'book' ? (
        <div className="space-y-4">
          <div className="text-center py-12">
            <BookOpen className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              Book a New Session
            </h3>
            <p className="text-gray-600 mb-4">
              Click "Book Session" to see available slots and book your next workout!
            </p>
            <button
              onClick={() => setShowForm(true)}
              className="btn-primary"
            >
              Book Your Session
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {bkgs.length === 0 ? (
            <div className="text-center py-12">
              <History className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                No bookings yet
              </h3>
              <p className="text-gray-600 mb-4">
                Book your first session to get started!
              </p>
              <button
                onClick={() => setActiveTab('book')}
                className="btn-primary"
              >
                Book Your First Session
              </button>
            </div>
          ) : (
            bkgs.map((b) => (
              <div key={b.id} className="card">
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3 mb-2">
                      <h4 className="font-medium text-gray-900">
                        {b.slot_name}
                      </h4>
                      <span
                        className={`px-2 py-1 text-xs font-medium rounded-full ${getStatColor(
                          b.status
                        )}`}
                      >
                        {b.status}
                      </span>
                    </div>
                    <div className="flex items-center space-x-4 text-sm text-gray-600 mb-2">
                      <span className="flex items-center">
                        <Calendar className="h-4 w-4 mr-1" />
                        {new Date(b.date).toLocaleDateString()}
                      </span>
                      <span className="flex items-center">
                        <Clock className="h-4 w-4 mr-1" />
                        {b.start_time} - {b.end_time}
                      </span>
                      {b.trainer_name && (
                        <span className="flex items-center">
                          <User className="h-4 w-4 mr-1" />
                          {b.trainer_name}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center space-x-3">
                    {b.status === 'confirmed' &&
                      cnclId !== b.id && (
                        <button
                          onClick={() => setCnclId(b.id)}
                          className="text-sm text-red-600 hover:text-red-800 font-medium"
                        >
                          Cancel
                        </button>
                      )}
                    {cnclId === b.id && (
                      <div className="flex items-center space-x-3 p-2 bg-red-50 rounded-lg">
                        <AlertCircle className="h-5 w-5 text-red-600" />
                        <span className="text-sm text-red-800">
                          Sure?
                        </span>
                        <button
                          onClick={() => cancelBkg(b.id)}
                          className="btn-danger text-xs px-2 py-1"
                        >
                          Yes
                        </button>
                        <button
                          onClick={() => setCnclId(null)}
                          className="btn-secondary text-xs px-2 py-1"
                        >
                          No
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default Bookings;
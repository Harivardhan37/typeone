import { useState, useEffect } from 'react';
import { api } from '../../services/api.js';
import toast from 'react-hot-toast';
import {
  Plus,
  Edit,
  Trash2,
  Clock,
  Weight,
  Repeat,
  AlertCircle,
} from 'lucide-react';

const Workouts = () => {
  const [workouts, setWorkouts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingWorkout, setEditingWorkout] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const initialFormData = {
    type: 'cardio',
    duration: '',
    sets: '',
    reps: '',
    weight: '',
    notes: '',
    date: new Date().toISOString().split('T')[0],
  };

  const [formData, setFormData] = useState(initialFormData);

  useEffect(() => {
    fetchWorkouts();
  }, []);

  const fetchWorkouts = async () => {
    try {
      setLoading(true);
      const response = await api.get('/workouts');
      setWorkouts(response.data.workouts);
    } catch (error) {
      toast.error('Failed to fetch workouts');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const payload = {
      ...formData,
      duration: formData.duration ? parseInt(formData.duration, 10) : null,
      sets: formData.sets ? parseInt(formData.sets, 10) : null,
      reps: formData.reps ? parseInt(formData.reps, 10) : null,
      weight: formData.weight ? parseFloat(formData.weight) : null,
    };

    if (payload.type !== 'strength') {
      delete payload.sets;
      delete payload.reps;
      delete payload.weight;
    }

    try {
      if (editingWorkout) {
        await api.put(`/workouts/${editingWorkout.id}`, payload);
        toast.success('Workout updated successfully');
      } else {
        await api.post('/workouts', payload);
        toast.success('Workout logged successfully');
      }

      setShowForm(false);
      setEditingWorkout(null);
      resetForm();
      fetchWorkouts();
    } catch (error) {
      const errorMsg =
        error.response?.data?.errors?.[0]?.msg ||
        error.response?.data?.message ||
        'Failed to save workout';
      toast.error(errorMsg);
    }
  };

  const handleEdit = (workout) => {
    setEditingWorkout(workout);
    setFormData({
      type: workout.type,
      duration: workout.duration || '',
      sets: workout.sets || '',
      reps: workout.reps || '',
      weight: workout.weight || '',
      notes: workout.notes || '',
      date: new Date(workout.date).toISOString().split('T')[0],
    });
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/workouts/${id}`);
      toast.success('Workout deleted successfully');
      setConfirmDeleteId(null);
      fetchWorkouts();
    } catch (error) {
      toast.error('Failed to delete workout');
    }
  };

  const resetForm = () => {
    setFormData(initialFormData);
  };

  const getWorkoutTypeColor = (type) => {
    switch (type) {
      case 'cardio':
        return 'bg-red-100 text-red-800';
      case 'strength':
        return 'bg-blue-100 text-blue-800';
      case 'flexibility':
        return 'bg-purple-100 text-purple-800';
      default:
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
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Workouts</h1>
          <p className="text-gray-600">Track your fitness activities</p>
        </div>
        <button
          onClick={() => {
            resetForm();
            setEditingWorkout(null);
            setShowForm(true);
          }}
          className="btn-primary flex items-center"
        >
          <Plus className="h-5 w-5 mr-2" />
          Log Workout
        </button>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-6 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              {editingWorkout ? 'Edit Workout' : 'Log New Workout'}
            </h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="label">Workout Type</label>
                <select
                  name="type"
                  value={formData.type}
                  onChange={handleChange}
                  className="input-field"
                  required
                >
                  <option value="cardio">Cardio</option>
                  <option value="strength">Strength</option>
                  <option value="flexibility">Flexibility</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Duration (minutes)</label>
                  <input
                    type="number"
                    name="duration"
                    min="1"
                    value={formData.duration}
                    onChange={handleChange}
                    className="input-field"
                    placeholder="30"
                  />
                </div>
                <div>
                  <label className="label">Date</label>
                  <input
                    type="date"
                    name="date"
                    value={formData.date}
                    onChange={handleChange}
                    className="input-field"
                    required
                  />
                </div>
              </div>
              {formData.type === 'strength' && (
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="label">Sets</label>
                    <input
                      type="number"
                      name="sets"
                      min="1"
                      value={formData.sets}
                      onChange={handleChange}
                      className="input-field"
                      placeholder="3"
                    />
                  </div>
                  <div>
                    <label className="label">Reps</label>
                    <input
                      type="number"
                      name="reps"
                      min="1"
                      value={formData.reps}
                      onChange={handleChange}
                      className="input-field"
                      placeholder="12"
                    />
                  </div>
                  <div>
                    <label className="label">Weight (kg)</label>
                    <input
                      type="number"
                      name="weight"
                      step="0.1"
                      min="0"
                      value={formData.weight}
                      onChange={handleChange}
                      className="input-field"
                      placeholder="50"
                    />
                  </div>
                </div>
              )}
              <div>
                <label className="label">Notes</label>
                <textarea
                  name="notes"
                  value={formData.notes}
                  onChange={handleChange}
                  className="input-field"
                  rows="3"
                  placeholder="How did it feel? Any observations?"
                />
              </div>
              <div className="flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingWorkout(null);
                    resetForm();
                  }}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  {editingWorkout ? 'Update' : 'Log'} Workout
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="space-y-4">
        {workouts.length === 0 ? (
          <div className="text-center py-12">
            <Clock className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              No workouts yet
            </h3>
            <p className="text-gray-600 mb-4">
              Start tracking your fitness journey!
            </p>
            <button
              onClick={() => {
                resetForm();
                setEditingWorkout(null);
                setShowForm(true);
              }}
              className="btn-primary"
            >
              Log Your First Workout
            </button>
          </div>
        ) : (
          workouts.map((workout) => (
            <div key={workout.id} className="card">
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <div className="flex items-center space-x-3 mb-2">
                    <span
                      className={`px-2 py-1 text-xs font-medium rounded-full ${getWorkoutTypeColor(
                        workout.type
                      )}`}
                    >
                      {workout.type}
                    </span>
                    <span className="text-sm text-gray-500">
                      {new Date(workout.date).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    {workout.duration && (
                      <div className="flex items-center text-gray-700">
                        <Clock className="h-4 w-4 text-gray-400 mr-2" />
                        <span>{workout.duration} min</span>
                      </div>
                    )}
                    {workout.sets && (
                      <div className="flex items-center text-gray-700">
                        <Repeat className="h-4 w-4 text-gray-400 mr-2" />
                        <span>{workout.sets} sets</span>
                      </div>
                    )}
                    {workout.reps && (
                      <div className="flex items-center text-gray-700">
                        <span className="font-bold text-gray-400 mr-2">×</span>
                        <span>{workout.reps} reps</span>
                      </div>
                    )}
                    {workout.weight && (
                      <div className="flex items-center text-gray-700">
                        <Weight className="h-4 w-4 text-gray-400 mr-2" />
                        <span>{workout.weight} kg</span>
                      </div>
                    )}
                  </div>
                  {workout.notes && (
                    <p className="text-sm text-gray-600 mt-3 bg-gray-50 p-2 rounded-md">
                      {workout.notes}
                    </p>
                  )}
                  {workout.created_by_name && (
                    <p className="text-xs text-gray-500 mt-2">
                      Logged by: {workout.created_by_name}
                    </p>
                  )}
                </div>
                <div className="flex items-center space-x-2">
                  {confirmDeleteId === workout.id ? (
                     <div className="flex items-center space-x-2 p-2 bg-red-50 rounded-lg">
                       <AlertCircle className="h-5 w-5 text-red-600" />
                       <span className="text-sm text-red-800">Sure?</span>
                       <button
                         onClick={() => handleDelete(workout.id)}
                         className="btn-danger text-xs px-2 py-1"
                       >
                         Yes
                       </button>
                       <button
                         onClick={() => setConfirmDeleteId(null)}
                         className="btn-secondary text-xs px-2 py-1"
                       >
                         No
                       </button>
                     </div>
                  ) : (
                    <>
                      <button
                        onClick={() => handleEdit(workout)}
                        className="text-gray-400 hover:text-gray-600"
                      >
                        <Edit className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => setConfirmDeleteId(workout.id)}
                        className="text-gray-400 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Workouts;
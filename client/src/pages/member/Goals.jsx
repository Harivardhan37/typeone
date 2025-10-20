import { useState, useEffect } from 'react';
import { api } from '../../services/api';
import toast from 'react-hot-toast';
import {
  PlusIcon,
  EditIcon,
  TrashIcon,
  TargetIcon,
  CheckCircleIcon,
} from 'lucide-react';

// Define initial state outside the component
const initialFormData = {
  type: 'weight_loss',
  target_value: '',
  current_value: '0', // Current value at the time of creation
  start_date: new Date().toISOString().split('T')[0],
  end_date: '',
};

const Goals = () => {
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [progressValues, setProgressValues] = useState({}); // For inline progress inputs

  const [formData, setFormData] = useState(initialFormData);

  useEffect(() => {
    fetchGoals();
  }, []);

  const fetchGoals = async () => {
    try {
      setLoading(true);
      const response = await api.get('/goals');
      setGoals(response.data.goals);
    } catch (error) {
      toast.error('Failed to fetch goals');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Convert values to numbers, handle potential NaN
    const targetValueNum = parseFloat(formData.target_value);
    const currentValueNum = parseFloat(formData.current_value);

    if (isNaN(targetValueNum) || isNaN(currentValueNum)) {
      toast.error('Target and Current values must be valid numbers.');
      return; // Stop submission if conversion fails
    }

    const payload = {
      ...formData,
      target_value: targetValueNum,
      current_value: currentValueNum,
      end_date: formData.end_date || null, // Send null if empty
      // Set start_value only when creating a new goal
      start_value: editingGoal ? editingGoal.start_value : currentValueNum,
    };

    console.log('Sending Payload:', payload);

    try {
      if (editingGoal) {
        // Don't update start_value when editing
        delete payload.start_value;
        await api.put(`/goals/${editingGoal.id}`, payload);
        toast.success('Goal updated successfully');
      } else {
        await api.post('/goals', payload);
        toast.success('Goal created successfully');
      }

      setShowForm(false);
      setEditingGoal(null);
      resetForm();
      fetchGoals();
    } catch (error) {
      console.error('Save Goal Error:', error.response || error);
      const backendMessage =
        error.response?.data?.message ||
        (error.response?.data?.errors && error.response.data.errors[0]?.msg) ||
        'Failed to save goal';
      toast.error(backendMessage);
    }
  };

  const handleEdit = (goal) => {
    setEditingGoal(goal);
    setFormData({
      type: goal.type,
      target_value: goal.target_value,
      current_value: goal.current_value,
      start_date: new Date(goal.start_date).toISOString().split('T')[0],
      end_date: goal.end_date
        ? new Date(goal.end_date).toISOString().split('T')[0]
        : '',
      // Include start_value in the form state when editing, but don't allow changing it
      start_value: goal.start_value,
    });
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this goal?')) {
      try {
        await api.delete(`/goals/${id}`);
        toast.success('Goal deleted successfully');
        fetchGoals();
      } catch (error) {
        toast.error('Failed to delete goal');
      }
    }
  };

  const handleProgressUpdate = async (goalId, currentValueStr) => {
    const currentValue = parseFloat(currentValueStr);
    if (isNaN(currentValue)) {
      toast.error('Please enter a valid number');
      return;
    }
    try {
      await api.patch(`/goals/${goalId}/progress`, { current_value: currentValue });
      toast.success('Progress updated successfully');
      setProgressValues((prev) => ({ ...prev, [goalId]: '' })); // Clear input
      fetchGoals();
    } catch (error) {
      toast.error('Failed to update progress');
    }
  };

  const resetForm = () => {
    setFormData(initialFormData);
  };

  const getGoalTypeLabel = (type) => {
    const labels = {
      weight_loss: 'Weight Loss',
      weight_gain: 'Weight Gain',
      muscle_gain: 'Muscle Gain',
      endurance: 'Endurance',
      flexibility: 'Flexibility',
    };
    return labels[type] || type;
  };

  const getGoalTypeColor = (type) => {
    const colors = {
      weight_loss: 'bg-red-100 text-red-800',
      weight_gain: 'bg-blue-100 text-blue-800',
      muscle_gain: 'bg-green-100 text-green-800',
      endurance: 'bg-purple-100 text-purple-800',
      flexibility: 'bg-yellow-100 text-yellow-800',
    };
    return colors[type] || 'bg-gray-100 text-gray-800';
  };

  // *** THE CORRECTED FUNCTION ***
  const calculateProgress = (goal) => {
    const { id, type, start_value, current_value, target_value } = goal; // Added id for logging

    // Log the raw values received
    console.log(`---> Calculating progress for goal ID: ${id}`, {
      type,
      raw_start: start_value,
      raw_current: current_value,
      raw_target: target_value,
    });

    const start = parseFloat(start_value);
    const current = parseFloat(current_value);
    const target = parseFloat(target_value);

    // Log the parsed values
    console.log(`Parsed values for goal ${id}:`, { start, current, target });

    // More detailed validation logging
    if (start_value === undefined || start_value === null || isNaN(start)) {
      console.warn(`[Goal ${id}] Invalid or missing start_value (${start_value})`);
      return 0; // Return 0 if start value is invalid/missing
    }
    if (isNaN(current)) {
      console.warn(`[Goal ${id}] Invalid current_value (${current_value})`);
      return 0;
    }
    if (isNaN(target)) {
      console.warn(`[Goal ${id}] Invalid target_value (${target_value})`);
      return 0;
    }

    let progress = 0;

    if (type === 'weight_loss') {
      const totalToLose = start - target;
      // console.log(`[Goal ${id} - Weight Loss] Start=${start}, Target=${target}, TotalToLose=${totalToLose}, Current=${current}`);
      if (totalToLose <= 0) {
         // Target is same or higher than start - achieved if current <= target
         progress = current <= target ? 100 : 0;
         // console.log(`[Goal ${id} - Weight Loss] Target met/exceeded at start. Progress=${progress}`);
      } else {
        const weightLost = start - current;
        // Calculate progress, ensure it's between 0 and 100
        progress = Math.max(0, Math.min((weightLost / totalToLose) * 100, 100));
        // console.log(`[Goal ${id} - Weight Loss] WeightLost=${weightLost}, Progress=${progress}`);
      }
    } else { // Handles weight_gain, muscle_gain, endurance, etc.
      const totalToGain = target - start;
      // console.log(`[Goal ${id} - Other] Start=${start}, Target=${target}, TotalToGain=${totalToGain}, Current=${current}`);
      if (totalToGain <= 0) {
        // Target is same or lower than start - achieved if current >= target
        progress = current >= target ? 100 : 0;
        // console.log(`[Goal ${id} - Other] Target met/exceeded at start. Progress=${progress}`);
      } else {
        const gained = current - start;
        // Calculate progress, ensure it's between 0 and 100
        progress = Math.max(0, Math.min((gained / totalToGain) * 100, 100));
        // console.log(`[Goal ${id} - Other] Gained=${gained}, Progress=${progress}`);
      }
    }

    // Ensure progress is not NaN
    const finalProgress = isNaN(progress) ? 0 : progress;
    console.log(`<--- Final Progress Calculated for goal ${id}: ${finalProgress}%`); // Log final result
    return finalProgress;
  };
  // *** END OF CORRECTED FUNCTION ***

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
          <h1 className="text-2xl font-bold text-gray-900">Goals</h1>
          <p className="text-gray-600">Set and track your fitness objectives</p>
        </div>
        <button
          onClick={() => {
            resetForm(); // Ensure form is reset before showing
            setEditingGoal(null); // Ensure not in edit mode
            setShowForm(true);
          }}
          className="btn-primary flex items-center"
        >
          <PlusIcon className="h-5 w-5 mr-2" />
          Set Goal
        </button>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-6 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              {editingGoal ? 'Edit Goal' : 'Set New Goal'}
            </h3>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="label">Goal Type</label>
                <select
                  name="type"
                  value={formData.type}
                  onChange={handleChange}
                  className="input-field"
                  required
                >
                  <option value="weight_loss">Weight Loss</option>
                  <option value="weight_gain">Weight Gain</option>
                  <option value="muscle_gain">Muscle Gain</option>
                  <option value="endurance">Endurance</option>
                  <option value="flexibility">Flexibility</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Target Value</label>
                  <input
                    type="number"
                    name="target_value"
                    step="0.1"
                    value={formData.target_value}
                    onChange={handleChange}
                    className="input-field"
                    placeholder="75"
                    required
                  />
                </div>
                <div>
                  <label className="label">Current Value</label>
                  <input
                    type="number"
                    name="current_value"
                    step="0.1"
                    value={formData.current_value}
                    onChange={handleChange}
                    className="input-field"
                    placeholder="80"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Start Date</label>
                  <input
                    type="date"
                    name="start_date"
                    value={formData.start_date}
                    onChange={handleChange}
                    className="input-field"
                    required
                    // Cannot edit start_date if editing
                    readOnly={!!editingGoal}
                    disabled={!!editingGoal}
                  />
                </div>
                <div>
                  <label className="label">End Date (Optional)</label>
                  <input
                    type="date"
                    name="end_date"
                    value={formData.end_date}
                    onChange={handleChange}
                    className="input-field"
                    min={formData.start_date}
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingGoal(null);
                    resetForm();
                  }}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  {editingGoal ? 'Update' : 'Set'} Goal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="space-y-4">
        {goals.length === 0 ? (
          <div className="text-center py-12">
            <TargetIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              No goals set yet
            </h3>
            <p className="text-gray-600 mb-4">
              Set your first fitness goal to start tracking progress!
            </p>
            <button
              onClick={() => {
                 resetForm();
                 setEditingGoal(null);
                 setShowForm(true);
              }}
              className="btn-primary"
            >
              Set Your First Goal
            </button>
          </div>
        ) : (
          goals.map((goal) => {
            // *** Pass the whole goal object ***
            const progress = calculateProgress(goal);

            return (
              <div key={goal.id} className="card">
                <div className="flex justify-between items-start mb-4">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3 mb-2">
                      <span
                        className={`px-2 py-1 text-xs font-medium rounded-full ${getGoalTypeColor(
                          goal.type
                        )}`}
                      >
                        {getGoalTypeLabel(goal.type)}
                      </span>
                      {goal.achieved && (
                        <span className="flex items-center text-green-600 text-sm">
                          <CheckCircleIcon className="h-4 w-4 mr-1" />
                          Achieved!
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-1 text-sm text-gray-600 mb-2">
                      <span>Target: {goal.target_value}</span>
                      <span>Current: {goal.current_value}</span>
                      {/* Display start_value if available */}
                      {goal.start_value !== undefined && goal.start_value !== null && (
                         <span>Start Val: {goal.start_value}</span>
                      )}
                      <span>Start: {new Date(goal.start_date).toLocaleDateString()}</span>
                      {goal.end_date && (
                        <span>End: {new Date(goal.end_date).toLocaleDateString()}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex space-x-2">
                    <button
                      onClick={() => handleEdit(goal)}
                      className="text-gray-400 hover:text-gray-600"
                    >
                      <EditIcon className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(goal.id)}
                      className="text-gray-400 hover:text-red-600"
                    >
                      <TrashIcon className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mb-4">
                  <div className="flex justify-between text-sm text-gray-600 mb-1">
                    <span>Progress</span>
                    {/* Use calculated progress */}
                    <span>{Math.round(progress)}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className={`h-2 rounded-full ${
                        goal.achieved ? 'bg-green-500' : 'bg-primary-500'
                      }`}
                      // Use calculated progress
                      style={{ width: `${Math.min(progress, 100)}%` }}
                    ></div>
                  </div>
                </div>

                {/* Progress Update */}
                {!goal.achieved && (
                  <div className="flex items-center space-x-2">
                    <input
                      type="number"
                      step="0.1"
                      placeholder="Update current value"
                      className="flex-1 input-field text-sm"
                      value={progressValues[goal.id] || ''}
                      onChange={(e) => {
                        setProgressValues((prev) => ({
                          ...prev,
                          [goal.id]: e.target.value,
                        }));
                      }}
                      onKeyPress={(e) => {
                        if (e.key === 'Enter') {
                           handleProgressUpdate(goal.id, progressValues[goal.id]);
                        }
                      }}
                    />
                    <button
                      onClick={() => {
                        handleProgressUpdate(goal.id, progressValues[goal.id]);
                      }}
                      className="btn-accent text-sm px-3 py-1"
                    >
                      Update
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default Goals;
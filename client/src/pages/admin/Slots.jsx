import { useState, useEffect } from 'react'
import { api } from '../../services/api'
import toast from 'react-hot-toast'
import { 
  PlusIcon, 
  EditIcon, 
  TrashIcon, 
  CalendarIcon,
  ClockIcon,
  UserIcon,
} from 'lucide-react'

const Slots = () => {
  const [slots, setSlots] = useState([])
  const [trainers, setTrainers] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingSlot, setEditingSlot] = useState(null)
  const [typeFilter, setTypeFilter] = useState('')
  
  const initialFormData = {
    name: '',
    type: 'class',
    trainer_id: '',
    capacity: 1,
    start_time: '',
    end_time: '',
    start_date: new Date().toISOString().split('T')[0],
    end_date: '',
    recurrence_rule: 'none',
    recurrence_end_date: ''
  }
  
  const [formData, setFormData] = useState(initialFormData)

  useEffect(() => {
    fetchSlots()
    fetchTrainers()
  }, [typeFilter])

  const fetchSlots = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams()
      if (typeFilter) params.append('type', typeFilter)
      
      const response = await api.get(`/slots?${params.toString()}`)
      setSlots(response.data.slots)
    } catch (error) {
      toast.error('Failed to fetch slots')
    } finally {
      setLoading(false)
    }
  }

  const fetchTrainers = async () => {
    try {
      const response = await api.get('/users?role=trainer')
      setTrainers(response.data.users)
    } catch (error) {
      console.error('Failed to fetch trainers:', error)
      toast.error('Failed to fetch trainers')
    }
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    
    // Sanitize payload
    const payload = {
      ...formData,
      trainer_id: formData.trainer_id === '' ? null : formData.trainer_id,
      recurrence_end_date: formData.recurrence_rule === 'none' || formData.recurrence_end_date === '' 
        ? null 
        : formData.recurrence_end_date,
    }
    
    try {
      if (editingSlot) {
        await api.put(`/slots/${editingSlot.id}`, payload)
        toast.success('Slot updated successfully')
      } else {
        await api.post('/slots', payload)
        toast.success('Slot created successfully')
      }
      
      setShowForm(false)
      setEditingSlot(null)
      resetForm()
      fetchSlots()
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save slot')
    }
  }

  const handleEdit = (slot) => {
    setEditingSlot(slot)
    setFormData({
      name: slot.name,
      type: slot.type,
      trainer_id: slot.trainer_id || '',
      capacity: slot.capacity,
      start_time: slot.start_time,
      end_time: slot.end_time,
      start_date: slot.start_date 
        ? new Date(slot.start_date).toISOString().split('T')[0] 
        : new Date().toISOString().split('T')[0],
      end_date: slot.end_date 
        ? new Date(slot.end_date).toISOString().split('T')[0] 
        : '',
      recurrence_rule: slot.recurrence_rule,
      // Format date for the input field
      recurrence_end_date: slot.recurrence_end_date 
        ? new Date(slot.recurrence_end_date).toISOString().split('T')[0] 
        : ''
    })
    setShowForm(true)
  }

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this slot?')) {
      try {
        await api.delete(`/slots/${id}`)
        toast.success('Slot deleted successfully')
        fetchSlots()
      } catch (error) {
        toast.error('Failed to delete slot')
      }
    }
  }

  const resetForm = () => {
    setFormData(initialFormData)
  }

  const getTypeColor = (type) => {
    switch (type) {
      case 'class':
        return 'bg-blue-100 text-blue-800'
      case 'equipment':
        return 'bg-green-100 text-green-800'
      case 'personal_training':
        return 'bg-purple-100 text-purple-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const getRecurrenceLabel = (rule) => {
    switch (rule) {
      case 'daily':
        return 'Daily'
      case 'weekly':
        return 'Weekly'
      case 'monthly':
        return 'Monthly'
      case 'none':
        return 'One-time'
      default:
        return rule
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
          <h1 className="text-2xl font-bold text-gray-900">Slots</h1>
          <p className="text-gray-600">Manage available time slots and classes</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="btn-primary flex items-center"
        >
          <PlusIcon className="h-5 w-5 mr-2" />
          Create Slot
        </button>
      </div>

      {/* Filters */}
      <div className="card">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="md:w-48">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="input-field"
            >
              <option value="">All Types</option>
              <option value="class">Classes</option>
              <option value="equipment">Equipment</option>
              <option value="personal_training">Personal Training</option>
            </select>
          </div>
        </div>
      </div>

      {/* Slot Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-6 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              {editingSlot ? 'Edit Slot' : 'Create New Slot'}
            </h3>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="label">Slot Name</label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  className="input-field"
                  placeholder="e.g., Morning Yoga"
                  required
                />
              </div>

              <div>
                <label className="label">Type</label>
                <select
                  name="type"
                  value={formData.type}
                  onChange={handleChange}
                  className="input-field"
                  required
                >
                  <option value="class">Class</option>
                  <option value="equipment">Equipment</option>
                  <option value="personal_training">Personal Training</option>
                </select>
              </div>

              <div>
                <label className="label">Trainer (Optional)</label>
                <select
                  name="trainer_id"
                  value={formData.trainer_id}
                  onChange={handleChange}
                  className="input-field"
                >
                  <option value="">No trainer assigned</option>
                  {trainers.map((trainer) => (
                    <option key={trainer.id} value={trainer.id}>
                      {trainer.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label">Capacity</label>
                <input
                  type="number"
                  name="capacity"
                  min="1"
                  value={formData.capacity}
                  onChange={(e) => setFormData({...formData, capacity: parseInt(e.target.value) || 1})}
                  className="input-field"
                  required
                />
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
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Start Time</label>
                  <input
                    type="time"
                    name="start_time"
                    value={formData.start_time}
                    onChange={handleChange}
                    className="input-field"
                    required
                  />
                </div>
                <div>
                  <label className="label">End Time</label>
                  <input
                    type="time"
                    name="end_time"
                    value={formData.end_time}
                    onChange={handleChange}
                    className="input-field"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="label">Recurrence</label>
                <select
                  name="recurrence_rule"
                  value={formData.recurrence_rule}
                  onChange={handleChange}
                  className="input-field"
                  required
                >
                  <option value="none">One-time</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>

              {formData.recurrence_rule !== 'none' && (
                <div>
                  <label className="label">Recurrence End Date (Optional)</label>
                  <input
                    type="date"
                    name="recurrence_end_date"
                    value={formData.recurrence_end_date}
                    onChange={handleChange}
                    className="input-field"
                  />
                </div>
              )}

              <div className="flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false)
                    setEditingSlot(null)
                    resetForm()
                  }}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  {editingSlot ? 'Update' : 'Create'} Slot
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Slots List */}
      <div className="space-y-4">
        {slots.length === 0 ? (
          <div className="text-center py-12">
            <CalendarIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No slots created yet</h3>
            <p className="text-gray-600 mb-4">Create your first slot to start scheduling sessions</p>
            <button
              onClick={() => setShowForm(true)}
              className="btn-primary"
            >
              Create Your First Slot
            </button>
          </div>
        ) : (
          slots.map((slot) => (
            <div key={slot.id} className="card">
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <div className="flex items-center space-x-3 mb-2">
                    <h4 className="font-medium text-gray-900">{slot.name}</h4>
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${getTypeColor(slot.type)}`}>
                      {slot.type}
                    </span>
                    <span className="px-2 py-1 text-xs font-medium rounded-full bg-gray-100 text-gray-800">
                      {getRecurrenceLabel(slot.recurrence_rule)}
                    </span>
                  </div>
                  
                  <div className="flex items-center space-x-4 text-sm text-gray-600 mb-2">
                    <span className="flex items-center">
                      <ClockIcon className="h-4 w-4 mr-1" />
                      {slot.start_time} - {slot.end_time}
                    </span>
                    <span className="flex items-center">
                      <UserIcon className="h-4 w-4 mr-1" />
                      {slot.trainer_name || 'No trainer'}
                    </span>
                    <span>Capacity: {slot.capacity}</span>
                  </div>
                  
                  <div className="text-sm text-gray-500">
                    Created: {new Date(slot.created_at).toLocaleDateString()}
                    {slot.recurrence_end_date && (
                      <span className="ml-4">
                        Ends: {new Date(slot.recurrence_end_date).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>
                
                <div className="flex space-x-2">
                  <button
                    onClick={() => handleEdit(slot)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <EditIcon className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(slot.id)}
                    className="text-gray-400 hover:text-red-600"
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

export default Slots
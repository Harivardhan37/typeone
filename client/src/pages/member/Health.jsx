import { useState, useEffect, useMemo } from 'react'
import { api } from '../../services/api'
import toast from 'react-hot-toast'
import { 
  PlusIcon, 
  EditIcon, 
  TrashIcon, 
  HeartIcon,
  WeightIcon,
  RulerIcon
} from 'lucide-react'
import { Line } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js'

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
)

const Health = () => {
  const [metrics, setMetrics] = useState([])
  const [latestMetric, setLatestMetric] = useState(null)
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingMetric, setEditingMetric] = useState(null)
  
  const initialFormData = {
    height: '',
    weight: '',
    date: new Date().toISOString().split('T')[0]
  }
  
  const [formData, setFormData] = useState(initialFormData)

  useEffect(() => {
    fetchMetrics()
    fetchLatestMetric()
  }, [])

  const fetchMetrics = async () => {
    try {
      setLoading(true)
      const response = await api.get('/health')
      setMetrics(response.data.metrics)
    } catch (error) {
      toast.error('Failed to fetch health metrics')
    } finally {
      setLoading(false)
    }
  }

  const fetchLatestMetric = async () => {
    try {
      const response = await api.get('/health/latest')
      setLatestMetric(response.data.metric)
    } catch (error) {
      console.error('Failed to fetch latest metric:', error)
      toast.error('Failed to fetch latest metric')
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
    
    try {
      if (editingMetric) {
        await api.put(`/health/${editingMetric.id}`, formData)
        toast.success('Health metric updated successfully')
      } else {
        await api.post('/health', formData)
        toast.success('Health metric recorded successfully')
      }
      
      setShowForm(false)
      setEditingMetric(null)
      resetForm()
      fetchMetrics()
      fetchLatestMetric()
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save health metric')
    }
  }

  const handleEdit = (metric) => {
    setEditingMetric(metric)
    setFormData({
      height: metric.height,
      weight: metric.weight,
      date: new Date(metric.date).toISOString().split('T')[0]
    })
    setShowForm(true)
  }

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this health metric?')) {
      try {
        await api.delete(`/health/${id}`)
        toast.success('Health metric deleted successfully')
        fetchMetrics()
        fetchLatestMetric()
      } catch (error) {
        toast.error('Failed to delete health metric')
      }
    }
  }

  const resetForm = () => {
    setFormData(initialFormData)
  }

  const getBMICategory = (bmi) => {
    if (!bmi) return { category: 'N/A', color: 'text-gray-600' }
    if (bmi < 18.5) return { category: 'Underweight', color: 'text-blue-600' }
    if (bmi < 25) return { category: 'Normal', color: 'text-green-600' }
    if (bmi < 30) return { category: 'Overweight', color: 'text-yellow-600' }
    return { category: 'Obese', color: 'text-red-600' }
  }

  // Memoize chart data
  const chartMetrics = useMemo(() => {
    return metrics.slice(0, 10).reverse()
  }, [metrics])

  const chartData = useMemo(() => ({
    labels: chartMetrics.map(item => new Date(item.date).toLocaleDateString()),
    datasets: [
      {
        label: 'Weight (kg)',
        data: chartMetrics.map(item => parseFloat(item.weight)),
        borderColor: 'rgb(20, 184, 166)',
        backgroundColor: 'rgba(20, 184, 166, 0.1)',
        tension: 0.1
      },
      {
        label: 'BMI',
        data: chartMetrics.map(item => parseFloat(item.bmi)),
        borderColor: 'rgb(239, 68, 68)',
        backgroundColor: 'rgba(239, 68, 68, 0.1)',
        tension: 0.1,
        yAxisID: 'y1'
      }
    ]
  }), [chartMetrics])

  const chartOptions = useMemo(() => ({
    responsive: true,
    plugins: {
      legend: {
        position: 'top',
      },
      title: {
        display: true,
        text: 'Weight and BMI Trend (Last 10 Entries)'
      }
    },
    scales: {
      y: {
        type: 'linear',
        display: true,
        position: 'left',
        title: {
          display: true,
          text: 'Weight (kg)'
        }
      },
      y1: {
        type: 'linear',
        display: true,
        position: 'right',
        title: {
          display: true,
          text: 'BMI'
        },
        grid: {
          drawOnChartArea: false,
        },
      }
    }
  }), [])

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
          <h1 className="text-2xl font-bold text-gray-900">Health Metrics</h1>
          <p className="text-gray-600">Track your weight, height, and BMI</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="btn-primary flex items-center"
        >
          <PlusIcon className="h-5 w-5 mr-2" />
          Add Metric
        </button>
      </div>

      {/* Latest Metric Summary */}
      {latestMetric && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="card">
            <div className="flex items-center">
              <div className="p-2 bg-blue-100 rounded-lg">
                <WeightIcon className="h-6 w-6 text-blue-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Current Weight</p>
                <p className="text-2xl font-bold text-gray-900">{latestMetric.weight} kg</p>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center">
              <div className="p-2 bg-green-100 rounded-lg">
                <RulerIcon className="h-6 w-6 text-green-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Height</p>
                <p className="text-2xl font-bold text-gray-900">{latestMetric.height} cm</p>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center">
              <div className="p-2 bg-red-100 rounded-lg">
                <HeartIcon className="h-6 w-6 text-red-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">BMI</p>
                <p className="text-2xl font-bold text-gray-900">
                  {latestMetric?.bmi ? parseFloat(latestMetric.bmi).toFixed(1) : 'N/A'}
                </p>
                {latestMetric?.bmi && (
                  <p className={`text-sm ${getBMICategory(parseFloat(latestMetric.bmi)).color}`}>
                    {getBMICategory(parseFloat(latestMetric.bmi)).category}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Chart */}
      {metrics.length > 0 && (
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Weight and BMI Trend</h3>
          <Line data={chartData} options={chartOptions} />
        </div>
      )}

      {/* Health Metric Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              {editingMetric ? 'Edit Health Metric' : 'Add Health Metric'}
            </h3>
            
            <form onSubmit={handleSubmit} className="space-y-4">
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

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Height (cm)</label>
                  <input
                    type="number"
                    name="height"
                    step="0.1"
                    value={formData.height}
                    onChange={handleChange}
                    className="input-field"
                    placeholder="170"
                    required
                  />
                </div>
                <div>
                  <label className="label">Weight (kg)</label>
                  <input
                    type="number"
                    name="weight"
                    step="0.1"
                    value={formData.weight}
                    onChange={handleChange}
                    className="input-field"
                    placeholder="70"
                    required
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false)
                    setEditingMetric(null)
                    resetForm()
                  }}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  {editingMetric ? 'Update' : 'Add'} Metric
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Metrics List */}
      <div className="space-y-4">
        {metrics.length === 0 ? (
          <div className="text-center py-12">
            <HeartIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No health metrics yet</h3>
            <p className="text-gray-600 mb-4">Start tracking your health journey!</p>
            <button
              onClick={() => setShowForm(true)}
              className="btn-primary"
            >
              Add Your First Metric
            </button>
          </div>
        ) : (
          metrics.map((metric) => {
            const bmiCategory = getBMICategory(parseFloat(metric.bmi))
            return (
              <div key={metric.id} className="card">
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3 mb-2">
                      <span className="text-sm text-gray-500">
                        {new Date(metric.date).toLocaleDateString()}
                      </span>
                    </div>
                    
                    <div className="grid grid-cols-3 gap-4 text-sm">
                      <div className="flex items-center">
                        <RulerIcon className="h-4 w-4 text-gray-400 mr-2" />
                        <span>{metric.height} cm</span>
                      </div>
                      
                      <div className="flex items-center">
                        <WeightIcon className="h-4 w-4 text-gray-400 mr-2" />
                        <span>{metric.weight} kg</span>
                      </div>
                      
                      <div className="flex items-center">
                        <HeartIcon className="h-4 w-4 text-gray-400 mr-2" />
                        <span className={bmiCategory.color}>
                          BMI: {parseFloat(metric.bmi).toFixed(1)} ({bmiCategory.category})
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex space-x-2">
                    <button
                      onClick={() => handleEdit(metric)}
                      className="text-gray-400 hover:text-gray-600"
                    >
                      <EditIcon className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(metric.id)}
                      className="text-gray-400 hover:text-red-600"
                    >
                      <TrashIcon className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}

export default Health
import { useState, useEffect } from 'react'
import { getRandomHealthFact } from '../data/healthFacts'
import { Lightbulb, RefreshCw } from 'lucide-react'

const HealthFacts = () => {
  const [currentFact, setCurrentFact] = useState('')
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    // Load a random fact on component mount
    loadRandomFact()
  }, [])

  const loadRandomFact = () => {
    setIsLoading(true)
    // Add a small delay to show loading state
    setTimeout(() => {
      const fact = getRandomHealthFact()
      setCurrentFact(fact)
      setIsLoading(false)
    }, 300)
  }

  return (
    <div className="bg-gradient-to-br from-green-50 to-emerald-50 border border-green-200 rounded-lg p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center space-x-2">
          <Lightbulb className="h-5 w-5 text-green-600" />
          <h3 className="text-lg font-semibold text-green-800">Health Fact of the Day</h3>
        </div>
        <button
          onClick={loadRandomFact}
          disabled={isLoading}
          className="p-2 text-green-600 hover:text-green-700 hover:bg-green-100 rounded-lg transition-colors disabled:opacity-50"
          title="Show another fact"
        >
          <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>
      
      <div className="min-h-[80px] flex items-center">
        {isLoading ? (
          <div className="flex items-center space-x-2 text-green-600">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-green-600"></div>
            <span className="text-sm">Loading fact...</span>
          </div>
        ) : (
          <p className="text-gray-700 leading-relaxed text-sm">
            {currentFact}
          </p>
        )}
      </div>
      
      <div className="mt-4 pt-3 border-t border-green-200">
        <p className="text-xs text-green-600">
          💡 Click the refresh button to discover more health insights!
        </p>
      </div>
    </div>
  )
}

export default HealthFacts

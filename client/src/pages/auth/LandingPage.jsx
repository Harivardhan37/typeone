import { Link } from 'react-router-dom'
import { Shield, Dumbbell, Users, ArrowRight } from 'lucide-react'

const LandingPage = () => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-600 via-primary-700 to-accent-600">
      <div className="container mx-auto px-4 py-16">
        {/* Header */}
        <div className="text-center mb-16">
          <h1 className="text-5xl md:text-6xl font-bold text-white mb-4">
            FitTrack
          </h1>
          <p className="text-xl text-white/90 max-w-2xl mx-auto">
            Your Complete Fitness Management System
          </p>
        </div>

        {/* Login Options Grid */}
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8 mb-16">
          {/* Member Login Card */}
          <Link
            to="/login"
            className="group bg-white rounded-2xl shadow-2xl p-8 hover:transform hover:scale-105 transition-all duration-300 cursor-pointer"
          >
            <div className="flex flex-col items-center text-center">
              <div className="bg-primary-100 p-6 rounded-full mb-6 group-hover:bg-primary-200 transition-colors">
                <Users className="h-16 w-16 text-primary-600" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-3">Member Login</h2>
              <p className="text-gray-600 mb-6">
                Track your workouts, set goals, and monitor your fitness journey
              </p>
              <div className="flex items-center text-primary-600 font-semibold group-hover:text-primary-700">
                Sign in as Member
                <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          </Link>

          {/* Trainer Login Card */}
          <Link
            to="/trainer/login"
            className="group bg-white rounded-2xl shadow-2xl p-8 hover:transform hover:scale-105 transition-all duration-300 cursor-pointer"
          >
            <div className="flex flex-col items-center text-center">
              <div className="bg-blue-100 p-6 rounded-full mb-6 group-hover:bg-blue-200 transition-colors">
                <Dumbbell className="h-16 w-16 text-blue-600" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-3">Trainer Login</h2>
              <p className="text-gray-600 mb-6">
                Manage your sessions, track member progress, and schedule training
              </p>
              <div className="flex items-center text-blue-600 font-semibold group-hover:text-blue-700">
                Sign in as Trainer
                <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          </Link>

          {/* Admin Login Card */}
          <Link
            to="/admin/login"
            className="group bg-white rounded-2xl shadow-2xl p-8 hover:transform hover:scale-105 transition-all duration-300 cursor-pointer"
          >
            <div className="flex flex-col items-center text-center">
              <div className="bg-red-100 p-6 rounded-full mb-6 group-hover:bg-red-200 transition-colors">
                <Shield className="h-16 w-16 text-red-600" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-3">Admin Login</h2>
              <p className="text-gray-600 mb-6">
                Full system access, manage users, slots, and view analytics
              </p>
              <div className="flex items-center text-red-600 font-semibold group-hover:text-red-700">
                Sign in as Admin
                <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          </Link>
        </div>

        {/* Features Section */}
        <div className="max-w-4xl mx-auto mb-20 text-center">
          <h3 className="text-3xl font-bold text-white mb-8">Why Choose FitTrack?</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white/10 backdrop-blur-sm rounded-lg p-6 text-white hover:bg-white/20 transition-colors">
              <h4 className="text-xl font-semibold mb-2">Track Progress</h4>
              <p className="text-white/80">
                Monitor your fitness journey with detailed analytics and comprehensive reports
              </p>
            </div>
            <div className="bg-white/10 backdrop-blur-sm rounded-lg p-6 text-white hover:bg-white/20 transition-colors">
              <h4 className="text-xl font-semibold mb-2">Set Goals</h4>
              <p className="text-white/80">
                Define and achieve your fitness objectives with structured goal setting
              </p>
            </div>
            <div className="bg-white/10 backdrop-blur-sm rounded-lg p-6 text-white hover:bg-white/20 transition-colors">
              <h4 className="text-xl font-semibold mb-2">Book Sessions</h4>
              <p className="text-white/80">
                Schedule training sessions with ease and manage your fitness calendar
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center text-white/80 border-t border-white/20 pt-8">
          <p>
            Don't have an account?{' '}
            <Link to="/register" className="text-white font-semibold hover:underline">
              Register here
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}

export default LandingPage
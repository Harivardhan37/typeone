import { useState, useEffect } from 'react'
import { api } from '../../services/api'
import toast from 'react-hot-toast'
import { 
  SaveIcon, 
  TestTubeIcon,
  MailIcon,
  ServerIcon,
  KeyIcon,
  UserIcon
} from 'lucide-react'

const Settings = () => {
  const [settings, setSettings] = useState({
    smtp_host: '',
    smtp_port: '587',
    smtp_user: '',
    smtp_pass: '',
    smtp_secure: false,
    from_email: '',
    from_name: ''
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testEmail, setTestEmail] = useState('')

  useEffect(() => {
    fetchSettings()
  }, [])

  const fetchSettings = async () => {
    try {
      setLoading(true)
      const response = await api.get('/admin/settings')
      setSettings(response.data.settings)
    } catch (error) {
      toast.error('Failed to fetch settings')
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async (e) => {
    e.preventDefault()
    
    try {
      setSaving(true)
      await api.put('/admin/settings', settings)
      toast.success('Settings saved successfully')
    } catch (error) {
      toast.error('Failed to save settings')
    } finally {
      setSaving(false)
    }
  }

  const handleTestEmail = async () => {
    if (!testEmail) {
      toast.error('Please enter a test email address')
      return
    }

    try {
      setTesting(true)
      await api.post('/email/test', {
        to_email: testEmail,
        subject: 'FitTrak Test Email',
        message: 'This is a test email to verify your SMTP configuration is working correctly.'
      })
      toast.success('Test email sent successfully!')
    } catch (error) {
      toast.error('Failed to send test email')
    } finally {
      setTesting(false)
    }
  }

  const handleChange = (key, value) => {
    setSettings(prev => ({
      ...prev,
      [key]: value
    }))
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
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-gray-600">Configure system settings and email notifications</p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Email Configuration */}
        <div className="card">
          <div className="flex items-center mb-4">
            <MailIcon className="h-6 w-6 text-primary-600 mr-3" />
            <h3 className="text-lg font-semibold text-gray-900">Email Configuration</h3>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="label">SMTP Host</label>
              <input
                type="text"
                value={settings.smtp_host}
                onChange={(e) => handleChange('smtp_host', e.target.value)}
                className="input-field"
                placeholder="smtp.gmail.com"
              />
            </div>
            
            <div>
              <label className="label">SMTP Port</label>
              <input
                type="number"
                value={settings.smtp_port}
                onChange={(e) => handleChange('smtp_port', e.target.value)}
                className="input-field"
                placeholder="587"
              />
            </div>
            
            <div>
              <label className="label">SMTP Username</label>
              <input
                type="text"
                value={settings.smtp_user}
                onChange={(e) => handleChange('smtp_user', e.target.value)}
                className="input-field"
                placeholder="your-email@gmail.com"
              />
            </div>
            
            <div>
              <label className="label">SMTP Password</label>
              <input
                type="password"
                value={settings.smtp_pass}
                onChange={(e) => handleChange('smtp_pass', e.target.value)}
                className="input-field"
                placeholder="Your email password or app password"
              />
            </div>
            
            <div>
              <label className="label">From Email</label>
              <input
                type="email"
                value={settings.from_email}
                onChange={(e) => handleChange('from_email', e.target.value)}
                className="input-field"
                placeholder="noreply@fittrak.com"
              />
            </div>
            
            <div>
              <label className="label">From Name</label>
              <input
                type="text"
                value={settings.from_name}
                onChange={(e) => handleChange('from_name', e.target.value)}
                className="input-field"
                placeholder="FitTrak System"
              />
            </div>
          </div>
          
          <div className="mt-4">
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={settings.smtp_secure}
                onChange={(e) => handleChange('smtp_secure', e.target.checked)}
                className="mr-2"
              />
              <span className="text-sm text-gray-700">Use SSL/TLS (recommended for port 587)</span>
            </label>
          </div>
        </div>

        {/* Test Email */}
        <div className="card">
          <div className="flex items-center mb-4">
            <TestTubeIcon className="h-6 w-6 text-accent-600 mr-3" />
            <h3 className="text-lg font-semibold text-gray-900">Test Email Configuration</h3>
          </div>
          
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <label className="label">Test Email Address</label>
              <input
                type="email"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                className="input-field"
                placeholder="test@example.com"
              />
            </div>
            <div className="flex items-end">
              <button
                type="button"
                onClick={handleTestEmail}
                disabled={testing}
                className="btn-accent flex items-center disabled:opacity-50"
              >
                <TestTubeIcon className="h-4 w-4 mr-2" />
                {testing ? 'Sending...' : 'Send Test Email'}
              </button>
            </div>
          </div>
        </div>

        {/* Save Button */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="btn-primary flex items-center disabled:opacity-50"
          >
            <SaveIcon className="h-4 w-4 mr-2" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Email Configuration Help */}
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Email Configuration Help</h3>
        <div className="space-y-4 text-sm text-gray-600">
          <div>
            <h4 className="font-medium text-gray-900 mb-2">Gmail Configuration:</h4>
            <ul className="list-disc list-inside space-y-1 ml-4">
              <li>Host: smtp.gmail.com</li>
              <li>Port: 587</li>
              <li>Use your Gmail address as username</li>
              <li>Use an App Password (not your regular password)</li>
              <li>Enable SSL/TLS</li>
            </ul>
          </div>
          
          <div>
            <h4 className="font-medium text-gray-900 mb-2">Outlook/Hotmail Configuration:</h4>
            <ul className="list-disc list-inside space-y-1 ml-4">
              <li>Host: smtp-mail.outlook.com</li>
              <li>Port: 587</li>
              <li>Use your Outlook email as username</li>
              <li>Use your regular password</li>
              <li>Enable SSL/TLS</li>
            </ul>
          </div>
          
          <div>
            <h4 className="font-medium text-gray-900 mb-2">Other SMTP Providers:</h4>
            <p>Check your email provider's documentation for SMTP settings. Common settings include:</p>
            <ul className="list-disc list-inside space-y-1 ml-4">
              <li>Port 587 for TLS</li>
              <li>Port 465 for SSL</li>
              <li>Port 25 for unencrypted (not recommended)</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Settings

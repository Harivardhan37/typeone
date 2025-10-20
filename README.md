# FitTrak - Complete Fitness Tracking System

A comprehensive full-stack web application for fitness centers with role-based access control, automated email workflows, and dynamic slot booking system.

## 🚀 Features

### 🔐 Authentication & Authorization
- JWT-based authentication
- Role-based access control (Member, Trainer, Admin)
- Secure password hashing with bcrypt
- Profile management with image uploads

### 👤 Member Features 
- **Dashboard**: BMI trends, workout summaries, upcoming sessions
- **Workout Tracking**: Log cardio, strength, and flexibility workouts
- **Goal Setting**: Set and track fitness goals with progress visualization
- **Health Metrics**: Track weight, height, BMI with historical charts
- **Booking System**: Book sessions, join waitlists, manage cancellations

### 🏋️ Trainer Features
- **Dashboard**: Today's sessions, weekly schedule, assigned members
- **Schedule Management**: View and manage training sessions
- **Attendance Tracking**: Mark member attendance, auto-create workout logs
- **Member Management**: View member profiles and workout history

### 👨‍💼 Admin Features
- **Dashboard**: System statistics, user distribution, recent activity
- **User Management**: Create, edit, delete users across all roles
- **Slot Management**: Create recurring sessions, assign trainers
- **Booking Management**: View all bookings, cancel sessions
- **Reporting**: Analytics, class popularity, attendance rates
- **Settings**: Configure SMTP for automated emails

### 📧 Automated Email Workflows
- **Booking Confirmations**: With iCal attachments
- **Cancellation Notifications**: Automatic slot release
- **Reminder Emails**: 24 hours and 1 hour before sessions
- **Waitlist Notifications**: When slots become available
- **Goal Achievement Alerts**: When members reach their targets

## 🛠️ Technology Stack

### Frontend
- **React.js** with Vite
- **Tailwind CSS** for styling
- **Chart.js** for data visualization
- **React Router** for navigation
- **Axios** for API calls
- **React Hook Form** for form handling

### Backend
- **Node.js** with Express.js
- **PostgreSQL** database
- **JWT** for authentication
- **Nodemailer** for email services
- **Multer** for file uploads
- **bcryptjs** for password hashing

## 📦 Installation & Setup

### Prerequisites
- Node.js (v16 or higher)
- PostgreSQL (v12 or higher)
- npm or yarn

### 1. Clone the Repository
```bash
git clone <repository-url>
cd FitTrak
```

### 2. Install Dependencies
```bash
# Install root dependencies
npm install

# Install server dependencies
cd server
npm install

# Install client dependencies
cd ../client
npm install
```

### 3. Database Setup
```bash
# Create PostgreSQL database
createdb fittrak

# Run the schema
psql -d fittrak -f server/database/schema.sql
```


### 4. Environment Configuration
```bash
# Copy environment template
cp server/env.example server/.env

# Edit server/.env with your configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=fittrak
DB_USER=your_postgres_user
DB_PASSWORD=your_postgres_password
JWT_SECRET=your_super_secret_jwt_key_here
PORT=5000
```

### 5. Start the Application
```bash
# Start both frontend and backend
npm run dev

# Or start individually:
# Backend only
npm run server

# Frontend only
npm run client
```

## 🎯 Default Login Credentials

After running the database schema, you can login with:
- **Email**: admin@fittrak.com
- **Password**: admin123
    
## 📱 User Roles & Permissions

### Member
- View personal dashboard with BMI trends
- Log workouts and track progress
- Set and monitor fitness goals
- Book and manage training sessions
- Track health metrics (weight, height, BMI)

### Trainer
- View assigned sessions and members
- Mark attendance for sessions
- Create workout logs for members
- View member progress and history

### Admin
- Full system access and management
- Create and manage all users
- Configure training slots and schedules
- View comprehensive reports and analytics
- Configure email settings

## 🔧 API Endpoints

### Authentication
- `POST /api/auth/register` - Register new member
- `POST /api/auth/login` - User login
- `GET /api/auth/profile` - Get current user profile
- `PUT /api/auth/profile` - Update user profile

### Workouts
- `GET /api/workouts` - Get user workouts
- `POST /api/workouts` - Create workout
- `PUT /api/workouts/:id` - Update workout
- `DELETE /api/workouts/:id` - Delete workout

### Goals
- `GET /api/goals` - Get user goals
- `POST /api/goals` - Create goal
- `PUT /api/goals/:id` - Update goal
- `PATCH /api/goals/:id/progress` - Update goal progress

### Health Metrics
- `GET /api/health` - Get health metrics
- `POST /api/health` - Record health metric
- `GET /api/health/bmi-trend` - Get BMI trend data

### Bookings
- `GET /api/bookings` - Get user bookings
- `POST /api/bookings` - Create booking
- `PATCH /api/bookings/:id/cancel` - Cancel booking
- `POST /api/bookings/waitlist` - Join waitlist

### Admin
- `GET /api/admin/dashboard` - Admin dashboard data
- `GET /api/admin/users` - Get all users
- `POST /api/admin/users` - Create user
- `GET /api/admin/reports/*` - Various reports

## 🎨 UI/UX Features

### Design System
- **Color Palette**: Healthy greens and teals with warm accent colors
- **Typography**: Clean, modern fonts with proper hierarchy
- **Components**: Reusable, accessible components
- **Responsive**: Mobile-first design approach

### Key UI Components
- Role-based navigation and layouts
- Interactive charts and data visualization
- Modal forms for data entry
- Real-time status indicators
- Toast notifications for user feedback

## 📊 Database Schema

### Core Tables
- `users` - User accounts and profiles
- `health_metrics` - Weight, height, BMI tracking
- `goals` - Fitness goals and progress
- `workouts` - Exercise logs and tracking
- `slots` - Available training sessions
- `slot_instances` - Generated session instances
- `bookings` - User session reservations
- `waitlists` - Waitlist management
- `attendance` - Session attendance tracking

## 🔄 Automated Workflows

### Email Automation
1. **Booking Confirmation**: Sent immediately when booking is made
2. **Cancellation Notification**: Sent when booking is cancelled
3. **Reminder Emails**: 24h and 1h before sessions
4. **Waitlist Notifications**: When slots become available
5. **Goal Achievement**: When members reach their targets

### Real-time Features
- Slot availability updates
- Automatic waitlist processing
- Goal progress tracking
- Attendance-based workout log creation

## 🚀 Deployment

### Production Setup
1. Set up PostgreSQL database
2. Configure environment variables
3. Install dependencies
4. Build frontend: `npm run build`
5. Start backend: `npm start`

### Environment Variables
```env
NODE_ENV=production
DB_HOST=your_db_host
DB_PORT=5432
DB_NAME=fittrak
DB_USER=your_db_user
DB_PASSWORD=your_db_password
JWT_SECRET=your_jwt_secret
PORT=5000
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License.

## 🆘 Support

For support and questions:
- Check the documentation
- Review the code comments
- Test with the provided sample data
- Ensure all dependencies are properly installed

---

**FitTrak** - Your complete fitness center management solution! 🏋️‍♀️💪

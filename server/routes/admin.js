const express = require('express');
const { body, validationResult } = require('express-validator');
const pool = require('../config/database');
const { authenticateToken, requireAdmin, requireTrainer } = require('../middleware/auth');

const router = express.Router();

// --- Admin Routes ---

// Dashboard statistics
router.get('/dashboard', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];

    // Get total users by role
    const usersStats = await pool.query(`
      SELECT role, COUNT(*) as count
      FROM users
      GROUP BY role
    `);

    // Get today's bookings
    const todayBookings = await pool.query(`
      SELECT COUNT(*) as count
      FROM bookings b
      JOIN slot_instances si ON b.slot_instance_id = si.id
      WHERE si.date = $1 AND b.status = 'confirmed'
    `, [today]);

    // Get total active slots
    const activeSlots = await pool.query(`
      SELECT COUNT(*) as count
      FROM slots
      WHERE is_active = true
    `);

    // Get gym capacity (total capacity of all active slots for today)
    const gymCapacity = await pool.query(`
      SELECT COALESCE(SUM(si.capacity), 0) as total_capacity,
             COALESCE(SUM(si.capacity - si.available_spots), 0) as booked_spots
      FROM slot_instances si
      JOIN slots s ON si.slot_id = s.id
      WHERE si.date = $1 AND s.is_active = true
    `, [today]);

    // Get recent bookings
    const recentBookings = await pool.query(`
      SELECT b.*, si.date, si.start_time, si.end_time, s.name as slot_name, u.name as member_name, u.email as member_email
      FROM bookings b
      JOIN slot_instances si ON b.slot_instance_id = si.id
      JOIN slots s ON si.slot_id = s.id
      JOIN users u ON b.user_id = u.id
      WHERE b.status = 'confirmed' -- Consider showing recent confirmed bookings
      ORDER BY b.booking_date DESC
      LIMIT 10
    `);

    res.json({
      stats: {
        users: usersStats.rows,
        todayBookings: parseInt(todayBookings.rows[0].count),
        activeSlots: parseInt(activeSlots.rows[0].count),
        gymCapacity: gymCapacity.rows[0]
      },
      recentBookings: recentBookings.rows
    });
  } catch (error) {
    console.error('Get admin dashboard error:', error);
    res.status(500).json({ message: 'Failed to fetch dashboard data' });
  }
});

// Get booking reports
router.get('/reports/bookings', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { startDate, endDate, groupBy = 'day' } = req.query;

    // Validate groupBy parameter
  const allowedGroups = { day: 'day', week: 'week', month: 'month' };
  const dateTruncUnit = allowedGroups[(groupBy || '').toLowerCase()] || 'day'; // Default to 'day' if invalid

    const result = await pool.query(`
      SELECT
        DATE_TRUNC('${dateTruncUnit}', si.date)::DATE as period,
        COUNT(*) as total_bookings,
        COUNT(CASE WHEN b.status IN ('confirmed','completed','no_show') THEN 1 END) as active_participants,
        COUNT(CASE WHEN b.status = 'confirmed' THEN 1 END) as confirmed_bookings,
        COUNT(CASE WHEN b.status = 'cancelled' THEN 1 END) as cancelled_bookings,
        COUNT(CASE WHEN b.status = 'completed' THEN 1 END) as completed_bookings,
        COUNT(CASE WHEN b.status = 'no_show' THEN 1 END) as no_show_bookings
      FROM bookings b
      JOIN slot_instances si ON b.slot_instance_id = si.id
      WHERE ($1 IS NULL OR si.date >= $1)
      AND ($2 IS NULL OR si.date <= $2)
      GROUP BY DATE_TRUNC('${dateTruncUnit}', si.date)
      ORDER BY period
    `, [startDate || null, endDate || null]);

    res.json({ report: result.rows });
  } catch (error) {
    console.error('Get booking reports error:', error);
    res.status(500).json({ message: 'Failed to fetch booking reports' });
  }
});

// Get class popularity report
router.get('/reports/classes', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    const result = await pool.query(`
      SELECT
        s.name as class_name,
        s.type,
        COUNT(b.id) as total_bookings,
        COUNT(CASE WHEN b.status IN ('confirmed','completed','no_show') THEN 1 END) as active_participants,
        COUNT(CASE WHEN b.status = 'confirmed' THEN 1 END) as confirmed_bookings,
        COUNT(CASE WHEN b.status = 'cancelled' THEN 1 END) as cancelled_bookings,
        COUNT(CASE WHEN b.status = 'completed' THEN 1 END) as completed_bookings,
        COUNT(CASE WHEN b.status = 'no_show' THEN 1 END) as no_show_bookings
      FROM slots s
      JOIN slot_instances si ON s.id = si.slot_id
      LEFT JOIN bookings b ON si.id = b.slot_instance_id
      WHERE s.is_active = true
      AND ($1 IS NULL OR si.date >= $1)
      AND ($2 IS NULL OR si.date <= $2)
      GROUP BY s.id, s.name, s.type
      ORDER BY total_bookings DESC
    `, [startDate || null, endDate || null]);

    res.json({ report: result.rows });
  } catch (error) {
    console.error('Get class reports error:', error);
    res.status(500).json({ message: 'Failed to fetch class reports' });
  }
});

// Get member attendance report
router.get('/reports/attendance', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { startDate, endDate, member_id } = req.query;

    let query = `
      SELECT
        u.id as member_id,
        u.name as member_name,
        u.email,
        COUNT(b.id) FILTER (WHERE b.status IN ('confirmed', 'completed', 'no_show')) as total_bookings, -- Count relevant bookings
        COUNT(a.id) FILTER (WHERE a.status = 'attended') as attended_sessions,
        COUNT(a.id) FILTER (WHERE a.status = 'no_show') as no_shows,
        -- Calculate rate based on attended vs total marked (attended + no_show)
        COALESCE(ROUND(
            COUNT(a.id) FILTER (WHERE a.status = 'attended') * 100.0 /
            NULLIF(COUNT(a.id), 0) -- Divide by total attended + no_shows
        , 2), 0) as attendance_rate
      FROM users u
      LEFT JOIN bookings b ON u.id = b.user_id AND b.status IN ('confirmed', 'completed', 'no_show') -- Join only relevant bookings
      LEFT JOIN slot_instances si ON b.slot_instance_id = si.id
      LEFT JOIN attendance a ON b.id = a.booking_id
      WHERE u.role = 'member'
    `;
    const values = [];
    let paramCount = 1;

    if (member_id) {
      query += ` AND u.id = $${paramCount++}`;
      values.push(member_id);
    }
    // Filter dates based on slot instance date if attendance is being calculated
    if (startDate) {
      query += ` AND si.date >= $${paramCount++}`;
      values.push(startDate);
    }
    if (endDate) {
      query += ` AND si.date <= $${paramCount++}`;
      values.push(endDate);
    }

    query += `
      GROUP BY u.id, u.name, u.email
      HAVING COUNT(b.id) FILTER (WHERE b.status IN ('confirmed', 'completed', 'no_show')) > 0 -- Show only members with bookings
      ORDER BY attendance_rate DESC, total_bookings DESC
    `;

    const result = await pool.query(query, values);

    res.json({ report: result.rows });
  } catch (error) {
    console.error('Get attendance reports error:', error);
    res.status(500).json({ message: 'Failed to fetch attendance reports' });
  }
});

// Get system settings
router.get('/settings', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const result = await pool.query('SELECT key, value FROM settings ORDER BY key');

    const settings = {};
    result.rows.forEach(row => {
        // Attempt to parse boolean strings, default others
        if (row.value === 'true') {
            settings[row.key] = true;
        } else if (row.value === 'false') {
            settings[row.key] = false;
        } else {
            settings[row.key] = row.value;
        }
    });

    res.json({ settings });
  } catch (error) {
    console.error('Get settings error:', error);
    res.status(500).json({ message: 'Failed to fetch settings' });
  }
});

// Update system settings
router.put('/settings', authenticateToken, requireAdmin, [
    // Validation: Make fields optional if they might not all be sent at once
    body('smtp_host').optional({ checkFalsy: true }).trim().isLength({ min: 1 }).withMessage('SMTP host cannot be empty if provided'),
    body('smtp_port').optional({ checkFalsy: true }).isInt({ min: 1, max: 65535 }).withMessage('Valid SMTP port required'),
    body('smtp_user').optional({ checkFalsy: true }).trim().isLength({ min: 1 }).withMessage('SMTP user cannot be empty if provided'),
    body('smtp_pass').optional({ checkFalsy: true }).trim().isLength({ min: 1 }).withMessage('SMTP password cannot be empty if provided'),
    body('smtp_secure').optional().isBoolean().withMessage('SMTP secure must be boolean'),
    body('from_email').optional({ checkFalsy: true }).isEmail().withMessage('Valid from email required'),
    body('from_name').optional({ checkFalsy: true }).trim().isLength({ min: 1 }).withMessage('From name cannot be empty if provided')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const settingsToUpdate = req.body;
    const client = await pool.connect(); // Use a client for transaction

    try {
        await client.query('BEGIN');
        for (const [key, value] of Object.entries(settingsToUpdate)) {
            // Only update keys that exist in the request body
            await client.query(
                'UPDATE settings SET value = $1, updated_at = CURRENT_TIMESTAMP WHERE key = $2',
                [value !== null ? value.toString() : null, key] // Handle potential nulls, convert boolean to string
            );
        }
        await client.query('COMMIT');
        res.json({ message: 'Settings updated successfully' });
    } catch (txError) {
        await client.query('ROLLBACK');
        console.error('Update settings transaction error:', txError);
        res.status(500).json({ message: 'Failed to update settings due to transaction error' });
    } finally {
        client.release();
    }

  } catch (error) {
    console.error('Update settings route error:', error);
    res.status(500).json({ message: 'Failed to update settings' });
  }
});


// --- Trainer Routes ---

// Trainer: Get trainer dashboard
router.get('/trainer/dashboard', authenticateToken, requireTrainer, async (req, res) => {
  try {
    const trainerId = req.user.id;
    const today = new Date().toISOString().split('T')[0];

    // Get today's sessions for this trainer
    const todaySessions = await pool.query(`
      SELECT si.id, si.date, si.start_time, si.end_time, s.name as slot_name, s.type,
             COUNT(b.id) FILTER (WHERE b.status IN ('confirmed', 'completed', 'no_show')) as bookings_count
      FROM slot_instances si
      JOIN slots s ON si.slot_id = s.id
      LEFT JOIN bookings b ON si.id = b.slot_instance_id
      WHERE s.trainer_id = $1 AND si.date = $2 AND si.is_cancelled = false
      GROUP BY si.id, s.name, s.type
      ORDER BY si.start_time
    `, [trainerId, today]);

    // Get this week's schedule for this trainer
    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - weekStart.getDay()); // Sunday as start
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6); // Saturday as end

    const weekSchedule = await pool.query(`
      SELECT si.id, si.date, si.start_time, si.end_time, s.name as slot_name, s.type,
             COUNT(b.id) FILTER (WHERE b.status IN ('confirmed', 'completed', 'no_show')) as bookings_count
      FROM slot_instances si
      JOIN slots s ON si.slot_id = s.id
      LEFT JOIN bookings b ON si.id = b.slot_instance_id
      WHERE s.trainer_id = $1
      AND si.date BETWEEN $2 AND $3
      AND si.is_cancelled = false
      GROUP BY si.id, s.name, s.type
      ORDER BY si.date, si.start_time
    `, [trainerId, weekStart.toISOString().split('T')[0], weekEnd.toISOString().split('T')[0]]);

    // Get members assigned to this trainer (members who have bookings in trainer's slots)
    const assignedMembers = await pool.query(`
      SELECT DISTINCT u.id, u.name, u.email, u.profile_picture_url
      FROM users u
      JOIN bookings b ON u.id = b.user_id
      JOIN slot_instances si ON b.slot_instance_id = si.id
      JOIN slots s ON si.slot_id = s.id
      WHERE s.trainer_id = $1 AND b.status IN ('confirmed', 'completed', 'no_show') AND u.role = 'member'
      ORDER BY u.name
    `, [trainerId]);

    res.json({
      todaySessions: todaySessions.rows,
      weekSchedule: weekSchedule.rows,
      assignedMembers: assignedMembers.rows
    });
  } catch (error) {
    console.error('Get trainer dashboard error:', error);
    res.status(500).json({ message: 'Failed to fetch trainer dashboard' });
  }
});

// Trainer: Get session participants
router.get('/trainer/sessions/:slot_instance_id/participants', authenticateToken, requireTrainer, async (req, res) => {
  try {
    const { slot_instance_id } = req.params;
    const trainerId = req.user.id; // Get trainer ID from authenticated user

    // Verify trainer is assigned to this session's slot
    const sessionCheck = await pool.query(`
      SELECT si.id, si.date, si.start_time, si.end_time, s.name as slot_name, s.type
      FROM slot_instances si
      JOIN slots s ON si.slot_id = s.id
      WHERE si.id = $1 AND s.trainer_id = $2 AND si.is_cancelled = false
    `, [slot_instance_id, trainerId]);

    if (sessionCheck.rows.length === 0) {
      // Check if maybe admin is trying to access? If so, allow. (Only if requireTrainer allows admin)
      if (req.user.role === 'admin') {
         const adminSessionCheck = await pool.query(`
          SELECT si.id, si.date, si.start_time, si.end_time, s.name as slot_name, s.type
          FROM slot_instances si
          JOIN slots s ON si.slot_id = s.id
          WHERE si.id = $1 AND si.is_cancelled = false
        `, [slot_instance_id]);
         if (adminSessionCheck.rows.length === 0) {
              return res.status(404).json({ message: 'Session not found' });
         }
         // If admin, allow access even if not assigned trainer
         sessionCheck.rows[0] = adminSessionCheck.rows[0]; // Use the fetched data
      } else {
         return res.status(403).json({ message: 'Access denied: You are not assigned to this session' });
      }
    }

    // Get participants (include confirmed, completed, and no_show so the list remains stable)
    const participants = await pool.query(`
      SELECT
        b.id, -- Booking ID
        u.id as member_id,
        u.name as member_name,
        u.email as member_email,
        u.profile_picture_url,
        a.status as attendance_status,
        a.notes as attendance_notes
      FROM bookings b
      JOIN users u ON b.user_id = u.id
      LEFT JOIN attendance a ON b.id = a.booking_id
      WHERE b.slot_instance_id = $1 AND b.status IN ('confirmed','completed','no_show') AND u.role = 'member'
      ORDER BY u.name
    `, [slot_instance_id]);

    res.json({
      session: sessionCheck.rows[0],
      participants: participants.rows
    });
  } catch (error) {
    console.error('Get session participants error:', error);
    res.status(500).json({ message: 'Failed to fetch session participants' });
  }
});

// Trainer: Mark attendance
router.post('/trainer/attendance', authenticateToken, requireTrainer, [
  body('booking_id').isUUID().withMessage('Valid booking ID required'),
  body('status').isIn(['attended', 'no_show']).withMessage('Invalid attendance status (attended or no_show)'),
  body('notes').optional().trim().isLength({ max: 500 }).withMessage('Notes must be less than 500 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { booking_id, status, notes } = req.body;
    const trainerId = req.user.id; // Use logged-in user as the marker

    // Verify the booking exists, is confirmed, and belongs to a slot handled by this trainer (or admin)
    const bookingCheck = await pool.query(`
      SELECT b.id as booking_id, b.user_id as member_id,
             si.date, si.start_time, si.end_time,
             s.name as slot_name, s.type as slot_type, s.trainer_id as slot_trainer_id
      FROM bookings b
      JOIN slot_instances si ON b.slot_instance_id = si.id
      JOIN slots s ON si.slot_id = s.id
      WHERE b.id = $1 AND b.status = 'confirmed'
    `, [booking_id]);

    if (bookingCheck.rows.length === 0) {
      return res.status(404).json({ message: 'Confirmed booking not found' });
    }

    const booking = bookingCheck.rows[0];

    // Check if the slot belongs to the trainer OR if the user is an admin
    if (booking.slot_trainer_id !== trainerId && req.user.role !== 'admin') {
       return res.status(403).json({ message: 'Access denied: You cannot mark attendance for this session' });
    }

    // Check if attendance already marked
    const existingAttendance = await pool.query(
      'SELECT id FROM attendance WHERE booking_id = $1',
      [booking_id]
    );

    if (existingAttendance.rows.length > 0) {
      // Option 1: Error out
       return res.status(400).json({ message: 'Attendance already marked for this booking' });
      // Option 2: Allow updating (more complex, requires UPDATE query)
      // await pool.query(
      //   'UPDATE attendance SET status = $1, notes = $2, marked_at = CURRENT_TIMESTAMP, trainer_id = $3 WHERE booking_id = $4',
      //   [status, notes, trainerId, booking_id]
      // );
    } else {
        // Insert new attendance record
        await pool.query(
          'INSERT INTO attendance (booking_id, trainer_id, status, notes) VALUES ($1, $2, $3, $4)',
          [booking_id, trainerId, status, notes]
        );
    }

    // Update booking status based on attendance
    const newBookingStatus = (status === 'attended') ? 'completed' : 'no_show';
    await pool.query(
        'UPDATE bookings SET status = $1 WHERE id = $2',
        [newBookingStatus, booking_id]
    );


    // If attended, create workout log for member
    if (status === 'attended') {
      const duration = calculateDuration(booking.start_time, booking.end_time);
      if (duration > 0) { // Only log if duration is positive
          await pool.query(
            `INSERT INTO workouts (user_id, type, duration, notes, date, created_by)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [
              booking.member_id,
              booking.slot_type, // Use slot type for workout type
              duration,
              `Attended session: ${booking.slot_name}${notes ? ` - Notes: ${notes}` : ''}`,
              booking.date,
              trainerId // Logged by the trainer marking attendance
            ]
          );
      }
    }

    res.json({ message: `Attendance marked as ${status}` });
  } catch (error) {
    console.error('Mark attendance error:', error);
    res.status(500).json({ message: 'Failed to mark attendance' });
  }
});

// Helper function to calculate duration in minutes
function calculateDuration(startTimeStr, endTimeStr) {
  try {
    const startParts = startTimeStr.split(':');
    const endParts = endTimeStr.split(':');

    // Create dates on the same day to calculate difference
    const start = new Date(0);
    start.setUTCHours(parseInt(startParts[0], 10), parseInt(startParts[1], 10), parseInt(startParts[2] || '0', 10));

    const end = new Date(0);
    end.setUTCHours(parseInt(endParts[0], 10), parseInt(endParts[1], 10), parseInt(endParts[2] || '0', 10));

    // Handle cases where session might cross midnight (though less likely for gym slots)
    if (end < start) {
        end.setDate(end.getDate() + 1);
    }

    const diffMillis = end - start;
    if (isNaN(diffMillis)) return 0; // Return 0 if calculation fails

    return Math.round(diffMillis / (1000 * 60)); // duration in minutes
  } catch (e) {
      console.error("Error calculating duration:", e);
      return 0; // Return 0 on error
  }
}

module.exports = router;
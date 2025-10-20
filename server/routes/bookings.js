const express = require('express');
const { body, validationResult } = require('express-validator');
const pool = require('../config/database');
const { authenticateToken, requireMember, requireAdmin } = require('../middleware/auth');
const emailService = require('../services/emailService');

const router = express.Router();

// Get all bookings (Admin only) - MUST be before /:id route
router.get('/all', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { status, startDate, endDate, user_id, page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT b.*, si.date, si.start_time, si.end_time, s.name as slot_name, s.type, 
             u.name as trainer_name, u2.name as member_name, u2.email as member_email
      FROM bookings b
      JOIN slot_instances si ON b.slot_instance_id = si.id
      JOIN slots s ON si.slot_id = s.id
      LEFT JOIN users u ON s.trainer_id = u.id
      JOIN users u2 ON b.user_id = u2.id
      WHERE 1=1
    `;
    const values = [];
    let paramCount = 1;

    if (status) {
      query += ` AND b.status = $${paramCount++}`;
      values.push(status);
    }

    if (startDate) {
      query += ` AND si.date >= $${paramCount++}`;
      values.push(startDate);
    }

    if (endDate) {
      query += ` AND si.date <= $${paramCount++}`;
      values.push(endDate);
    }

    if (user_id) {
      query += ` AND b.user_id = $${paramCount++}`;
      values.push(user_id);
    }

    query += ` ORDER BY si.date DESC, si.start_time DESC LIMIT $${paramCount++} OFFSET $${paramCount++}`;
    values.push(parseInt(limit));
    values.push(parseInt(offset));

    const result = await pool.query(query, values);

    // Get total count
    let countQuery = `
      SELECT COUNT(*) FROM bookings b
      JOIN slot_instances si ON b.slot_instance_id = si.id
      WHERE 1=1
    `;
    const countValues = [];
    let countParamCount = 1;

    if (status) {
      countQuery += ` AND b.status = $${countParamCount++}`;
      countValues.push(status);
    }

    if (startDate) {
      countQuery += ` AND si.date >= $${countParamCount++}`;
      countValues.push(startDate);
    }

    if (endDate) {
      countQuery += ` AND si.date <= $${countParamCount++}`;
      countValues.push(endDate);
    }

    if (user_id) {
      countQuery += ` AND b.user_id = $${countParamCount++}`;
      countValues.push(user_id);
    }

    const countResult = await pool.query(countQuery, countValues);
    const total = parseInt(countResult.rows[0].count);

    res.json({
      bookings: result.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get all bookings error:', error);
    res.status(500).json({ message: 'Failed to fetch bookings' });
  }
});

// Join waitlist - MUST be before /:id route
router.post('/waitlist', authenticateToken, requireMember, [
  body('slot_instance_id').isUUID().withMessage('Valid slot instance ID required')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { slot_instance_id } = req.body;
  const userId = req.user.id;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Check if slot instance exists and is not cancelled
    const slotInstance = await client.query(
      'SELECT * FROM slot_instances WHERE id = $1 AND is_cancelled = false',
      [slot_instance_id]
    );

    if (slotInstance.rows.length === 0) {
      throw new Error('Slot not found or has been cancelled');
    }

    // Check if user is already on waitlist
    const existingWaitlist = await client.query(
      'SELECT id FROM waitlists WHERE user_id = $1 AND slot_instance_id = $2',
      [userId, slot_instance_id]
    );

    if (existingWaitlist.rows.length > 0) {
      throw new Error('You are already on the waitlist for this slot');
    }
    
    // Check if user already has a confirmed booking
    const existingBooking = await client.query(
      'SELECT id FROM bookings WHERE user_id = $1 AND slot_instance_id = $2 AND status = $3',
      [userId, slot_instance_id, 'confirmed']
    );

    if (existingBooking.rows.length > 0) {
      throw new Error('You already have a confirmed booking for this slot');
    }

    // Get next position in waitlist with proper locking
    const positionResult = await client.query(
      `SELECT COALESCE(MAX(position), 0) + 1 as next_position 
       FROM waitlists 
       WHERE slot_instance_id = $1`,
      [slot_instance_id]
    );

    const nextPosition = positionResult.rows[0].next_position;

    // Add to waitlist
    await client.query(
      'INSERT INTO waitlists (user_id, slot_instance_id, position) VALUES ($1, $2, $3)',
      [userId, slot_instance_id, nextPosition]
    );

    await client.query('COMMIT');

    res.status(201).json({ 
      message: 'Added to waitlist successfully',
      position: nextPosition
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Join waitlist error:', error);
    
    const knownErrors = [
      'Slot not found or has been cancelled',
      'You are already on the waitlist for this slot',
      'You already have a confirmed booking for this slot'
    ];
    
    if (knownErrors.includes(error.message)) {
      return res.status(400).json({ message: error.message });
    }

    res.status(500).json({ message: 'Failed to join waitlist' });
  } finally {
    client.release();
  }
});

// Get waitlist for a slot instance - MUST be before /:id route
router.get('/waitlist/:slot_instance_id', authenticateToken, async (req, res) => {
  try {
    const { slot_instance_id } = req.params;

    const result = await pool.query(`
      SELECT w.*, u.name as user_name, u.email as user_email
      FROM waitlists w
      JOIN users u ON w.user_id = u.id
      WHERE w.slot_instance_id = $1
      ORDER BY w.position
    `, [slot_instance_id]);

    res.json({ waitlist: result.rows });
  } catch (error) {
    console.error('Get waitlist error:', error);
    res.status(500).json({ message: 'Failed to fetch waitlist' });
  }
});

// Get bookings for current user
router.get('/', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const { status, startDate, endDate, page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT b.*, si.date, si.start_time, si.end_time, s.name as slot_name, s.type, u.name as trainer_name
      FROM bookings b
      JOIN slot_instances si ON b.slot_instance_id = si.id
      JOIN slots s ON si.slot_id = s.id
      LEFT JOIN users u ON s.trainer_id = u.id
      WHERE b.user_id = $1
    `;
    const values = [userId];
    let paramCount = 2;

    if (status) {
      query += ` AND b.status = $${paramCount++}`;
      values.push(status);
    }

    if (startDate) {
      query += ` AND si.date >= $${paramCount++}`;
      values.push(startDate);
    }

    if (endDate) {
      query += ` AND si.date <= $${paramCount++}`;
      values.push(endDate);
    }

    query += ` ORDER BY si.date DESC, si.start_time DESC LIMIT $${paramCount++} OFFSET $${paramCount++}`;
    values.push(parseInt(limit));
    values.push(parseInt(offset));

    const result = await pool.query(query, values);

    // Get total count
    let countQuery = `
      SELECT COUNT(*) FROM bookings b
      JOIN slot_instances si ON b.slot_instance_id = si.id
      WHERE b.user_id = $1
    `;
    const countValues = [userId];
    let countParamCount = 2;

    if (status) {
      countQuery += ` AND b.status = $${countParamCount++}`;
      countValues.push(status);
    }

    if (startDate) {
      countQuery += ` AND si.date >= $${countParamCount++}`;
      countValues.push(startDate);
    }

    if (endDate) {
      countQuery += ` AND si.date <= $${countParamCount++}`;
      countValues.push(endDate);
    }

    const countResult = await pool.query(countQuery, countValues);
    const total = parseInt(countResult.rows[0].count);

    res.json({
      bookings: result.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get bookings error:', error);
    res.status(500).json({ message: 'Failed to fetch bookings' });
  }
});

// Get booking by ID
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const userRole = req.user.role;

    let query = `
      SELECT b.*, si.date, si.start_time, si.end_time, s.name as slot_name, s.type, u.name as trainer_name
      FROM bookings b
      JOIN slot_instances si ON b.slot_instance_id = si.id
      JOIN slots s ON si.slot_id = s.id
      LEFT JOIN users u ON s.trainer_id = u.id
      WHERE b.id = $1
    `;
    const values = [id];

    // Non-admin users can only view their own bookings
    if (userRole !== 'admin' && userRole !== 'trainer') {
      query += ` AND b.user_id = $2`;
      values.push(userId);
    }

    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    res.json({ booking: result.rows[0] });
  } catch (error) {
    console.error('Get booking error:', error);
    res.status(500).json({ message: 'Failed to fetch booking' });
  }
});

// Create booking
router.post('/', authenticateToken, requireMember, [
  body('slot_instance_id').isUUID().withMessage('Valid slot instance ID required')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { slot_instance_id } = req.body;
  const userId = req.user.id;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Check if user already has a booking for this slot
    const existingBooking = await client.query(
      'SELECT id FROM bookings WHERE user_id = $1 AND slot_instance_id = $2 AND status = $3',
      [userId, slot_instance_id, 'confirmed']
    );

    if (existingBooking.rows.length > 0) {
      throw new Error('You already have a booking for this slot');
    }

    // Atomically decrement available spots and retrieve slot info with row lock
    const slotUpdateResult = await client.query(
      `UPDATE slot_instances
       SET available_spots = available_spots - 1
       WHERE id = $1 AND is_cancelled = false AND available_spots > 0
       RETURNING *`,
      [slot_instance_id]
    );

    if (slotUpdateResult.rows.length === 0) {
      throw new Error('Slot not available or already full');
    }
    
    const slotData = slotUpdateResult.rows[0];

    // Get full slot details for email
    const slotInfo = await client.query(
      `SELECT s.name as slot_name, s.type, u.name as trainer_name, u.email as trainer_email
       FROM slots s
       LEFT JOIN users u ON s.trainer_id = u.id
       WHERE s.id = $1`,
      [slotData.slot_id]
    );
    
    const slot = { ...slotData, ...slotInfo.rows[0] };

    // Create booking
    const bookingResult = await client.query(
      'INSERT INTO bookings (user_id, slot_instance_id, status) VALUES ($1, $2, $3) RETURNING *',
      [userId, slot_instance_id, 'confirmed']
    );

    const booking = bookingResult.rows[0];

    // Get user info for email
    const userResult = await client.query(
      'SELECT name, email FROM users WHERE id = $1',
      [userId]
    );

    await client.query('COMMIT');
    
    // Send emails after transaction is successful
    if (userResult.rows.length > 0) {
      const user = userResult.rows[0];
      const trainer = slot.trainer_name ? { name: slot.trainer_name, email: slot.trainer_email } : null;
      
      // Don't await email sending to avoid blocking the response
      emailService.sendBookingConfirmation(booking, user, trainer, slot).catch(err => {
        console.error('Failed to send booking confirmation email:', err);
      });
      
      // Send notification to trainer if they exist
      if (trainer && trainer.email) {
        emailService.sendTrainerNotification(booking, user, trainer, slot).catch(err => {
          console.error('Failed to send trainer notification email:', err);
        });
      }
    }

    res.status(201).json({
      message: 'Booking created successfully',
      booking: {
        ...booking,
        slot_name: slot.slot_name,
        type: slot.type,
        date: slot.date,
        start_time: slot.start_time,
        end_time: slot.end_time,
        trainer_name: slot.trainer_name
      }
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Create booking error:', error);

    if (error.message === 'You already have a booking for this slot') {
      return res.status(400).json({ message: error.message });
    }
    if (error.message === 'Slot not available or already full') {
      return res.status(400).json({ message: error.message });
    }

    res.status(500).json({ message: 'Failed to create booking' });
  } finally {
    client.release();
  }
});

// Cancel booking
router.patch('/:id/cancel', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  const userRole = req.user.role;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Get booking details with proper locking
    const bookingResult = await client.query(`
      SELECT b.*, si.date, si.start_time, si.end_time, si.slot_id, si.id as slot_instance_id,
             s.name as slot_name, s.type, 
             u.name as trainer_name, u.email as trainer_email, 
             u2.name as member_name, u2.email as member_email
      FROM bookings b
      JOIN slot_instances si ON b.slot_instance_id = si.id
      JOIN slots s ON si.slot_id = s.id
      LEFT JOIN users u ON s.trainer_id = u.id
      JOIN users u2 ON b.user_id = u2.id
      WHERE b.id = $1
      FOR UPDATE OF b
    `, [id]);

    if (bookingResult.rows.length === 0) {
      throw new Error('Booking not found');
    }

    const booking = bookingResult.rows[0];

    // Check permissions
    if (userRole !== 'admin' && booking.user_id !== userId) {
      throw new Error('Access denied');
    }

    if (booking.status === 'cancelled') {
      throw new Error('Booking is already cancelled');
    }

    // Cancel booking
    await client.query(
      'UPDATE bookings SET status = $1, cancelled_at = CURRENT_TIMESTAMP, cancelled_by = $2 WHERE id = $3',
      ['cancelled', userId, id]
    );

    // Update available spots
    await client.query(
      'UPDATE slot_instances SET available_spots = available_spots + 1 WHERE id = $1',
      [booking.slot_instance_id]
    );

    await client.query('COMMIT');
    
    // Send emails and notify waitlist after transaction (don't await to avoid blocking)
    const member = { name: booking.member_name, email: booking.member_email };
    const trainer = booking.trainer_name ? { name: booking.trainer_name, email: booking.trainer_email } : null;
    
    emailService.sendBookingCancellation(booking, member, trainer, booking).catch(err => {
      console.error('Failed to send cancellation email:', err);
    });
    
    // Send cancellation notification to trainer if they exist
    if (trainer && trainer.email) {
      emailService.sendTrainerCancellationNotification(booking, member, trainer, booking).catch(err => {
        console.error('Failed to send trainer cancellation notification:', err);
      });
    }
    
    notifyWaitlistUsers(booking.slot_instance_id).catch(err => {
      console.error('Failed to notify waitlist:', err);
    });

    res.json({ message: 'Booking cancelled successfully' });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Cancel booking error:', error);
    
    if (error.message === 'Booking not found') {
      return res.status(404).json({ message: error.message });
    }
    if (error.message === 'Access denied') {
      return res.status(403).json({ message: error.message });
    }
    if (error.message === 'Booking is already cancelled') {
      return res.status(400).json({ message: error.message });
    }

    res.status(500).json({ message: 'Failed to cancel booking' });
  } finally {
    client.release();
  }
});

// Helper function to notify waitlist users
async function notifyWaitlistUsers(slotInstanceId) {
  try {
    // Notify only the user at the top of the waitlist
    const topUser = await pool.query(`
      SELECT u.name, u.email, si.date, si.start_time, si.end_time, s.name as slot_name
      FROM waitlists w
      JOIN users u ON w.user_id = u.id
      JOIN slot_instances si ON w.slot_instance_id = si.id
      JOIN slots s ON si.slot_id = s.id
      WHERE w.slot_instance_id = $1
      ORDER BY w.position
      LIMIT 1
    `, [slotInstanceId]);

    if (topUser.rows.length > 0) {
      const user = topUser.rows[0];
      const slot = { 
        slot_name: user.slot_name,
        date: user.date,
        start_time: user.start_time,
        end_time: user.end_time
      };
      await emailService.sendWaitlistNotification(user, slot);
    }
  } catch (error) {
    console.error('Error notifying waitlist users:', error);
  }
}

module.exports = router;
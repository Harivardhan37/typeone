const express = require('express');
const { body, validationResult } = require('express-validator');
const pool = require('../config/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Get all slots (Admin only)
router.get('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { type, trainer_id, is_active, page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT s.*, u.name as trainer_name
      FROM slots s
      LEFT JOIN users u ON s.trainer_id = u.id
      WHERE 1=1
    `;
    const values = [];
    let paramCount = 1;

    if (type) {
      query += ` AND s.type = $${paramCount++}`;
      values.push(type);
    }

    if (trainer_id) {
      query += ` AND s.trainer_id = $${paramCount++}`;
      values.push(trainer_id);
    }

    if (is_active !== undefined) {
      query += ` AND s.is_active = $${paramCount++}`;
      values.push(is_active === 'true');
    }

    query += ` ORDER BY s.created_at DESC LIMIT $${paramCount++} OFFSET $${paramCount++}`;
    values.push(parseInt(limit));
    values.push(parseInt(offset));

    const result = await pool.query(query, values);

    // Get total count
    let countQuery = 'SELECT COUNT(*) FROM slots WHERE 1=1';
    const countValues = [];
    let countParamCount = 1;

    if (type) {
      countQuery += ` AND type = $${countParamCount++}`;
      countValues.push(type);
    }

    if (trainer_id) {
      countQuery += ` AND trainer_id = $${countParamCount++}`;
      countValues.push(trainer_id);
    }

    if (is_active !== undefined) {
      countQuery += ` AND is_active = $${countParamCount++}`;
      countValues.push(is_active === 'true');
    }

    const countResult = await pool.query(countQuery, countValues);
    const total = parseInt(countResult.rows[0].count);

    res.json({
      slots: result.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get slots error:', error);
    res.status(500).json({ message: 'Failed to fetch slots' });
  }
});

// Get available slots for booking (all users)
router.get('/available', authenticateToken, async (req, res) => {
  try {
    const { type, trainer_id } = req.query;

    let query = `
      SELECT si.*, s.name as slot_name, s.type, u.name as trainer_name
      FROM slot_instances si
      JOIN slots s ON si.slot_id = s.id
      LEFT JOIN users u ON s.trainer_id = u.id
      WHERE 1=1
      AND si.is_cancelled = false
      AND si.available_spots > 0
      AND s.is_active = true
    `;
    const values = [];
    let paramCount = 1;

    if (type) {
      query += ` AND s.type = $${paramCount++}`;
      values.push(type);
    }

    if (trainer_id) {
      query += ` AND s.trainer_id = $${paramCount++}`;
      values.push(trainer_id);
    }

    query += ` ORDER BY si.date ASC, si.start_time ASC`;

    const result = await pool.query(query, values);

    res.json({ slots: result.rows });
  } catch (error) {
    console.error('Get available slots error:', error);
    res.status(500).json({ message: 'Failed to fetch available slots' });
  }
});

// Get slot by ID
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(`
      SELECT s.*, u.name as trainer_name
      FROM slots s
      LEFT JOIN users u ON s.trainer_id = u.id
      WHERE s.id = $1
    `, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Slot not found' });
    }

    res.json({ slot: result.rows[0] });
  } catch (error) {
    console.error('Get slot error:', error);
    res.status(500).json({ message: 'Failed to fetch slot' });
  }
});

// Create slot (Admin only)
router.post('/', authenticateToken, requireAdmin, [
  body('name').trim().isLength({ min: 1 }).withMessage('Slot name is required'),
  body('type').isIn(['class', 'equipment', 'personal_training']).withMessage('Invalid slot type'),
  body('trainer_id').optional({ nullable: true }).isUUID().withMessage('Invalid trainer ID'),
  body('capacity').isInt({ min: 1 }).withMessage('Capacity must be at least 1'),
  body('start_time').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Invalid start time format'),
  body('end_time').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Invalid end time format'),
  body('start_date').isISO8601().withMessage('Valid start date required'),
  body('end_date').optional({ nullable: true }).isISO8601().withMessage('Valid end date required'),
  body('recurrence_rule').optional().isIn(['daily', 'weekly', 'monthly', 'none']).withMessage('Invalid recurrence rule'),
  body('recurrence_end_date').optional({ nullable: true }).isISO8601().withMessage('Valid recurrence end date required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, type, trainer_id, capacity, start_time, end_time, start_date, end_date, recurrence_rule = 'none', recurrence_end_date } = req.body;

    // Validate trainer exists if provided
    if (trainer_id) {
      const trainerCheck = await pool.query(
        'SELECT id FROM users WHERE id = $1 AND role = $2',
        [trainer_id, 'trainer']
      );

      if (trainerCheck.rows.length === 0) {
        return res.status(400).json({ message: 'Trainer not found' });
      }
    }

    // Validate time range
    if (start_time >= end_time) {
      return res.status(400).json({ message: 'End time must be after start time' });
    }

    // Validate recurrence end date
    if (recurrence_rule !== 'none' && recurrence_end_date && new Date(recurrence_end_date) <= new Date()) {
      return res.status(400).json({ message: 'Recurrence end date must be in the future' });
    }

    const result = await pool.query(
      `INSERT INTO slots (name, type, trainer_id, capacity, start_time, end_time, start_date, end_date, recurrence_rule, recurrence_end_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [name, type, trainer_id || null, capacity, start_time, end_time, start_date, end_date || null, recurrence_rule, recurrence_end_date || null]
    );

    const slot = result.rows[0];

    // Generate slot instances based on recurrence rule
    await generateSlotInstances(slot);

    res.status(201).json({
      message: 'Slot created successfully',
      slot
    });
  } catch (error) {
    console.error('Create slot error:', error);
    res.status(500).json({ message: 'Failed to create slot' });
  }
});

// Update slot (Admin only)
router.put('/:id', authenticateToken, requireAdmin, [
  body('name').optional().trim().isLength({ min: 1 }).withMessage('Slot name is required'),
  body('type').optional().isIn(['class', 'equipment', 'personal_training']).withMessage('Invalid slot type'),
  body('trainer_id').optional({ nullable: true }).isUUID().withMessage('Invalid trainer ID'),
  body('capacity').optional().isInt({ min: 1 }).withMessage('Capacity must be at least 1'),
  body('start_time').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Invalid start time format'),
  body('end_time').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Invalid end time format'),
  body('start_date').optional().isISO8601().withMessage('Valid start date required'),
  body('end_date').optional({ nullable: true }).isISO8601().withMessage('Valid end date required'),
  body('recurrence_rule').optional().isIn(['daily', 'weekly', 'monthly', 'none']).withMessage('Invalid recurrence rule'),
  body('recurrence_end_date').optional({ nullable: true }).isISO8601().withMessage('Valid recurrence end date required'),
  body('is_active').optional().isBoolean().withMessage('is_active must be a boolean')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const { name, type, trainer_id, capacity, start_time, end_time, start_date, end_date, recurrence_rule, recurrence_end_date, is_active } = req.body;

    // Check if slot exists
    const existingSlot = await pool.query('SELECT * FROM slots WHERE id = $1', [id]);
    if (existingSlot.rows.length === 0) {
      return res.status(404).json({ message: 'Slot not found' });
    }

    const currentSlot = existingSlot.rows[0];

    // Validate trainer exists if provided
    if (trainer_id) {
      const trainerCheck = await pool.query(
        'SELECT id FROM users WHERE id = $1 AND role = $2',
        [trainer_id, 'trainer']
      );

      if (trainerCheck.rows.length === 0) {
        return res.status(400).json({ message: 'Trainer not found' });
      }
    }

    // Validate time range if both times provided or check against existing
    const finalStartTime = start_time || currentSlot.start_time;
    const finalEndTime = end_time || currentSlot.end_time;
    
    if (finalStartTime >= finalEndTime) {
      return res.status(400).json({ message: 'End time must be after start time' });
    }

    // Prepare update fields
    const updates = [];
    const values = [];
    let paramCount = 1;

    if (name !== undefined) {
      updates.push(`name = $${paramCount++}`);
      values.push(name);
    }

    if (type !== undefined) {
      updates.push(`type = $${paramCount++}`);
      values.push(type);
    }

    if (trainer_id !== undefined) {
      updates.push(`trainer_id = $${paramCount++}`);
      values.push(trainer_id || null);
    }

    if (capacity !== undefined) {
      updates.push(`capacity = $${paramCount++}`);
      values.push(capacity);
    }

    if (start_time !== undefined) {
      updates.push(`start_time = $${paramCount++}`);
      values.push(start_time);
    }

    if (end_time !== undefined) {
      updates.push(`end_time = $${paramCount++}`);
      values.push(end_time);
    }

    if (start_date !== undefined) {
      updates.push(`start_date = $${paramCount++}`);
      values.push(start_date);
    }

    if (end_date !== undefined) {
      updates.push(`end_date = $${paramCount++}`);
      values.push(end_date || null);
    }

    if (recurrence_rule !== undefined) {
      updates.push(`recurrence_rule = $${paramCount++}`);
      values.push(recurrence_rule);
    }

    if (recurrence_end_date !== undefined) {
      updates.push(`recurrence_end_date = $${paramCount++}`);
      values.push(recurrence_end_date || null);
    }

    if (is_active !== undefined) {
      updates.push(`is_active = $${paramCount++}`);
      values.push(is_active);
    }

    if (updates.length === 0) {
      return res.status(400).json({ message: 'No valid fields to update' });
    }

    updates.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(id);

    const query = `UPDATE slots SET ${updates.join(', ')} WHERE id = $${paramCount} RETURNING *`;
    
    const result = await pool.query(query, values);

    res.json({
      message: 'Slot updated successfully',
      slot: result.rows[0]
    });
  } catch (error) {
    console.error('Update slot error:', error);
    res.status(500).json({ message: 'Failed to update slot' });
  }
});

// Delete slot (Admin only)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    // Check if slot has any bookings
    const bookingsCheck = await pool.query(
      'SELECT COUNT(*) FROM bookings b JOIN slot_instances si ON b.slot_instance_id = si.id WHERE si.slot_id = $1 AND b.status = $2',
      [id, 'confirmed']
    );

    if (parseInt(bookingsCheck.rows[0].count) > 0) {
      return res.status(400).json({ message: 'Cannot delete slot with active bookings' });
    }

    const result = await pool.query('DELETE FROM slots WHERE id = $1 RETURNING id, name', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Slot not found' });
    }

    res.json({
      message: 'Slot deleted successfully',
      slot: result.rows[0]
    });
  } catch (error) {
    console.error('Delete slot error:', error);
    res.status(500).json({ message: 'Failed to delete slot' });
  }
});

// Generate slot instances for a slot
async function generateSlotInstances(slot) {
  try {
    const { id, recurrence_rule, recurrence_end_date, start_time, end_time, capacity, start_date, end_date } = slot;
    
    if (recurrence_rule === 'none') {
      // For one-time slots, create a single instance
      const dateStr = start_date;
      
      // Check if instance already exists for this date
      const existingInstance = await pool.query(
        'SELECT id FROM slot_instances WHERE slot_id = $1 AND date = $2',
        [id, dateStr]
      );

      if (existingInstance.rows.length === 0) {
        await pool.query(
          `INSERT INTO slot_instances (slot_id, date, start_time, end_time, capacity, available_spots)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (slot_id, date) DO NOTHING`,
          [id, dateStr, start_time, end_time, capacity, capacity]
        );
      }
      return;
    }

    const startDate = new Date(start_date);
    startDate.setHours(0, 0, 0, 0); // Reset to start of day
    
    let endDate;
    if (end_date) {
      endDate = new Date(end_date);
    } else if (recurrence_end_date) {
      endDate = new Date(recurrence_end_date);
    } else {
      endDate = new Date(startDate);
      endDate.setDate(endDate.getDate() + 365); // Default to 1 year
    }
    endDate.setHours(23, 59, 59, 999); // Set to end of day

    const instances = [];
    let currentDate = new Date(startDate);

    // Prevent infinite loops - max 730 days (2 years)
    const maxDays = 730;
    let daysProcessed = 0;

    while (currentDate <= endDate && daysProcessed < maxDays) {
      let shouldCreate = false;

      switch (recurrence_rule) {
        case 'daily':
          shouldCreate = true;
          break;
        case 'weekly':
          // Create on the same day of week
          shouldCreate = currentDate.getDay() === startDate.getDay();
          break;
        case 'monthly':
          // Create on the same date of month
          shouldCreate = currentDate.getDate() === startDate.getDate();
          break;
      }

      if (shouldCreate) {
        const dateStr = currentDate.toISOString().split('T')[0];
        
        // Check if instance already exists for this date
        const existingInstance = await pool.query(
          'SELECT id FROM slot_instances WHERE slot_id = $1 AND date = $2',
          [id, dateStr]
        );

        if (existingInstance.rows.length === 0) {
          instances.push({
            slot_id: id,
            date: dateStr,
            start_time,
            end_time,
            capacity,
            available_spots: capacity
          });
        }
      }

      currentDate.setDate(currentDate.getDate() + 1);
      daysProcessed++;
    }

    // Insert instances in batches to avoid too large queries
    const batchSize = 100;
    for (let i = 0; i < instances.length; i += batchSize) {
      const batch = instances.slice(i, i + batchSize);
      
      if (batch.length > 0) {
        const values = batch.map((_, index) => {
          const baseIndex = index * 6;
          return `($${baseIndex + 1}, $${baseIndex + 2}, $${baseIndex + 3}, $${baseIndex + 4}, $${baseIndex + 5}, $${baseIndex + 6})`;
        }).join(', ');

        const flatValues = batch.flatMap(instance => [
          instance.slot_id,
          instance.date,
          instance.start_time,
          instance.end_time,
          instance.capacity,
          instance.available_spots
        ]);

        await pool.query(
          `INSERT INTO slot_instances (slot_id, date, start_time, end_time, capacity, available_spots)
           VALUES ${values}
           ON CONFLICT (slot_id, date) DO NOTHING`,
          flatValues
        );
      }
    }
  } catch (error) {
    console.error('Error generating slot instances:', error);
    throw error;
  }
}

module.exports = router;
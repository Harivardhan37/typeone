const express = require('express');
const { body, validationResult } = require('express-validator');
const pool = require('../config/database');
const { authenticateToken, requireMember, requireTrainer } = require('../middleware/auth');

const router = express.Router();

// Get workout statistics - MUST be before /:id route
router.get('/stats/summary', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const { period = '30' } = req.query; // days

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(period));

    const result = await pool.query(`
      SELECT 
        COUNT(*) as total_workouts,
        COUNT(CASE WHEN type = 'cardio' THEN 1 END) as cardio_workouts,
        COUNT(CASE WHEN type = 'strength' THEN 1 END) as strength_workouts,
        COUNT(CASE WHEN type = 'flexibility' THEN 1 END) as flexibility_workouts,
        COALESCE(SUM(duration), 0) as total_duration,
        COALESCE(AVG(duration), 0) as avg_duration
      FROM workouts 
      WHERE user_id = $1 AND date >= $2
    `, [userId, startDate.toISOString().split('T')[0]]);

    res.json({ stats: result.rows[0] });
  } catch (error) {
    console.error('Get workout stats error:', error);
    res.status(500).json({ message: 'Failed to fetch workout statistics' });
  }
});

// Trainer: Create workout for member - MUST be before /:id route
router.post('/member/:memberId', authenticateToken, requireTrainer, [
  body('type').isIn(['cardio', 'strength', 'flexibility']).withMessage('Invalid workout type'),
  body('duration').optional({ nullable: true }).isInt({ min: 1 }).withMessage('Duration must be a positive integer'),
  body('sets').optional({ nullable: true }).isInt({ min: 1 }).withMessage('Sets must be a positive integer'),
  body('reps').optional({ nullable: true }).isInt({ min: 1 }).withMessage('Reps must be a positive integer'),
  body('weight').optional({ nullable: true }).isFloat({ min: 0 }).withMessage('Weight must be a positive number'),
  body('date').isISO8601().withMessage('Valid date required'),
  body('notes').optional({ nullable: true }).trim().isLength({ max: 500 }).withMessage('Notes must be less than 500 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { memberId } = req.params;
    const { type, duration, sets, reps, weight, date, notes } = req.body;
    const trainerId = req.user.id;

    // Verify member exists and trainer has access
    const memberCheck = await pool.query(
      'SELECT id FROM users WHERE id = $1 AND role = $2',
      [memberId, 'member']
    );

    if (memberCheck.rows.length === 0) {
      return res.status(404).json({ message: 'Member not found' });
    }

    const result = await pool.query(
      `INSERT INTO workouts (user_id, type, duration, sets, reps, weight, notes, date, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [memberId, type, duration || null, sets || null, reps || null, weight || null, notes || null, date, trainerId]
    );

    res.status(201).json({
      message: 'Workout logged for member successfully',
      workout: result.rows[0]
    });
  } catch (error) {
    console.error('Create member workout error:', error);
    res.status(500).json({ message: 'Failed to log workout for member' });
  }
});

// Trainer: Get member's workouts - MUST be before /:id route
router.get('/member/:memberId', authenticateToken, requireTrainer, async (req, res) => {
  try {
    const { memberId } = req.params;
    const { type, startDate, endDate, page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    // Verify member exists
    const memberCheck = await pool.query(
      'SELECT id FROM users WHERE id = $1 AND role = $2',
      [memberId, 'member']
    );

    if (memberCheck.rows.length === 0) {
      return res.status(404).json({ message: 'Member not found' });
    }

    let query = `
      SELECT w.*, u.name as created_by_name
      FROM workouts w
      LEFT JOIN users u ON w.created_by = u.id
      WHERE w.user_id = $1
    `;
    const values = [memberId];
    let paramCount = 2;

    if (type) {
      query += ` AND w.type = $${paramCount++}`;
      values.push(type);
    }

    if (startDate) {
      query += ` AND w.date >= $${paramCount++}`;
      values.push(startDate);
    }

    if (endDate) {
      query += ` AND w.date <= $${paramCount++}`;
      values.push(endDate);
    }

    query += ` ORDER BY w.date DESC, w.created_at DESC LIMIT $${paramCount++} OFFSET $${paramCount++}`;
    values.push(parseInt(limit));
    values.push(parseInt(offset));

    const result = await pool.query(query, values);

    // Get total count for pagination
    let countQuery = 'SELECT COUNT(*) FROM workouts WHERE user_id = $1';
    const countValues = [memberId];
    let countParamCount = 2;

    if (type) {
      countQuery += ` AND type = $${countParamCount++}`;
      countValues.push(type);
    }

    if (startDate) {
      countQuery += ` AND date >= $${countParamCount++}`;
      countValues.push(startDate);
    }

    if (endDate) {
      countQuery += ` AND date <= $${countParamCount++}`;
      countValues.push(endDate);
    }

    const countResult = await pool.query(countQuery, countValues);
    const total = parseInt(countResult.rows[0].count);

    res.json({
      workouts: result.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get member workouts error:', error);
    res.status(500).json({ message: 'Failed to fetch member workouts' });
  }
});

// Get workouts for current user
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { type, startDate, endDate, page = 1, limit = 10 } = req.query;
    const userId = req.user.id;
    const offset = (page - 1) * limit;

    let query = `
      SELECT w.*, u.name as created_by_name
      FROM workouts w
      LEFT JOIN users u ON w.created_by = u.id
      WHERE w.user_id = $1
    `;
    const values = [userId];
    let paramCount = 2;

    if (type) {
      query += ` AND w.type = $${paramCount++}`;
      values.push(type);
    }

    if (startDate) {
      query += ` AND w.date >= $${paramCount++}`;
      values.push(startDate);
    }

    if (endDate) {
      query += ` AND w.date <= $${paramCount++}`;
      values.push(endDate);
    }

    query += ` ORDER BY w.date DESC, w.created_at DESC LIMIT $${paramCount++} OFFSET $${paramCount++}`;
    values.push(parseInt(limit));
    values.push(parseInt(offset));

    const result = await pool.query(query, values);

    // Get total count
    let countQuery = 'SELECT COUNT(*) FROM workouts WHERE user_id = $1';
    const countValues = [userId];
    let countParamCount = 2;

    if (type) {
      countQuery += ` AND type = $${countParamCount++}`;
      countValues.push(type);
    }

    if (startDate) {
      countQuery += ` AND date >= $${countParamCount++}`;
      countValues.push(startDate);
    }

    if (endDate) {
      countQuery += ` AND date <= $${countParamCount++}`;
      countValues.push(endDate);
    }

    const countResult = await pool.query(countQuery, countValues);
    const total = parseInt(countResult.rows[0].count);

    res.json({
      workouts: result.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get workouts error:', error);
    res.status(500).json({ message: 'Failed to fetch workouts' });
  }
});

// Get workout by ID
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const userRole = req.user.role;

    let query = `
      SELECT w.*, u.name as created_by_name
      FROM workouts w
      LEFT JOIN users u ON w.created_by = u.id
      WHERE w.id = $1
    `;
    const values = [id];

    // Members can only see their own workouts
    // Trainers and admins can see all workouts
    if (userRole === 'member') {
      query += ` AND w.user_id = $2`;
      values.push(userId);
    }

    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Workout not found' });
    }

    res.json({ workout: result.rows[0] });
  } catch (error) {
    console.error('Get workout error:', error);
    res.status(500).json({ message: 'Failed to fetch workout' });
  }
});

// Create workout
router.post('/', authenticateToken, requireMember, [
  body('type').isIn(['cardio', 'strength', 'flexibility']).withMessage('Invalid workout type'),
  body('duration').optional({ nullable: true }).isInt({ min: 1 }).withMessage('Duration must be a positive integer'),
  body('sets').optional({ nullable: true }).isInt({ min: 1 }).withMessage('Sets must be a positive integer'),
  body('reps').optional({ nullable: true }).isInt({ min: 1 }).withMessage('Reps must be a positive integer'),
  body('weight').optional({ nullable: true }).isFloat({ min: 0 }).withMessage('Weight must be a positive number'),
  body('date').isISO8601().withMessage('Valid date required'),
  body('notes').optional({ nullable: true }).trim().isLength({ max: 500 }).withMessage('Notes must be less than 500 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { type, duration, sets, reps, weight, date, notes } = req.body;
    const userId = req.user.id;

    const result = await pool.query(
      `INSERT INTO workouts (user_id, type, duration, sets, reps, weight, notes, date, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [userId, type, duration || null, sets || null, reps || null, weight || null, notes || null, date, userId]
    );

    res.status(201).json({
      message: 'Workout logged successfully',
      workout: result.rows[0]
    });
  } catch (error) {
    console.error('Create workout error:', error);
    res.status(500).json({ message: 'Failed to log workout' });
  }
});

// Update workout
router.put('/:id', authenticateToken, requireMember, [
  body('type').optional().isIn(['cardio', 'strength', 'flexibility']).withMessage('Invalid workout type'),
  body('duration').optional({ nullable: true }).isInt({ min: 1 }).withMessage('Duration must be a positive integer'),
  body('sets').optional({ nullable: true }).isInt({ min: 1 }).withMessage('Sets must be a positive integer'),
  body('reps').optional({ nullable: true }).isInt({ min: 1 }).withMessage('Reps must be a positive integer'),
  body('weight').optional({ nullable: true }).isFloat({ min: 0 }).withMessage('Weight must be a positive number'),
  body('date').optional().isISO8601().withMessage('Valid date required'),
  body('notes').optional({ nullable: true }).trim().isLength({ max: 500 }).withMessage('Notes must be less than 500 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const userId = req.user.id;
    const { type, duration, sets, reps, weight, date, notes } = req.body;

    // Check if workout exists and belongs to user
    const existingWorkout = await pool.query(
      'SELECT id FROM workouts WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (existingWorkout.rows.length === 0) {
      return res.status(404).json({ message: 'Workout not found' });
    }

    // Prepare update fields
    const updates = [];
    const values = [];
    let paramCount = 1;

    if (type !== undefined) {
      updates.push(`type = $${paramCount++}`);
      values.push(type);
    }

    if (duration !== undefined) {
      updates.push(`duration = $${paramCount++}`);
      values.push(duration || null);
    }

    if (sets !== undefined) {
      updates.push(`sets = $${paramCount++}`);
      values.push(sets || null);
    }

    if (reps !== undefined) {
      updates.push(`reps = $${paramCount++}`);
      values.push(reps || null);
    }

    if (weight !== undefined) {
      updates.push(`weight = $${paramCount++}`);
      values.push(weight || null);
    }

    if (date !== undefined) {
      updates.push(`date = $${paramCount++}`);
      values.push(date);
    }

    if (notes !== undefined) {
      updates.push(`notes = $${paramCount++}`);
      values.push(notes || null);
    }

    if (updates.length === 0) {
      return res.status(400).json({ message: 'No valid fields to update' });
    }

    updates.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(id);

    const query = `UPDATE workouts SET ${updates.join(', ')} WHERE id = $${paramCount} RETURNING *`;
    
    const result = await pool.query(query, values);

    res.json({
      message: 'Workout updated successfully',
      workout: result.rows[0]
    });
  } catch (error) {
    console.error('Update workout error:', error);
    res.status(500).json({ message: 'Failed to update workout' });
  }
});

// Delete workout
router.delete('/:id', authenticateToken, requireMember, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const result = await pool.query(
      'DELETE FROM workouts WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Workout not found' });
    }

    res.json({ message: 'Workout deleted successfully' });
  } catch (error) {
    console.error('Delete workout error:', error);
    res.status(500).json({ message: 'Failed to delete workout' });
  }
});

module.exports = router;
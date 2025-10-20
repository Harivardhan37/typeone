const express = require('express');
const { body, validationResult } = require('express-validator');
const pool = require('../config/database');
const { authenticateToken, requireMember } = require('../middleware/auth');
const emailService = require('../services/emailService');

const router = express.Router();

// Get health metrics for current user
router.get('/', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const { startDate, endDate, page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    let query = 'SELECT * FROM health_metrics WHERE user_id = $1';
    const values = [userId];
    let paramCount = 2;

    if (startDate) {
      query += ` AND date >= $${paramCount++}`;
      values.push(startDate);
    }

    if (endDate) {
      query += ` AND date <= $${paramCount++}`;
      values.push(endDate);
    }

    query += ` ORDER BY date DESC LIMIT $${paramCount++} OFFSET $${paramCount++}`;
    values.push(parseInt(limit));
    values.push(parseInt(offset));

    const result = await pool.query(query, values);

    // Get total count
    let countQuery = 'SELECT COUNT(*) FROM health_metrics WHERE user_id = $1';
    const countValues = [userId];
    let countParamCount = 2;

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
      metrics: result.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get health metrics error:', error);
    res.status(500).json({ message: 'Failed to fetch health metrics' });
  }
});

// Get latest health metrics
router.get('/latest', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;

    const result = await pool.query(
      'SELECT * FROM health_metrics WHERE user_id = $1 ORDER BY date DESC LIMIT 1',
      [userId]
    );

    if (result.rows.length === 0) {
      return res.json({ metric: null });
    }

    res.json({ metric: result.rows[0] });
  } catch (error) {
    console.error('Get latest health metric error:', error);
    res.status(500).json({ message: 'Failed to fetch latest health metric' });
  }
});

// Create health metric entry
router.post('/', authenticateToken, requireMember, [
  body('height').isFloat({ min: 50, max: 300 }).withMessage('Height must be between 50 and 300 cm'),
  body('weight').isFloat({ min: 20, max: 500 }).withMessage('Weight must be between 20 and 500 kg'),
  body('date').isISO8601().withMessage('Valid date required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { height, weight, date } = req.body;
    const userId = req.user.id;

    // Calculate BMI
    const bmi = weight / Math.pow(height / 100, 2);

    // Check if entry already exists for this date
    const existingEntry = await pool.query(
      'SELECT id FROM health_metrics WHERE user_id = $1 AND date = $2',
      [userId, date]
    );

    if (existingEntry.rows.length > 0) {
      return res.status(400).json({ message: 'Health metric entry already exists for this date' });
    }

    const result = await pool.query(
      `INSERT INTO health_metrics (user_id, date, height, weight, bmi)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [userId, date, height, weight, bmi]
    );

    // Check if this achievement matches any goals
    await checkGoalAchievements(userId, weight, bmi);

    res.status(201).json({
      message: 'Health metric recorded successfully',
      metric: result.rows[0]
    });
  } catch (error) {
    console.error('Create health metric error:', error);
    res.status(500).json({ message: 'Failed to record health metric' });
  }
});

// Update health metric
router.put('/:id', authenticateToken, requireMember, [
  body('height').optional().isFloat({ min: 50, max: 300 }).withMessage('Height must be between 50 and 300 cm'),
  body('weight').optional().isFloat({ min: 20, max: 500 }).withMessage('Weight must be between 20 and 500 kg'),
  body('date').optional().isISO8601().withMessage('Valid date required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const userId = req.user.id;
    const { height, weight, date } = req.body;

    // Check if metric exists and belongs to user
    const existingMetric = await pool.query(
      'SELECT * FROM health_metrics WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (existingMetric.rows.length === 0) {
      return res.status(404).json({ message: 'Health metric not found' });
    }

    const currentMetric = existingMetric.rows[0];
    const newHeight = height !== undefined ? height : currentMetric.height;
    const newWeight = weight !== undefined ? weight : currentMetric.weight;
    const newDate = date || currentMetric.date;

    // Calculate new BMI
    const newBmi = newWeight / Math.pow(newHeight / 100, 2);

    // Check if another entry exists for the new date (if date changed)
    if (date && date !== currentMetric.date) {
      const dateCheck = await pool.query(
        'SELECT id FROM health_metrics WHERE user_id = $1 AND date = $2 AND id != $3',
        [userId, date, id]
      );

      if (dateCheck.rows.length > 0) {
        return res.status(400).json({ message: 'Health metric entry already exists for this date' });
      }
    }

    // Prepare update fields
    const updates = [];
    const values = [];
    let paramCount = 1;

    if (height !== undefined) {
      updates.push(`height = $${paramCount++}`);
      values.push(height);
    }

    if (weight !== undefined) {
      updates.push(`weight = $${paramCount++}`);
      values.push(weight);
    }

    if (date) {
      updates.push(`date = $${paramCount++}`);
      values.push(date);
    }

    updates.push(`bmi = $${paramCount++}`);
    values.push(newBmi);

    values.push(id);

    const query = `UPDATE health_metrics SET ${updates.join(', ')} WHERE id = $${paramCount} RETURNING *`;
    
    const result = await pool.query(query, values);

    // Check if this achievement matches any goals
    await checkGoalAchievements(userId, newWeight, newBmi);

    res.json({
      message: 'Health metric updated successfully',
      metric: result.rows[0]
    });
  } catch (error) {
    console.error('Update health metric error:', error);
    res.status(500).json({ message: 'Failed to update health metric' });
  }
});

// Delete health metric
router.delete('/:id', authenticateToken, requireMember, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const result = await pool.query(
      'DELETE FROM health_metrics WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Health metric not found' });
    }

    res.json({ message: 'Health metric deleted successfully' });
  } catch (error) {
    console.error('Delete health metric error:', error);
    res.status(500).json({ message: 'Failed to delete health metric' });
  }
});

// Get BMI trend data for charts
router.get('/bmi-trend', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const { period = '30' } = req.query; // days

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(period));

    const result = await pool.query(`
      SELECT date, weight, bmi
      FROM health_metrics 
      WHERE user_id = $1 AND date >= $2
      ORDER BY date ASC
    `, [userId, startDate.toISOString().split('T')[0]]);

    res.json({ trend: result.rows });
  } catch (error) {
    console.error('Get BMI trend error:', error);
    res.status(500).json({ message: 'Failed to fetch BMI trend' });
  }
});

// Helper function to check goal achievements
async function checkGoalAchievements(userId, weight, bmi) {
  try {
    // Get active goals for weight-related achievements
    const goals = await pool.query(`
      SELECT * FROM goals 
      WHERE user_id = $1 
      AND achieved = false 
      AND type IN ('weight_loss', 'weight_gain')
      AND (end_date IS NULL OR end_date >= CURRENT_DATE)
    `, [userId]);

    for (const goal of goals.rows) {
      let achieved = false;
      
      if (goal.type === 'weight_loss' && weight <= goal.target_value) {
        achieved = true;
      } else if (goal.type === 'weight_gain' && weight >= goal.target_value) {
        achieved = true;
      }

      if (achieved) {
        // Update goal as achieved
        await pool.query(
          'UPDATE goals SET achieved = true, current_value = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
          [weight, goal.id]
        );

        // Get user info for email
        const userResult = await pool.query(
          'SELECT name, email FROM users WHERE id = $1',
          [userId]
        );

        if (userResult.rows.length > 0) {
          const user = userResult.rows[0];
          const updatedGoal = { ...goal, achieved: true, current_value: weight };
          await emailService.sendGoalAchievement(user, updatedGoal);
        }
      }
    }
  } catch (error) {
    console.error('Error checking goal achievements:', error);
  }
}

module.exports = router;
const express = require('express');
const { body, validationResult } = require('express-validator');
const pool = require('../config/database');
const { authenticateToken, requireMember, requireAdmin } = require('../middleware/auth');
const emailService = require('../services/emailService');

const router = express.Router();

// Get goal statistics - MUST be before /:id route
router.get('/stats/summary', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;

    const result = await pool.query(`
      SELECT
        COUNT(*) as total_goals,
        COUNT(CASE WHEN achieved = true THEN 1 END) as achieved_goals,
        COUNT(CASE WHEN achieved = false AND (end_date IS NULL OR end_date >= CURRENT_DATE) THEN 1 END) as active_goals,
        COUNT(CASE WHEN achieved = false AND end_date < CURRENT_DATE THEN 1 END) as expired_goals
      FROM goals
      WHERE user_id = $1
    `, [userId]);

    // Ensure stats always has values, even if count is 0
    const stats = result.rows[0] || { total_goals: 0, achieved_goals: 0, active_goals: 0, expired_goals: 0 };
    
    // Convert counts from string to integer
    for (const key in stats) {
      stats[key] = parseInt(stats[key], 10);
    }

    res.json({ stats });
  } catch (error) {
    console.error('Get goal stats error:', error);
    res.status(500).json({ message: 'Failed to fetch goal statistics' });
  }
});

// Update goal progress - MUST be before /:id route
router.patch('/:id/progress', authenticateToken, requireMember, [
  body('current_value').isFloat({ min: 0 }).withMessage('Current value must be a positive number')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const userId = req.user.id;
    const { current_value } = req.body;

    // Get current goal
    const goalResult = await pool.query(
      'SELECT * FROM goals WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (goalResult.rows.length === 0) {
      return res.status(404).json({ message: 'Goal not found or not owned by user' });
    }

    const goal = goalResult.rows[0];
    const wasAchieved = goal.achieved;

    // Calculate achievement based on goal type
    let isNowAchieved = false;
    const currentNum = parseFloat(current_value);
    const targetNum = parseFloat(goal.target_value);

    if (goal.type === 'weight_loss') {
      isNowAchieved = currentNum <= targetNum;
    } else { // weight_gain, muscle_gain, endurance, flexibility
      isNowAchieved = currentNum >= targetNum;
    }

    // Update goal
    const result = await pool.query(
      'UPDATE goals SET current_value = $1, achieved = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3 RETURNING *',
      [current_value, isNowAchieved, id]
    );

    const updatedGoal = result.rows[0];

    // Send achievement email if goal was just achieved (don't await to avoid blocking)
    if (!wasAchieved && isNowAchieved) {
      const userResult = await pool.query(
        'SELECT name, email FROM users WHERE id = $1',
        [userId]
      );

      if (userResult.rows.length > 0) {
        const user = userResult.rows[0];
        emailService.sendGoalAchievement(user, updatedGoal).catch(err => {
          console.error('Failed to send goal achievement email:', err);
        });
      }
    }

    res.json({
      message: 'Goal progress updated successfully',
      goal: updatedGoal
    });
  } catch (error) {
    console.error('Update goal progress error:', error);
    res.status(500).json({ message: 'Failed to update goal progress' });
  }
});

// Get goals for current user
router.get('/', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const { status } = req.query; // 'active', 'achieved', 'expired'

    let query = 'SELECT * FROM goals WHERE user_id = $1';
    const values = [userId];

    if (status === 'active') {
      query += ` AND achieved = false AND (end_date IS NULL OR end_date >= CURRENT_DATE)`;
    } else if (status === 'achieved') {
      query += ` AND achieved = true`;
    } else if (status === 'expired') {
      query += ` AND achieved = false AND end_date < CURRENT_DATE`;
    }

    query += ' ORDER BY created_at DESC';

    const result = await pool.query(query, values);

    res.json({ goals: result.rows });
  } catch (error) {
    console.error('Get goals error:', error);
    res.status(500).json({ message: 'Failed to fetch goals' });
  }
});

// Get goal by ID
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const result = await pool.query(
      'SELECT * FROM goals WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Goal not found' });
    }

    res.json({ goal: result.rows[0] });
  } catch (error) {
    console.error('Get goal error:', error);
    res.status(500).json({ message: 'Failed to fetch goal' });
  }
});

// Create goal
router.post('/', authenticateToken, requireMember, [
  body('type').isIn(['weight_loss', 'weight_gain', 'muscle_gain', 'endurance', 'flexibility']).withMessage('Invalid goal type'),
  body('target_value').isFloat({ min: 0 }).withMessage('Target value must be a positive number'),
  body('current_value').isFloat({ min: 0 }).withMessage('Current value must be a positive number'),
  body('start_date').isISO8601().withMessage('Valid start date required'),
  body('end_date').optional({ checkFalsy: true }).isISO8601().withMessage('Valid end date required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      console.error('Validation errors:', errors.array());
      return res.status(400).json({ errors: errors.array() });
    }

    const { type, target_value, current_value, start_date, end_date } = req.body;
    const userId = req.user.id;

    console.log('Creating goal with data:', { type, target_value, current_value, start_date, end_date, userId });

    // Parse dates properly
    const parsedStartDate = new Date(start_date);
    const parsedEndDate = end_date ? new Date(end_date) : null;

    // Validate date range
    if (parsedEndDate && parsedEndDate <= parsedStartDate) {
      return res.status(400).json({ message: 'End date must be after start date' });
    }

    // Set start_value to current_value
    const startValue = current_value;

    // Determine initial achieved status
    let initialAchieved = false;
    const currentNum = parseFloat(current_value);
    const targetNum = parseFloat(target_value);
    
    if (type === 'weight_loss') {
      initialAchieved = currentNum <= targetNum;
    } else {
      initialAchieved = currentNum >= targetNum;
    }

    // Format dates for PostgreSQL
    const formattedStartDate = parsedStartDate.toISOString().split('T')[0];
    const formattedEndDate = parsedEndDate ? parsedEndDate.toISOString().split('T')[0] : null;

    console.log('Inserting into database:', {
      userId,
      type,
      target_value,
      current_value,
      startValue,
      formattedStartDate,
      formattedEndDate,
      initialAchieved
    });

    const result = await pool.query(
      `INSERT INTO goals (user_id, type, target_value, current_value, start_date, end_date, achieved)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [userId, type, target_value, current_value, formattedStartDate, formattedEndDate, initialAchieved]
    );

    console.log('Goal created successfully:', result.rows[0]);

    res.status(201).json({
      message: 'Goal created successfully',
      goal: result.rows[0]
    });
  } catch (error) {
    console.error('Create goal error:', error);
    console.error('Error details:', {
      message: error.message,
      stack: error.stack,
      code: error.code
    });
    res.status(500).json({ 
      message: 'Failed to create goal',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Update goal
router.put('/:id', authenticateToken, requireMember, [
  body('type').optional().isIn(['weight_loss', 'weight_gain', 'muscle_gain', 'endurance', 'flexibility']).withMessage('Invalid goal type'),
  body('target_value').optional().isFloat({ min: 0 }).withMessage('Target value must be a positive number'),
  body('current_value').optional().isFloat({ min: 0 }).withMessage('Current value must be a positive number'),
  body('start_date').optional().isISO8601().toDate().withMessage('Valid start date required'),
  body('end_date').optional({ checkFalsy: true }).isISO8601().toDate().withMessage('Valid end date required'),
  body('achieved').optional().isBoolean().withMessage('Achieved must be a boolean')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const userId = req.user.id;
    const { type, target_value, current_value, start_date, end_date, achieved } = req.body;

    // Check if goal exists and belongs to user
    const existingGoalResult = await pool.query(
      'SELECT * FROM goals WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (existingGoalResult.rows.length === 0) {
      return res.status(404).json({ message: 'Goal not found' });
    }
    
    const existingGoal = existingGoalResult.rows[0];

    // Determine final values
    const finalType = type !== undefined ? type : existingGoal.type;
    const finalTargetValue = target_value !== undefined ? target_value : existingGoal.target_value;
    const finalCurrentValue = current_value !== undefined ? current_value : existingGoal.current_value;
    const finalStartDate = start_date !== undefined ? start_date : new Date(existingGoal.start_date);
    const finalEndDate = end_date !== undefined ? end_date : (existingGoal.end_date ? new Date(existingGoal.end_date) : null);

    // Validate date range
    if (finalEndDate && finalEndDate <= finalStartDate) {
      return res.status(400).json({ message: 'End date must be after start date' });
    }

    // Calculate achieved status if not explicitly provided
    let finalAchieved;
    if (achieved !== undefined) {
      finalAchieved = achieved;
    } else {
      // Recalculate based on current/target values
      const currentNum = parseFloat(finalCurrentValue);
      const targetNum = parseFloat(finalTargetValue);
      
      if (finalType === 'weight_loss') {
        finalAchieved = currentNum <= targetNum;
      } else {
        finalAchieved = currentNum >= targetNum;
      }
    }

    // Prepare update fields
    const updates = [];
    const values = [];
    let paramCount = 1;

    if (type !== undefined) {
      updates.push(`type = $${paramCount++}`);
      values.push(finalType);
    }
    
    if (target_value !== undefined) {
      updates.push(`target_value = $${paramCount++}`);
      values.push(finalTargetValue);
    }
    
    if (current_value !== undefined) {
      updates.push(`current_value = $${paramCount++}`);
      values.push(finalCurrentValue);
    }
    
    if (start_date !== undefined) {
      updates.push(`start_date = $${paramCount++}`);
      values.push(finalStartDate.toISOString().split('T')[0]);
    }
    
    if (end_date !== undefined) {
      updates.push(`end_date = $${paramCount++}`);
      values.push(finalEndDate ? finalEndDate.toISOString().split('T')[0] : null);
    }
    
    // Always update achieved if it changed
    if (finalAchieved !== existingGoal.achieved) {
      updates.push(`achieved = $${paramCount++}`);
      values.push(finalAchieved);
    }

    if (updates.length === 0) {
      return res.json({ 
        message: 'No changes detected', 
        goal: existingGoal 
      });
    }

    updates.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(id);
    values.push(userId);

    const query = `UPDATE goals SET ${updates.join(', ')} WHERE id = $${paramCount++} AND user_id = $${paramCount++} RETURNING *`;

    const result = await pool.query(query, values);
    const updatedGoal = result.rows[0];

    // Check if goal was just achieved (don't await to avoid blocking)
    if (!existingGoal.achieved && updatedGoal.achieved) {
      const userResult = await pool.query(
        'SELECT name, email FROM users WHERE id = $1',
        [userId]
      );
      
      if (userResult.rows.length > 0) {
        const user = userResult.rows[0];
        emailService.sendGoalAchievement(user, updatedGoal).catch(err => {
          console.error('Failed to send goal achievement email:', err);
        });
      }
    }

    res.json({
      message: 'Goal updated successfully',
      goal: updatedGoal
    });
  } catch (error) {
    console.error('Update goal error:', error);
    res.status(500).json({ message: 'Failed to update goal' });
  }
});

// Delete goal
router.delete('/:id', authenticateToken, requireMember, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const result = await pool.query(
      'DELETE FROM goals WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Goal not found or not owned by user' });
    }

    res.json({ message: 'Goal deleted successfully' });
  } catch (error) {
    console.error('Delete goal error:', error);
    res.status(500).json({ message: 'Failed to delete goal' });
  }
});

module.exports = router;
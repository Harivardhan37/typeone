const express = require('express');
const { body, validationResult } = require('express-validator');
const pool = require('../config/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const emailService = require('../services/emailService');

const router = express.Router();

// Test email configuration
router.post('/test', authenticateToken, requireAdmin, [
  body('to_email').isEmail().withMessage('Valid email address required'),
  body('subject').trim().isLength({ min: 1 }).withMessage('Subject is required'),
  body('message').trim().isLength({ min: 1 }).withMessage('Message is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { to_email, subject, message } = req.body;

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #0d9488;">Test Email from FitTrak</h2>
        <p>This is a test email to verify your email configuration.</p>
        <div style="background: #f0fdfa; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <p><strong>Message:</strong></p>
          <p>${message}</p>
        </div>
        <p>If you received this email, your SMTP configuration is working correctly!</p>
        <p>Best regards,<br>FitTrak System</p>
      </div>
    `;

    const success = await emailService.sendEmail(to_email, subject, html);

    if (success) {
      res.json({ message: 'Test email sent successfully' });
    } else {
      res.status(500).json({ message: 'Failed to send test email' });
    }
  } catch (error) {
    console.error('Send test email error:', error);
    res.status(500).json({ message: 'Failed to send test email' });
  }
});

// Get email logs
router.get('/logs', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, status, startDate, endDate } = req.query;
    const offset = (page - 1) * limit;

    let query = 'SELECT * FROM email_logs WHERE 1=1';
    const values = [];
    let paramCount = 1;

    if (status) {
      query += ` AND status = $${paramCount++}`;
      values.push(status);
    }

    if (startDate) {
      query += ` AND sent_at >= $${paramCount++}`;
      values.push(startDate);
    }

    if (endDate) {
      query += ` AND sent_at <= $${paramCount++}`;
      values.push(endDate);
    }

    query += ` ORDER BY sent_at DESC LIMIT $${paramCount++} OFFSET $${paramCount++}`;
    values.push(parseInt(limit));
    values.push(parseInt(offset));

    const result = await pool.query(query, values);

    // Get total count
    let countQuery = 'SELECT COUNT(*) FROM email_logs WHERE 1=1';
    const countValues = [];
    let countParamCount = 1;

    if (status) {
      countQuery += ` AND status = $${countParamCount++}`;
      countValues.push(status);
    }

    if (startDate) {
      countQuery += ` AND sent_at >= $${countParamCount++}`;
      countValues.push(startDate);
    }

    if (endDate) {
      countQuery += ` AND sent_at <= $${countParamCount++}`;
      countValues.push(endDate);
    }

    const countResult = await pool.query(countQuery, countValues);
    const total = parseInt(countResult.rows[0].count);

    res.json({
      logs: result.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get email logs error:', error);
    res.status(500).json({ message: 'Failed to fetch email logs' });
  }
});

// Get email statistics
router.get('/stats', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    let query = `
      SELECT 
        COUNT(*) as total_emails,
        COUNT(CASE WHEN status = 'sent' THEN 1 END) as sent_emails,
        COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed_emails,
        COUNT(CASE WHEN template = 'booking_confirmation' THEN 1 END) as booking_confirmations,
        COUNT(CASE WHEN template = 'booking_cancellation' THEN 1 END) as booking_cancellations,
        COUNT(CASE WHEN template = 'reminder' THEN 1 END) as reminders,
        COUNT(CASE WHEN template = 'waitlist_notification' THEN 1 END) as waitlist_notifications,
        COUNT(CASE WHEN template = 'goal_achievement' THEN 1 END) as goal_achievements
      FROM email_logs
      WHERE 1=1
    `;
    const values = [];
    let paramCount = 1;

    if (startDate) {
      query += ` AND sent_at >= $${paramCount++}`;
      values.push(startDate);
    }

    if (endDate) {
      query += ` AND sent_at <= $${paramCount++}`;
      values.push(endDate);
    }

    const result = await pool.query(query, values);

    res.json({ stats: result.rows[0] });
  } catch (error) {
    console.error('Get email stats error:', error);
    res.status(500).json({ message: 'Failed to fetch email statistics' });
  }
});

// Send manual email
router.post('/send', authenticateToken, requireAdmin, [
  body('to_email').isEmail().withMessage('Valid email address required'),
  body('subject').trim().isLength({ min: 1 }).withMessage('Subject is required'),
  body('message').trim().isLength({ min: 1 }).withMessage('Message is required'),
  body('template').optional().trim().isLength({ min: 1 }).withMessage('Template name is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { to_email, subject, message, template = 'manual' } = req.body;

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #0d9488;">${subject}</h2>
        <div style="background: #f0fdfa; padding: 20px; border-radius: 8px; margin: 20px 0;">
          ${message.replace(/\n/g, '<br>')}
        </div>
        <p>Best regards,<br>FitTrak Team</p>
      </div>
    `;

    const success = await emailService.sendEmail(to_email, subject, html);

    if (success) {
      res.json({ message: 'Email sent successfully' });
    } else {
      res.status(500).json({ message: 'Failed to send email' });
    }
  } catch (error) {
    console.error('Send manual email error:', error);
    res.status(500).json({ message: 'Failed to send email' });
  }
});

module.exports = router;

const nodemailer = require('nodemailer');
const { createEvent } = require('ics');
const pool = require('../config/database');

class EmailService {
  constructor() {
    this.transporter = null;
    this.initializeTransporter();
  }

  async initializeTransporter() {
    try {
      // Get SMTP settings from database
      const result = await pool.query(
        'SELECT key, value FROM settings WHERE key LIKE \'smtp_%\' OR key IN (\'from_email\', \'from_name\')'
      );
      
      const settings = {};
      result.rows.forEach(row => {
        settings[row.key] = row.value;
      });

      if (settings.smtp_host && settings.smtp_user && settings.smtp_pass) {
        this.transporter = nodemailer.createTransport({
          host: settings.smtp_host,
          port: parseInt(settings.smtp_port) || 587,
          secure: settings.smtp_secure === 'true',
          auth: {
            user: settings.smtp_user,
            pass: settings.smtp_pass
          }
        });

        // Verify connection
        await this.transporter.verify();
        console.log('📧 Email service initialized successfully');
      } else {
        console.log('⚠️ Email service not configured - SMTP settings missing');
      }
    } catch (error) {
      console.error('❌ Email service initialization failed:', error.message);
      this.transporter = null; // Ensure transporter is null on failure
    }
  }

  async sendEmail(to, subject, html, attachments = []) {
    if (!this.transporter) {
      console.log('⚠️ Email service not available - skipping email send');
      return false;
    }

    try {
      const settings = await this.getEmailSettings();
      
      const mailOptions = {
        from: `"${settings.from_name}" <${settings.from_email}>`,
        to,
        subject,
        html,
        attachments
      };

      const result = await this.transporter.sendMail(mailOptions);
      
      // Log email
      await pool.query(
        'INSERT INTO email_logs (to_email, subject, template, status) VALUES ($1, $2, $3, $4)',
        [to, subject, 'custom', 'sent']
      );

      console.log(`📧 Email sent successfully to ${to}`);
      return true;
    } catch (error) {
      console.error('❌ Failed to send email:', error.message);
      
      // Log failed email - wrap in try-catch to prevent double failure
      try {
        await pool.query(
          'INSERT INTO email_logs (to_email, subject, template, status) VALUES ($1, $2, $3, $4)',
          [to, subject, 'custom', 'failed']
        );
      } catch (logError) {
        console.error('Failed to log email error:', logError.message);
      }
      
      return false;
    }
  }

  async sendEmailWithTemplate(to, subject, html, template, attachments = []) {
    if (!this.transporter) {
      console.log('⚠️ Email service not available - skipping email send');
      return false;
    }

    try {
      const settings = await this.getEmailSettings();
      
      const mailOptions = {
        from: `"${settings.from_name}" <${settings.from_email}>`,
        to,
        subject,
        html,
        attachments
      };

      const result = await this.transporter.sendMail(mailOptions);
      
      // Log email with template
      await pool.query(
        'INSERT INTO email_logs (to_email, subject, template, status) VALUES ($1, $2, $3, $4)',
        [to, subject, template, 'sent']
      );

      console.log(`📧 ${template} email sent successfully to ${to}`);
      return true;
    } catch (error) {
      console.error(`❌ Failed to send ${template} email:`, error.message);
      
      // Log failed email - wrap in try-catch to prevent double failure
      try {
        await pool.query(
          'INSERT INTO email_logs (to_email, subject, template, status) VALUES ($1, $2, $3, $4)',
          [to, subject, template, 'failed']
        );
      } catch (logError) {
        console.error('Failed to log email error:', logError.message);
      }
      
      return false;
    }
  }

  async sendBookingConfirmation(booking, user, trainer, slotInstance) {
    const subject = 'Booking Confirmation - FitTrak';
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #0d9488;">🎯 Booking Confirmed!</h2>
        <p>Hello ${this.escapeHtml(user.name)},</p>
        <p>Your session has been successfully booked:</p>
        <div style="background: #f0fdfa; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <h3>Session Details</h3>
          <p><strong>Type:</strong> ${this.escapeHtml(slotInstance.slot_name)}</p>
          <p><strong>Date:</strong> ${new Date(slotInstance.date).toLocaleDateString()}</p>
          <p><strong>Time:</strong> ${this.escapeHtml(slotInstance.start_time)} - ${this.escapeHtml(slotInstance.end_time)}</p>
          ${trainer ? `<p><strong>Trainer:</strong> ${this.escapeHtml(trainer.name)}</p>` : ''}
        </div>
        <p>We look forward to seeing you!</p>
        <p>Best regards,<br>FitTrak Team</p>
      </div>
    `;

    // Create iCal attachment
    const attachments = [];
    try {
      const icalEvent = await this.createICalEvent(booking, user, trainer, slotInstance);
      if (icalEvent.error) {
        console.error('Failed to create iCal event:', icalEvent.error);
      } else {
        attachments.push({
          filename: 'booking.ics',
          content: icalEvent.value
        });
      }
    } catch (error) {
      console.error('Error creating iCal attachment:', error.message);
      // Continue without attachment
    }
    
    return await this.sendEmailWithTemplate(user.email, subject, html, 'booking_confirmation', attachments);
  }

  async sendBookingCancellation(booking, user, trainer, slotInstance) {
    const subject = 'Booking Cancelled - FitTrak';
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #dc2626;">❌ Booking Cancelled</h2>
        <p>Hello ${this.escapeHtml(user.name)},</p>
        <p>Your session has been cancelled:</p>
        <div style="background: #fef2f2; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <h3>Session Details</h3>
          <p><strong>Type:</strong> ${this.escapeHtml(slotInstance.slot_name)}</p>
          <p><strong>Date:</strong> ${new Date(slotInstance.date).toLocaleDateString()}</p>
          <p><strong>Time:</strong> ${this.escapeHtml(slotInstance.start_time)} - ${this.escapeHtml(slotInstance.end_time)}</p>
        </div>
        <p>If you have any questions, please contact us.</p>
        <p>Best regards,<br>FitTrak Team</p>
      </div>
    `;

    return await this.sendEmailWithTemplate(user.email, subject, html, 'booking_cancellation');
  }

  async sendReminderEmail(booking, user, trainer, slotInstance, hoursUntil) {
    const subject = `Reminder: Your session is in ${hoursUntil} hours - FitTrak`;
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #f59e0b;">⏰ Session Reminder</h2>
        <p>Hello ${this.escapeHtml(user.name)},</p>
        <p>This is a friendly reminder that your session is coming up:</p>
        <div style="background: #fffbeb; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <h3>Session Details</h3>
          <p><strong>Type:</strong> ${this.escapeHtml(slotInstance.slot_name)}</p>
          <p><strong>Date:</strong> ${new Date(slotInstance.date).toLocaleDateString()}</p>
          <p><strong>Time:</strong> ${this.escapeHtml(slotInstance.start_time)} - ${this.escapeHtml(slotInstance.end_time)}</p>
          ${trainer ? `<p><strong>Trainer:</strong> ${this.escapeHtml(trainer.name)}</p>` : ''}
        </div>
        <p>See you soon!</p>
        <p>Best regards,<br>FitTrak Team</p>
      </div>
    `;

    return await this.sendEmailWithTemplate(user.email, subject, html, 'reminder');
  }

  async sendWaitlistNotification(user, slotInstance) {
    const subject = 'Slot Available - FitTrak';
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #059669;">🎉 Slot Available!</h2>
        <p>Hello ${this.escapeHtml(user.name)},</p>
        <p>A slot you were waiting for is now available:</p>
        <div style="background: #ecfdf5; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <h3>Available Slot</h3>
          <p><strong>Type:</strong> ${this.escapeHtml(slotInstance.slot_name)}</p>
          <p><strong>Date:</strong> ${new Date(slotInstance.date).toLocaleDateString()}</p>
          <p><strong>Time:</strong> ${this.escapeHtml(slotInstance.start_time)} - ${this.escapeHtml(slotInstance.end_time)}</p>
        </div>
        <p>Book quickly before it's taken!</p>
        <p>Best regards,<br>FitTrak Team</p>
      </div>
    `;

    return await this.sendEmailWithTemplate(user.email, subject, html, 'waitlist_notification');
  }

  async sendGoalAchievement(user, goal) {
    const subject = 'Goal Achieved! 🎉 - FitTrak';
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #7c3aed;">🎉 Congratulations!</h2>
        <p>Hello ${this.escapeHtml(user.name)},</p>
        <p>Amazing news! You've achieved your goal:</p>
        <div style="background: #faf5ff; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <h3>Goal Achieved</h3>
          <p><strong>Type:</strong> ${this.escapeHtml(goal.type)}</p>
          <p><strong>Target:</strong> ${this.escapeHtml(goal.target_value?.toString())}</p>
          <p><strong>Achieved:</strong> ${this.escapeHtml(goal.current_value?.toString())}</p>
        </div>
        <p>Keep up the great work! 🏆</p>
        <p>Best regards,<br>FitTrak Team</p>
      </div>
    `;

    return await this.sendEmailWithTemplate(user.email, subject, html, 'goal_achievement');
  }

  async sendTrainerNotification(booking, user, trainer, slotInstance) {
    const subject = 'New Booking - FitTrak';
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #0d9488;">📅 New Booking</h2>
        <p>Hello ${this.escapeHtml(trainer.name)},</p>
        <p>You have a new booking for your session:</p>
        <div style="background: #f0fdfa; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <h3>Session Details</h3>
          <p><strong>Type:</strong> ${this.escapeHtml(slotInstance.slot_name)}</p>
          <p><strong>Date:</strong> ${new Date(slotInstance.date).toLocaleDateString()}</p>
          <p><strong>Time:</strong> ${this.escapeHtml(slotInstance.start_time)} - ${this.escapeHtml(slotInstance.end_time)}</p>
          <p><strong>Member:</strong> ${this.escapeHtml(user.name)}</p>
          <p><strong>Member Email:</strong> ${this.escapeHtml(user.email)}</p>
        </div>
        <p>Please prepare for your session!</p>
        <p>Best regards,<br>FitTrak Team</p>
      </div>
    `;

    return await this.sendEmailWithTemplate(trainer.email, subject, html, 'trainer_notification');
  }

  async sendTrainerCancellationNotification(booking, user, trainer, slotInstance) {
    const subject = 'Booking Cancelled - FitTrak';
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #dc2626;">❌ Booking Cancelled</h2>
        <p>Hello ${this.escapeHtml(trainer.name)},</p>
        <p>A booking for your session has been cancelled:</p>
        <div style="background: #fef2f2; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <h3>Session Details</h3>
          <p><strong>Type:</strong> ${this.escapeHtml(slotInstance.slot_name)}</p>
          <p><strong>Date:</strong> ${new Date(slotInstance.date).toLocaleDateString()}</p>
          <p><strong>Time:</strong> ${this.escapeHtml(slotInstance.start_time)} - ${this.escapeHtml(slotInstance.end_time)}</p>
          <p><strong>Member:</strong> ${this.escapeHtml(user.name)}</p>
        </div>
        <p>This slot is now available for other bookings.</p>
        <p>Best regards,<br>FitTrak Team</p>
      </div>
    `;

    return await this.sendEmailWithTemplate(trainer.email, subject, html, 'trainer_cancellation');
  }

  async createICalEvent(booking, user, trainer, slotInstance) {
    try {
      const startDate = new Date(`${slotInstance.date}T${slotInstance.start_time}`);
      const endDate = new Date(`${slotInstance.date}T${slotInstance.end_time}`);

      // Validate dates
      if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
        throw new Error('Invalid date or time format');
      }

      const event = {
        start: [
          startDate.getFullYear(),
          startDate.getMonth() + 1,
          startDate.getDate(),
          startDate.getHours(),
          startDate.getMinutes()
        ],
        end: [
          endDate.getFullYear(),
          endDate.getMonth() + 1,
          endDate.getDate(),
          endDate.getHours(),
          endDate.getMinutes()
        ],
        title: `${slotInstance.slot_name} - FitTrak`,
        description: `Fitness session at FitTrak${trainer ? ` with ${trainer.name}` : ''}`,
        location: 'FitTrak Gym',
        status: 'CONFIRMED',
        busyStatus: 'BUSY',
        organizer: { name: 'FitTrak', email: 'noreply@fittrak.com' },
        attendees: [
          { name: user.name, email: user.email, rsvp: true, partstat: 'ACCEPTED' }
        ]
      };

      return new Promise((resolve, reject) => {
        createEvent(event, (error, value) => {
          if (error) {
            reject(error);
          } else {
            resolve({ value });
          }
        });
      });
    } catch (error) {
      console.error('Error creating iCal event:', error.message);
      return { error: error.message };
    }
  }

  async getEmailSettings() {
    try {
      const result = await pool.query(
        'SELECT key, value FROM settings WHERE key IN (\'from_email\', \'from_name\')'
      );
      
      const settings = {};
      result.rows.forEach(row => {
        settings[row.key] = row.value;
      });

      return {
        from_email: settings.from_email || 'noreply@fittrak.com',
        from_name: settings.from_name || 'FitTrak System'
      };
    } catch (error) {
      console.error('Error fetching email settings:', error.message);
      return {
        from_email: 'noreply@fittrak.com',
        from_name: 'FitTrak System'
      };
    }
  }

  async updateEmailSettings(smtpSettings) {
    try {
      const updates = [
        { key: 'smtp_host', value: smtpSettings.host },
        { key: 'smtp_port', value: smtpSettings.port.toString() },
        { key: 'smtp_user', value: smtpSettings.user },
        { key: 'smtp_pass', value: smtpSettings.pass },
        { key: 'smtp_secure', value: smtpSettings.secure.toString() },
        { key: 'from_email', value: smtpSettings.fromEmail },
        { key: 'from_name', value: smtpSettings.fromName }
      ];

      for (const update of updates) {
        await pool.query(
          `INSERT INTO settings (key, value, updated_at)
           VALUES ($1, $2, CURRENT_TIMESTAMP)
           ON CONFLICT (key) 
           DO UPDATE SET value = $2, updated_at = CURRENT_TIMESTAMP`,
          [update.key, update.value]
        );
      }

      // Reinitialize transporter with new settings
      await this.initializeTransporter();
      
      return true;
    } catch (error) {
      console.error('Error updating email settings:', error.message);
      throw error;
    }
  }

  // Helper method to escape HTML to prevent XSS
  escapeHtml(text) {
    if (!text) return '';
    const map = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;'
    };
    return text.toString().replace(/[&<>"']/g, m => map[m]);
  }
}

module.exports = new EmailService();
const pool = require('./server/config/database');

async function testReports() {
  try {
    const result = await pool.query(`
      SELECT
        DATE_TRUNC('day', si.date)::DATE as period,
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
      GROUP BY DATE_TRUNC('day', si.date)
      ORDER BY period
    `, ['2025-09-20', '2025-10-20']);

    console.log('Admin reports query result:', result.rows);
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await pool.end();
  }
}

testReports();

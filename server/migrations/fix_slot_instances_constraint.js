const pool = require('../config/database');

async function fixSlotInstancesConstraint() {
  try {
    console.log('📊 Connected to PostgreSQL database');

    // First, let's check if the constraint already exists
    const constraintCheck = await pool.query(`
      SELECT constraint_name 
      FROM information_schema.table_constraints 
      WHERE table_name = 'slot_instances' 
      AND constraint_type = 'UNIQUE'
      AND constraint_name LIKE '%slot_id_date%'
    `);

    if (constraintCheck.rows.length === 0) {
      // Add unique constraint on (slot_id, date) combination
      await pool.query(`
        ALTER TABLE slot_instances
        ADD CONSTRAINT unique_slot_date UNIQUE (slot_id, date);
      `);
      console.log('✅ Successfully added unique constraint to slot_instances table');
    } else {
      console.log('✅ Unique constraint already exists on slot_instances table');
    }

    console.log('Migration completed successfully');
  } catch (error) {
    console.error('❌ Error during migration:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

fixSlotInstancesConstraint();

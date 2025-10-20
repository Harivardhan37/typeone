const pool = require('../config/database');

async function addSlotDateField() {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    // Add date field to slots table
    await client.query(`
      ALTER TABLE slots 
      ADD COLUMN IF NOT EXISTS start_date DATE,
      ADD COLUMN IF NOT EXISTS end_date DATE
    `);
    
    // Update existing slots to have a default start date (today)
    await client.query(`
      UPDATE slots 
      SET start_date = CURRENT_DATE 
      WHERE start_date IS NULL
    `);
    
    // Make start_date NOT NULL after setting default values
    await client.query(`
      ALTER TABLE slots 
      ALTER COLUMN start_date SET NOT NULL
    `);
    
    await client.query('COMMIT');
    console.log('✅ Successfully added date fields to slots table');
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ Error adding date fields to slots table:', error);
    throw error;
  } finally {
    client.release();
  }
}

// Run migration if called directly
if (require.main === module) {
  addSlotDateField()
    .then(() => {
      console.log('Migration completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Migration failed:', error);
      process.exit(1);
    });
}

module.exports = addSlotDateField;

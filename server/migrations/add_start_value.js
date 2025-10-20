const pool = require('../config/database');

async function runMigration() {
  const client = await pool.connect();
  
  try {
    console.log('🔄 Starting migration: Add start_value column to goals table');
    
    // Check if column already exists
    const checkColumn = await client.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'goals' AND column_name = 'start_value'
    `);
    
    if (checkColumn.rows.length > 0) {
      console.log('✅ Column start_value already exists. Skipping migration.');
      return;
    }
    
    // Add the column
    await client.query('ALTER TABLE goals ADD COLUMN start_value NUMERIC(10, 2)');
    console.log('✅ Added start_value column');
    
    // Update existing records to set start_value = current_value
    const updateResult = await client.query(`
      UPDATE goals 
      SET start_value = current_value 
      WHERE start_value IS NULL
    `);
    console.log(`✅ Updated ${updateResult.rowCount} existing records`);
    
    console.log('🎉 Migration completed successfully!');
  } catch (error) {
    console.error('❌ Migration failed:', error);
    throw error;
  } finally {
    client.release();
    process.exit(0);
  }
}

runMigration().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
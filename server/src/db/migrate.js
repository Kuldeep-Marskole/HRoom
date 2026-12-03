const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

// Load environment variables from server/.env
dotenv.config({ path: path.join(__dirname, '../../.env') });

async function runMigration() {
  console.log('----------------------------------------------------');
  console.log(' StayNight - Database Migration Script');
  console.log('----------------------------------------------------');

  const dbConfig = {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    port: Number(process.env.DB_PORT) || 3306,
    multipleStatements: true
  };

  const dbName = process.env.DB_NAME || 'staynight_db';

  let connection;
  try {
    console.log(`[1/3] Connecting to MySQL at ${dbConfig.host}:${dbConfig.port} as user '${dbConfig.user}'...`);
    connection = await mysql.createConnection(dbConfig);
    console.log('      Connected successfully!');

    console.log(`[2/3] Reading schema from src/db/schema.sql and applying to '${dbName}'...`);
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');

    // Execute schema statements (creates database, tables, foreign keys, indexes)
    await connection.query(schemaSql);
    console.log('      Schema SQL executed successfully!');

    // Select the database to inspect tables
    await connection.query(`USE \`${dbName}\`;`);

    // Ensure optional columns (state, pincode, landmark, amenities) exist on pre-existing rooms tables
    const roomColumns = [
      { name: 'state', ddl: 'VARCHAR(100) DEFAULT NULL AFTER city' },
      { name: 'pincode', ddl: 'VARCHAR(20) DEFAULT NULL AFTER state' },
      { name: 'landmark', ddl: 'VARCHAR(100) DEFAULT NULL AFTER pincode' },
      { name: 'amenities', ddl: 'JSON DEFAULT NULL AFTER gender_allowed' }
    ];
    for (const col of roomColumns) {
      const [cols] = await connection.query(
        `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'rooms' AND COLUMN_NAME = ?`,
        [dbName, col.name]
      );
      if (cols.length === 0) {
        await connection.query(`ALTER TABLE rooms ADD COLUMN ${col.name} ${col.ddl};`);
        console.log(`      Added missing column 'rooms.${col.name}'.`);
      }
    }

    console.log('[3/3] Verifying created tables...');
    const [tables] = await connection.query('SHOW TABLES;');
    const tableKey = `Tables_in_${dbName}`;
    const tableNames = tables.map((row) => row[tableKey] || Object.values(row)[0]);

    console.log(`      Found ${tableNames.length} tables in '${dbName}':`);
    tableNames.forEach((t) => console.log(`        ✔ ${t}`));

    const expectedTables = ['users', 'rooms', 'room_images', 'places', 'bookings', 'refresh_tokens'];
    const missing = expectedTables.filter((t) => !tableNames.includes(t));

    if (missing.length === 0) {
      console.log('\nMigration completed successfully! All tables are ready.');
    } else {
      console.warn(`\nWarning: Missing expected tables: ${missing.join(', ')}`);
    }

    console.log('----------------------------------------------------');
  } catch (error) {
    console.error('\n Migration failed with error:');
    console.error(`  ${error.message}`);
    console.error('\nTroubleshooting tips:');
    console.error('  1. Check if MySQL server is running (e.g. systemctl start mysql or brew services start mysql).');
    console.error('  2. Verify DB_USER and DB_PASSWORD in your server/.env file.');
    console.error('  3. Ensure the user has permissions to CREATE DATABASE and CREATE TABLE.');
    process.exit(1);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

// Run if called directly from CLI
if (require.main === module) {
  runMigration();
}

module.exports = runMigration;

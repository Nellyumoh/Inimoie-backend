const { Pool } = require('pg');
require('dotenv').config();

// Use the same environment variable that psql used successfully
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }  // This matches the SSL bypass
});

// Test the connection on startup
pool.connect((err, client, release) => {
  if (err) {
    console.error('Error connecting to database:', err.message);
  } else {
    console.log('Neon connected');
    release();
  }
});

module.exports = pool;

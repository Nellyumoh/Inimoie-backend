const pool = require('../db');
async function generateAccountNumber() {
  let accountNumber, exists = true;
  while (exists) {
    accountNumber = Math.floor(1000000000 + Math.random() * 9000000000).toString();
    const res = await pool.query('SELECT id FROM users WHERE account_number = $1', [accountNumber]);
    exists = res.rows.length > 0;
  }
  return accountNumber;
}
module.exports = generateAccountNumber;

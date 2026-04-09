const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db');
const generateAccountNumber = require('../utils/generateAccountNumber');
const router = express.Router();
router.post('/register', async (req, res) => {
  const { name, email, phone, password } = req.body;
  try {
    const existing = await pool.query('SELECT id FROM users WHERE email = $1 OR phone = $2', [email, phone]);
    if (existing.rows.length) return res.status(400).json({ error: 'User already exists' });
    const accountNumber = await generateAccountNumber();
    const hashedPassword = await bcrypt.hash(password, 10);
    const balance = 1000; // welcome bonus
    const result = await pool.query(
      `INSERT INTO users (name, email, phone, password, account_number, balance)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, name, email, phone, account_number, balance, is_email_verified, is_phone_verified, is_identity_verified`,
      [name, email, phone, hashedPassword, accountNumber, balance]
    );
    const user = result.rows[0];
    const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({ token, user });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Server error' }); }
});
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const result = await pool.query(
      'SELECT id, name, email, phone, account_number, balance, password, is_email_verified, is_phone_verified, is_identity_verified FROM users WHERE email = $1',
      [email]
    );
    if (!result.rows.length) return res.status(401).json({ error: 'Invalid credentials' });
    const user = result.rows[0];
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });
    delete user.password;
    const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Server error' }); }
});
module.exports = router;

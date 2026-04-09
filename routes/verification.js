const express = require('express');
const pool = require('../db');
const auth = require('../middleware/auth');
const router = express.Router();
router.post('/send-email-otp', auth, async (req, res) => {
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const expiry = new Date(Date.now() + 10*60000);
  await pool.query('UPDATE users SET email_otp = $1, email_otp_expiry = $2 WHERE id = $3', [otp, expiry, req.userId]);
  console.log(`📧 Email OTP for user ${req.userId}: ${otp}`);
  res.json({ message: 'OTP sent (check Termux console)' });
});
router.post('/verify-email', auth, async (req, res) => {
  const { otp } = req.body;
  const result = await pool.query('SELECT email_otp, email_otp_expiry FROM users WHERE id = $1', [req.userId]);
  const user = result.rows[0];
  if (!user || user.email_otp !== otp || new Date() > user.email_otp_expiry) return res.status(400).json({ error: 'Invalid/expired OTP' });
  await pool.query('UPDATE users SET is_email_verified = true, email_otp = NULL, email_otp_expiry = NULL WHERE id = $1', [req.userId]);
  res.json({ message: 'Email verified', isEmailVerified: true });
});
router.post('/send-phone-otp', auth, async (req, res) => {
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const expiry = new Date(Date.now() + 10*60000);
  await pool.query('UPDATE users SET phone_otp = $1, phone_otp_expiry = $2 WHERE id = $3', [otp, expiry, req.userId]);
  console.log(`📱 Phone OTP for user ${req.userId}: ${otp}`);
  res.json({ message: 'OTP sent (check Termux console)' });
});
router.post('/verify-phone', auth, async (req, res) => {
  const { otp } = req.body;
  const result = await pool.query('SELECT phone_otp, phone_otp_expiry FROM users WHERE id = $1', [req.userId]);
  const user = result.rows[0];
  if (!user || user.phone_otp !== otp || new Date() > user.phone_otp_expiry) return res.status(400).json({ error: 'Invalid/expired OTP' });
  await pool.query('UPDATE users SET is_phone_verified = true, phone_otp = NULL, phone_otp_expiry = NULL WHERE id = $1', [req.userId]);
  res.json({ message: 'Phone verified', isPhoneVerified: true });
});
router.post('/verify-identity', auth, async (req, res) => {
  const { type, number } = req.body;
  if (!/^\d{11}$/.test(number)) return res.status(400).json({ error: `${type.toUpperCase()} must be 11 digits` });
  const existing = await pool.query(`SELECT id FROM users WHERE ${type} = $1 AND is_identity_verified = true`, [number]);
  if (existing.rows.length > 0 && existing.rows[0].id !== req.userId) return res.status(400).json({ error: `${type.toUpperCase()} already used` });
  await pool.query(`UPDATE users SET ${type} = $1, is_identity_verified = true, identity_method = $2 WHERE id = $3`, [number, type, req.userId]);
  res.json({ message: `${type.toUpperCase()} verified`, isIdentityVerified: true });
});
module.exports = router;

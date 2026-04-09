const express = require('express');
const pool = require('../db');
const auth = require('../middleware/auth');
const router = express.Router();
router.get('/profile', auth, async (req, res) => {
  const result = await pool.query(
    `SELECT id, name, email, phone, account_number, balance, is_email_verified, is_phone_verified, is_identity_verified, identity_method FROM users WHERE id = $1`,
    [req.userId]
  );
  if (!result.rows.length) return res.status(404).json({ error: 'User not found' });
  res.json({ user: result.rows[0] });
});
router.put('/profile', auth, async (req, res) => {
  const { name, phone } = req.body;
  let query = 'UPDATE users SET ';
  const updates = [];
  const values = [];
  if (name) { updates.push(`name = $${updates.length+1}`); values.push(name); }
  if (phone) { updates.push(`phone = $${updates.length+1}`); values.push(phone); }
  if (!updates.length) return res.json({ message: 'No changes' });
  values.push(req.userId);
  query += updates.join(', ') + ` WHERE id = $${values.length} RETURNING id, name, email, phone, account_number, balance, is_email_verified, is_phone_verified, is_identity_verified`;
  const result = await pool.query(query, values);
  res.json({ user: result.rows[0] });
});
router.get('/dashboard', auth, async (req, res) => {
  const userRes = await pool.query(
    `SELECT name, email, phone, account_number, balance, is_email_verified, is_phone_verified, is_identity_verified FROM users WHERE id = $1`,
    [req.userId]
  );
  const txRes = await pool.query(
    `SELECT t.id, t.amount, t.description, t.created_at,
            u_from.name as from_name, u_from.account_number as from_acc,
            u_to.name as to_name, u_to.account_number as to_acc
     FROM transactions t
     JOIN users u_from ON t.from_user_id = u_from.id
     JOIN users u_to ON t.to_user_id = u_to.id
     WHERE t.from_user_id = $1 OR t.to_user_id = $1
     ORDER BY t.created_at DESC LIMIT 5`,
    [req.userId]
  );
  const recentTransactions = txRes.rows.map(t => ({
    id: t.id,
    type: t.from_acc === userRes.rows[0].account_number ? 'sent' : 'received',
    amount: parseFloat(t.amount),
    counterparty: {
      name: t.from_acc === userRes.rows[0].account_number ? t.to_name : t.from_name,
      accountNumber: t.from_acc === userRes.rows[0].account_number ? t.to_acc : t.from_acc
    },
    date: t.created_at
  }));
  res.json({ user: userRes.rows[0], recentTransactions });
});
module.exports = router;

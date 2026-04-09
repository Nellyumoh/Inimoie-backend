const express = require('express');
const pool = require('../db');
const auth = require('../middleware/auth');
const router = express.Router();
router.post('/transfer', auth, async (req, res) => {
  const { recipientAccountNumber, amount, description } = req.body;
  const senderId = req.userId;
  if (!recipientAccountNumber || amount <= 0) return res.status(400).json({ error: 'Invalid details' });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const senderRes = await client.query('SELECT id, balance FROM users WHERE id = $1 FOR UPDATE', [senderId]);
    if (!senderRes.rows.length) throw new Error('Sender not found');
    const sender = senderRes.rows[0];
    if (sender.balance < amount) { await client.query('ROLLBACK'); return res.status(400).json({ error: 'Insufficient balance' }); }
    const recipientRes = await client.query('SELECT id, name, account_number FROM users WHERE account_number = $1 FOR UPDATE', [recipientAccountNumber]);
    if (!recipientRes.rows.length) { await client.query('ROLLBACK'); return res.status(404).json({ error: 'Recipient not found' }); }
    const recipient = recipientRes.rows[0];
    if (recipient.id === sender.id) { await client.query('ROLLBACK'); return res.status(400).json({ error: 'Cannot transfer to self' }); }
    await client.query('UPDATE users SET balance = balance - $1 WHERE id = $2', [amount, sender.id]);
    await client.query('UPDATE users SET balance = balance + $1 WHERE id = $2', [amount, recipient.id]);
    const txRes = await client.query(
      `INSERT INTO transactions (from_user_id, to_user_id, amount, description) VALUES ($1,$2,$3,$4) RETURNING id, created_at`,
      [sender.id, recipient.id, amount, description || 'Transfer']
    );
    await client.query('COMMIT');
    res.json({ message: 'Transfer successful', transaction: { id: txRes.rows[0].id, amount, recipientAccountNumber: recipient.account_number, recipientName: recipient.name, description: description || 'Transfer', date: txRes.rows[0].created_at }, newBalance: sender.balance - amount });
  } catch (err) { await client.query('ROLLBACK'); console.error(err); res.status(500).json({ error: 'Transfer failed' }); } finally { client.release(); }
});
router.get('/history', auth, async (req, res) => {
  const result = await pool.query(
    `SELECT t.id, t.amount, t.description, t.created_at,
            u_from.name as from_name, u_from.account_number as from_acc,
            u_to.name as to_name, u_to.account_number as to_acc
     FROM transactions t
     JOIN users u_from ON t.from_user_id = u_from.id
     JOIN users u_to ON t.to_user_id = u_to.id
     WHERE t.from_user_id = $1 OR t.to_user_id = $1
     ORDER BY t.created_at DESC LIMIT 50`,
    [req.userId]
  );
  const transactions = result.rows.map(t => ({
    id: t.id,
    type: t.from_acc === req.userId ? 'debit' : 'credit',
    amount: parseFloat(t.amount),
    counterparty: { name: t.from_acc === req.userId ? t.to_name : t.from_name, accountNumber: t.from_acc === req.userId ? t.to_acc : t.from_acc },
    description: t.description,
    date: t.created_at
  }));
  res.json({ transactions });
});
module.exports = router;

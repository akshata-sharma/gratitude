require('dotenv').config();
const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT || 3306,
  waitForConnections: true,
  connectionLimit: 10,
});

// POST /api — insert a gratitude entry
app.post('/api', async (req, res) => {
  try {
    const { recipient, message, gif_url, image_url, fingerprint } = req.body;
    if (!recipient || !message) {
      return res.json({ success: false, error: 'Recipient and message are required.' });
    }
    await pool.execute(
      'INSERT INTO gratitude_entries (recipient, message, gif_url, image_url, fingerprint) VALUES (?, ?, ?, ?, ?)',
      [recipient, message, gif_url || null, image_url || null, fingerprint || null]
    );
    res.json({ success: true });
  } catch (err) {
    console.error('POST /api error:', err);
    res.json({ success: false, error: 'Database error.' });
  }
});

// GET /api — wall or leaderboard
app.get('/api', async (req, res) => {
  const { type, period } = req.query;

  try {
    if (type === 'wall') {
      const [rows] = await pool.execute(
        'SELECT recipient, message, gif_url FROM gratitude_entries WHERE approved = 1 ORDER BY created_at DESC LIMIT 30'
      );
      return res.json({ success: true, wall: rows });
    }

    if (type === 'leaderboard') {
      let dateFilter = '';
      if (period === 'month') dateFilter = 'AND created_at >= DATE_SUB(NOW(), INTERVAL 1 MONTH)';
      else if (period === 'week') dateFilter = 'AND created_at >= DATE_SUB(NOW(), INTERVAL 1 WEEK)';

      const [rows] = await pool.execute(
        `SELECT recipient AS name, COUNT(*) AS count
         FROM gratitude_entries
         WHERE approved = 1 ${dateFilter}
         GROUP BY recipient
         ORDER BY count DESC`
      );

      // Fetch 2 recent messages per recipient
      for (const row of rows) {
        const [msgs] = await pool.execute(
          `SELECT message FROM gratitude_entries
           WHERE recipient = ? AND approved = 1 ${dateFilter}
           ORDER BY created_at DESC LIMIT 2`,
          [row.name]
        );
        row.recents = msgs.map(m => m.message);
      }

      return res.json({ success: true, leaderboard: rows });
    }

    res.json({ success: false, error: 'Invalid type parameter.' });
  } catch (err) {
    console.error('GET /api error:', err);
    res.json({ success: false, error: 'Database error.' });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Gratitude server running on http://localhost:${PORT}`));

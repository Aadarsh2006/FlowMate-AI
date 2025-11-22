// index.js - simple file-backed backend (no lowdb)
const express = require('express');
const cors = require('cors');
const fs = require('fs').promises;
const path = require('path');
const { nanoid } = require('nanoid');

const app = express();
app.use(cors());
app.use(express.json());

const DB_FILE = path.join(__dirname, 'db.json');

// Helper: ensure DB file exists
async function ensureDB() {
  try {
    await fs.access(DB_FILE);
    // file exists
  } catch (e) {
    // create with default structure
    const initial = { sessions: [] };
    await fs.writeFile(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
  }
}

// Helper: read DB
async function readDB() {
  await ensureDB();
  const raw = await fs.readFile(DB_FILE, 'utf8');
  try {
    return JSON.parse(raw);
  } catch (e) {
    // if JSON corrupt, reset
    const initial = { sessions: [] };
    await fs.writeFile(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
}

// Helper: write DB
async function writeDB(data) {
  await fs.writeFile(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
}

app.post('/api/upload', async (req, res) => {
  try {
    const body = req.body || {};
    const db = await readDB();
    const record = {
      id: nanoid(),
      createdAt: Date.now(),
      ...body
    };
    db.sessions.push(record);
    await writeDB(db);
    res.json({ ok: true, id: record.id });
  } catch (err) {
    console.error('upload error', err);
    res.status(500).json({ ok: false, error: 'server error' });
  }
});

app.get('/api/sessions', async (req, res) => {
  try {
    const db = await readDB();
    res.json(db.sessions);
  } catch (err) {
    console.error(err);
    res.status(500).json({ sessions: [] });
  }
});

app.get('/api/summary', async (req, res) => {
  try {
    const db = await readDB();
    const sessions = db.sessions || [];
    const totalFocusMs = sessions.reduce((s, x) => s + (x.durationMs || 0), 0);
    const byDay = {};
    for (const s of sessions) {
      const d = new Date(s.start || s.createdAt);
      const key = d.toISOString().slice(0, 10);
      byDay[key] = (byDay[key] || 0) + (s.durationMs || 0);
    }
    res.json({ totalSessions: sessions.length, totalFocusMs, byDay, sessions });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: 'server error' });
  }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`FlowMate backend listening on :${PORT}`));

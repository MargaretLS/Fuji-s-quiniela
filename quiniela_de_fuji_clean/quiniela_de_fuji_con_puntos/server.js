const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PIN = process.env.ADMIN_PIN || 'fuji2026';
const DB_PATH = path.join(__dirname, 'data', 'db.json');

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function ensureDb() {
  if (!fs.existsSync(path.dirname(DB_PATH))) fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify({
      settings: { title: 'Quiniela de Fuji', teamA: 'Paraguay', teamB: 'Francia', open: true, resultsPublished: false },
      bets: [],
      results: null
    }, null, 2));
  }
}

function readDb() {
  ensureDb();
  return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
}

function writeDb(db) {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}

function requireAdmin(req, res, next) {
  const pin = req.headers['x-admin-pin'] || req.body?.pin || req.query?.pin;
  if (pin !== ADMIN_PIN) return res.status(401).json({ error: 'PIN incorrecto' });
  next();
}

function publicSettings(db) {
  return {
    title: db.settings.title,
    teamA: db.settings.teamA,
    teamB: db.settings.teamB,
    open: db.settings.open,
    resultsPublished: db.settings.resultsPublished,
    hasResults: !!db.results
  };
}

function scoreBet(bet, results) {
  let points = 0;
  const detail = {};

  detail.firstGoal = bet.firstGoal === results.firstGoal ? 3 : 0;
  detail.score = Number(bet.scoreA) === Number(results.scoreA) && Number(bet.scoreB) === Number(results.scoreB) ? 5 : 0;
  detail.classifies = bet.classifies === results.classifies ? 3 : 0;
  detail.extraTime = bet.extraTime === results.extraTime ? 2 : 0;
  detail.penalties = bet.penalties === results.penalties ? 2 : 0;
  detail.mbappeGoals = Number(bet.mbappeGoals) === Number(results.mbappeGoals) ? 3 : 0;
  detail.fujiExactScore = bet.fujiExactScore === results.fujiExactScore ? 2 : 0;

  points = Object.values(detail).reduce((a, b) => a + b, 0);
  return { points, detail };
}

app.get('/api/settings', (req, res) => {
  const db = readDb();
  res.json(publicSettings(db));
});

app.post('/api/bets', (req, res) => {
  const db = readDb();
  if (!db.settings.open) return res.status(403).json({ error: 'La quiniela ya está cerrada.' });

  const bet = req.body;
  const required = ['name', 'firstGoal', 'scoreA', 'scoreB', 'classifies', 'extraTime', 'penalties', 'mbappeGoals', 'fujiExactScore'];
  for (const field of required) {
    if (bet[field] === undefined || bet[field] === null || String(bet[field]).trim() === '') {
      return res.status(400).json({ error: 'Falta responder una pregunta.' });
    }
  }

  const cleanBet = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
    name: String(bet.name).trim().slice(0, 80),
    firstGoal: bet.firstGoal,
    scoreA: Number(bet.scoreA),
    scoreB: Number(bet.scoreB),
    classifies: bet.classifies,
    extraTime: bet.extraTime,
    penalties: bet.penalties,
    mbappeGoals: Number(bet.mbappeGoals),
    fujiExactScore: bet.fujiExactScore,
    createdAt: new Date().toISOString()
  };

  db.bets.push(cleanBet);
  writeDb(db);
  res.json({ ok: true });
});

app.get('/api/ranking', (req, res) => {
  const db = readDb();
  if (!db.settings.resultsPublished || !db.results) {
    return res.json({ published: false, ranking: [] });
  }
  const ranking = db.bets.map(bet => {
    const scored = scoreBet(bet, db.results);
    return { name: bet.name, points: scored.points, detail: scored.detail };
  }).sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));

  res.json({ published: true, ranking, results: db.results, settings: publicSettings(db) });
});

app.get('/api/admin', requireAdmin, (req, res) => {
  const db = readDb();
  const ranking = db.results ? db.bets.map(bet => {
    const scored = scoreBet(bet, db.results);
    return { ...bet, points: scored.points, detail: scored.detail };
  }).sort((a, b) => b.points - a.points || a.name.localeCompare(b.name)) : [];

  res.json({ ...db, ranking });
});

app.post('/api/admin/settings', requireAdmin, (req, res) => {
  const db = readDb();
  db.settings.title = 'Quiniela de Fuji';
  if (req.body.teamA) db.settings.teamA = String(req.body.teamA).trim();
  if (req.body.teamB) db.settings.teamB = String(req.body.teamB).trim();
  if (typeof req.body.open === 'boolean') db.settings.open = req.body.open;
  if (typeof req.body.resultsPublished === 'boolean') db.settings.resultsPublished = req.body.resultsPublished;
  writeDb(db);
  res.json({ ok: true, settings: db.settings });
});

app.post('/api/admin/results', requireAdmin, (req, res) => {
  const db = readDb();
  const r = req.body;
  const required = ['firstGoal', 'scoreA', 'scoreB', 'classifies', 'extraTime', 'penalties', 'mbappeGoals', 'fujiExactScore'];
  for (const field of required) {
    if (r[field] === undefined || r[field] === null || String(r[field]).trim() === '') {
      return res.status(400).json({ error: 'Falta capturar un resultado.' });
    }
  }
  db.results = {
    firstGoal: r.firstGoal,
    scoreA: Number(r.scoreA),
    scoreB: Number(r.scoreB),
    classifies: r.classifies,
    extraTime: r.extraTime,
    penalties: r.penalties,
    mbappeGoals: Number(r.mbappeGoals),
    fujiExactScore: r.fujiExactScore,
    savedAt: new Date().toISOString()
  };
  writeDb(db);
  res.json({ ok: true, results: db.results });
});

app.post('/api/admin/publish', requireAdmin, (req, res) => {
  const db = readDb();
  if (!db.results) return res.status(400).json({ error: 'Primero captura los resultados.' });
  db.settings.resultsPublished = Boolean(req.body.published);
  writeDb(db);
  res.json({ ok: true, resultsPublished: db.settings.resultsPublished });
});

app.delete('/api/admin/bets/:id', requireAdmin, (req, res) => {
  const db = readDb();
  db.bets = db.bets.filter(b => b.id !== req.params.id);
  writeDb(db);
  res.json({ ok: true });
});

app.post('/api/admin/reset', requireAdmin, (req, res) => {
  const db = readDb();
  db.bets = [];
  db.results = null;
  db.settings.open = true;
  db.settings.resultsPublished = false;
  writeDb(db);
  res.json({ ok: true });
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => console.log(`Quiniela de Fuji corriendo en puerto ${PORT}`));

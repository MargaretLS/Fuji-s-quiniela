const express = require('express');
const path = require('path');
const admin = require('firebase-admin');

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PIN = process.env.ADMIN_PIN || 'fuji2026';

app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

function initFirebase() {
  if (admin.apps.length) return;

  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) {
    throw new Error(
      'Falta FIREBASE_SERVICE_ACCOUNT_JSON. Configura esta variable en Render con el JSON completo de la cuenta de servicio de Firebase.'
    );
  }

  let serviceAccount;
  try {
    serviceAccount = JSON.parse(raw);
  } catch (err) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON no contiene JSON válido.');
  }

  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
}

initFirebase();
const db = admin.firestore();
const settingsRef = db.collection('quinielaFuji').doc('settings');
const resultsRef = db.collection('quinielaFuji').doc('results');
const betsRef = db.collection('quinielaFujiBets');

const DEFAULT_SETTINGS = {
  title: 'Quiniela de Fuji',
  teamA: 'Paraguay',
  teamB: 'Francia',
  open: true,
  resultsPublished: false
};

async function getSettings() {
  const snap = await settingsRef.get();
  if (!snap.exists) {
    await settingsRef.set(DEFAULT_SETTINGS);
    return { ...DEFAULT_SETTINGS };
  }
  return { ...DEFAULT_SETTINGS, ...snap.data(), title: 'Quiniela de Fuji' };
}

async function getResults() {
  const snap = await resultsRef.get();
  return snap.exists ? snap.data() : null;
}

async function getBets() {
  const snap = await betsRef.orderBy('createdAt', 'asc').get();
  return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

function requireAdmin(req, res, next) {
  const pin = req.headers['x-admin-pin'] || req.body?.pin || req.query?.pin;
  if (pin !== ADMIN_PIN) return res.status(401).json({ error: 'PIN incorrecto' });
  next();
}

function publicSettings(settings, results) {
  return {
    title: 'Quiniela de Fuji',
    teamA: settings.teamA,
    teamB: settings.teamB,
    open: settings.open,
    resultsPublished: settings.resultsPublished,
    hasResults: !!results
  };
}

function scoreBet(bet, results) {
  const detail = {
    firstGoal: bet.firstGoal === results.firstGoal ? 3 : 0,
    score: Number(bet.scoreA) === Number(results.scoreA) && Number(bet.scoreB) === Number(results.scoreB) ? 5 : 0,
    classifies: bet.classifies === results.classifies ? 3 : 0,
    extraTime: bet.extraTime === results.extraTime ? 2 : 0,
    penalties: bet.penalties === results.penalties ? 2 : 0,
    mbappeGoals: Number(bet.mbappeGoals) === Number(results.mbappeGoals) ? 3 : 0,
    fujiExactScore: bet.fujiExactScore === results.fujiExactScore ? 2 : 0
  };
  const points = Object.values(detail).reduce((sum, value) => sum + value, 0);
  return { points, detail };
}

function tiebreakMetrics(bet, results) {
  const minutePrediction = Number(bet.tiebreakFirstGoalMinute);
  const cornersPrediction = Number(bet.tiebreakCorners);
  const minuteActual = Number(results.tiebreakFirstGoalMinute);
  const cornersActual = Number(results.tiebreakCorners);

  return {
    tiebreakFirstGoalDiff: Number.isFinite(minutePrediction) && Number.isFinite(minuteActual)
      ? Math.abs(minutePrediction - minuteActual)
      : Number.POSITIVE_INFINITY,
    tiebreakCornersDiff: Number.isFinite(cornersPrediction) && Number.isFinite(cornersActual)
      ? Math.abs(cornersPrediction - cornersActual)
      : Number.POSITIVE_INFINITY
  };
}

function rankBets(bets, results) {
  return bets.map(bet => {
    const scored = scoreBet(bet, results);
    const tiebreak = tiebreakMetrics(bet, results);
    return { ...bet, points: scored.points, detail: scored.detail, ...tiebreak };
  }).sort((a, b) =>
    b.points - a.points
    || a.tiebreakFirstGoalDiff - b.tiebreakFirstGoalDiff
    || a.tiebreakCornersDiff - b.tiebreakCornersDiff
    || a.name.localeCompare(b.name, 'es')
  );
}

function validateBet(bet) {
  const required = ['name', 'firstGoal', 'scoreA', 'scoreB', 'classifies', 'extraTime', 'penalties', 'mbappeGoals', 'fujiExactScore', 'tiebreakFirstGoalMinute', 'tiebreakCorners'];
  return required.every(field => bet[field] !== undefined && bet[field] !== null && String(bet[field]).trim() !== '');
}

app.get('/api/health', async (req, res) => {
  await settingsRef.get();
  res.json({ ok: true, storage: 'firestore' });
});

app.get('/api/settings', async (req, res, next) => {
  try {
    const [settings, results] = await Promise.all([getSettings(), getResults()]);
    res.json(publicSettings(settings, results));
  } catch (err) { next(err); }
});

app.post('/api/bets', async (req, res, next) => {
  try {
    const settings = await getSettings();
    if (!settings.open) return res.status(403).json({ error: 'La quiniela ya está cerrada.' });
    if (!validateBet(req.body)) return res.status(400).json({ error: 'Falta responder una pregunta.' });

    const bet = req.body;
    const cleanBet = {
      name: String(bet.name).trim().slice(0, 80),
      firstGoal: bet.firstGoal,
      scoreA: Number(bet.scoreA),
      scoreB: Number(bet.scoreB),
      classifies: bet.classifies,
      extraTime: bet.extraTime,
      penalties: bet.penalties,
      mbappeGoals: Number(bet.mbappeGoals),
      fujiExactScore: bet.fujiExactScore,
      tiebreakFirstGoalMinute: Number(bet.tiebreakFirstGoalMinute),
      tiebreakCorners: Number(bet.tiebreakCorners),
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    };

    const ref = await betsRef.add(cleanBet);
    res.json({ ok: true, id: ref.id });
  } catch (err) { next(err); }
});

app.get('/api/ranking', async (req, res, next) => {
  try {
    const [settings, results] = await Promise.all([getSettings(), getResults()]);
    if (!settings.resultsPublished || !results) return res.json({ published: false, ranking: [] });

    const bets = await getBets();
    const ranking = rankBets(bets, results).map(r => ({
      name: r.name,
      points: r.points,
      detail: r.detail,
      tiebreakFirstGoalDiff: r.tiebreakFirstGoalDiff,
      tiebreakCornersDiff: r.tiebreakCornersDiff
    }));

    res.json({ published: true, ranking, results, settings: publicSettings(settings, results) });
  } catch (err) { next(err); }
});

app.get('/api/admin', requireAdmin, async (req, res, next) => {
  try {
    const [settings, results, bets] = await Promise.all([getSettings(), getResults(), getBets()]);
    const ranking = results ? rankBets(bets, results) : [];

    res.json({ settings, results, bets, ranking });
  } catch (err) { next(err); }
});

app.post('/api/admin/settings', requireAdmin, async (req, res, next) => {
  try {
    const current = await getSettings();
    const updated = {
      title: 'Quiniela de Fuji',
      teamA: req.body.teamA ? String(req.body.teamA).trim() : current.teamA,
      teamB: req.body.teamB ? String(req.body.teamB).trim() : current.teamB,
      open: typeof req.body.open === 'boolean' ? req.body.open : current.open,
      resultsPublished: typeof req.body.resultsPublished === 'boolean' ? req.body.resultsPublished : current.resultsPublished,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    };
    await settingsRef.set(updated, { merge: true });
    res.json({ ok: true, settings: { ...current, ...updated } });
  } catch (err) { next(err); }
});

app.post('/api/admin/results', requireAdmin, async (req, res, next) => {
  try {
    const r = req.body;
    const required = ['firstGoal', 'scoreA', 'scoreB', 'classifies', 'extraTime', 'penalties', 'mbappeGoals', 'fujiExactScore', 'tiebreakFirstGoalMinute', 'tiebreakCorners'];
    for (const field of required) {
      if (r[field] === undefined || r[field] === null || String(r[field]).trim() === '') {
        return res.status(400).json({ error: 'Falta capturar un resultado.' });
      }
    }

    const results = {
      firstGoal: r.firstGoal,
      scoreA: Number(r.scoreA),
      scoreB: Number(r.scoreB),
      classifies: r.classifies,
      extraTime: r.extraTime,
      penalties: r.penalties,
      mbappeGoals: Number(r.mbappeGoals),
      fujiExactScore: r.fujiExactScore,
      tiebreakFirstGoalMinute: Number(r.tiebreakFirstGoalMinute),
      tiebreakCorners: Number(r.tiebreakCorners),
      savedAt: admin.firestore.FieldValue.serverTimestamp()
    };

    await resultsRef.set(results);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

app.post('/api/admin/publish', requireAdmin, async (req, res, next) => {
  try {
    if (req.body.published) {
      const results = await getResults();
      if (!results) return res.status(400).json({ error: 'Primero captura los resultados.' });
    }
    await settingsRef.set({ resultsPublished: Boolean(req.body.published) }, { merge: true });
    res.json({ ok: true, resultsPublished: Boolean(req.body.published) });
  } catch (err) { next(err); }
});

app.delete('/api/admin/bets/:id', requireAdmin, async (req, res, next) => {
  try {
    await betsRef.doc(req.params.id).delete();
    res.json({ ok: true });
  } catch (err) { next(err); }
});

app.get('/api/admin/export.csv', requireAdmin, async (req, res, next) => {
  try {
    const bets = await getBets();
    const escape = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['Nombre', 'Primer gol', 'Marcador A', 'Marcador B', 'Clasifica', 'Tiempo extra', 'Penales', 'Goles Mbappé', 'Fuji acierta', 'Desempate minuto primer gol', 'Desempate corners totales'].map(escape).join(','),
      ...bets.map(b => [b.name, b.firstGoal, b.scoreA, b.scoreB, b.classifies, b.extraTime, b.penalties, b.mbappeGoals, b.fujiExactScore, b.tiebreakFirstGoalMinute, b.tiebreakCorners].map(escape).join(','))
    ];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="quiniela_fuji_apuestas.csv"');
    res.send('\ufeff' + rows.join('\n'));
  } catch (err) { next(err); }
});

app.post('/api/admin/reset', requireAdmin, async (req, res, next) => {
  try {
    const snap = await betsRef.get();
    const chunks = [];
    let batch = db.batch();
    let count = 0;
    for (const doc of snap.docs) {
      batch.delete(doc.ref);
      count++;
      if (count === 450) {
        chunks.push(batch.commit());
        batch = db.batch();
        count = 0;
      }
    }
    if (count > 0) chunks.push(batch.commit());
    await Promise.all(chunks);
    await resultsRef.delete().catch(() => {});
    await settingsRef.set({ open: true, resultsPublished: false }, { merge: true });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Error del servidor. Revisa los logs de Render.', detail: process.env.NODE_ENV === 'production' ? undefined : err.message });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Quiniela de Fuji con Firestore corriendo en puerto ${PORT}`);
});

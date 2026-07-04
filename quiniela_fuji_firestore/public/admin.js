const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
let pin = '';
let db = null;

function api(path, options = {}) {
  return fetch(path, {
    ...options,
    headers: { 'Content-Type': 'application/json', 'x-admin-pin': pin, ...(options.headers || {}) }
  });
}

function labelTeam(value) {
  if (!db) return value;
  if (value === 'A') return db.settings.teamA;
  if (value === 'B') return db.settings.teamB;
  if (value === 'none') return 'No hay gol';
  return value || 'Sin respuesta';
}
function yesNo(v) { return v === 'yes' ? 'Sí' : v === 'no' ? 'No' : 'Sin respuesta'; }

async function loadAdmin() {
  const res = await api('/api/admin');
  if (!res.ok) throw new Error('PIN incorrecto');
  db = await res.json();
  renderAdmin();
}

function setRadio(form, name, value) {
  if (!value) return;
  const input = form.querySelector(`input[name="${name}"][value="${value}"]`);
  if (input) input.checked = true;
}

function renderAdmin() {
  $('#loginCard').classList.add('hidden');
  $('#adminPanel').classList.remove('hidden');
  $$('.teamA').forEach(el => el.textContent = db.settings.teamA);
  $$('.teamB').forEach(el => el.textContent = db.settings.teamB);

  const sf = $('#settingsForm');
  sf.teamA.value = db.settings.teamA;
  sf.teamB.value = db.settings.teamB;
  sf.open.checked = db.settings.open;
  sf.resultsPublished.checked = db.settings.resultsPublished;

  $('#statusBox').innerHTML = `${db.bets.length} apuesta(s) registrada(s). ${db.results ? 'Resultados capturados.' : 'Aún no hay resultados capturados.'} ${db.settings.resultsPublished ? 'Ranking publicado para invitados.' : 'Ranking no publicado para invitados.'}`;

  const rf = $('#resultsForm');
  rf.reset();
  if (db.results) {
    setRadio(rf, 'firstGoal', db.results.firstGoal);
    rf.scoreA.value = db.results.scoreA;
    rf.scoreB.value = db.results.scoreB;
    setRadio(rf, 'classifies', db.results.classifies);
    setRadio(rf, 'extraTime', db.results.extraTime);
    setRadio(rf, 'penalties', db.results.penalties);
    rf.mbappeGoals.value = db.results.mbappeGoals;
    setRadio(rf, 'fujiExactScore', db.results.fujiExactScore);
    rf.tiebreakFirstGoalMinute.value = db.results.tiebreakFirstGoalMinute ?? '';
    rf.tiebreakCorners.value = db.results.tiebreakCorners ?? '';
  }

  renderRankingAdmin();
  renderBets();
}

function detailLabel(key) {
  const labels = {
    firstGoal: 'Primer gol',
    score: 'Marcador exacto',
    classifies: 'Clasifica',
    extraTime: 'Tiempo extra',
    penalties: 'Penales',
    mbappeGoals: 'Goles de Mbappé',
    fujiExactScore: 'Fuji acierta marcador'
  };
  return labels[key] || key;
}

function sameWinnerKey(a, b) {
  return a.points === b.points
    && a.tiebreakFirstGoalDiff === b.tiebreakFirstGoalDiff
    && a.tiebreakCornersDiff === b.tiebreakCornersDiff;
}

function formatDiff(v) {
  return Number.isFinite(v) ? v : 'Sin respuesta';
}

function renderRankingAdmin() {
  const box = $('#rankingAdmin');
  const winner = $('#winnerBox');
  if (!db.bets.length) {
    winner.innerHTML = '';
    box.innerHTML = '<p>No hay apuestas registradas todavía.</p>';
    return;
  }
  if (!db.results) {
    winner.innerHTML = '<p class="message">Primero captura los resultados reales para calcular puntos.</p>';
    box.innerHTML = `
      <table class="table">
        <thead><tr><th>Lugar</th><th>Nombre</th><th>Puntos</th></tr></thead>
        <tbody>${db.bets.map((b, i) => `<tr><td>${i + 1}</td><td>${b.name}</td><td>Pendiente</td></tr>`).join('')}</tbody>
      </table>`;
    return;
  }
  if (!db.ranking.length) {
    winner.innerHTML = '';
    box.innerHTML = '<p>No se pudo calcular el ranking.</p>';
    return;
  }
  const winners = db.ranking.filter(r => sameWinnerKey(r, db.ranking[0]));
  winner.innerHTML = `
    <div class="winner-box">
      <h3>${winners.length === 1 ? 'Ganador' : 'Ganadores empatados'}</h3>
      <p><strong>${winners.map(w => w.name).join(', ')}</strong> — ${db.ranking[0].points} puntos</p>
    </div>`;
  box.innerHTML = `
    <table class="table">
      <thead><tr><th>Lugar</th><th>Nombre</th><th>Puntos</th><th>Desempate 1</th><th>Desempate 2</th><th>Detalle</th></tr></thead>
      <tbody>${db.ranking.map((r, i) => `
        <tr>
          <td>${i + 1}</td>
          <td>${r.name}</td>
          <td><strong>${r.points}</strong></td>
          <td>${formatDiff(r.tiebreakFirstGoalDiff)} min de diferencia</td>
          <td>${formatDiff(r.tiebreakCornersDiff)} de diferencia</td>
          <td>${Object.entries(r.detail).map(([k, v]) => `${detailLabel(k)}: ${v}`).join('<br>')}</td>
        </tr>`).join('')}</tbody>
    </table>`;
}

function renderBets() {
  $('#count').textContent = `${db.bets.length} apuesta(s) registrada(s).`;
  $('#bets').innerHTML = db.bets.length ? db.bets.map(b => `
    <div class="bet-card">
      <h3>${b.name}</h3>
      <p class="small">${new Date(b.createdAt).toLocaleString('es-MX')}</p>
      <p><strong>1.</strong> Primer gol: ${labelTeam(b.firstGoal)}</p>
      <p><strong>2.</strong> Marcador tiempo regular: ${db.settings.teamA} ${b.scoreA} - ${b.scoreB} ${db.settings.teamB}</p>
      <p><strong>3.</strong> Clasifica: ${labelTeam(b.classifies)}</p>
      <p><strong>4.</strong> Tiempo extra: ${yesNo(b.extraTime)}</p>
      <p><strong>5.</strong> Penales: ${yesNo(b.penalties)}</p>
      <p><strong>6.</strong> Goles de Mbappé: ${b.mbappeGoals}</p>
      <p><strong>7.</strong> Fuji acertará marcador: ${yesNo(b.fujiExactScore)}</p>
      <div class="tiebreak-inline">
        <p><strong>Desempate 1.</strong> Minuto del primer gol: ${b.tiebreakFirstGoalMinute ?? 'Sin respuesta'}</p>
        <p><strong>Desempate 2.</strong> Tiros de esquina totales: ${b.tiebreakCorners ?? 'Sin respuesta'}</p>
      </div>
      <button class="danger" onclick="deleteBet('${b.id}')">Borrar apuesta</button>
    </div>
  `).join('') : '<p>No hay apuestas registradas.</p>';
}


const togglePinButton = $('#togglePin');
if (togglePinButton) {
  togglePinButton.addEventListener('click', () => {
    const pinInput = $('#pin');
    const showing = pinInput.type === 'text';
    pinInput.type = showing ? 'password' : 'text';
    togglePinButton.textContent = showing ? '👁' : '🙈';
    togglePinButton.setAttribute('aria-label', showing ? 'Mostrar PIN' : 'Ocultar PIN');
    togglePinButton.setAttribute('title', showing ? 'Mostrar PIN' : 'Ocultar PIN');
    pinInput.focus();
    pinInput.setSelectionRange(pinInput.value.length, pinInput.value.length);
  });
}

$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  pin = $('#pin').value.trim();
  try { await loadAdmin(); }
  catch (err) { $('#loginMsg').textContent = 'PIN incorrecto o error de conexión.'; }
});

$('#settingsForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  await api('/api/admin/settings', {
    method: 'POST',
    body: JSON.stringify({
      teamA: f.teamA.value,
      teamB: f.teamB.value,
      open: f.open.checked,
      resultsPublished: f.resultsPublished.checked
    })
  });
  await loadAdmin();
  alert('Configuración guardada.');
});

$('#resultsForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target).entries());
  const res = await api('/api/admin/results', { method: 'POST', body: JSON.stringify(data) });
  const out = await res.json();
  if (!res.ok) { alert(out.error || 'No se pudieron guardar resultados.'); return; }
  await api('/api/admin/settings', { method: 'POST', body: JSON.stringify({ open: false, resultsPublished: true }) });
  await loadAdmin();
  alert('Resultados guardados, ranking calculado y publicado.');
});

async function deleteBet(id) {
  if (!confirm('¿Borrar esta apuesta?')) return;
  await api(`/api/admin/bets/${id}`, { method: 'DELETE' });
  await loadAdmin();
}
window.deleteBet = deleteBet;

$('#resetBtn').addEventListener('click', async () => {
  if (!confirm('Esto borra todas las apuestas y resultados. ¿Continuar?')) return;
  await api('/api/admin/reset', { method: 'POST', body: JSON.stringify({}) });
  await loadAdmin();
});


const exportBtn = document.querySelector('#exportBtn');
if (exportBtn) {
  exportBtn.addEventListener('click', async () => {
    try {
      const res = await fetch('/api/admin/export.csv', { headers: { 'x-admin-pin': pin } });
      if (!res.ok) throw new Error('No se pudo exportar');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'quiniela_fuji_apuestas.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert(err.message);
    }
  });
}

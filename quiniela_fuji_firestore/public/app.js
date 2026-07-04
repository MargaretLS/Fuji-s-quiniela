const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
let settings = null;

function labelTeam(value) {
  if (value === 'A') return settings.teamA;
  if (value === 'B') return settings.teamB;
  if (value === 'none') return 'No hay gol';
  return value;
}
function yesNo(v) { return v === 'yes' ? 'Sí' : 'No'; }

async function load() {
  settings = await fetch('/api/settings').then(r => r.json());
  document.title = settings.title;
  $('#teamAName').textContent = settings.teamA;
  $('#teamBName').textContent = settings.teamB;
  $$('.teamA').forEach(el => el.textContent = settings.teamA);
  $$('.teamB').forEach(el => el.textContent = settings.teamB);

  if (!settings.open) {
    $('#formCard').classList.add('hidden');
    $('#closedBox').classList.remove('hidden');
  }

  const rankingRes = await fetch('/api/ranking').then(r => r.json());
  if (rankingRes.published) renderRanking(rankingRes.ranking, rankingRes.settings);
}

function sameWinnerKey(a, b) {
  return a.points === b.points
    && a.tiebreakFirstGoalDiff === b.tiebreakFirstGoalDiff
    && a.tiebreakCornersDiff === b.tiebreakCornersDiff;
}

function renderRanking(ranking) {
  $('#rankingCard').classList.remove('hidden');
  if (!ranking.length) {
    $('#winnerBox').innerHTML = '';
    $('#ranking').innerHTML = '<p>No hay apuestas registradas.</p>';
    return;
  }
  const winners = ranking.filter(r => sameWinnerKey(r, ranking[0]));
  $('#winnerBox').innerHTML = `
    <div class="winner-box">
      <h3>${winners.length === 1 ? 'Ganador' : 'Ganadores empatados'}</h3>
      <p><strong>${winners.map(w => w.name).join(', ')}</strong> — ${ranking[0].points} puntos</p>
    </div>`;
  $('#ranking').innerHTML = `
    <table class="table">
      <thead><tr><th>Lugar</th><th>Nombre</th><th>Puntos</th></tr></thead>
      <tbody>${ranking.map((r, i) => `<tr><td>${i+1}</td><td>${r.name}</td><td><strong>${r.points}</strong></td></tr>`).join('')}</tbody>
    </table>`;
}

$('#betForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target).entries());
  const res = await fetch('/api/bets', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
  });
  const out = await res.json();
  if (!res.ok) {
    $('#message').textContent = out.error || 'No se pudo guardar.';
    return;
  }
  e.target.reset();
  $('#message').textContent = 'Tu quiniela quedó guardada. Las respuestas no se mostrarán hasta que se publiquen los resultados.';
});

load();

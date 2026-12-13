// HUD rendering: top stat bar, quest tracker, and the tension meter updater.
// state: {coins,score,day,clock,weather,spotName,catchesToday,rankTitle,baitName,baitStock,rodName}
export function renderHud(el, state) {
  const w = state.weather || {};
  el.innerHTML =
    '<span class="brand">🔔 TIDEBELL</span>' +
    chip('Coins', '🪙 ' + fmt(state.coins)) +
    chip('Score', '⭐ ' + fmt(state.score)) +
    chip('Day ' + state.day, '🕐 ' + esc(state.clock || '')) +
    chip('Weather', esc((w.glyph || '') + ' ' + (w.name || ''))) +
    chip('Spot', '📍 ' + esc(state.spotName || '')) +
    chip('Caught', '🐟 ' + (state.catchesToday || 0)) +
    chip('Bait', esc(state.baitName || 'Bread') + (state.baitStock != null ? ' ×' + state.baitStock : '')) +
    chip('Rank', '🏅 ' + esc(state.rankTitle || ''));
}
function chip(lbl, val) {
  return '<span class="chip"><span class="lbl">' + esc(lbl) + '</span><b>' + val + '</b></span>';
}
export function fmt(n) { return Math.round(Number(n) || 0).toLocaleString('en-US'); }
function trimNum(n) { return Number.isInteger(n) ? String(n) : n.toFixed(1); }
export function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
// el is the #meters container; builds rows once, then updates widths/labels.
// Tension is normalized to the equipped rod's line limit (m.lineLimit):
// 100% = snap point. The track runs to 115% so the red snap tick and any
// overshoot stay visible; ticks also mark the strain/danger boundaries.
export function setMeters(el, m) {
  if (!el.dataset.built) {
    el.dataset.built = '1';
    el.innerHTML =
      row('tension', 'Line tension') + row('distance', 'Fish distance') +
      row('stamina', 'Fish stamina') + row('power', 'Cast power');
    const tt = el.querySelector('#row-tension .mtrack');
    tt.insertAdjacentHTML('beforeend',
      '<div class="mtick tick-strain" title="strain"></div>' +
      '<div class="mtick tick-danger" title="danger"></div>' +
      '<div class="mtick tick-snap" title="snap point"></div>');
    const pt = el.querySelector('#row-power .mtrack');
    pt.insertAdjacentHTML('beforeend',
      '<div class="sweet-band" title="sweet spot"></div>');
  }
  const show = (id, on) => { el.querySelector('#row-' + id).style.display = on ? 'flex' : 'none'; };
  show('tension', m.tension != null); show('distance', m.distance != null);
  show('stamina', m.stamina != null); show('power', m.power != null);
  if (m.tension != null) {
    const line = m.lineLimit > 0 ? m.lineLimit : 1;
    const scale = line * 1.15;
    el.querySelector('#tension-fill').style.width =
      Math.min(100, m.tension / scale * 100) + '%';
    el.querySelector('.tick-strain').style.left = (0.55 / scale * 100) + '%';
    el.querySelector('.tick-danger').style.left = (0.85 / scale * 100) + '%';
    el.querySelector('.tick-snap').style.left = (line / scale * 100) + '%';
    const v = el.querySelector('#tension-val');
    v.innerHTML = Math.round(m.tension / line * 100) + '% <span class="zone-tag zone-' + m.zone + '">' +
      String(m.zone || '').toUpperCase() + '</span>';
  }
  if (m.distance != null) {
    el.querySelector('#distance-fill').style.width = Math.min(100, m.distance / 45 * 100) + '%';
    el.querySelector('#distance-val').textContent = m.distance.toFixed(1) + ' m';
  }
  if (m.stamina != null) {
    el.querySelector('#stamina-fill').style.width = Math.max(0, Math.min(100, m.stamina)) + '%';
    el.querySelector('#stamina-val').textContent = Math.round(m.stamina) + '%';
  }
  if (m.power != null) {
    el.querySelector('#power-fill').style.width = Math.min(100, m.power * 100) + '%';
    el.querySelector('#power-val').textContent = Math.round(m.power * 100) + '%';
  }
  el.style.display = (m.tension != null || m.power != null) ? 'block' : 'none';
}
function row(id, label) {
  return '<div class="meter-row" id="row-' + id + '"><span class="mlbl">' + label + '</span>' +
    '<div class="mtrack"><div class="mfill" id="' + id + '-fill" style="width:0%"></div></div>' +
    '<span class="mval" id="' + id + '-val"></span></div>';
}
// list: [{title,have,need,reward,done}]
export function renderQuests(el, list) {
  if (!list || !list.length) { el.innerHTML = ''; return; }
  let html = '<div class="qhead">📜 TODAY\'S CONTRACTS</div>';
  for (const q of list) {
    const pct = q.need ? Math.min(100, q.have / q.need * 100) : 100;
    html += '<div class="quest' + (q.done ? ' done' : '') + '">' +
      (q.done ? '✅ ' : '') + esc(q.title) +
      '<div class="qbar"><div class="qfill" style="width:' + pct + '%"></div></div>' +
      '<div class="qmeta"><span>' + trimNum(Math.min(q.have, q.need)) + ' / ' + trimNum(q.need) +
      '</span><span>🪙 ' + q.reward + '</span></div></div>';
  }
  el.innerHTML = html;
}

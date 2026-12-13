// TIDEBELL HARBOR orchestration: title, cast/hook/fight loop, panels, day cycle, shots.
import { ALL_SPECIES, SPECIES_BY_ID } from './data/species.js';
import { SPOTS, SPOT_BY_ID } from './data/spots.js';
import { RODS, ROD_BY_ID } from './data/rods.js';
import { BAITS, BAIT_BY_ID } from './data/baits.js';
import { CONTRACTS } from './data/contracts.js';
import { UPGRADES, UPGRADE_BY_ID } from './data/upgrades.js';
import { WEATHERS, WEATHER_BY_ID } from './data/weather.js';
import { rankFor } from './data/ranks.js';
import { makeRng } from './systems/rng.js';
import { pickSpecies, rollWeight, biteDelay } from './systems/bite.js';
import { castQuality, landingDepth } from './systems/cast.js';
import { createFight, stepFight, tensionZone } from './systems/fight.js';
import { sellPrice, catchScore, contractProgress } from './systems/economy.js';
import { phaseForHour, rollWeather, formatClock } from './systems/day.js';
import { defaultSave, loadSave, storeSave } from './systems/save.js';
import { runSelfTests } from './systems/selftest.js';
import { drawScene } from './ui/scene.js';
import { drawFish } from './ui/fishart.js';
import { renderHud, renderQuests, setMeters, esc, fmt } from './ui/hud.js';
import { shopPanel, logPanel, contractsPanel, spotsPanel } from './ui/panels.js';
import { sfx, setMuted, isMuted } from './ui/audio.js';
import { toast, feedLog } from './ui/toasts.js';

const $ = id => document.getElementById(id);
const canvas = $('scene'), ctx = canvas.getContext('2d');
const W = 1280, H = 720;
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const shotMode = !!shot;
const BREAD = { id: 'bread', name: 'Plain Bread', tags: ['bread'], attract: 0.55, cost: 0, glyph: '🍞' };
const DAY_END = 22;            // day runs 06:30 -> 22:00 so night fishing is reachable
const BELL_CYCLE = 14;         // bell buoys toll every ~14 seconds
const TOLL_WINDOW = 1.2;       // hooking inside this window = PERFECT TOLL

let save, rng = makeRng('tidebell-' + Date.now());
let mode = 'title';            // title | play | catch | summary | howto
let sub = 'idle';              // idle | aiming | flying | waiting | bite | fight
let panelName = null, paused = false, freeMode = false;
let spotId, baitId, weather, hour = 6.5;
let dayLog = [], dayScore = 0, dayCoins = 0, dayBest = 0, catchesToday = 0;
let activeContracts = [];
let cast = { state: 'idle', bobberX: null, bobberY: null, power: 0 };
let powerDir = 1, aim01 = 0.5, quality = 0.5, qualityLabel = '', depthM = 0;
let flyT = 0, flyFrom = null, flyTo = null;
let pending = null;            // {species, weightKg, bait}
let biteTimer = 0, biteTotal = 1, hookTimer = 0;
let fight = null, reeling = false, reelTickT = 0, warnT = 0;
let lastCatch = null, caughtFish = null, fishShadow = null;
let particles = [], tGlobal = 0, hudT = 0, firstRender = true;
let lastBellCycle = 0, shotBell = null;   // shotBell forces the toll state for screenshots

// The harbor bell tolls on a fixed visible cycle. tollAge counts from the toll.
function bellState() {
  if (shotBell) return shotBell;
  const age = tGlobal % BELL_CYCLE;
  return {
    tolling: age < TOLL_WINDOW,
    tollAge: age < 1.6 ? age : null,
    nextIn: BELL_CYCLE - age,
    cycle01: age / BELL_CYCLE,
  };
}

function persist() { if (!shotMode) storeSave(save); }
function spot() { return SPOT_BY_ID[spotId] || SPOTS[0]; }
function rod() { return ROD_BY_ID[save.rodId] || RODS[0]; }
function bait() { return BAIT_BY_ID[baitId] || BAITS[0]; }
function phase() { return phaseForHour(hour); }
function rankTitle() { const r = rankFor(save.score); return (r && r.title) || String(r || 'Keeper'); }
function upgradeVal(effect) {
  // Highest owned tier wins (e.g. Tollkeeper's Lamp over Harbor Lamp).
  let best = 0;
  for (const u of UPGRADES) {
    if (u.effect !== effect || !save.upgrades.includes(u.id)) continue;
    const v = u.value > 1 ? u.value / 100 : u.value;
    if (v > best) best = v;
  }
  return best;
}
function ensureSave(s) {
  const d = defaultSave();
  const out = Object.assign({}, d, s || {});
  out.records = Object.assign({}, d.records, (s && s.records) || {});
  out.log = (s && s.log) || {};
  out.baitStock = (s && s.baitStock) || {};
  for (const k of ['ownedRods', 'unlockedSpots', 'upgrades', 'contractsDone'])
    if (!Array.isArray(out[k])) out[k] = d[k] || [];
  if (!out.ownedRods.length) out.ownedRods = [RODS[0].id];
  if (!out.unlockedSpots.length) out.unlockedSpots = [SPOTS[0].id];
  if (!ROD_BY_ID[out.rodId]) out.rodId = RODS[0].id;
  if (!out.contractDay || typeof out.contractDay !== 'object' ||
      !Array.isArray(out.contractDay.paidIds))
    out.contractDay = { day: out.day, paidIds: [] };
  return out;
}
const RARITY_RANK = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };
function contractEligible(c) {
  // Only offer contracts completable in water the player has unlocked:
  // spot-bound contracts need that spot, species contracts need a spot with
  // that species' habitat, rarity contracts need that rarity to exist there.
  if (c.spot && !save.unlockedSpots.includes(c.spot)) return false;
  const habitats = new Set(SPOTS.filter(s => save.unlockedSpots.includes(s.id))
    .map(s => s.habitat));
  if (c.kind === 'species') {
    const sp = SPECIES_BY_ID[c.target];
    if (sp && !habitats.has(sp.habitat)) return false;
  }
  if (c.kind === 'rarity') {
    const need = RARITY_RANK[c.target] || 0;
    const reachable = ALL_SPECIES.some(s => habitats.has(s.habitat) &&
      (RARITY_RANK[s.rarity] || 0) >= need);
    if (!reachable) return false;
  }
  return true;
}
function pickContracts() {
  const r = makeRng('contracts-day-' + save.day);
  const eligible = CONTRACTS.filter(contractEligible);
  // Prefer contracts never completed before; repeats only when the pool runs dry.
  const fresh = r.shuffle(eligible.filter(c => !save.contractsDone.includes(c.id)));
  const repeats = r.shuffle(eligible.filter(c => save.contractsDone.includes(c.id)));
  // Paid state persists per day: restarting the day cannot re-farm a contract.
  if (save.contractDay.day !== save.day)
    save.contractDay = { day: save.day, paidIds: [] };
  activeContracts = [...fresh, ...repeats].slice(0, 3)
    .map(contract => ({ contract, paid: save.contractDay.paidIds.includes(contract.id) }));
}
function contractStates() {
  return activeContracts.map(a => {
    const p = contractProgress(a.contract, dayLog);
    return { ...a, have: p.have, need: p.need, done: p.done || a.paid };
  });
}
function checkContracts() {
  if (freeMode) return;   // Free Fishing never pays contracts
  for (const a of activeContracts) {
    if (a.paid) continue;
    const p = contractProgress(a.contract, dayLog);
    if (p.done) {
      a.paid = true;
      if (!save.contractDay.paidIds.includes(a.contract.id))
        save.contractDay.paidIds.push(a.contract.id);
      save.coins += a.contract.reward; dayCoins += a.contract.reward;
      if (!save.contractsDone.includes(a.contract.id)) save.contractsDone.push(a.contract.id);
      toast($('toasts'), '📜 Contract done: ' + a.contract.title + '  +🪙' + a.contract.reward, 'gold');
      feedLog($('feed'), '🔔 The harbor bell rings — contract paid +' + a.contract.reward + ' coins.');
      sfx.bell(); sfx.coin();
      persist();
    }
  }
}

// ---------- overlays ----------
function showTitle() {
  mode = 'title'; sub = 'idle'; cast.state = 'idle'; fight = null; caughtFish = null;
  closePanel();
  const legendaries = ALL_SPECIES.filter(s => s.rarity === 'legendary').length;
  $('overlay').innerHTML =
    '<div class="sheet"><div class="title-name">TIDEBELL</div>' +
    '<div class="title-sub">🔔 H A R B O R 🔔</div>' +
    '<div class="title-blurb">Keeper of the bell-buoy harbor: cast from the pier, read the water, ' +
    'fight ' + ALL_SPECIES.length + ' species (incl. ' + legendaries + ' legendaries) across ' +
    SPOTS.length + ' spots, fill the harbor log, and ring in the day\'s contracts.<br>' +
    'The buoys toll every 14 seconds — hook on the toll for a <b>PERFECT TOLL</b> bonus!</div>' +
    '<div class="menu">' +
    '<button class="primary" id="btn-day">🌅 Start Day ' + save.day + '</button>' +
    '<button id="btn-free">🎣 Free Fishing</button>' +
    '<button id="btn-log">📖 Harbor Log</button>' +
    '<button id="btn-how">❓ How to Play</button></div>' +
    '<div class="title-foot">⭐ Score ' + fmt(save.score) + ' · 🪙 ' + fmt(save.coins) +
    ' · 🏅 ' + esc(rankTitle()) + '<br>Hold <b>SPACE</b> to charge a cast · release to throw · ' +
    'press on the <b>!</b> · hold to reel, ease off in the red.</div></div>';
  $('btn-day').onclick = () => { sfx.click(); startDay(false); };
  $('btn-free').onclick = () => { sfx.click(); startDay(true); };
  $('btn-log').onclick = () => { sfx.click(); openPanel('log'); };
  $('btn-how').onclick = () => { sfx.click(); showHowto(); };
  updateActionbar();
}
function showHowto() {
  mode = 'howto';
  $('overlay').innerHTML =
    '<div class="howto"><h2>How to Play</h2>' +
    '<p>🎯 <b>Cast:</b> hold <kbd>SPACE</kbd> (or press-and-hold the CAST button / mouse) to charge power ' +
    'while the aim marker sweeps; release in the <b>gold sweet-spot band</b> to throw true. ' +
    'Better casts land deeper, where rarer fish wait.</p>' +
    '<p>🐟 <b>Hook:</b> watch the fish shadow circle your bobber. When <b>!</b> flashes, press fast! ' +
    'Pressing early scares the fish away.</p>' +
    '<p>🔔 <b>Perfect Toll:</b> the bell buoys toll every 14 seconds (watch the 🔔 indicator and the ' +
    'ring wave). Hook the fish during the 1.2-second toll and the catch earns a big score bonus.</p>' +
    '<p>🎣 <b>Fight:</b> hold to reel, release to ease. Runs and dives spike line tension — ' +
    'the meter is scaled to your rod: 100% is the red snap tick. Tire the fish out and land it.</p>' +
    '<p>📜 <b>Day:</b> each cast takes ~35 minutes; the day ends at 22:00, so dusk and night ' +
    'fishing pay off. Three contracts pay coins the moment you finish them (not in Free Fishing). ' +
    'Sell catches or keep them for a score bonus.</p>' +
    '<p>🛒 <b>Panels:</b> <kbd>1</kbd> shop · <kbd>2</kbd> log · <kbd>3</kbd> contracts · <kbd>4</kbd> spots ' +
    '(between casts) · <kbd>M</kbd> mute · <kbd>Esc</kbd> pause/close.</p>' +
    '<p>🌦️ Weather and time of day change what bites. Match your bait to the water, ' +
    'and check the log to see what is still out there…</p>' +
    '<div class="menu" style="margin-top:14px"><button id="btn-back">← Back</button></div></div>';
  $('btn-back').onclick = () => { sfx.click(); showTitle(); };
}
function startDay(free) {
  freeMode = free; mode = 'play'; sub = 'idle';
  hour = 6.5; dayLog = []; dayScore = 0; dayCoins = 0; dayBest = 0; catchesToday = 0;
  weather = rollWeather(rng, weather && weather.id);
  pickContracts();
  $('overlay').innerHTML = '';
  cast = { state: 'idle', bobberX: null, bobberY: null, power: 0 };
  feedLog($('feed'), '🌅 Day ' + save.day + ' at ' + spot().name + ' — ' + weather.glyph + ' ' + weather.name + '.');
  feedLog($('feed'), free
    ? '🎣 Free fishing — contracts are not paid here.'
    : '🔔 Hook on the bell toll for a PERFECT TOLL bonus!');
  toast($('toasts'), (free ? '🎣 Free fishing' : '🌅 Day ' + save.day) + ' · ' + weather.glyph + ' ' + weather.name);
  sfx.bell();
  updateActionbar(); refreshHud();
}
function showSummary() {
  mode = 'summary'; sub = 'idle'; cast.state = 'idle';
  const done = contractStates().filter(c => c.done).length;
  $('overlay').innerHTML =
    '<div class="summary"><h2>🔔 Day ' + save.day + ' Complete</h2><table>' +
    row('Fish landed', catchesToday) + row('Day score', '⭐ ' + fmt(dayScore)) +
    row('Coins earned', '🪙 ' + fmt(dayCoins)) +
    row('Best catch', dayBest ? dayBest.toFixed(1) + ' kg' : '—') +
    row('Contracts finished', done + ' / ' + activeContracts.length) +
    row('Lifetime score', '⭐ ' + fmt(save.score)) +
    row('Rank', '🏅 ' + esc(rankTitle())) + '</table>' +
    '<div class="menu"><button class="primary" id="btn-next">🌅 Start Day ' + (save.day + 1) + '</button>' +
    '<button id="btn-title2">Title</button></div></div>';
  save.records.bestDayScore = Math.max(save.records.bestDayScore || 0, dayScore);
  save.day += 1; persist();
  $('btn-next').onclick = () => { sfx.click(); startDay(false); };
  $('btn-title2').onclick = () => { sfx.click(); showTitle(); };
  sfx.bell();
  function row(k, v) { return '<tr><td>' + k + '</td><td>' + v + '</td></tr>'; }
}
function showCatchCard() {
  mode = 'catch';
  const c = lastCatch, s = c.species;
  $('overlay').innerHTML =
    '<div class="catch-card rarity-' + s.rarity + '">' +
    (c.isNew ? '<span class="new-tag">★ NEW SPECIES ★</span><br>' : '') +
    (c.tollBonus ? '<span class="toll-banner">🔔 PERFECT TOLL +' + fmt(c.tollBonus) + ' ⭐</span>' : '') +
    '<canvas class="catch-art" id="catch-art" width="300" height="140"></canvas>' +
    '<div class="rar-tag rar-' + s.rarity + '">' + s.rarity + ' · ' + esc(s.habitat) + '</div>' +
    '<h2>' + esc(s.name) + '</h2><p class="desc">' + esc(s.desc) + '</p>' +
    '<div class="catch-nums">' +
    '<div><b>' + c.weightKg.toFixed(1) + ' kg</b><span>Weight</span></div>' +
    '<div><b>🪙 ' + fmt(c.value) + '</b><span>Value</span></div>' +
    '<div><b>⭐ +' + fmt(c.scorePts) + '</b><span>Score</span></div>' +
    '<div><b>' + esc(c.qualityLabel) + '</b><span>Cast</span></div></div>' +
    '<div class="catch-btns"><button class="btn-sell" id="btn-sell">Sell · 🪙 ' + fmt(c.value) + '</button>' +
    '<button class="btn-keep" id="btn-keep">Keep for log · ⭐ +' + fmt(Math.round(c.scorePts * 0.5)) + ' bonus</button></div></div>';
  const art = $('catch-art');
  if (art) drawFish(art.getContext('2d'), s, 150, 72, 1.55, false, 1);
  $('btn-sell').onclick = () => resolveCatch(true);
  $('btn-keep').onclick = () => resolveCatch(false);
}
function resolveCatch(sell) {
  const c = lastCatch;
  if (sell) {
    save.coins += c.value; dayCoins += c.value;
    save.records.totalEarned += c.value;
    toast($('toasts'), '🪙 Sold for ' + c.value + ' coins', 'gold'); sfx.coin();
  } else {
    const bonus = Math.round(c.scorePts * 0.5);
    save.score += bonus; dayScore += bonus;
    toast($('toasts'), '📖 Kept for the log · ⭐ +' + bonus, 'good'); sfx.click();
  }
  caughtFish = null; lastCatch = null;
  $('overlay').innerHTML = '';
  persist(); refreshHud();
  if (!freeMode && hour >= DAY_END) showSummary();
  else { mode = 'play'; sub = 'idle'; cast.state = 'idle'; updateActionbar(); }
}

// ---------- panels ----------
const panelCb = {
  close: () => closePanel(),
  buyRod(id) {
    const r = ROD_BY_ID[id];
    if (save.coins < r.cost || save.ownedRods.includes(id)) return;
    save.coins -= r.cost; save.ownedRods.push(id); save.rodId = id;
    toast($('toasts'), '🎣 ' + r.name + ' equipped!', 'good'); sfx.coin();
    persist(); reopenPanel(); refreshHud();
  },
  equipRod(id) { save.rodId = id; sfx.click(); persist(); reopenPanel(); refreshHud(); },
  buyBait(id) {
    const b = BAIT_BY_ID[id];
    if (save.coins < b.cost) return;
    save.coins -= b.cost; save.baitStock[id] = (save.baitStock[id] || 0) + 5;
    baitId = id;
    toast($('toasts'), '🪱 +5 ' + b.name + ' (stock ' + save.baitStock[id] + ')', 'good'); sfx.coin();
    persist(); reopenPanel(); refreshHud();
  },
  selectBait(id) { baitId = id; sfx.click(); reopenPanel(); refreshHud(); },
  buyUpgrade(id) {
    const u = UPGRADE_BY_ID[id];
    if (save.coins < u.cost || save.upgrades.includes(id)) return;
    save.coins -= u.cost; save.upgrades.push(id);
    toast($('toasts'), '⚓ ' + u.name + ' installed!', 'good'); sfx.bell();
    persist(); reopenPanel(); refreshHud();
  },
  gotoSpot(id) {
    const sp = SPOT_BY_ID[id];
    if (!save.unlockedSpots.includes(id)) {
      const cost = Math.round(sp.unlockCost * (1 - Math.min(0.4, upgradeVal('boat'))));
      if (save.coins < cost) { toast($('toasts'), 'Not enough coins for ' + sp.name, 'bad'); return; }
      save.coins -= cost; save.unlockedSpots.push(id);
      toast($('toasts'), '🗺️ Unlocked ' + sp.name + '!', 'gold'); sfx.bell();
    }
    spotId = id;
    feedLog($('feed'), '📍 Moved to ' + sp.name + ' (' + sp.habitat + ' water).');
    persist(); closePanel(); refreshHud();
    if (mode === 'title') { mode = 'play'; $('overlay').innerHTML = ''; updateActionbar(); }
  },
};
function panelState() {
  return { save, spotId, baitId, activeContracts: contractStates() };
}
function openPanel(name) {
  if (mode === 'play' && sub !== 'idle') { toast($('toasts'), 'Finish this cast first!', 'bad'); return; }
  panelName = name;
  const builders = { shop: shopPanel, log: logPanel, contracts: contractsPanel, spots: spotsPanel };
  const panel = $('panel');
  panel.innerHTML = '';
  panel.appendChild(builders[name](panelState(), panelCb));
  panel.classList.remove('hidden');
  sfx.click();
}
function reopenPanel() { if (panelName) { const n = panelName; panelName = null; openPanel(n); } }
function closePanel() { panelName = null; $('panel').classList.add('hidden'); }

// ---------- action bar ----------
function updateActionbar() {
  const bar = $('actionbar');
  if (shotMode) { bar.innerHTML = ''; return; }
  bar.innerHTML =
    '<button data-p="shop">🛒 Shop</button><button data-p="log">📖 Log</button>' +
    '<button data-p="contracts">📜 Contracts</button><button data-p="spots">🗺️ Spots</button>' +
    '<button id="act-pause" title="Pause (Esc)">⏸</button>' +
    '<button id="act-mute" title="Mute (M)">' + (isMuted() ? '🔇' : '🔊') + '</button>' +
    '<button class="act-main" id="act-main">' +
    (mode === 'play' ? '🎣 HOLD: CAST / REEL' : '🎣') + '</button>';
  bar.querySelectorAll('[data-p]').forEach(b => { b.onclick = () => openPanel(b.dataset.p); });
  $('act-pause').onclick = () => { if (mode === 'play') togglePause(); };
  $('act-mute').onclick = () => toggleMute();
  const main = $('act-main');
  main.addEventListener('pointerdown', e => { e.preventDefault(); press(); });
  main.addEventListener('pointerup', e => { e.preventDefault(); release(); });
  main.addEventListener('pointerleave', () => release());
}

// ---------- fishing flow ----------
function press() {
  if (panelName || paused || mode !== 'play') return;
  if (sub === 'idle') {
    sub = 'aiming'; cast.state = 'aiming'; cast.power = 0; powerDir = 1;
  } else if (sub === 'waiting') {
    sub = 'idle'; cast.state = 'idle'; fishShadow = null; pending = null;
    toast($('toasts'), '💨 Too soon — you scared it off!', 'bad'); sfx.splash();
    feedLog($('feed'), 'The shadow darted away…');
  } else if (sub === 'bite') {
    hookFish();
  } else if (sub === 'fight') {
    reeling = true;
  }
}
function release() {
  if (mode !== 'play') return;
  if (sub === 'aiming') launchCast();
  if (sub === 'fight') reeling = false;
}
function launchCast() {
  const q = castQuality(cast.power, aim01);
  quality = Math.min(1, q.quality + upgradeVal('boots') * 0.5);
  qualityLabel = q.label;
  depthM = landingDepth(rng, spot(), quality);
  const useBait = (save.baitStock[baitId] || 0) > 0 ? bait() : BREAD;
  if (useBait !== BREAD) save.baitStock[baitId] -= 1;
  const ph = phase();
  const species = pickSpecies(rng, {
    spot: spot(), bait: useBait, timePhase: ph, weather,
    // Lamplight only draws fish at dusk and night.
    lampBonus: (ph === 'dusk' || ph === 'night') ? upgradeVal('lamp') : 0,
    qualityBonus: quality,
  }) || ALL_SPECIES[0];
  pending = { species, weightKg: rollWeight(rng, species), bait: useBait };
  biteTotal = Math.max(1.8, Math.min(9, biteDelay(rng, {
    bait: useBait, weather, castQuality: quality,
  })));
  biteTimer = biteTotal;
  flyFrom = { x: 0.44, y: 0.38 };
  flyTo = { x: 0.47 + cast.power * 0.4 + quality * 0.05, y: 0.735 - quality * 0.045 };
  flyT = 0; sub = 'flying'; cast.state = 'flying';
  hour += 35 / 60;
  if (freeMode && hour >= 24) hour -= 24;
  sfx.cast();
  feedLog($('feed'), '🎣 ' + qualityLabel + ' cast · ' + depthM.toFixed(1) + ' m deep · ' + useBait.name + '.');
  persist(); refreshHud();
}
function hookFish() {
  sub = 'fight'; cast.state = 'fight'; fishShadow = null;
  const perfectToll = bellState().tolling;
  if (pending) pending.perfectToll = perfectToll;
  fight = createFight({ species: pending.species, weightKg: pending.weightKg, rod: rod(), rng });
  reeling = false;
  if (perfectToll) {
    toast($('toasts'), '🔔 PERFECT TOLL! Hooked on the bell — land it for the bonus!', 'gold');
    feedLog($('feed'), '🔔 Hooked on the toll! A PERFECT TOLL bonus rides on this fish.');
    sfx.perfectToll();
    spawnSplash(cast.bobberX || 0.65, cast.bobberY || 0.72, 30, true);
  } else {
    toast($('toasts'), '🐟 Hooked! Hold to reel — ease off when the line screams!', 'good');
    sfx.splash();
    spawnSplash(cast.bobberX || 0.65, cast.bobberY || 0.72, 26);
  }
}
function endFight(kind) {
  const s = fight.species, kg = fight.weightKg;
  const perfectToll = !!(pending && pending.perfectToll);
  fight = null; reeling = false; pending = null;
  if (kind === 'caught') {
    const value = sellPrice(s, kg, upgradeVal('cooler'));
    const basePts = Math.round(catchScore(s, kg, quality) * (1 + upgradeVal('charm')));
    const tollBonus = perfectToll ? Math.max(25, Math.round(basePts * 0.5)) : 0;
    const scorePts = basePts + tollBonus;
    const isNew = !save.log[s.id];
    save.score += scorePts; dayScore += scorePts;
    catchesToday += 1; dayBest = Math.max(dayBest, kg);
    const rec = save.log[s.id] || { count: 0, bestKg: 0 };
    rec.count += 1; rec.bestKg = Math.max(rec.bestKg, kg);
    save.log[s.id] = rec;
    save.records.totalCaught += 1;
    save.records.bestCatchKg = Math.max(save.records.bestCatchKg || 0, kg);
    dayLog.push({ speciesId: s.id, rarity: s.rarity, weightKg: kg, value, spotId });
    lastCatch = { species: s, weightKg: kg, value, scorePts, tollBonus, isNew, qualityLabel };
    caughtFish = s;
    cast.state = 'idle';
    feedLog($('feed'), '🐟 Landed a ' + s.name + ' — ' + kg.toFixed(1) + ' kg! ⭐+' + scorePts +
      (tollBonus ? ' (🔔 PERFECT TOLL +' + tollBonus + ')' : ''));
    sfx.catchJingle(s.rarity); spawnSplash(0.36, 0.58, 30, true);
    checkContracts(); persist(); refreshHud();
    showCatchCard();
    return;
  }
  cast.state = 'idle'; sub = 'idle';
  if (kind === 'snapped') {
    toast($('toasts'), '💥 The line snapped! The ' + s.name + ' is gone…', 'bad'); sfx.snap();
    feedLog($('feed'), '💥 Line snapped under the strain.');
  } else {
    toast($('toasts'), '🌊 The ' + s.name + ' shook free and escaped…', 'bad'); sfx.splash();
    feedLog($('feed'), perfectToll
      ? '🌊 It slipped the hook — the PERFECT TOLL bonus sinks with it…'
      : '🌊 It slipped the hook at the last moment.');
  }
  refreshHud();
  if (!freeMode && hour >= DAY_END) showSummary();
}
function spawnSplash(x, y, n, gold = false) {
  for (let i = 0; i < n; i++) {
    particles.push({
      x, y, vx: (Math.random() - 0.5) * 0.16, vy: -(0.12 + Math.random() * 0.3),
      life: 0.7 + Math.random() * 0.6, size: 2 + Math.random() * 3.4,
      kind: gold ? 'gold' : 'water',
    });
  }
}

// ---------- per-frame update ----------
function update(dt) {
  aim01 = 0.5 + 0.5 * Math.sin(tGlobal * 2.3);
  for (const p of particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 0.55 * dt; p.life -= dt * 1.25;
  }
  particles = particles.filter(p => p.life > 0 && p.y < 1.02);
  // bell toll sound at each cycle boundary (visual ring runs regardless)
  const cycle = Math.floor(tGlobal / BELL_CYCLE);
  if (cycle !== lastBellCycle) {
    lastBellCycle = cycle;
    if (!shotMode && !paused) sfx.toll();
  }
  if (mode === 'title') {
    const sx = 0.62 + Math.sin(tGlobal * 0.35) * 0.14;
    fishShadow = { x: sx, y: 0.74 + Math.sin(tGlobal * 0.8) * 0.02, species: null };
    if (Math.random() < dt * 0.7) spawnSplash(0.45 + Math.random() * 0.45, 0.68 + Math.random() * 0.2, 3, true);
    return;
  }
  if (mode !== 'play' || panelName || paused || shotMode) return;
  if (sub === 'aiming') {
    cast.power += powerDir * dt * 0.95;
    if (cast.power >= 1) { cast.power = 1; powerDir = -1; }
    if (cast.power <= 0) { cast.power = 0; powerDir = 1; }
  } else if (sub === 'flying') {
    flyT += dt / 0.78;
    const p = Math.min(1, flyT);
    cast.bobberX = flyFrom.x + (flyTo.x - flyFrom.x) * p;
    cast.bobberY = flyFrom.y + (flyTo.y - flyFrom.y) * p - Math.sin(p * Math.PI) * 0.17;
    if (p >= 1) {
      sub = 'waiting'; cast.state = 'waiting';
      cast.bobberX = flyTo.x; cast.bobberY = flyTo.y;
      sfx.plip(); spawnSplash(flyTo.x, flyTo.y, 12);
    }
  } else if (sub === 'waiting') {
    biteTimer -= dt;
    const prog = 1 - Math.max(0, biteTimer) / biteTotal;
    const ang = tGlobal * 1.7;
    const orbit = 0.085 * (1 - prog) + 0.012;
    fishShadow = {
      x: cast.bobberX + Math.cos(ang) * orbit + (1 - prog) * 0.1,
      y: cast.bobberY + 0.028 + Math.sin(ang) * orbit * 0.32,
      species: pending.species,
    };
    if (biteTimer <= 0) {
      sub = 'bite'; cast.state = 'bite';
      hookTimer = 0.95 + upgradeVal('net');
      sfx.bite(); spawnSplash(cast.bobberX, cast.bobberY, 16);
    }
  } else if (sub === 'bite') {
    hookTimer -= dt;
    if (hookTimer <= 0) {
      sub = 'idle'; cast.state = 'idle'; fishShadow = null; pending = null;
      toast($('toasts'), '💨 It took the bait and left…', 'bad');
      feedLog($('feed'), 'Too slow — the bobber settles, empty.');
      if (!freeMode && hour >= DAY_END) showSummary();
    }
  } else if (sub === 'fight' && fight) {
    // spray while the fish runs, dives, or jumps
    if (fight.fishState !== 'rest' && Math.random() < dt * 14) {
      const fx = 0.4 + Math.min(1, fight.distance / 45) * 0.48;
      spawnSplash(fx, 0.72, 4);
    }
    const events = stepFight(fight, { reeling, dt, rng, rod: rod() }) || [];
    if (reeling) {
      reelTickT -= dt;
      if (reelTickT <= 0) { sfx.reelTick(); reelTickT = 0.09; }
    }
    warnT -= dt;
    for (const ev of events) {
      if (ev.kind === 'log' && ev.text) feedLog($('feed'), ev.text);
      else if (ev.kind === 'splash') {
        const fx = 0.4 + Math.min(1, fight.distance / 45) * 0.48;
        spawnSplash(fx, 0.72, 18); sfx.splash();
      } else if (ev.kind === 'warn' && warnT <= 0) {
        toast($('toasts'), '⚠️ ' + (ev.text || 'Line at breaking point!'), 'bad'); warnT = 1.6;
      } else if (ev.kind === 'caught' || ev.kind === 'escaped' || ev.kind === 'snapped') {
        endFight(ev.kind); break;
      }
    }
    if (fight && fight.caught) endFight('caught');
    else if (fight && fight.snapped) endFight('snapped');
    else if (fight && fight.escaped) endFight('escaped');
  }
}

// ---------- rendering ----------
function refreshHud() {
  const stock = save.baitStock[baitId] || 0;
  renderHud($('hud'), {
    coins: save.coins, score: save.score, day: save.day,
    clock: formatClock(hour), weather, spotName: spot().name,
    catchesToday, rankTitle: rankTitle(),
    baitName: stock > 0 ? bait().name : BREAD.name,
    baitStock: stock > 0 ? stock : null,
  });
  if (freeMode && mode === 'play') {
    $('quests').innerHTML = '<div class="qhead">🎣 FREE FISHING</div>' +
      '<div class="quest">No contracts, no clock pressure —<br>just you and the bell buoys.</div>';
  } else {
    renderQuests($('quests'), contractStates().map(c => ({
      title: c.contract.title, have: c.have, need: c.need,
      reward: c.contract.reward, done: c.done,
    })));
  }
}
function promptText() {
  if (panelName || paused) return '';
  if (mode === 'play') {
    if (sub === 'idle')
      return 'Hold <kbd>SPACE</kbd> to charge your cast at <b>' + esc(spot().name) + '</b> · ' +
        esc(weather.glyph + ' ' + weather.name) + ' · ' + phase() + ' bite table';
    const bell = bellState();
    if (sub === 'aiming') {
      return '<span class="big">CASTING…</span><br>Power ' + Math.round(cast.power * 100) +
        '% · aim ' + Math.round(aim01 * 100) + '% · release in the <b>gold sweet-spot band</b>!';
    }
    if (sub === 'flying') return '🎣 Away it goes…';
    if (sub === 'waiting')
      return '👀 A shadow circles the bobber… wait for the <b>!</b> — don\'t press yet!' +
        '<br>🔔 Bell tolls in <b>' + bell.nextIn.toFixed(1) + 's</b> — hook on the toll for PERFECT TOLL';
    if (sub === 'bite') {
      if (bell.tolling)
        return '<span class="big">🔔 TOLL! HOOK NOW — PERFECT TOLL!</span>';
      if (bell.nextIn < hookTimer)
        return '<span class="big">! HOOK IT !</span><br>…or wait ' + bell.nextIn.toFixed(1) +
          's for the 🔔 toll bonus — risky!';
      return '<span class="big">! HOOK IT — PRESS NOW !</span>';
    }
    if (sub === 'fight' && fight) {
      const who = esc(fight.species.name) + ' · ' + fight.weightKg.toFixed(1) + ' kg';
      if (fight.fishState === 'jump')
        return '<span class="big">🐟 IT JUMPS!</span><br>Ease off — don\'t reel against the leap! · ' + who;
      if (fight.fishState === 'run')
        return '<span class="big">💨 IT RUNS!</span><br>Ease off — let it spend itself, then reel! · ' + who;
      if (fight.fishState === 'dive')
        return '<span class="big">⬇️ IT DIVES!</span><br>Short pulses only — tension spikes on a dive! · ' + who;
      const zone = tensionZone(fight.tension);
      return (zone === 'danger' ? '⚠️ <b>Line at breaking point — EASE OFF!</b><br>' : '') +
        'Hold <kbd>SPACE</kbd> to reel · release to ease · ' + who;
    }
  }
  return '';
}
function render() {
  document.body.className = 'mode-' + mode;
  const bell = bellState();
  drawScene(ctx, {
    spot: spot(), timePhase: phase(), weather, t: tGlobal,
    cast, fight, fishShadow, caughtFish, particles, bell,
    lineLimit: (fight && fight.tensionLimit) || rod().line || 1,
  }, W, H);
  // bell toll indicator (countdown bar -> gold flash during the toll window)
  const tollEl = $('toll');
  if (bell.tolling) {
    tollEl.className = 'tolling';
    tollEl.innerHTML = '🔔 TOLL! Hook now = PERFECT TOLL' +
      '<div class="toll-bar"><div class="toll-fill" style="width:100%"></div></div>';
  } else {
    tollEl.className = '';
    tollEl.innerHTML = '🔔 Bell tolls in ' + bell.nextIn.toFixed(1) + 's' +
      '<div class="toll-bar"><div class="toll-fill" style="width:' +
      Math.round(bell.cycle01 * 100) + '%"></div></div>';
  }
  $('prompt').innerHTML = promptText();
  if (mode === 'play' && sub === 'aiming') {
    setMeters($('meters'), { power: cast.power });
  } else if (mode === 'play' && sub === 'fight' && fight) {
    setMeters($('meters'), {
      tension: fight.tension, zone: tensionZone(fight.tension),
      lineLimit: fight.tensionLimit || rod().line || 1,
      distance: fight.distance,
      stamina: fight.maxStamina ? fight.stamina / fight.maxStamina * 100 : 0,
    });
  } else {
    setMeters($('meters'), {});
  }
  if (firstRender) {
    firstRender = false;
    if (shotMode) document.title = 'shot-ready';
  }
}
let lastTs = 0;
function loop(ts) {
  const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
  lastTs = ts; tGlobal += dt;
  update(dt);
  hudT -= dt;
  if (hudT <= 0) { refreshHud(); hudT = 0.25; }
  render();
  requestAnimationFrame(loop);
}

// ---------- input ----------
window.addEventListener('keydown', e => {
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) press(); }
  else if (e.key >= '1' && e.key <= '4') {
    openPanel(['shop', 'log', 'contracts', 'spots'][Number(e.key) - 1]);
  } else if (e.key === 'Escape') {
    if (panelName) closePanel();
    else if (mode === 'play') togglePause();
  } else if (e.key === 'm' || e.key === 'M') {
    toggleMute();
  }
});
window.addEventListener('keyup', e => {
  if (e.code === 'Space') { e.preventDefault(); release(); }
});
canvas.addEventListener('pointerdown', e => { e.preventDefault(); press(); });
window.addEventListener('pointerup', () => release());
function toggleMute() {
  setMuted(!isMuted());
  toast($('toasts'), isMuted() ? '🔇 Sound off' : '🔊 Sound on');
  updateActionbar();
}
function togglePause() {
  paused = !paused;
  if (paused) {
    $('overlay').innerHTML =
      '<div class="summary"><h2>⏸ Paused</h2><div class="menu">' +
      '<button class="primary" id="btn-resume">Resume</button>' +
      '<button id="btn-restart">🌅 Restart Day ' + save.day + '</button>' +
      '<button id="btn-mute">' + (isMuted() ? '🔇 Sound: Off' : '🔊 Sound: On') + '</button>' +
      '<button id="btn-quit">Back to Title</button></div>' +
      '<p class="desc" style="margin-top:10px">Restarting keeps coins, gear and ' +
      'already-paid contracts — paid contracts stay paid.</p></div>';
    $('btn-resume').onclick = () => togglePause();
    $('btn-restart').onclick = () => {
      paused = false; fight = null; pending = null; fishShadow = null;
      sfx.click(); startDay(freeMode);
    };
    $('btn-mute').onclick = () => { toggleMute(); paused = false; togglePause(); };
    $('btn-quit').onclick = () => { paused = false; showTitle(); };
  } else {
    $('overlay').innerHTML = '';
  }
}

// ---------- shot scenes (real state, in-memory only) ----------
function setupShot(name) {
  rng = makeRng('tidebell-shot');
  save = ensureSave(defaultSave());
  save.coins = 2450; save.score = 1840; save.day = 4;
  save.ownedRods = RODS.slice(0, 2).map(r => r.id);
  save.rodId = save.ownedRods[1];
  BAITS.forEach((b, i) => { save.baitStock[b.id] = [12, 8, 5, 6, 0, 4, 0, 2][i] || 0; });
  baitId = BAITS[1] ? BAITS[1].id : BAITS[0].id;
  const scenic = SPOTS.find(s => s.habitat === 'reef') || SPOTS[2] || SPOTS[0];
  save.unlockedSpots = [...new Set([SPOTS[0].id, scenic.id, ...(SPOTS[1] ? [SPOTS[1].id] : [])])];
  spotId = scenic.id;
  save.upgrades = UPGRADES.length ? [UPGRADES[0].id] : [];
  const rarities = ['common', 'uncommon', 'rare', 'epic'];
  let filled = 0;
  for (const s of ALL_SPECIES) {
    if (filled >= 15) break;
    if (rarities.includes(s.rarity) && filled % 2 === 0 || filled < 6) {
      save.log[s.id] = { count: 1 + (filled % 5), bestKg: +(s.minKg + (s.maxKg - s.minKg) * 0.55).toFixed(1) };
      filled++;
    }
  }
  save.records = { bestCatchKg: 9.4, totalCaught: 47, totalEarned: 3120, bestDayScore: 910 };
  save.contractsDone = ['c1', 'c2', 'c3', 'c4', 'c5'];
  weather = WEATHER_BY_ID.clear || WEATHERS[0];
  hour = 6.8;
  pickContracts();
  const sample = ALL_SPECIES.filter(s => save.log[s.id]).slice(0, 5);
  dayLog = sample.map((s, i) => ({
    speciesId: s.id, rarity: s.rarity,
    weightKg: +(s.minKg + 1 + i * 0.4).toFixed(1),
    value: 60 + i * 45, spotId,
  }));
  catchesToday = dayLog.length; dayScore = 640; dayCoins = 385; dayBest = 6.2;
  feedLog($('feed'), '🌅 Dawn at ' + spot().name + ' — the bell buoys are ringing.');
  feedLog($('feed'), '🐟 Landed a fine catch — ⭐+180');
  feedLog($('feed'), '📜 Contract progress updated.');

  // shot species always match the habitat of the spot on screen
  const here = ALL_SPECIES.filter(s => s.habitat === spot().habitat);
  const pickHere = rarities => {
    for (const r of rarities) {
      const found = here.find(s => s.rarity === r);
      if (found) return found;
    }
    return here[0] || ALL_SPECIES[0];
  };
  if (name === 'title') { showTitle(); }
  else if (name === 'cast') {
    mode = 'play'; sub = 'aiming';
    cast = { state: 'aiming', bobberX: null, bobberY: null, power: 0.75 };
    aim01 = 0.82;
  } else if (name === 'fight') {
    mode = 'play'; sub = 'fight';
    const species = pickHere(['epic', 'rare', 'uncommon']);
    const kg = +((species.minKg + species.maxKg) / 2).toFixed(1);
    fight = createFight({ species, weightKg: kg, rod: rod(), rng });
    fight.distance = 16.5; fight.tension = 0.78;
    fight.stamina = fight.maxStamina * 0.46;
    fight.fishState = 'jump'; fight.stateT = 0.45;
    cast = { state: 'fight', bobberX: 0.62, bobberY: 0.72, power: 0 };
    // frozen mid-toll with spray in the air: splash + toll indicator on show
    shotBell = { tolling: true, tollAge: 0.45, nextIn: BELL_CYCLE - 0.45, cycle01: 0.03 };
    spawnSplash(0.576, 0.72, 42);
    spawnSplash(0.576, 0.7, 18, true);
    feedLog($('feed'), '🔔 Hooked on the toll — PERFECT TOLL bonus riding!');
    feedLog($('feed'), '🐟 It leaps clear of the water!');
  } else if (name === 'catch') {
    mode = 'play'; sub = 'idle';
    const species = pickHere(['rare', 'uncommon', 'epic']);
    const kg = +((species.minKg + species.maxKg) * 0.62).toFixed(1);
    const basePts = catchScore(species, kg, 0.85);
    const tollBonus = Math.max(25, Math.round(basePts * 0.5));
    lastCatch = {
      species, weightKg: kg, value: sellPrice(species, kg, 0),
      scorePts: basePts + tollBonus, tollBonus, isNew: true, qualityLabel: 'Great cast',
    };
    caughtFish = species;
    showCatchCard();
  } else if (name === 'log' || name === 'shop') {
    mode = 'play'; sub = 'idle';
    openPanel(name);
  } else {
    showTitle();
  }
  updateActionbar(); refreshHud();
}

// ---------- boot ----------
function boot() {
  if (params.get('selftest')) {
    save = ensureSave(defaultSave());
    spotId = SPOTS[0].id; baitId = BAITS[0].id; weather = WEATHERS[0];
    const results = runSelfTests();
    const passed = results.filter(r => r.ok).length;
    const div = document.createElement('div');
    div.id = 'selftest';
    div.innerHTML = '<h2>🧪 TIDEBELL HARBOR self-tests: ' + passed + '/' + results.length + ' passed</h2>' +
      results.map(r => '<div>' + (r.ok ? '✅' : '❌') + ' ' + esc(r.name) +
        (r.detail ? ' — ' + esc(r.detail) : '') + '</div>').join('');
    $('app').appendChild(div);
    console.log('[selftest]', passed + '/' + results.length, results);
    document.title = 'selftest-ready';
    refreshHud();
    requestAnimationFrame(loop);
    return;
  }
  if (shotMode) {
    setupShot(shot);
  } else {
    save = ensureSave(loadSave());
    spotId = save.unlockedSpots[save.unlockedSpots.length - 1] || SPOTS[0].id;
    if (!SPOT_BY_ID[spotId]) spotId = SPOTS[0].id;
    baitId = (BAITS.find(b => (save.baitStock[b.id] || 0) > 0) || BAITS[0]).id;
    weather = rollWeather(rng, null);
    pickContracts();
    showTitle();
    refreshHud();
  }
  requestAnimationFrame(loop);
}
boot();

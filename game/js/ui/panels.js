// Overlay panels: shop, harbor log, contracts, spots — built from live state.
// state: {save, spotId, baitId, activeContracts:[{contract,have,need,done,paid}]}
// cb: {buyRod(id),buyBait(id),buyUpgrade(id),equipRod(id),selectBait(id),gotoSpot(id),close()}
import { ALL_SPECIES } from '../data/species.js';
import { SPOTS } from '../data/spots.js';
import { RODS } from '../data/rods.js';
import { BAITS } from '../data/baits.js';
import { UPGRADES } from '../data/upgrades.js';
import { esc, fmt } from './hud.js';
import { drawFish } from './fishart.js';

export const RARITY_ORDER = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
function el(tag, cls, html) {
  const d = document.createElement(tag);
  if (cls) d.className = cls;
  if (html != null) d.innerHTML = html;
  return d;
}
function shell(title, sub, cb) {
  const root = el('div');
  const x = el('button', 'close-x', '✕');
  x.onclick = () => cb && cb.close && cb.close();
  root.appendChild(x);
  root.appendChild(el('h2', '', title));
  if (sub) root.appendChild(el('div', 'sub', sub));
  return root;
}
function buyBtn(label, enabled, fn, alt) {
  const b = el('button', 'buy-btn' + (alt ? ' alt' : ''), label);
  b.disabled = !enabled;
  if (enabled) b.onclick = fn;
  return b;
}

export function shopPanel(state, cb) {
  const save = state.save;
  const root = shell('🛒 Harbor Shop',
    'Coins: <b>🪙 ' + fmt(save.coins) + '</b> — better gear, rarer fish. Bait is used one per cast.', cb);
  root.appendChild(el('h3', '', '🎣 Rods'));
  const rods = el('div', 'card-grid');
  for (const rod of RODS) {
    const owned = save.ownedRods.includes(rod.id);
    const equipped = save.rodId === rod.id;
    const card = el('div', 'card' + (equipped ? ' equipped' : owned ? ' owned' : ''));
    card.innerHTML = '<span class="glyph">' + esc(rod.glyph || '🎣') + '</span><h4>' + esc(rod.name) + '</h4>' +
      '<p>' + esc(rod.desc) + '</p><div class="stats">Reel ×' + rod.power.toFixed(2) +
      ' · Line ×' + rod.line.toFixed(2) + ' · Control ×' + rod.control.toFixed(2) + '</div>' +
      (owned ? '<span class="price">' + (equipped ? 'Equipped' : 'Owned') + '</span>'
             : '<span class="price">🪙 ' + fmt(rod.cost) + '</span>');
    card.appendChild(document.createElement('br'));
    if (!owned) card.appendChild(buyBtn('Buy rod', save.coins >= rod.cost, () => cb.buyRod(rod.id)));
    else if (!equipped) card.appendChild(buyBtn('Equip', true, () => cb.equipRod(rod.id), true));
    rods.appendChild(card);
  }
  root.appendChild(rods);

  root.appendChild(el('h3', '', '🪱 Bait (selected bait is used each cast)'));
  const baits = el('div', 'card-grid');
  for (const bait of BAITS) {
    const stock = save.baitStock[bait.id] || 0;
    const selected = state.baitId === bait.id;
    const card = el('div', 'card' + (selected ? ' equipped' : ''));
    card.innerHTML = '<span class="glyph">' + esc(bait.glyph || '🪱') + '</span><h4>' + esc(bait.name) + '</h4>' +
      '<p>' + esc(bait.desc) + '</p><div class="stats">Attract ×' + bait.attract.toFixed(2) +
      ' · ' + esc((bait.tags || []).join(', ')) + ' · Stock: <b>' + stock + '</b></div>' +
      '<span class="price">🪙 ' + fmt(bait.cost) + ' / pack of 5</span>';
    card.appendChild(document.createElement('br'));
    card.appendChild(buyBtn('Buy 5', save.coins >= bait.cost, () => cb.buyBait(bait.id)));
    if (!selected) card.appendChild(buyBtn('Select', stock > 0, () => cb.selectBait(bait.id), true));
    else card.appendChild(el('span', 'price', ' ✓ Selected'));
    baits.appendChild(card);
  }
  root.appendChild(baits);

  root.appendChild(el('h3', '', '⚓ Harbor Upgrades'));
  const ups = el('div', 'card-grid');
  for (const up of UPGRADES) {
    const owned = save.upgrades.includes(up.id);
    const card = el('div', 'card' + (owned ? ' owned' : ''));
    card.innerHTML = '<span class="glyph">' + esc(up.glyph || '⚓') + '</span><h4>' + esc(up.name) + '</h4>' +
      '<p>' + esc(up.desc) + '</p>' +
      (owned ? '<span class="price">Installed ✓</span>' : '<span class="price">🪙 ' + fmt(up.cost) + '</span>');
    if (!owned) {
      card.appendChild(document.createElement('br'));
      card.appendChild(buyBtn('Install', save.coins >= up.cost, () => cb.buyUpgrade(up.id)));
    }
    ups.appendChild(card);
  }
  root.appendChild(ups);
  return root;
}

export function logPanel(state, cb) {
  const save = state.save;
  const caught = ALL_SPECIES.filter(s => save.log[s.id] && save.log[s.id].count > 0).length;
  const root = shell('📖 Harbor Log',
    caught + ' of ' + ALL_SPECIES.length + ' species recorded · ' +
    fmt(save.records.totalCaught) + ' fish landed all-time · best ' +
    Number(save.records.bestCatchKg || 0).toFixed(1) + ' kg · lifetime earned 🪙 ' +
    fmt(save.records.totalEarned), cb);
  for (const rarity of RARITY_ORDER) {
    const list = ALL_SPECIES.filter(s => s.rarity === rarity);
    if (!list.length) continue;
    root.appendChild(el('h3', '', '<span class="rar-tag rar-' + rarity + '">' + rarity + '</span> (' +
      list.filter(s => save.log[s.id]).length + '/' + list.length + ')'));
    const grid = el('div', 'log-grid');
    for (const s of list) {
      const rec = save.log[s.id];
      const card = el('div', 'log-card rarity-' + rarity + (rec ? '' : ' unknown'));
      const art = document.createElement('canvas');
      art.width = 176; art.height = 84; art.className = 'log-art';
      drawFish(art.getContext('2d'), s, 88, 44, 0.92, false, rec ? 1 : 0.55,
        { silhouette: !rec });
      card.appendChild(art);
      card.insertAdjacentHTML('beforeend',
        '<h4>' + (rec ? esc(s.name) : '???') + '</h4>' +
        '<div class="meta">' + esc(s.habitat) + ' · ' + s.minKg + '–' + s.maxKg + ' kg</div>' +
        (rec
          ? '<div class="meta">Caught ×<b>' + rec.count + '</b> · best <b>' + Number(rec.bestKg).toFixed(1) + ' kg</b></div>'
          : '<div class="meta">Not yet recorded…</div>'));
      grid.appendChild(card);
    }
    root.appendChild(grid);
  }
  return root;
}

export function contractsPanel(state, cb) {
  const root = shell('📜 Contracts',
    'Three harbor contracts a day. Finish one and the bell-keeper pays on the spot.', cb);
  const list = state.activeContracts || [];
  if (!list.length) root.appendChild(el('p', '', 'No contracts today — free fishing!'));
  for (const a of list) {
    const c = a.contract;
    const row = el('div', 'contract-row' + (a.done ? ' done' : ''));
    row.innerHTML = '<div class="grow"><h4>' + (a.done ? '✅ ' : '') + esc(c.title) + '</h4>' +
      '<p>' + esc(c.desc) + '</p><p><b>' + Math.min(a.have, a.need) + ' / ' + a.need + '</b>' +
      (a.paid ? ' · paid ✓' : '') + '</p></div>' +
      '<div class="reward">🪙 ' + fmt(c.reward) + '</div>';
    root.appendChild(row);
  }
  root.appendChild(el('p', 'sub', 'Contracts completed all-time: ' +
    (state.save.contractsDone ? state.save.contractsDone.length : 0)));
  return root;
}

export function spotsPanel(state, cb) {
  const save = state.save;
  const root = shell('🗺️ Fishing Spots',
    'New water, new species. Unlock a spot once and it is yours for good.', cb);
  const grid = el('div', 'card-grid');
  for (const spot of SPOTS) {
    const unlocked = save.unlockedSpots.includes(spot.id) || spot.unlockCost === 0;
    const here = state.spotId === spot.id;
    const p = spot.palette || {};
    const card = el('div', 'card' + (here ? ' equipped' : unlocked ? ' owned' : ' locked'));
    card.innerHTML = '<div class="spot-swatch" style="background:linear-gradient(180deg,' +
      esc(p.skyMid || '#8fd0ee') + ' 0%,' + esc(p.waterTop || '#2f93ad') + ' 55%,' +
      esc(p.waterDeep || '#14586e') + ' 100%)"></div>' +
      '<h4>' + esc(spot.name) + '</h4><p>' + esc(spot.desc) + '</p>' +
      '<div class="stats">' + esc(spot.habitat) + ' water · depth ' +
      (spot.depth ? spot.depth[0] + '–' + spot.depth[1] + ' m' : '—') + '</div>' +
      (here ? '<span class="price">You are here 📍</span>'
        : unlocked ? '<span class="price">Unlocked ✓</span>'
        : '<span class="price">🪙 ' + fmt(spot.unlockCost) + ' to unlock</span>');
    if (!here) {
      card.appendChild(document.createElement('br'));
      card.appendChild(buyBtn(unlocked ? 'Go fishing here' : 'Unlock & go',
        unlocked || save.coins >= spot.unlockCost, () => cb.gotoSpot(spot.id), unlocked));
    }
    grid.appendChild(card);
  }
  root.appendChild(grid);
  return root;
}

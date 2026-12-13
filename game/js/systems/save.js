// save.js — persistent progression in localStorage, with safe defaults.

import { RODS } from '../data/rods.js';
import { SPOTS } from '../data/spots.js';
import { BAITS } from '../data/baits.js';

export const SAVE_KEY = 'tidebell-save-v1';

// defaultSave() -> a fresh save object (new nested objects every call).
export function defaultSave() {
  const firstRod = RODS && RODS[0] ? RODS[0].id : '';
  const firstSpot = SPOTS && SPOTS[0] ? SPOTS[0].id : '';
  const firstBait = BAITS && BAITS[0] ? BAITS[0].id : '';
  return {
    coins: 50,
    rodId: firstRod,
    ownedRods: firstRod ? [firstRod] : [],
    baitStock: firstBait ? { [firstBait]: 10 } : {},
    unlockedSpots: firstSpot ? [firstSpot] : [],
    upgrades: [],
    log: {}, // speciesId -> {count, bestKg}
    records: {
      bestCatchKg: 0, totalCaught: 0, totalEarned: 0, bestDayScore: 0,
    },
    contractsDone: [],
    day: 1,
    score: 0, // lifetime
  };
}

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

// Merge a parsed save over the defaults, keeping only well-typed fields so
// an old or hand-edited save can never crash the game.
function mergeSave(parsed) {
  const base = defaultSave();
  if (!isPlainObject(parsed)) return base;
  const out = { ...base };
  if (Number.isFinite(Number(parsed.coins))) out.coins = Math.max(0, Math.round(Number(parsed.coins)));
  if (typeof parsed.rodId === 'string' && parsed.rodId) out.rodId = parsed.rodId;
  if (Array.isArray(parsed.ownedRods)) out.ownedRods = parsed.ownedRods.filter((x) => typeof x === 'string');
  if (isPlainObject(parsed.baitStock)) {
    out.baitStock = {};
    for (const [k, v] of Object.entries(parsed.baitStock)) {
      if (Number.isFinite(Number(v))) out.baitStock[k] = Math.max(0, Math.round(Number(v)));
    }
  }
  if (Array.isArray(parsed.unlockedSpots)) out.unlockedSpots = parsed.unlockedSpots.filter((x) => typeof x === 'string');
  if (Array.isArray(parsed.upgrades)) out.upgrades = parsed.upgrades.filter((x) => typeof x === 'string');
  if (isPlainObject(parsed.log)) {
    out.log = {};
    for (const [k, v] of Object.entries(parsed.log)) {
      if (isPlainObject(v)) {
        out.log[k] = {
          count: Math.max(0, Math.round(Number(v.count) || 0)),
          bestKg: Math.max(0, Number(v.bestKg) || 0),
        };
      }
    }
  }
  if (isPlainObject(parsed.records)) {
    out.records = { ...base.records };
    for (const k of Object.keys(base.records)) {
      if (Number.isFinite(Number(parsed.records[k]))) {
        out.records[k] = Math.max(0, Number(parsed.records[k]));
      }
    }
  }
  if (Array.isArray(parsed.contractsDone)) out.contractsDone = parsed.contractsDone.filter((x) => typeof x === 'string');
  if (Number.isFinite(Number(parsed.day))) out.day = Math.max(1, Math.round(Number(parsed.day)));
  if (Number.isFinite(Number(parsed.score))) out.score = Math.max(0, Math.round(Number(parsed.score)));
  // The equipped rod must be owned; fall back to the starter rod if not.
  if (out.ownedRods.length === 0) out.ownedRods = base.ownedRods.slice();
  if (!out.ownedRods.includes(out.rodId)) out.rodId = out.ownedRods[0];
  if (out.unlockedSpots.length === 0) out.unlockedSpots = base.unlockedSpots.slice();
  return out;
}

// loadSave() -> save object; defaultSave() when absent/corrupt/unavailable.
export function loadSave() {
  try {
    if (typeof localStorage === 'undefined') return defaultSave();
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    return mergeSave(JSON.parse(raw));
  } catch (err) {
    return defaultSave();
  }
}

// storeSave(s) -> true on success, false when storage is unavailable.
export function storeSave(s) {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
    return true;
  } catch (err) {
    return false;
  }
}

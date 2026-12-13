// rng.js — seeded deterministic random number generator (mulberry32 + string hash).

// FNV-1a style string hash -> unsigned 32-bit seed.
export function hashSeed(str) {
  const s = String(str == null ? '' : str);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  // Final avalanche so similar seeds diverge quickly.
  h ^= h >>> 16;
  h = Math.imul(h, 0x45d9f3b);
  h ^= h >>> 16;
  return h >>> 0;
}

// makeRng(seedString) -> {next, int, pick, shuffle, chance, weighted}
export function makeRng(seedString) {
  let state = hashSeed(seedString == null ? 'tidebell' : seedString) || 1;

  function next() {
    // mulberry32
    state = (state + 0x6d2b79f5) | 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296; // [0, 1)
  }

  function int(lo, hi) {
    const a = Math.ceil(Math.min(lo, hi));
    const b = Math.floor(Math.max(lo, hi));
    return a + Math.floor(next() * (b - a + 1));
  }

  function pick(arr) {
    if (!arr || arr.length === 0) return undefined;
    return arr[Math.floor(next() * arr.length)];
  }

  function shuffle(arr) {
    const out = (arr || []).slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function chance(p) {
    return next() < p;
  }

  // Weighted pick; weightFn(item) must return a number >= 0.
  // Falls back to a uniform pick if every weight is zero/invalid.
  function weighted(items, weightFn) {
    if (!items || items.length === 0) return undefined;
    let total = 0;
    const weights = items.map((item) => {
      const w = Number(weightFn(item));
      const safe = Number.isFinite(w) && w > 0 ? w : 0;
      total += safe;
      return safe;
    });
    if (total <= 0) return pick(items);
    let roll = next() * total;
    for (let i = 0; i < items.length; i++) {
      roll -= weights[i];
      if (roll < 0) return items[i];
    }
    return items[items.length - 1];
  }

  return { next, int, pick, shuffle, chance, weighted };
}

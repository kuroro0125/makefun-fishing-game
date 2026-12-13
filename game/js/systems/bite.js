// bite.js — which fish bites, how big it is, and how long you wait for it.

import { ALL_SPECIES, speciesOfHabitat } from '../data/species.js';

// Base encounter weight per rarity before bait/time/weather modifiers.
const RARITY_WEIGHT = {
  common: 100, uncommon: 45, rare: 18, epic: 6, legendary: 2,
};

function isRarePlus(species) {
  return species.rarity === 'rare' || species.rarity === 'epic'
    || species.rarity === 'legendary';
}

// How much a perfect cast (qualityBonus 1) lifts each rare-plus tier.
// A clean cast into deep, quiet water is where the big fish live.
const QUALITY_LIFT = { rare: 1.2, epic: 2.2, legendary: 3.2 };

// qualityBonus from ctx: cast quality/depth 0..1, clamped; absent = 0.
function qualityOf(ctx) {
  const q = Number(ctx && ctx.qualityBonus);
  return Number.isFinite(q) ? Math.min(1, Math.max(0, q)) : 0;
}

// biteWeight(species, {spot, bait, timePhase, weather, qualityBonus})
// -> number (>= 0). Zero when the species does not live in the spot's
// habitat. Matching bait tags and the species' favourite time of day
// multiply the weight up; mismatches multiply it down. Weather scales
// overall bites (biteMult) and rare-or-better encounters (rareMult).
// qualityBonus (0..1 cast quality/depth, default 0 = old behaviour)
// lifts rare-or-better weights, most for legendary.
export function biteWeight(species, ctx) {
  const { spot, bait, timePhase, weather } = ctx || {};
  if (!species) return 0;
  if (spot && species.habitat !== spot.habitat) return 0;

  let weight = RARITY_WEIGHT[species.rarity] || 10;

  // Bait: tag overlap is the big lever; the bait's attract scales it all.
  if (bait) {
    const tags = Array.isArray(bait.tags) ? bait.tags : [];
    const wanted = Array.isArray(species.baitTags) ? species.baitTags : [];
    const matches = wanted.filter((t) => tags.includes(t)).length;
    weight *= matches > 0 ? 1 + 0.9 * matches : 0.55;
    const attract = Number(bait.attract);
    weight *= Number.isFinite(attract) && attract > 0 ? attract : 1;
  } else {
    weight *= 0.7; // bare hook / plain bread fallback
  }

  // Time of day.
  if (species.time && species.time !== 'any' && timePhase) {
    weight *= species.time === timePhase ? 2.2 : 0.35;
  }

  // Cast quality/depth: rare-plus fish favour a clean, deep cast.
  const quality = qualityOf(ctx);
  if (quality > 0 && QUALITY_LIFT[species.rarity]) {
    weight *= 1 + QUALITY_LIFT[species.rarity] * quality;
  }

  // Weather.
  if (weather) {
    const biteMult = Number(weather.biteMult);
    if (Number.isFinite(biteMult) && biteMult > 0) weight *= biteMult;
    if (isRarePlus(species)) {
      const rareMult = Number(weather.rareMult);
      if (Number.isFinite(rareMult) && rareMult > 0) weight *= rareMult;
    }
  }

  return weight;
}

// pickSpecies(rng, {spot, bait, timePhase, weather, lampBonus,
// qualityBonus}) -> species. Only species from the spot's habitat can
// bite. lampBonus (bool or number) lifts rare-or-better weights, mostly
// a night/dusk lantern effect. qualityBonus (0..1, default 0) is passed
// through to biteWeight: better casts meet rarer fish.
export function pickSpecies(rng, ctx) {
  const { spot, lampBonus } = ctx || {};
  let pool = spot ? speciesOfHabitat(spot.habitat) : [];
  if (!pool || pool.length === 0) pool = ALL_SPECIES;
  const lamp = lampBonus === true ? 0.5
    : (Number.isFinite(Number(lampBonus)) ? Math.max(0, Number(lampBonus)) : 0);
  return rng.weighted(pool, (species) => {
    let w = biteWeight(species, ctx);
    if (lamp > 0 && isRarePlus(species)) w *= 1 + lamp;
    return w;
  });
}

// rollWeight(rng, species) -> kg, 1 decimal, inside [minKg, maxKg].
// Skewed small (most fish are modest); ~4% of rolls are near-trophy size.
export function rollWeight(rng, species) {
  const min = Number(species.minKg) || 0.1;
  const max = Math.max(min, Number(species.maxKg) || min);
  let t;
  if (rng.chance(0.04)) {
    t = 0.85 + 0.15 * rng.next(); // rare big one
  } else {
    t = Math.pow(rng.next(), 2.2); // skewed toward small
  }
  const lo = Math.ceil(min * 10) / 10;
  const hi = Math.floor(max * 10) / 10;
  const kg = Math.round((min + (max - min) * t) * 10) / 10;
  if (hi >= lo) return Math.min(hi, Math.max(lo, kg));
  return Math.min(max, Math.max(min, kg));
}

// biteDelay(rng, {bait, weather, castQuality}) -> seconds until the bite.
// Better bait, livelier weather, and a cleaner cast all shorten the wait.
export function biteDelay(rng, ctx) {
  const { bait, weather } = ctx || {};
  let delay = 2.5 + rng.next() * 4.5; // 2.5–7s base
  const attract = bait ? Number(bait.attract) : NaN;
  delay /= Number.isFinite(attract) && attract > 0 ? attract : 0.65;
  const biteMult = weather ? Number(weather.biteMult) : NaN;
  if (Number.isFinite(biteMult) && biteMult > 0) delay /= biteMult;
  const qRaw = ctx ? ctx.castQuality : undefined;
  const q = typeof qRaw === 'object' && qRaw !== null ? qRaw.quality : qRaw;
  if (Number.isFinite(Number(q)) && q !== undefined && q !== null) {
    const clamped = Math.min(1, Math.max(0, Number(q)));
    delay *= 1.25 - 0.55 * clamped; // perfect cast: 0.7x wait
  }
  return Math.min(12, Math.max(0.8, Math.round(delay * 10) / 10));
}

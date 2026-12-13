// economy.js — sell prices, catch score, contract progress, shop pricing.

export const RARITY_TIER = {
  common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4,
};

const SCORE_BASE = {
  common: 10, uncommon: 25, rare: 60, epic: 150, legendary: 400,
};
const SCORE_PER_KG = {
  common: 2, uncommon: 4, rare: 8, epic: 16, legendary: 32,
};

// Accepts a bonus as 0.15 (fraction), 15 (percent), or true (flat +15%).
function bonusFraction(bonus) {
  if (bonus === true) return 0.15;
  const n = Number(bonus);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return n > 1 ? n / 100 : n;
}

// sellPrice(species, weightKg, coolerBonus) -> coins (int, at least 1).
// species.value is already coins-per-kg, so rarity is priced into the data.
export function sellPrice(species, weightKg, coolerBonus) {
  const perKg = species && Number(species.value) > 0 ? Number(species.value) : 1;
  const kg = Math.max(0, Number(weightKg) || 0);
  const price = perKg * kg * (1 + bonusFraction(coolerBonus));
  return Math.max(1, Math.round(price));
}

// catchScore(species, weightKg, quality) -> points (int).
// Rarity-scaled base + per-kg, nudged by cast quality (number or {quality}).
export function catchScore(species, weightKg, quality) {
  const rarity = species && SCORE_BASE[species.rarity] ? species.rarity : 'common';
  const kg = Math.max(0, Number(weightKg) || 0);
  let qualityFactor = 1;
  const q = typeof quality === 'object' && quality !== null ? quality.quality : quality;
  if (Number.isFinite(Number(q)) && q !== undefined && q !== null) {
    const clamped = Math.min(1, Math.max(0, Number(q)));
    qualityFactor = 0.7 + 0.6 * clamped;
  }
  const points = (SCORE_BASE[rarity] + SCORE_PER_KG[rarity] * kg) * qualityFactor;
  return Math.max(1, Math.round(points));
}

// contractProgress(contract, dayLog) -> {have, need, done}
// dayLog entries: {speciesId, rarity, weightKg, value, spotId}.
// A contract.spot (when set) restricts counting to catches at that spot.
// For weight/value/count kinds, a non-empty, non-rarity target is treated
// as a species id filter; rarity kind counts that tier or better.
export function contractProgress(contract, dayLog) {
  const need = Math.max(0, Number(contract && contract.need) || 0);
  const log = Array.isArray(dayLog) ? dayLog : [];
  const target = contract ? contract.target : '';
  const spot = contract ? contract.spot : '';
  const inSpot = (e) => !spot || e.spotId === spot;
  const speciesFilter = target && !(target in RARITY_TIER)
    ? (e) => e.speciesId === target
    : () => true;

  let have = 0;
  switch (contract && contract.kind) {
    case 'species':
      have = log.filter((e) => inSpot(e) && e.speciesId === target).length;
      break;
    case 'rarity': {
      const minTier = RARITY_TIER[target] != null ? RARITY_TIER[target] : 0;
      have = log.filter(
        (e) => inSpot(e) && (RARITY_TIER[e.rarity] || 0) >= minTier,
      ).length;
      break;
    }
    case 'weight':
      have = log
        .filter((e) => inSpot(e) && speciesFilter(e))
        .reduce((sum, e) => sum + (Number(e.weightKg) || 0), 0);
      have = Math.round(have * 10) / 10;
      break;
    case 'value':
      have = log
        .filter((e) => inSpot(e) && speciesFilter(e))
        .reduce((sum, e) => sum + (Number(e.value) || 0), 0);
      have = Math.round(have);
      break;
    case 'count':
    default:
      have = log.filter((e) => inSpot(e) && speciesFilter(e)).length;
      break;
  }
  return { have, need, done: have >= need };
}

// shopPrice(base, owned) -> coins to pay; already-owned gear is free.
export function shopPrice(base, owned) {
  if (owned) return 0;
  return Math.max(0, Math.round(Number(base) || 0));
}

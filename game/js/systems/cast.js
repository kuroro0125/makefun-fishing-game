// cast.js — cast quality scoring and where the bait lands (depth).

function clamp01(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

// castQuality(power01, aim01) -> {quality: 0..1, label}
// power01: charge-meter fill (sweet spot near 0.75 — full power overshoots).
// aim01: aim accuracy, 1 = dead on the marker.
export function castQuality(power01, aim01) {
  const power = clamp01(power01);
  const aim = clamp01(aim01);
  // Triangular power score peaking at 0.75.
  const powerScore = power <= 0.75
    ? power / 0.75
    : 1 - (power - 0.75) / 0.25 * 0.45; // overshoot is forgiven a little
  const quality = clamp01(0.55 * powerScore + 0.45 * aim);
  let label;
  if (quality >= 0.9) label = 'Perfect cast!';
  else if (quality >= 0.75) label = 'Great cast';
  else if (quality >= 0.55) label = 'Good cast';
  else if (quality >= 0.35) label = 'Fair cast';
  else label = 'Splashy cast';
  return { quality, label };
}

// landingDepth(rng, spot, quality) -> meters within spot.depth [lo, hi].
// Better casts land deeper (toward the far, fishier water); quality may be
// a number or the {quality} object from castQuality().
export function landingDepth(rng, spot, quality) {
  const depth = spot && Array.isArray(spot.depth) ? spot.depth : [1, 5];
  const lo = Math.min(depth[0], depth[1]);
  const hi = Math.max(depth[0], depth[1]);
  const q = clamp01(typeof quality === 'object' && quality !== null ? quality.quality : quality);
  const jitter = rng && typeof rng.next === 'function' ? (rng.next() - 0.5) * 0.2 : 0;
  const t = Math.min(1, Math.max(0, 0.12 + 0.76 * q + jitter));
  return Math.round((lo + (hi - lo) * t) * 10) / 10;
}

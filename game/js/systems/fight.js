// fight.js — the tension-line fish fight: reel in pulses, ease off on runs.
//
// Balance intent (verified by simulation in selftest.js):
//  - Holding the reel constantly drives tension past the line limit and
//    snaps the line before the fish reaches the pier.
//  - Pulsing (reel while tension is safe, ease while the fish runs/dives)
//    lands the fish: distance closes during rests, stamina drains while
//    you reel against it, and a tired fish pulls far less.
//  - Gear gating: epic/legendary fish scale tension climb and pull up by
//    rarity, and surge against the line even while you ease off during a
//    run/dive. On the starter rod (line 1.0) careful pulsing lands a
//    legendary only sometimes; mid/top rods (higher line + control)
//    shrug the surge off. Commons stay easy on the starter rod.

const STATE_TENSION = { rest: 0.35, run: 1.25, dive: 1.1, jump: 0.9 };
const STATE_RESIST = { rest: 0.3, run: 1, dive: 0.85, jump: 0.6 };
const STATE_SWIM = { rest: 0.06, run: 1, dive: 0.45, jump: 0.15 }; // x run speed
// While easing off, a surging fish still drags tension up (x rarity surge).
const STATE_SURGE = { rest: 0, run: 1, dive: 0.85, jump: 0.5 };

// Rarity scaling: climb = tension climb while reeling, pull = effective
// pull (resistance + swim-away), surge = tension dragged up while easing
// through a run/dive, drain = stamina drain while reeled against.
const RARITY_FIGHT = {
  common: { climb: 1, pull: 1, surge: 0, drain: 1 },
  uncommon: { climb: 1.15, pull: 1.1, surge: 0.15, drain: 0.92 },
  rare: { climb: 1.35, pull: 1.25, surge: 0.45, drain: 0.85 },
  epic: { climb: 2.0, pull: 1.5, surge: 1.3, drain: 0.78 },
  legendary: { climb: 2.15, pull: 1.75, surge: 1.32, drain: 0.7 },
};

// How likely each temper is to enter each state from rest.
const TEMPER_MOVES = {
  calm: { rest: 0.62, run: 0.2, dive: 0.12, jump: 0.06 },
  dasher: { rest: 0.3, run: 0.52, dive: 0.1, jump: 0.08 },
  diver: { rest: 0.34, run: 0.16, dive: 0.44, jump: 0.06 },
  stubborn: { rest: 0.58, run: 0.18, dive: 0.18, jump: 0.06 },
  jumper: { rest: 0.36, run: 0.2, dive: 0.1, jump: 0.34 },
};

const STATE_LINES = {
  run: 'It bolts for open water!',
  dive: 'It dives deep — ease off!',
  jump: 'It leaps clear of the water!',
  rest: 'It pauses, gills working.',
};

function rodStats(rod) {
  const r = rod || {};
  return {
    power: Number(r.power) > 0 ? Number(r.power) : 1,
    line: Number(r.line) > 0 ? Number(r.line) : 1,
    control: Number(r.control) > 0 ? Number(r.control) : 1,
  };
}

// Where this fish sits inside its species' size range, 0..1.
function sizeRatio(species, weightKg) {
  const min = Number(species.minKg) || 0;
  const max = Number(species.maxKg) || min;
  if (max <= min) return 0.5;
  return Math.min(1, Math.max(0, (weightKg - min) / (max - min)));
}

// createFight({species, weightKg, rod, rng}) -> fight state.
export function createFight({ species, weightKg, rod, rng }) {
  const ratio = sizeRatio(species, weightKg);
  const baseStamina = Number(species.stamina) > 0 ? Number(species.stamina) : 40;
  const maxStamina = Math.round(baseStamina * (0.65 + 0.45 * ratio));
  const distance = Math.min(30, 18 + rng.next() * 10 + ratio * 3);
  return {
    species,
    weightKg,
    distance,
    tension: 0.15,
    stamina: maxStamina,
    maxStamina,
    fishState: 'rest',
    stateT: 0.8 + rng.next() * 1.2, // a breath before the first move
    caught: false,
    escaped: false,
    snapped: false,
    log: [`Hooked a ${species.name}!`],
    // Extra bookkeeping for the UI / simulation.
    sizeRatio: ratio,
    tensionLimit: rodStats(rod).line,
    snapT: 0,
    elapsed: 0,
    warnCooldown: 0,
  };
}

// tensionZone(t) -> 'safe' | 'strain' | 'danger'
export function tensionZone(t) {
  if (t < 0.55) return 'safe';
  if (t < 0.85) return 'strain';
  return 'danger';
}

function stateDuration(state, temper, rng) {
  const jitter = 0.75 + rng.next() * 0.6;
  switch (state) {
    case 'run': return (temper === 'dasher' ? 0.95 : 1.15) * jitter;
    case 'dive': return 1.25 * jitter;
    case 'jump': return 0.75 * jitter;
    default: return (temper === 'stubborn' ? 2.8 : 2.0) * jitter; // rest
  }
}

function nextState(f, rng) {
  const temper = f.species.temper || 'calm';
  // After any effort the fish usually rests; from rest it picks a move.
  if (f.fishState !== 'rest' && rng.chance(0.72)) return 'rest';
  const moves = TEMPER_MOVES[temper] || TEMPER_MOVES.calm;
  const tired = f.stamina / f.maxStamina < 0.3;
  return rng.weighted(Object.keys(moves), (s) => {
    let w = moves[s];
    if (tired && s !== 'rest') w *= 0.45; // spent fish stop showing off
    if (s === f.fishState) w *= 0.35; // avoid repeating the same move
    return w;
  });
}

function pushLog(f, events, kind, text) {
  f.log.push(text);
  if (f.log.length > 30) f.log.shift();
  events.push({ kind, text });
}

// One physics substep of at most ~1/30s.
function substep(f, reeling, dt, rng, rod, events) {
  const stats = rodStats(rod);
  f.elapsed += dt;
  f.warnCooldown = Math.max(0, f.warnCooldown - dt);

  // Fish state machine.
  f.stateT -= dt;
  if (f.stateT <= 0) {
    const prev = f.fishState;
    f.fishState = nextState(f, rng);
    f.stateT = stateDuration(f.fishState, f.species.temper, rng);
    if (f.fishState !== prev) {
      if (f.fishState === 'jump') {
        pushLog(f, events, 'splash', STATE_LINES.jump);
      } else if (f.fishState === 'run' || f.fishState === 'dive') {
        pushLog(f, events, 'log', STATE_LINES[f.fishState]);
      } else if (prev === 'jump') {
        events.push({ kind: 'splash', text: 'Splash! It crashes back down.' });
      }
    }
  }

  const staminaFrac = Math.max(0, f.stamina / f.maxStamina);
  const rarity = RARITY_FIGHT[f.species.rarity] || RARITY_FIGHT.common;
  // Effective pull: species pull, scaled by size, remaining stamina, rarity.
  const pull = Math.min(1.6,
    (Number(f.species.pull) || 0.3) * (0.6 + 0.55 * f.sizeRatio)
    * (0.4 + 0.6 * staminaFrac) * rarity.pull);
  const stateTension = STATE_TENSION[f.fishState];
  const runSpeed = (1.0 + 2.0 * pull) * (0.45 + 0.55 * staminaFrac);
  const swimAway = runSpeed * STATE_SWIM[f.fishState];

  if (reeling) {
    // Close distance, fighting the fish's resistance and its swim-away.
    const reelRate = 3.6 * stats.power
      * (1 - 0.5 * pull * STATE_RESIST[f.fishState]);
    f.distance += (swimAway - reelRate) * dt;
    // Tension climbs — much faster against a run or dive. Only a whisper
    // of self-decay, so holding the reel always eventually overloads
    // the line, whatever rod you hold.
    const climb = (0.36 + 0.8 * pull * stateTension) * rarity.climb;
    f.tension += (climb - f.tension * 0.08) * dt;
    // Reeling against the fish wears it out; working it in the strain
    // zone (firm but not reckless) wears it out fastest. Big-rarity fish
    // tire slower, so the fight (and its danger windows) lasts longer.
    const zone = tensionZone(f.tension);
    const zoneBonus = zone === 'strain' ? 1.5 : zone === 'danger' ? 0.8 : 1;
    f.stamina -= (5 + 7 * pull * stateTension) * zoneBonus * rarity.drain * dt;
  } else {
    // Easing off: tension bleeds away (rod control), fish drifts/runs out
    // and catches a little breath — but running itself costs stamina.
    // Epic/legendary fish surge: even easing, a run/dive drags tension
    // back up, and only a rod with the line + control to absorb it is
    // safe. A spent fish surges far less (pull fades with stamina).
    f.distance += swimAway * dt;
    // Rod control is surge absorption: a forgiving rod soaks the drag.
    // Pull feeds in damped, so a trophy-size fish is harder, not hopeless.
    const surge = rarity.surge * (0.55 + 0.45 * pull)
      * STATE_SURGE[f.fishState] / stats.control;
    f.tension += (surge - 0.4 * stats.control - f.tension * 0.7) * dt;
    if (f.fishState === 'run' || f.fishState === 'dive') {
      f.stamina -= 2.2 * dt;
    } else if (f.fishState === 'jump') {
      f.stamina -= 3.5 * dt;
    } else {
      f.stamina += 1.1 * dt; // resting recovery, capped below
    }
  }
  // Cap just past the rod's limit (strong rods have line > 1.2, and the
  // line must still be able to snap).
  f.tension = Math.min(Math.max(1.2, stats.line + 0.25), Math.max(0, f.tension));
  f.stamina = Math.min(f.maxStamina, Math.max(0, f.stamina));
  f.distance = Math.max(0, f.distance);

  // Danger warning, throttled.
  if (f.tension >= 0.85 && f.warnCooldown <= 0) {
    f.warnCooldown = 2.5;
    pushLog(f, events, 'warn', 'The line is singing — ease off!');
  }

  // Line snap: tension at/over the rod's limit, sustained briefly.
  if (f.tension >= stats.line) {
    f.snapT += dt;
    if (f.snapT >= 0.55) {
      f.snapped = true;
      pushLog(f, events, 'snapped', 'SNAP! The line parts and it is gone.');
      return;
    }
  } else {
    f.snapT = Math.max(0, f.snapT - dt * 2);
  }

  if (f.distance <= 0) {
    f.caught = true;
    pushLog(f, events, 'caught', `Landed the ${f.species.name}!`);
  } else if (f.distance > 45) {
    f.escaped = true;
    pushLog(f, events, 'escaped', 'It shakes the hook and is gone...');
  }
}

// stepFight(f, {reeling, dt, rng, rod}) -> events[] (mutates f).
// dt is substepped internally so large frame steps stay stable.
export function stepFight(f, { reeling, dt, rng, rod }) {
  const events = [];
  if (!f || f.caught || f.escaped || f.snapped) return events;
  let remaining = Math.min(0.5, Math.max(0, Number(dt) || 0));
  while (remaining > 0 && !f.caught && !f.escaped && !f.snapped) {
    const step = Math.min(remaining, 1 / 30);
    substep(f, !!reeling, step, rng, rod, events);
    remaining -= step;
  }
  return events;
}

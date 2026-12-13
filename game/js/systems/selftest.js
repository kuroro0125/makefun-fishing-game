// selftest.js — pure-logic self tests for data + systems (no DOM/storage).

import { makeRng, hashSeed } from './rng.js';
import { biteWeight, pickSpecies, rollWeight, biteDelay } from './bite.js';
import { castQuality, landingDepth } from './cast.js';
import { createFight, stepFight, tensionZone } from './fight.js';
import { sellPrice, catchScore, contractProgress, shopPrice } from './economy.js';
import { phaseForHour, rollWeather, formatClock } from './day.js';
import { defaultSave } from './save.js';
import { ALL_SPECIES, SPECIES_BY_ID, speciesOfHabitat } from '../data/species.js';
import { SPOTS, SPOT_BY_ID } from '../data/spots.js';
import { RODS } from '../data/rods.js';
import { BAITS } from '../data/baits.js';
import { CONTRACTS } from '../data/contracts.js';
import { UPGRADES } from '../data/upgrades.js';
import { WEATHERS, WEATHER_BY_ID } from '../data/weather.js';
import { rankFor } from '../data/ranks.js';

// Simulate a whole fight. strategy(f) -> reeling bool each tick.
function simulateFight(species, weightKg, rod, seed, strategy, maxSeconds) {
  const rng = makeRng(seed);
  const f = createFight({ species, weightKg, rod, rng });
  const dt = 1 / 30;
  let t = 0;
  while (!f.caught && !f.escaped && !f.snapped && t < (maxSeconds || 240)) {
    stepFight(f, { reeling: strategy(f), dt, rng, rod });
    t += dt;
  }
  return { f, seconds: Math.round(t * 10) / 10 };
}

// Sensible angler: reel while tension is safe, ease off in danger and
// while the fish runs/dives unless the line is slack.
function pulsingStrategy(f) {
  if (f.tension > 0.78) return false;
  if ((f.fishState === 'run' || f.fishState === 'dive') && f.tension > 0.45) {
    return false;
  }
  return f.tension < 0.72;
}

// runSelfTests() -> [{name, ok, detail}]
export function runSelfTests() {
  const results = [];
  const test = (name, fn) => {
    try {
      const detail = fn();
      results.push({ name, ok: detail !== false, detail: String(detail == null ? '' : detail) });
    } catch (err) {
      results.push({ name, ok: false, detail: 'threw: ' + (err && err.message) });
    }
  };
  const assert = (cond, msg) => {
    if (!cond) throw new Error(msg || 'assertion failed');
    return msg || 'ok';
  };

  test('rng determinism', () => {
    const a = makeRng('tidebell');
    const b = makeRng('tidebell');
    for (let i = 0; i < 50; i++) assert(a.next() === b.next(), 'same seed, same stream');
    assert(hashSeed('a') !== hashSeed('b'), 'different seeds hash differently');
    return 'identical streams for identical seeds';
  });

  test('rng int/pick/shuffle/chance ranges', () => {
    const rng = makeRng('ranges');
    for (let i = 0; i < 500; i++) {
      const v = rng.int(2, 5);
      assert(v >= 2 && v <= 5 && Number.isInteger(v), 'int in [2,5]');
    }
    assert([1, 2, 3].includes(rng.pick([1, 2, 3])), 'pick from array');
    const shuffled = rng.shuffle([1, 2, 3, 4, 5]);
    assert(shuffled.slice().sort().join() === '1,2,3,4,5', 'shuffle keeps elements');
    assert(rng.chance(1) === true && rng.chance(0) === false, 'chance extremes');
    return 'all helpers in range';
  });

  test('rng weighted favours heavy items', () => {
    const rng = makeRng('weighted');
    let heavy = 0;
    for (let i = 0; i < 400; i++) {
      if (rng.weighted(['heavy', 'light'], (x) => (x === 'heavy' ? 99 : 1)) === 'heavy') heavy++;
    }
    assert(heavy > 360, 'heavy picked ' + heavy + '/400');
    return 'heavy picked ' + heavy + '/400';
  });

  test('species count and rarities', () => {
    assert(ALL_SPECIES.length >= 24, 'species=' + ALL_SPECIES.length);
    const rarities = new Set(ALL_SPECIES.map((s) => s.rarity));
    for (const r of ['common', 'uncommon', 'rare', 'epic', 'legendary']) {
      assert(rarities.has(r), 'rarity present: ' + r);
    }
    const legendary = ALL_SPECIES.filter((s) => s.rarity === 'legendary').length;
    assert(legendary >= 2, 'legendary=' + legendary);
    assert(Object.keys(SPECIES_BY_ID).length === ALL_SPECIES.length, 'id map complete');
    return ALL_SPECIES.length + ' species, ' + legendary + ' legendary';
  });

  test('habitats populated', () => {
    for (const h of ['pier', 'river', 'reef', 'deep']) {
      const list = speciesOfHabitat(h);
      assert(list.length >= 4, h + '=' + list.length);
      assert(list.every((s) => s.habitat === h), h + ' all match habitat');
    }
    return 'pier/river/reef/deep all populated';
  });

  test('catalogue counts', () => {
    assert(SPOTS.length === 6, 'spots=' + SPOTS.length);
    assert(SPOTS[0].unlockCost === 0, 'first spot free');
    assert(RODS.length === 6 && RODS[0].cost === 0, 'rods=' + RODS.length);
    assert(BAITS.length === 8 && BAITS[0].cost === 0, 'baits=' + BAITS.length);
    assert(CONTRACTS.length >= 14, 'contracts=' + CONTRACTS.length);
    assert(UPGRADES.length >= 6, 'upgrades=' + UPGRADES.length);
    assert(WEATHERS.length === 5, 'weathers=' + WEATHERS.length);
    assert(SPOT_BY_ID[SPOTS[0].id] === SPOTS[0], 'spot id map');
    return 'spots/rods/baits/contracts/upgrades/weathers in spec';
  });

  test('bite weight: matching bait beats mismatch', () => {
    const species = ALL_SPECIES.find((s) => s.baitTags && s.baitTags.length > 0);
    const spot = SPOTS.find((s) => s.habitat === species.habitat);
    const matchBait = { tags: [species.baitTags[0]], attract: 1 };
    const missBait = { tags: ['__no_such_tag__'], attract: 1 };
    const ctx = { spot, timePhase: 'day', weather: null };
    const match = biteWeight(species, { ...ctx, bait: matchBait });
    const miss = biteWeight(species, { ...ctx, bait: missBait });
    assert(match > miss * 2, match.toFixed(1) + ' vs ' + miss.toFixed(1));
    return species.name + ': ' + match.toFixed(1) + ' vs ' + miss.toFixed(1);
  });

  test('bite weight: favourite time beats off-time', () => {
    const species = ALL_SPECIES.find((s) => s.time && s.time !== 'any');
    const spot = SPOTS.find((s) => s.habitat === species.habitat);
    const other = species.time === 'night' ? 'day' : 'night';
    const bait = { tags: [], attract: 1 };
    const fav = biteWeight(species, { spot, bait, timePhase: species.time, weather: null });
    const off = biteWeight(species, { spot, bait, timePhase: other, weather: null });
    assert(fav > off * 3, fav.toFixed(1) + ' vs ' + off.toFixed(1));
    return species.name + ' loves ' + species.time;
  });

  test('bite weight: wrong habitat is zero', () => {
    const species = ALL_SPECIES[0];
    const wrongSpot = SPOTS.find((s) => s.habitat !== species.habitat);
    assert(biteWeight(species, { spot: wrongSpot, bait: null }) === 0, 'zero off-habitat');
    return 'no river fish in the deep';
  });

  test('pickSpecies stays in habitat', () => {
    const rng = makeRng('pick');
    for (const spot of SPOTS) {
      for (let i = 0; i < 60; i++) {
        const s = pickSpecies(rng, {
          spot, bait: BAITS[0], timePhase: 'dusk', weather: WEATHERS[0], lampBonus: 0.5,
        });
        assert(s && s.habitat === spot.habitat, spot.id + ' picked ' + (s && s.id));
      }
    }
    return '360 picks, all in-habitat';
  });

  test('qualityBonus lifts rare-plus weights only', () => {
    for (const rarity of ['common', 'uncommon', 'rare', 'epic', 'legendary']) {
      const species = ALL_SPECIES.find((s) => s.rarity === rarity);
      const spot = SPOTS.find((s) => s.habitat === species.habitat);
      const ctx = { spot, bait: BAITS[0], timePhase: 'day', weather: null };
      const base = biteWeight(species, ctx);
      assert(biteWeight(species, { ...ctx, qualityBonus: 0 }) === base,
        rarity + ' default equals qualityBonus 0');
      assert(biteWeight(species, { ...ctx, qualityBonus: -1 }) === base,
        rarity + ' negative quality clamps to 0');
      const lifted = biteWeight(species, { ...ctx, qualityBonus: 1 });
      assert(biteWeight(species, { ...ctx, qualityBonus: 5 }) === lifted,
        rarity + ' quality clamps to 1');
      if (rarity === 'rare' || rarity === 'epic' || rarity === 'legendary') {
        assert(lifted > base * 2, rarity + ' lifted ' + base.toFixed(1)
          + ' -> ' + lifted.toFixed(1));
      } else {
        assert(lifted === base, rarity + ' unchanged by cast quality');
      }
    }
    // Distribution: a perfect cast at the reef meets far more rare-plus.
    const reef = SPOTS.find((s) => s.habitat === 'reef');
    const rarePlusShare = (qualityBonus) => {
      const rng = makeRng('quality-dist');
      let hits = 0;
      for (let i = 0; i < 2000; i++) {
        const s = pickSpecies(rng, {
          spot: reef, bait: BAITS[0], timePhase: 'dusk', weather: null, qualityBonus,
        });
        if (s.rarity === 'rare' || s.rarity === 'epic' || s.rarity === 'legendary') hits++;
      }
      return hits / 2000;
    };
    const plain = rarePlusShare(0);
    const perfect = rarePlusShare(1);
    assert(perfect > plain * 1.6,
      'rare+ share ' + plain.toFixed(3) + ' -> ' + perfect.toFixed(3));
    return 'rare+ share ' + (plain * 100).toFixed(1) + '% -> '
      + (perfect * 100).toFixed(1) + '% on a perfect cast';
  });

  test('rollWeight in range and skewed small', () => {
    const rng = makeRng('weights');
    for (const species of ALL_SPECIES) {
      for (let i = 0; i < 40; i++) {
        const kg = rollWeight(rng, species);
        assert(kg >= species.minKg - 0.001 && kg <= species.maxKg + 0.001,
          species.id + ' ' + kg + 'kg in [' + species.minKg + ',' + species.maxKg + ']');
      }
    }
    const wide = ALL_SPECIES.reduce((a, b) =>
      (b.maxKg - b.minKg > a.maxKg - a.minKg ? b : a));
    let sum = 0;
    const n = 600;
    for (let i = 0; i < n; i++) sum += rollWeight(rng, wide);
    const mean = sum / n;
    const mid = (wide.minKg + wide.maxKg) / 2;
    assert(mean < mid, 'mean ' + mean.toFixed(2) + ' < mid ' + mid.toFixed(2));
    return 'mean ' + mean.toFixed(2) + 'kg vs midpoint ' + mid.toFixed(2) + 'kg';
  });

  test('biteDelay sane and bait helps', () => {
    const plain = biteDelay(makeRng('delay'), { bait: { attract: 0.6 }, weather: null });
    const fancy = biteDelay(makeRng('delay'), { bait: { attract: 2 }, weather: null });
    assert(plain > fancy, plain + 's plain vs ' + fancy + 's fancy');
    assert(plain >= 0.8 && plain <= 12, 'delay clamped');
    return plain + 's plain, ' + fancy + 's with good bait';
  });

  test('castQuality ordering and labels', () => {
    const perfect = castQuality(0.75, 1);
    const poor = castQuality(0.1, 0.1);
    assert(perfect.quality > 0.9, 'perfect=' + perfect.quality.toFixed(2));
    assert(poor.quality < 0.35, 'poor=' + poor.quality.toFixed(2));
    assert(typeof perfect.label === 'string' && perfect.label.length > 0, 'label present');
    return perfect.label + ' (' + perfect.quality.toFixed(2) + ')';
  });

  test('landingDepth inside spot depth', () => {
    const rng = makeRng('depth');
    for (const spot of SPOTS) {
      for (let i = 0; i < 50; i++) {
        const d = landingDepth(rng, spot, rng.next());
        assert(d >= spot.depth[0] - 0.001 && d <= spot.depth[1] + 0.001,
          spot.id + ' depth ' + d);
      }
    }
    return 'depths within every spot range';
  });

  test('fight: pulsing the reel lands the fish', () => {
    const species = speciesOfHabitat('pier').find((s) => s.rarity === 'common')
      || ALL_SPECIES.find((s) => s.rarity === 'common');
    const weight = (species.minKg + species.maxKg) / 2;
    const { f, seconds } = simulateFight(species, weight, RODS[0], 'pulse', pulsingStrategy);
    assert(f.caught, 'caught=' + f.caught + ' escaped=' + f.escaped
      + ' snapped=' + f.snapped + ' dist=' + f.distance.toFixed(1));
    return species.name + ' landed in ' + seconds + 's';
  });

  test('fight: pulsing lands a rare fish on the starter rod', () => {
    const species = ALL_SPECIES.find((s) => s.rarity === 'rare');
    const weight = species.minKg + (species.maxKg - species.minKg) * 0.4;
    const { f, seconds } = simulateFight(species, weight, RODS[0], 'pulse-rare', pulsingStrategy);
    assert(f.caught, 'caught=' + f.caught + ' escaped=' + f.escaped
      + ' snapped=' + f.snapped + ' dist=' + f.distance.toFixed(1));
    return species.name + ' landed in ' + seconds + 's';
  });

  test('fight: holding the reel snaps the line', () => {
    const species = speciesOfHabitat('pier').find((s) => s.rarity === 'common')
      || ALL_SPECIES.find((s) => s.rarity === 'common');
    const weight = (species.minKg + species.maxKg) / 2;
    const { f, seconds } = simulateFight(species, weight, RODS[0], 'hold', () => true);
    assert(f.snapped, 'snapped=' + f.snapped + ' caught=' + f.caught
      + ' dist=' + f.distance.toFixed(1));
    return 'line snapped after ' + seconds + 's of holding';
  });

  test('fight: easing through a run gives distance', () => {
    const species = ALL_SPECIES.find((s) => s.rarity === 'common');
    const rng = makeRng('ease');
    const f = createFight({ species, weightKg: species.minKg, rod: RODS[0], rng });
    f.fishState = 'run';
    f.stateT = 10;
    const before = f.distance;
    for (let i = 0; i < 30; i++) {
      stepFight(f, { reeling: false, dt: 1 / 30, rng, rod: RODS[0] });
    }
    assert(f.distance > before, before.toFixed(1) + 'm -> ' + f.distance.toFixed(1) + 'm');
    assert(f.tension < 0.15, 'tension decayed to ' + f.tension.toFixed(2));
    return before.toFixed(1) + 'm -> ' + f.distance.toFixed(1) + 'm while easing';
  });

  test('fight: epic/legendary surge drags tension up while easing', () => {
    const easeThroughRun = (species) => {
      const rng = makeRng('surge-' + species.rarity);
      const weight = species.minKg + (species.maxKg - species.minKg) * 0.3;
      const f = createFight({ species, weightKg: weight, rod: RODS[0], rng });
      f.fishState = 'run';
      f.stateT = 10;
      f.tension = 0.7;
      for (let i = 0; i < 30; i++) {
        stepFight(f, { reeling: false, dt: 1 / 30, rng, rod: RODS[0] });
      }
      return f.tension;
    };
    const common = easeThroughRun(ALL_SPECIES.find((s) => s.rarity === 'common'));
    const legendary = easeThroughRun(
      ALL_SPECIES.find((s) => s.rarity === 'legendary'));
    assert(common < 0.7, 'common tension eases to ' + common.toFixed(2));
    assert(legendary > 0.7,
      'legendary surges tension to ' + legendary.toFixed(2) + ' while easing');
    return 'easing a run: common ' + common.toFixed(2)
      + ', legendary ' + legendary.toFixed(2);
  });

  test('fight: gear gating across rarities and rods', () => {
    // Careful pulsing, rolled weights, many seeds per cell.
    const landRate = (rarity, rod, seeds) => {
      const pool = ALL_SPECIES.filter((s) => s.rarity === rarity);
      let caught = 0;
      for (let i = 0; i < seeds; i++) {
        const species = pool[i % pool.length];
        const kg = rollWeight(makeRng('gate-w-' + rarity + '-' + i), species);
        const { f } = simulateFight(
          species, kg, rod, 'gate-' + rarity + '-' + rod.id + '-' + i, pulsingStrategy);
        if (f.caught) caught++;
      }
      return caught / seeds;
    };
    const starter = RODS[0];
    const mid = RODS[3]; // reef rod
    const commonStarter = landRate('common', starter, 40);
    const epicStarter = landRate('epic', starter, 80);
    const legendaryStarter = landRate('legendary', starter, 80);
    const legendaryMid = landRate('legendary', mid, 80);
    assert(commonStarter === 1, 'commons easy on starter: ' + commonStarter);
    assert(epicStarter < 0.98 && epicStarter > 0.5,
      'epic threatens starter: ' + epicStarter.toFixed(2));
    assert(legendaryStarter >= 0.25 && legendaryStarter <= 0.7,
      'legendary sometimes on starter: ' + legendaryStarter.toFixed(2));
    assert(legendaryMid >= 0.95,
      'legendary reliable on mid rod: ' + legendaryMid.toFixed(2));
    return 'starter common ' + commonStarter.toFixed(2) + ' epic '
      + epicStarter.toFixed(2) + ' legendary ' + legendaryStarter.toFixed(2)
      + '; mid-rod legendary ' + legendaryMid.toFixed(2);
  });

  test('tensionZone boundaries', () => {
    assert(tensionZone(0) === 'safe' && tensionZone(0.54) === 'safe', 'safe band');
    assert(tensionZone(0.55) === 'strain' && tensionZone(0.84) === 'strain', 'strain band');
    assert(tensionZone(0.85) === 'danger' && tensionZone(1.2) === 'danger', 'danger band');
    return 'safe < 0.55 <= strain < 0.85 <= danger';
  });

  test('sellPrice scales with weight and cooler', () => {
    const species = ALL_SPECIES[0];
    const one = sellPrice(species, 1, 0);
    const two = sellPrice(species, 2, 0);
    const chilled = sellPrice(species, 2, 0.25);
    assert(two > one, 'heavier pays more');
    assert(chilled > two, 'cooler bonus pays more');
    assert(Number.isInteger(one) && one >= 1, 'integer coins');
    return '1kg=' + one + ' 2kg=' + two + ' chilled=' + chilled;
  });

  test('catchScore scales with rarity and quality', () => {
    const mk = (rarity) => ({ rarity });
    const common = catchScore(mk('common'), 1, 0.5);
    const rare = catchScore(mk('rare'), 1, 0.5);
    const legendary = catchScore(mk('legendary'), 1, 0.5);
    assert(rare > common && legendary > rare, 'rarity ladder');
    assert(catchScore(mk('rare'), 1, 1) > catchScore(mk('rare'), 1, 0), 'quality matters');
    assert(catchScore(mk('rare'), 5, 0.5) > rare, 'weight matters');
    return 'common=' + common + ' rare=' + rare + ' legendary=' + legendary;
  });

  test('contractProgress kinds', () => {
    const log = [
      { speciesId: 'a', rarity: 'common', weightKg: 1.2, value: 30, spotId: 'pier1' },
      { speciesId: 'a', rarity: 'rare', weightKg: 2.3, value: 90, spotId: 'pier1' },
      { speciesId: 'b', rarity: 'epic', weightKg: 4.0, value: 200, spotId: 'reef1' },
    ];
    const bySpecies = contractProgress(
      { kind: 'species', target: 'a', need: 2, spot: '' }, log);
    assert(bySpecies.have === 2 && bySpecies.done, 'species kind');
    const byCount = contractProgress({ kind: 'count', target: '', need: 5, spot: '' }, log);
    assert(byCount.have === 3 && !byCount.done, 'count kind');
    const byWeight = contractProgress({ kind: 'weight', target: '', need: 7, spot: '' }, log);
    assert(Math.abs(byWeight.have - 7.5) < 0.001 && byWeight.done, 'weight kind');
    const byValue = contractProgress({ kind: 'value', target: '', need: 300, spot: '' }, log);
    assert(byValue.have === 320 && byValue.done, 'value kind');
    const byRarity = contractProgress({ kind: 'rarity', target: 'rare', need: 2, spot: '' }, log);
    assert(byRarity.have === 2 && byRarity.done, 'rarity kind counts rare-or-better');
    const bySpot = contractProgress({ kind: 'count', target: '', need: 2, spot: 'pier1' }, log);
    assert(bySpot.have === 2 && bySpot.done, 'spot restriction');
    return 'species/count/weight/value/rarity/spot all count right';
  });

  test('shopPrice owned is free', () => {
    assert(shopPrice(500, false) === 500, 'unowned pays base');
    assert(shopPrice(500, true) === 0, 'owned pays nothing');
    return 'owned gear costs 0';
  });

  test('phaseForHour and formatClock', () => {
    assert(phaseForHour(6) === 'dawn', '06:00 dawn');
    assert(phaseForHour(12) === 'day', '12:00 day');
    assert(phaseForHour(18.5) === 'dusk', '18:30 dusk');
    assert(phaseForHour(23) === 'night' && phaseForHour(2) === 'night', 'night hours');
    assert(formatClock(6.5) === '06:30', 'format 06:30');
    assert(formatClock(19.75) === '19:45', 'format 19:45');
    assert(formatClock(24.25) === '00:15', 'wraps past midnight');
    return 'dawn/day/dusk/night + HH:MM';
  });

  test('rollWeather returns a real weather', () => {
    const rng = makeRng('weather');
    for (let i = 0; i < 100; i++) {
      const w = rollWeather(rng, i % 2 ? WEATHERS[0].id : null);
      assert(w && WEATHER_BY_ID[w.id] === w, 'weather from catalogue');
    }
    return '100 rolls, all valid';
  });

  test('rankFor climbs with score', () => {
    const low = rankFor(0);
    const high = rankFor(1000000);
    assert(low && high && low !== high, 'rank changes with score');
    return 'rank titles progress';
  });

  test('defaultSave shape and freshness', () => {
    const a = defaultSave();
    const b = defaultSave();
    for (const key of ['coins', 'rodId', 'ownedRods', 'baitStock', 'unlockedSpots',
      'upgrades', 'log', 'records', 'contractsDone', 'day', 'score']) {
      assert(key in a, 'has ' + key);
    }
    assert(a.day === 1 && a.score === 0, 'starts day 1, score 0');
    assert(a.ownedRods.includes(a.rodId), 'equipped rod is owned');
    assert(a.unlockedSpots.length >= 1, 'a spot is unlocked');
    for (const key of ['bestCatchKg', 'totalCaught', 'totalEarned', 'bestDayScore']) {
      assert(key in a.records, 'records.' + key);
    }
    a.coins = 9999;
    a.log.x = { count: 1, bestKg: 1 };
    assert(b.coins !== 9999 && !('x' in b.log), 'saves do not share state');
    return 'shape ok, independent copies';
  });

  return results;
}

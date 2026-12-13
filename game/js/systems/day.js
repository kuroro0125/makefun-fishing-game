// day.js — time-of-day phases, daily weather rolls, and clock formatting.

import { WEATHERS, WEATHER_BY_ID } from '../data/weather.js';

// phaseForHour(h) -> 'dawn' | 'day' | 'dusk' | 'night'
export function phaseForHour(h) {
  const hour = ((Number(h) % 24) + 24) % 24;
  if (hour >= 5 && hour < 8) return 'dawn';
  if (hour >= 8 && hour < 17) return 'day';
  if (hour >= 17 && hour < 20) return 'dusk';
  return 'night';
}

// Relative frequency of each weather id; unknown ids get a neutral weight.
const WEATHER_WEIGHTS = {
  clear: 3, sunny: 3, fair: 3, calm: 2.5, cloudy: 2, overcast: 2,
  breeze: 2, windy: 1.4, rain: 1.2, fog: 1, mist: 1, storm: 0.6,
  snow: 0.8,
};

// rollWeather(rng, prevId) -> weather object. Weather tends to persist:
// 40% chance yesterday's weather carries over.
export function rollWeather(rng, prevId) {
  const prev = prevId ? WEATHER_BY_ID[prevId] : null;
  if (prev && rng.chance(0.4)) return prev;
  return rng.weighted(WEATHERS, (w) => WEATHER_WEIGHTS[w.id] || 1);
}

// formatClock(hourFloat) -> 'HH:MM' (24h, wraps past midnight).
export function formatClock(hourFloat) {
  const totalMinutes = Math.floor((((Number(hourFloat) % 24) + 24) % 24) * 60);
  const hh = Math.floor(totalMinutes / 60);
  const mm = totalMinutes % 60;
  return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
}

// Harbor weather: how eagerly fish bite, and how often the rare ones stir.
export const WEATHERS = [
  { id:'clear', name:'Clear', glyph:'☀️', biteMult:1.0, rareMult:1.0, desc:'A calm, bright harbor; the bell carries far.' },
  { id:'breeze', name:'Sea Breeze', glyph:'🌬️', biteMult:1.15, rareMult:1.05, desc:'A kind wind ruffles the water and wakes the fish.' },
  { id:'fog', name:'Harbor Fog', glyph:'🌫️', biteMult:0.9, rareMult:1.35, desc:'Fog swallows the buoys; shy, rare things move unseen.' },
  { id:'rain', name:'Soft Rain', glyph:'🌧️', biteMult:1.25, rareMult:1.15, desc:'Rain stipples the surface and the fish rise to meet it.' },
  { id:'storm', name:'Storm', glyph:'⛈️', biteMult:0.75, rareMult:1.6, desc:'The bell tolls wild; only bold fish — and bold keepers — stay out.' },
];

export const WEATHER_BY_ID = Object.fromEntries(WEATHERS.map((w) => [w.id, w]));

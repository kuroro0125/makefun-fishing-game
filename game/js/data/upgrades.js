// Keeper upgrades bought once at the bell house; value scales the effect.
export const UPGRADES = [
  { id:'ice-cooler', name:'Ice Cooler', cost:300, desc:'Fish stay fresh and sell for 15% more.', glyph:'🧊', effect:'cooler', value:0.15 },
  { id:'brass-cooler', name:'Brass-Banded Cooler', cost:900, desc:'A finer cooler; fish sell for 30% more.', glyph:'🧊', effect:'cooler', value:0.30 },
  { id:'harbor-lamp', name:'Harbor Lamp', cost:450, desc:'Lamplight draws the shy ones in: rare-or-better fish bite 25% more often.', glyph:'🏮', effect:'lamp', value:0.25 },
  { id:'wading-boots', name:'Wading Boots', cost:350, desc:'Sure footing: every cast lands truer (cast quality up), so it fishes deeper water.', glyph:'🥾', effect:'boots', value:0.15 },
  { id:'bell-charm', name:'Bell Charm', cost:600, desc:'A tiny tolling charm: every catch scores 15% more points.', glyph:'🔔', effect:'charm', value:0.15 },
  { id:'rowboat', name:'Keeper\'s Rowboat', cost:1200, desc:'Reach better water: spot unlocks cost 20% less.', glyph:'🛶', effect:'boat', value:0.20 },
  { id:'landing-net', name:'Landing Net', cost:750, desc:'A wide net at the ready: your window to set the hook on a bite lasts 0.2s longer.', glyph:'🥅', effect:'net', value:0.20 },
  { id:'tollkeepers-lamp', name:"Tollkeeper's Lamp", cost:1800, desc:'The great lamp: rare-or-better fish bite 50% more often.', glyph:'💡', effect:'lamp', value:0.50 },
];

export const UPGRADE_BY_ID = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));

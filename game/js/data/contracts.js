// Daily harbor contracts posted on the bell-house board.
export const CONTRACTS = [
  { id:'sardine-supper', title:'Sardine Supper', desc:'Catch 3 Bell Sardines for the ferry crew\'s supper.', kind:'species', target:'bell-sardine', need:3, reward:60, spot:'bell-pier' },
  { id:'pier-patrol', title:'Pier Patrol', desc:'Land 5 fish of any kind today.', kind:'count', target:'', need:5, reward:70, spot:'' },
  { id:'bream-for-brass', title:'Bream for Brass', desc:'Catch 2 Brass Bream; the smith pays in polished coin.', kind:'species', target:'brass-bream', need:2, reward:110, spot:'' },
  { id:'heavy-basket', title:'Heavy Basket', desc:'Bring in 8 kg of fish in total today.', kind:'weight', target:'', need:8, reward:120, spot:'' },
  { id:'mackerel-rush', title:'Mackerel Rush', desc:'Catch 3 Lantern Mackerel at the wharf.', kind:'species', target:'lantern-mackerel', need:3, reward:140, spot:'lantern-wharf' },
  { id:'something-rare', title:'Something Rare', desc:'Catch 1 rare-or-better fish for the harbor log.', kind:'rarity', target:'rare', need:1, reward:160, spot:'' },
  { id:'millrace-dinner', title:'Millrace Dinner', desc:'Catch 3 Millrace Dace below the mill.', kind:'species', target:'millrace-dace', need:3, reward:80, spot:'millrace-bend' },
  { id:'copper-flash', title:'Copper Flash', desc:'Catch 2 Copper Trout; mind the leap.', kind:'species', target:'copper-trout', need:2, reward:170, spot:'millrace-bend' },
  { id:'market-day', title:'Market Day', desc:'Sell fish worth 300 coins in total today.', kind:'value', target:'', need:300, reward:150, spot:'' },
  { id:'reef-colors', title:'Reef Colors', desc:'Catch 4 fish at Coral Bell Reef.', kind:'count', target:'', need:4, reward:180, spot:'coral-bell-reef' },
  { id:'snapper-order', title:'Snapper Order', desc:'Catch 2 Sailfin Snapper for the inn\'s evening menu.', kind:'species', target:'sailfin-snapper', need:2, reward:220, spot:'' },
  { id:'big-one', title:'The Big One', desc:'Bring in 25 kg of fish in total today.', kind:'weight', target:'', need:25, reward:320, spot:'' },
  { id:'epic-tale', title:'An Epic Tale', desc:'Catch 1 epic-or-better fish; the bell house wants the story.', kind:'rarity', target:'epic', need:1, reward:420, spot:'' },
  { id:'deep-lights', title:'Deep Lights', desc:'Catch 3 Lanternfish beyond the blackwater bell.', kind:'species', target:'lanternfish', need:3, reward:260, spot:'blackwater-bell' },
  { id:'grand-market', title:'Grand Market', desc:'Sell fish worth 900 coins in total today.', kind:'value', target:'', need:900, reward:450, spot:'' },
  { id:'legend-whisper', title:'Legend Whisper', desc:'Catch 1 legendary fish. The whole harbor will hear of it.', kind:'rarity', target:'legendary', need:1, reward:1000, spot:'' },
];

export const CONTRACT_BY_ID = Object.fromEntries(CONTRACTS.map((c) => [c.id, c]));

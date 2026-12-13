// Rods the keeper can earn, from a borrowed cane pole to the Tollkeeper's own.
export const RODS = [
  { id:'cane-pole', name:'Borrowed Cane Pole', cost:0, power:1.0, line:1.0, control:1.0, desc:'The harbor lends it free. It has caught a thousand sardines and one boot.', glyph:'🎣' },
  { id:'pier-rod', name:'Pier Rod', cost:180, power:1.15, line:1.12, control:1.1, desc:'A honest fiberglass rod with brass guides, made for wharf work.', glyph:'🎣' },
  { id:'millrace-fly', name:'Millrace Fly Rod', cost:420, power:1.25, line:1.18, control:1.35, desc:'Light and forgiving; tension melts away when you ease off.', glyph:'🪶' },
  { id:'reef-rod', name:'Reef Rod', cost:950, power:1.45, line:1.35, control:1.25, desc:'Short, stiff, and stubborn — built to turn grouper away from the coral.', glyph:'🪸' },
  { id:'deepwater-rod', name:'Deepwater Rod', cost:2000, power:1.7, line:1.55, control:1.4, desc:'A winch of a rod for hauling heavy things up from the black water.', glyph:'⚓' },
  { id:'tollkeeper-rod', name:"Tollkeeper's Rod", cost:4200, power:2.0, line:1.85, control:1.65, desc:'Bell-brass fittings, a handle worn smooth by a century of keepers.', glyph:'🔔' },
];

export const ROD_BY_ID = Object.fromEntries(RODS.map((r) => [r.id, r]));

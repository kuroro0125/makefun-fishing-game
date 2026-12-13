// Baits sold at the harbor stall; tags decide which species take notice.
export const BAITS = [
  { id:'plain-bread', name:'Plain Bread', cost:0, tags:['bread','chum'], attract:1.0, starterStock:20, desc:'Yesterday\'s loaf, torn into soft pellets. Free, and fish know it.', glyph:'🍞' },
  { id:'garden-worm', name:'Garden Worm', cost:6, tags:['worm'], attract:1.2, desc:'Fat worms from behind the bell house; river fish cannot resist.', glyph:'🪱' },
  { id:'harbor-shrimp', name:'Harbor Shrimp', cost:10, tags:['shrimp'], attract:1.3, desc:'Pink shrimp netted off the pier at first light.', glyph:'🦐' },
  { id:'weed-bundle', name:'Weed Bundle', cost:8, tags:['weed','bread'], attract:1.15, desc:'Green harbor weed wrapped around a bread core, for grazing mullet.', glyph:'🌿' },
  { id:'crab-chunk', name:'Crab Chunk', cost:16, tags:['crab'], attract:1.45, desc:'Cracked shore crab; bream, rays, and grouper all come looking.', glyph:'🦀' },
  { id:'squid-strip', name:'Squid Strip', cost:18, tags:['squid'], attract:1.5, desc:'Tough, bright strips that stay on the hook through a long fight.', glyph:'🦑' },
  { id:'brass-spoon', name:'Brass Spoon Lure', cost:26, tags:['shiny'], attract:1.6, desc:'A little bell-brass spoon that flashes like a fleeing sardine.', glyph:'✨' },
  { id:'glow-lure', name:'Glow Lure', cost:40, tags:['glow','shiny'], attract:1.8, desc:'Painted with harbor phosphor; deep things rise to answer its light.', glyph:'💡' },
];

export const BAIT_BY_ID = Object.fromEntries(BAITS.map((b) => [b.id, b]));

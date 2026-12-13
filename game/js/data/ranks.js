// Harbor keeper ranks earned by lifetime score, from first cast to legend.
export const RANKS = [
  { minScore:0, title:'Bell Ringer' },
  { minScore:500, title:'Pier Hand' },
  { minScore:1500, title:'Harbor Angler' },
  { minScore:3500, title:'Reef Walker' },
  { minScore:7000, title:'Deepwater Keeper' },
  { minScore:13000, title:'Master of the Bells' },
  { minScore:24000, title:'Tollkeeper' },
  { minScore:45000, title:'Legend of Tidebell' },
];

export function rankFor(score) {
  let current = RANKS[0];
  for (const rank of RANKS) {
    if (score >= rank.minScore) current = rank;
  }
  return current;
}

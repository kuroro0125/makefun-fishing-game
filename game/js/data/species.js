// Aggregates all habitat species tables into one lookup for the harbor log.
import { PIER_SPECIES } from './species-pier.js';
import { RIVER_SPECIES } from './species-river.js';
import { REEF_SPECIES } from './species-reef.js';
import { DEEP_SPECIES } from './species-deep.js';

export const ALL_SPECIES = [
  ...PIER_SPECIES,
  ...RIVER_SPECIES,
  ...REEF_SPECIES,
  ...DEEP_SPECIES,
];

export const SPECIES_BY_ID = Object.fromEntries(ALL_SPECIES.map((s) => [s.id, s]));

export function speciesOfHabitat(habitat) {
  return ALL_SPECIES.filter((s) => s.habitat === habitat);
}

// Type colors + generation-correct type effectiveness chart.

export const TYPE_COLORS: Record<string, string> = {
  normal: '#9fa19f', fire: '#ee7f30', water: '#4f8fe6', electric: '#f2c31d', grass: '#5fb648',
  ice: '#5fcfe0', fighting: '#d0473d', poison: '#a04fc4', ground: '#b98a43', flying: '#86a8ee',
  psychic: '#ec5a8a', bug: '#99ad1e', rock: '#b5a66c', ghost: '#6c5aa3', dragon: '#5a6ce3',
  dark: '#5b4c47', steel: '#6aa1b8', fairy: '#e690e6',
};

const ALL_TYPES = Object.keys(TYPE_COLORS);

// [super effective against, not very effective against, no effect on]
const MODERN: Record<string, [string[], string[], string[]]> = {
  normal: [[], ['rock', 'steel'], ['ghost']],
  fire: [['grass', 'ice', 'bug', 'steel'], ['fire', 'water', 'rock', 'dragon'], []],
  water: [['fire', 'ground', 'rock'], ['water', 'grass', 'dragon'], []],
  electric: [['water', 'flying'], ['electric', 'grass', 'dragon'], ['ground']],
  grass: [['water', 'ground', 'rock'], ['fire', 'grass', 'poison', 'flying', 'bug', 'dragon', 'steel'], []],
  ice: [['grass', 'ground', 'flying', 'dragon'], ['fire', 'water', 'ice', 'steel'], []],
  fighting: [['normal', 'ice', 'rock', 'dark', 'steel'], ['poison', 'flying', 'psychic', 'bug', 'fairy'], ['ghost']],
  poison: [['grass', 'fairy'], ['poison', 'ground', 'rock', 'ghost'], ['steel']],
  ground: [['fire', 'electric', 'poison', 'rock', 'steel'], ['grass', 'bug'], ['flying']],
  flying: [['grass', 'fighting', 'bug'], ['electric', 'rock', 'steel'], []],
  psychic: [['fighting', 'poison'], ['psychic', 'steel'], ['dark']],
  bug: [['grass', 'psychic', 'dark'], ['fire', 'fighting', 'poison', 'flying', 'ghost', 'steel', 'fairy'], []],
  rock: [['fire', 'ice', 'flying', 'bug'], ['fighting', 'ground', 'steel'], []],
  ghost: [['psychic', 'ghost'], ['dark'], ['normal']],
  dragon: [['dragon'], ['steel'], ['fairy']],
  dark: [['psychic', 'ghost'], ['fighting', 'dark', 'fairy'], []],
  steel: [['ice', 'rock', 'fairy'], ['fire', 'water', 'electric', 'steel'], []],
  fairy: [['fighting', 'dragon', 'dark'], ['fire', 'poison', 'steel'], []],
};

/** Attack types that exist in a generation (Fairy arrived in Gen 6). */
export const typesForGen = (gen: number) => (gen >= 6 ? ALL_TYPES : ALL_TYPES.filter((t) => t !== 'fairy'));

function multiplier(atk: string, def: string, gen: number): number {
  const [se, nve, im] = MODERN[atk];
  if (im.includes(def)) return 0;
  if (se.includes(def)) return 2;
  if (nve.includes(def)) return 0.5;
  // Before Gen 6, Steel also resisted Ghost and Dark.
  if (gen < 6 && def === 'steel' && (atk === 'ghost' || atk === 'dark')) return 0.5;
  return 1;
}

/** How much damage each attacking type does to a Pokémon with these types. */
export function defensiveMatchups(defTypes: string[], gen: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const atk of typesForGen(gen)) {
    out[atk] = defTypes.reduce((m, d) => m * multiplier(atk, d, gen), 1);
  }
  return out;
}

/** Quick fix for list rows: before Gen 6, Fairy types were Normal (slot 1) or absent (slot 2). */
export function preFairyTypes(types: string[], gen: number): string[] {
  if (gen >= 6 || !types.includes('fairy')) return types;
  if (types[0] === 'fairy') return ['normal', ...types.slice(1)];
  return types.filter((t) => t !== 'fairy');
}

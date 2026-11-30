// Every game the app supports. `versionGroups` / `versions` / `pokedexes` are PokéAPI ids.
// The first version group is the "main" one; extra ones are DLC whose data we merge in.

export type Console = 'DS' | '3DS' | 'Switch';

export interface Game {
  id: string;
  name: string;
  console: Console;
  year: number;
  gen: number;
  region: string;
  versionGroups: string[];
  versions: string[];
  pokedexes: string[];
  colors: [string, string];
  /** Regional-form suffix to prefer, e.g. Alolan Vulpix in Sun & Moon. */
  regionalForm?: 'alola' | 'galar' | 'hisui' | 'paldea';
  hasAbilities: boolean;
  hasMegas: boolean;
}

export const GAMES: Game[] = [
  // ---------- Nintendo DS ----------
  {
    id: 'diamond-pearl', name: 'Diamond & Pearl', console: 'DS', year: 2006, gen: 4, region: 'Sinnoh',
    versionGroups: ['diamond-pearl'], versions: ['diamond', 'pearl'], pokedexes: ['original-sinnoh'],
    colors: ['#5b8def', '#e98fb8'], hasAbilities: true, hasMegas: false,
  },
  {
    id: 'platinum', name: 'Platinum', console: 'DS', year: 2008, gen: 4, region: 'Sinnoh',
    versionGroups: ['platinum'], versions: ['platinum'], pokedexes: ['extended-sinnoh'],
    colors: ['#7d828f', '#d4b26a'], hasAbilities: true, hasMegas: false,
  },
  {
    id: 'heartgold-soulsilver', name: 'HeartGold & SoulSilver', console: 'DS', year: 2009, gen: 4, region: 'Johto',
    versionGroups: ['heartgold-soulsilver'], versions: ['heartgold', 'soulsilver'], pokedexes: ['updated-johto'],
    colors: ['#dca321', '#a7b2c2'], hasAbilities: true, hasMegas: false,
  },
  {
    id: 'black-white', name: 'Black & White', console: 'DS', year: 2010, gen: 5, region: 'Unova',
    versionGroups: ['black-white'], versions: ['black', 'white'], pokedexes: ['original-unova'],
    colors: ['#2b2b2e', '#d9d9de'], hasAbilities: true, hasMegas: false,
  },
  {
    id: 'black-2-white-2', name: 'Black 2 & White 2', console: 'DS', year: 2012, gen: 5, region: 'Unova',
    versionGroups: ['black-2-white-2'], versions: ['black-2', 'white-2'], pokedexes: ['updated-unova'],
    colors: ['#30455c', '#c9dcef'], hasAbilities: true, hasMegas: false,
  },
  // ---------- Nintendo 3DS ----------
  {
    id: 'x-y', name: 'X & Y', console: '3DS', year: 2013, gen: 6, region: 'Kalos',
    versionGroups: ['x-y'], versions: ['x', 'y'], pokedexes: ['kalos-central', 'kalos-coastal', 'kalos-mountain'],
    colors: ['#2f6fd6', '#d63a3a'], hasAbilities: true, hasMegas: true,
  },
  {
    id: 'omega-ruby-alpha-sapphire', name: 'Omega Ruby & Alpha Sapphire', console: '3DS', year: 2014, gen: 6, region: 'Hoenn',
    versionGroups: ['omega-ruby-alpha-sapphire'], versions: ['omega-ruby', 'alpha-sapphire'], pokedexes: ['updated-hoenn'],
    colors: ['#d33a2c', '#2a6fd1'], hasAbilities: true, hasMegas: true,
  },
  {
    id: 'sun-moon', name: 'Sun & Moon', console: '3DS', year: 2016, gen: 7, region: 'Alola',
    versionGroups: ['sun-moon'], versions: ['sun', 'moon'], pokedexes: ['original-alola'],
    colors: ['#f29b1d', '#6c4bc4'], regionalForm: 'alola', hasAbilities: true, hasMegas: true,
  },
  {
    id: 'ultra-sun-ultra-moon', name: 'Ultra Sun & Ultra Moon', console: '3DS', year: 2017, gen: 7, region: 'Alola',
    versionGroups: ['ultra-sun-ultra-moon'], versions: ['ultra-sun', 'ultra-moon'], pokedexes: ['updated-alola'],
    colors: ['#f26b1d', '#3a3fc4'], regionalForm: 'alola', hasAbilities: true, hasMegas: true,
  },
  // ---------- Nintendo Switch ----------
  {
    id: 'lets-go', name: "Let's Go, Pikachu! & Eevee!", console: 'Switch', year: 2018, gen: 7, region: 'Kanto',
    versionGroups: ['lets-go-pikachu-lets-go-eevee'], versions: ['lets-go-pikachu', 'lets-go-eevee'], pokedexes: ['letsgo-kanto'],
    colors: ['#f5c518', '#b07a45'], hasAbilities: false, hasMegas: true,
  },
  {
    id: 'sword-shield', name: 'Sword & Shield', console: 'Switch', year: 2019, gen: 8, region: 'Galar',
    versionGroups: ['sword-shield', 'the-isle-of-armor', 'the-crown-tundra'],
    versions: ['sword', 'shield', 'the-isle-of-armor-sword', 'the-isle-of-armor-shield', 'the-crown-tundra-sword', 'the-crown-tundra-shield'],
    pokedexes: ['galar', 'isle-of-armor', 'crown-tundra'],
    colors: ['#3aa6e0', '#e0337a'], regionalForm: 'galar', hasAbilities: true, hasMegas: false,
  },
  {
    id: 'bdsp', name: 'Brilliant Diamond & Shining Pearl', console: 'Switch', year: 2021, gen: 8, region: 'Sinnoh',
    versionGroups: ['brilliant-diamond-shining-pearl'], versions: ['brilliant-diamond', 'shining-pearl'], pokedexes: ['original-sinnoh'],
    colors: ['#4f8be8', '#e98fb8'], hasAbilities: true, hasMegas: false,
  },
  {
    id: 'legends-arceus', name: 'Legends: Arceus', console: 'Switch', year: 2022, gen: 8, region: 'Hisui',
    versionGroups: ['legends-arceus'], versions: ['legends-arceus'], pokedexes: ['hisui'],
    colors: ['#5d6e4c', '#d9c38a'], regionalForm: 'hisui', hasAbilities: false, hasMegas: false,
  },
  {
    id: 'scarlet-violet', name: 'Scarlet & Violet', console: 'Switch', year: 2022, gen: 9, region: 'Paldea',
    versionGroups: ['scarlet-violet', 'the-teal-mask', 'the-indigo-disk'],
    versions: ['scarlet', 'violet', 'the-teal-mask-scarlet', 'the-teal-mask-violet', 'the-indigo-disk-scarlet', 'the-indigo-disk-violet'],
    pokedexes: ['paldea', 'kitakami', 'blueberry'],
    colors: ['#e2442f', '#7a3fc0'], regionalForm: 'paldea', hasAbilities: true, hasMegas: false,
  },
  {
    id: 'legends-za', name: 'Legends: Z-A', console: 'Switch', year: 2025, gen: 9, region: 'Kalos',
    versionGroups: ['legends-za', 'mega-dimension'], versions: ['legends-za', 'mega-dimension'], pokedexes: ['lumiose-city', 'hyperspace'],
    colors: ['#1fb67a', '#e3c52a'], hasAbilities: true, hasMegas: true,
  },
  {
    id: 'champions', name: 'Champions', console: 'Switch', year: 2026, gen: 9, region: 'Battle',
    versionGroups: ['champions'], versions: ['champions'], pokedexes: ['champions'],
    colors: ['#e8402a', '#1d2b53'], hasAbilities: true, hasMegas: true,
  },
];

export const CONSOLES: Console[] = ['DS', '3DS', 'Switch'];

/** Games that have a Guide (recommended teams in public/recs). The rest have no location data or no gyms. */
export const GUIDE_GAMES = new Set([
  'diamond-pearl', 'platinum', 'heartgold-soulsilver', 'black-white', 'black-2-white-2', 'x-y',
  'omega-ruby-alpha-sapphire', 'sun-moon', 'ultra-sun-ultra-moon', 'lets-go', 'sword-shield', 'bdsp',
]);

export const gameById = (id: string | null) => GAMES.find((g) => g.id === id) ?? null;

// Chronological order of PokéAPI version groups, used to work out which
// historical move values (power, accuracy, type) apply to a given game.
export const VG_ORDER = [
  'red-blue', 'yellow', 'gold-silver', 'crystal', 'ruby-sapphire', 'emerald', 'firered-leafgreen',
  'diamond-pearl', 'platinum', 'heartgold-soulsilver', 'black-white', 'black-2-white-2', 'x-y',
  'omega-ruby-alpha-sapphire', 'sun-moon', 'ultra-sun-ultra-moon', 'lets-go-pikachu-lets-go-eevee',
  'sword-shield', 'the-isle-of-armor', 'the-crown-tundra', 'brilliant-diamond-shining-pearl',
  'legends-arceus', 'scarlet-violet', 'the-teal-mask', 'the-indigo-disk', 'legends-za', 'mega-dimension', 'champions',
];

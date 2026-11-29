// Talks to PokéAPI. Every response is saved in the browser's Cache Storage,
// so anything you've looked at once loads instantly (and works offline) next time.

import type { Game } from './games';
import { VG_ORDER } from './games';
import { preFairyTypes } from './types';

const BASE = 'https://pokeapi.co/api/v2/';
const CACHE_NAME = 'pokeapi-v1';
const memory = new Map<string, Promise<any>>();

export function getJSON<T = any>(path: string): Promise<T> {
  const url = path.startsWith('http') ? path : BASE + path;
  const hit = memory.get(url);
  if (hit) return hit;
  const p = (async () => {
    const cache = 'caches' in window ? await caches.open(CACHE_NAME).catch(() => null) : null;
    const cached = await cache?.match(url);
    if (cached) return cached.json();
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${res.status} for ${url}`);
    await cache?.put(url, res.clone()).catch(() => {});
    return res.json();
  })();
  memory.set(url, p);
  p.catch(() => memory.delete(url));
  return p;
}

/** Runs `fn` over items with at most `limit` requests in flight. */
export async function pool<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx]);
    }
  });
  await Promise.all(workers);
  return out;
}

export const idFromUrl = (url: string) => Number(url.split('/').filter(Boolean).pop());
export const genNumber = (genName: string) =>
  ({ i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10 } as Record<string, number>)[
    genName.replace('generation-', '')
  ] ?? 99;
export const vgIndex = (vg: string) => {
  const i = VG_ORDER.indexOf(vg);
  return i === -1 ? 999 : i;
};

const KEEP_HYPHEN = new Set(['ho-oh', 'porygon-z', 'jangmo-o', 'hakamo-o', 'kommo-o', 'wo-chien', 'chien-pao', 'ting-lu', 'chi-yu']);
const SPECIAL: Record<string, string> = {
  'nidoran-f': 'Nidoran♀', 'nidoran-m': 'Nidoran♂', 'mr-mime': 'Mr. Mime', 'mime-jr': 'Mime Jr.', 'mr-rime': 'Mr. Rime',
  farfetchd: 'Farfetch’d', sirfetchd: 'Sirfetch’d', 'type-null': 'Type: Null', flabebe: 'Flabébé',
};

/** "route-201" -> "Route 201", with a few Pokémon-name special cases. */
export function pretty(slug: string): string {
  if (SPECIAL[slug]) return SPECIAL[slug];
  const words = KEEP_HYPHEN.has(slug) ? [slug] : slug.split('-');
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

export const spriteUrl = (pokemonId: number) =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${pokemonId}.png`;
export const artworkUrl = (pokemonId: number) =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${pokemonId}.png`;

// ---------- List data ----------

export interface DexEntry {
  speciesId: number;
  name: string; // species slug
  pokemonId: number; // which form to show
  types: string[];
}

const TYPE_NAMES = [
  'normal', 'fire', 'water', 'electric', 'grass', 'ice', 'fighting', 'poison', 'ground',
  'flying', 'psychic', 'bug', 'rock', 'ghost', 'dragon', 'dark', 'steel', 'fairy',
];

interface TypeIndex {
  byName: Map<string, { id: number; types: string[] }>;
  names: string[];
}
let typeIndex: Promise<TypeIndex> | null = null;

/** 18 requests give us every Pokémon's types, instead of one request per Pokémon. */
function loadTypeIndex(): Promise<TypeIndex> {
  typeIndex ??= (async () => {
    const byName = new Map<string, { id: number; types: string[]; slots: string[] }>();
    const all = await Promise.all(TYPE_NAMES.map((t) => getJSON(`type/${t}`)));
    all.forEach((data, i) => {
      for (const { pokemon, slot } of data.pokemon as { pokemon: { name: string; url: string }; slot: number }[]) {
        const e = byName.get(pokemon.name) ?? { id: idFromUrl(pokemon.url), types: [], slots: [] };
        e.slots[slot - 1] = TYPE_NAMES[i];
        e.types = e.slots.filter(Boolean);
        byName.set(pokemon.name, e);
      }
    });
    return { byName, names: [...byName.keys()] };
  })();
  return typeIndex;
}

function resolveForm(idx: TypeIndex, species: string, speciesId: number, game: Game) {
  if (game.regionalForm) {
    const regional = idx.names.find((n) => n.startsWith(`${species}-${game.regionalForm}`));
    if (regional) return idx.byName.get(regional)!;
  }
  return (
    idx.byName.get(species) ??
    [...idx.byName.values()].find((v) => v.id === speciesId) ??
    idx.byName.get(idx.names.find((n) => n.startsWith(species + '-')) ?? '') ?? { id: speciesId, types: [] }
  );
}

/** Pokémon in this game's regional Pokédex(es), in in-game order. */
export async function loadGameDex(game: Game): Promise<DexEntry[]> {
  const [idx, ...dexes] = await Promise.all([loadTypeIndex(), ...game.pokedexes.map((d) => getJSON(`pokedex/${d}`))]);
  const seen = new Set<number>();
  const out: DexEntry[] = [];
  for (const dex of dexes) {
    for (const e of dex.pokemon_entries) {
      const speciesId = idFromUrl(e.pokemon_species.url);
      if (seen.has(speciesId)) continue;
      seen.add(speciesId);
      const form = resolveForm(idx, e.pokemon_species.name, speciesId, game);
      out.push({ speciesId, name: e.pokemon_species.name, pokemonId: form.id, types: preFairyTypes(form.types, game.gen) });
    }
  }
  return out;
}

/** Every Pokémon that existed up to this game's generation (National Dex). */
export async function loadNationalDex(game: Game): Promise<DexEntry[]> {
  const [idx, list, gen] = await Promise.all([
    loadTypeIndex(),
    getJSON('pokemon-species?limit=2000'),
    getJSON(`generation/${game.gen}`),
  ]);
  const maxId = Math.max(...gen.pokemon_species.map((s: { url: string }) => idFromUrl(s.url)));
  return (list.results as { name: string; url: string }[])
    .map((s) => ({ name: s.name, speciesId: idFromUrl(s.url) }))
    .filter((s) => s.speciesId <= maxId)
    .sort((a, b) => a.speciesId - b.speciesId)
    .map((s) => {
      const form = resolveForm(idx, s.name, s.speciesId, game);
      return { ...s, pokemonId: form.id, types: preFairyTypes(form.types, game.gen) };
    });
}

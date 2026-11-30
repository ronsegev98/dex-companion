// Turns raw PokéAPI data into "what is true in the game you're playing".

import type { Game } from './games';
import { genNumber, getJSON, pretty, vgIndex, idFromUrl } from './api';

type Named = { name: string; url: string };

// ---------- Types / abilities / stats as they were in this generation ----------

export function typesInGame(pokemon: any, game: Game): string[] {
  const past = [...(pokemon.past_types ?? [])].sort(
    (a: any, b: any) => genNumber(a.generation.name) - genNumber(b.generation.name),
  );
  const match = past.find((p: any) => genNumber(p.generation.name) >= game.gen);
  const list = match ? match.types : pokemon.types;
  return [...list].sort((a: any, b: any) => a.slot - b.slot).map((t: any) => t.type.name);
}

export interface AbilityRef { name: string; url: string; hidden: boolean }

export function abilitiesInGame(pokemon: any, game: Game): AbilityRef[] {
  const bySlot = new Map<number, AbilityRef | null>();
  for (const a of pokemon.abilities) bySlot.set(a.slot, { name: a.ability.name, url: a.ability.url, hidden: a.is_hidden });
  const past = [...(pokemon.past_abilities ?? [])]
    .filter((p: any) => genNumber(p.generation.name) >= game.gen)
    .sort((a: any, b: any) => genNumber(b.generation.name) - genNumber(a.generation.name));
  for (const p of past) {
    for (const a of p.abilities) {
      bySlot.set(a.slot, a.ability ? { name: a.ability.name, url: a.ability.url, hidden: a.is_hidden } : null);
    }
  }
  return [...bySlot.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, v]) => v)
    .filter((v): v is AbilityRef => !!v && !(v.hidden && game.gen < 5));
}

export const STAT_LABELS: Record<string, string> = {
  hp: 'HP', attack: 'Attack', defense: 'Defense', 'special-attack': 'Sp. Atk', 'special-defense': 'Sp. Def', speed: 'Speed',
};

export function statsInGame(pokemon: any, game: Game) {
  const stats = new Map<string, { base: number; effort: number }>();
  for (const s of pokemon.stats) stats.set(s.stat.name, { base: s.base_stat, effort: s.effort });
  const past = [...(pokemon.past_stats ?? [])]
    .filter((p: any) => genNumber(p.generation.name) >= game.gen)
    .sort((a: any, b: any) => genNumber(b.generation.name) - genNumber(a.generation.name));
  for (const p of past) {
    for (const s of p.stats) {
      if (stats.has(s.stat.name)) stats.set(s.stat.name, { base: s.base_stat, effort: s.effort });
    }
  }
  return Object.keys(STAT_LABELS).map((k) => ({ key: k, label: STAT_LABELS[k], ...(stats.get(k) ?? { base: 0, effort: 0 }) }));
}

/** Does this Pokémon form exist in the game? (It has moves there, or it's a Mega in a Mega game.) */
export function formAvailable(pokemon: any, game: Game): boolean {
  if (/-mega|-primal/.test(pokemon.name)) return game.hasMegas;
  return pokemon.moves.some((m: any) =>
    m.version_group_details.some((d: any) => game.versionGroups.includes(d.version_group.name)),
  );
}

// ---------- Moves ----------

export type MoveMethod = 'level-up' | 'machine' | 'egg' | 'tutor' | 'other';
export const METHOD_LABELS: Record<MoveMethod, string> = {
  'level-up': 'Level up', machine: 'TM', egg: 'Egg', tutor: 'Tutor', other: 'Other',
};

export interface LearnedMove { name: string; url: string; method: MoveMethod; level: number }

export function movesInGame(pokemon: any, game: Game): LearnedMove[] {
  const best = new Map<string, LearnedMove>();
  for (const m of pokemon.moves) {
    for (const d of m.version_group_details) {
      if (!game.versionGroups.includes(d.version_group.name)) continue;
      const raw = d.move_learn_method.name;
      const method: MoveMethod = (['level-up', 'machine', 'egg', 'tutor'] as string[]).includes(raw) ? raw : 'other';
      const key = `${method}:${m.move.name}`;
      const level = d.level_learned_at ?? 0;
      const prev = best.get(key);
      if (!prev || level < prev.level) best.set(key, { name: m.move.name, url: m.move.url, method, level });
    }
  }
  return [...best.values()].sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
}

export interface MoveInfo { name: string; type: string; category: string; power: number | null; accuracy: number | null; pp: number | null }

/** Move stats as they were in this game (e.g. Tackle was 35 power in Platinum). */
export async function moveInfo(url: string, game: Game): Promise<MoveInfo> {
  const m = await getJSON(url);
  let power = m.power, accuracy = m.accuracy, pp = m.pp, type = m.type.name;
  const gameIdx = vgIndex(game.versionGroups[0]);
  const past = [...(m.past_values ?? [])]
    .filter((p: any) => vgIndex(p.version_group.name) > gameIdx)
    .sort((a: any, b: any) => vgIndex(b.version_group.name) - vgIndex(a.version_group.name));
  // Walk from newest change back to the one right after our game.
  for (const p of past) {
    if (p.power !== null) power = p.power;
    if (p.accuracy !== null) accuracy = p.accuracy;
    if (p.pp !== null) pp = p.pp;
    if (p.type) type = p.type.name;
  }
  const en = m.names?.find((n: any) => n.language.name === 'en')?.name;
  return { name: en ?? pretty(m.name), type, category: m.damage_class?.name ?? 'status', power, accuracy, pp };
}

/** "TM24", "HM03" or "TR08": the disc that teaches this move in this game (null if none). */
export async function machineLabel(moveUrl: string, game: Game): Promise<string | null> {
  const m = await getJSON(moveUrl);
  // Main game first, then its DLC (e.g. TMs added in The Indigo Disk).
  for (const vg of game.versionGroups) {
    const entry = m.machines?.find((x: any) => x.version_group.name === vg);
    if (entry) {
      const machine = await getJSON(entry.machine.url);
      const [, kind, num] = machine.item.name.match(/^([a-z]+)(\d+)$/) ?? [];
      return kind ? `${kind.toUpperCase()}${String(Number(num)).padStart(2, '0')}` : pretty(machine.item.name);
    }
  }
  return null;
}

const MACHINE_ORDER = ['TM', 'HM', 'TR'];
/** Sort key so lists read TM01…TM100, then HMs, then TRs, then anything without a number. */
export function machineSortKey(label: string | null | undefined): number {
  const m = label?.match(/^([A-Z]+)(\d+)$/);
  if (!m) return 1e9;
  const kind = MACHINE_ORDER.indexOf(m[1]);
  return (kind === -1 ? 9 : kind) * 1e4 + Number(m[2]);
}

// ---------- Evolution ----------

export interface EvoNode { speciesId: number; name: string; how: string; children: EvoNode[] }

const REGION_ADJ: Record<string, string> = { alola: 'Alolan', galar: 'Galarian', hisui: 'Hisuian', paldea: 'Paldean' };
const formSuffix = (form: string) => pretty(form.split('-').slice(1).join('-'));
const joinOr = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} or ${xs[xs.length - 1]}`);
const times = (n: number) => `${n} time${n === 1 ? '' : 's'}`;

/** One evolution rule in plain words, e.g. "Lv. 36" or "Use Rage Fist 20 times". */
function describe(d: any): string {
  const parts: string[] = [];
  const t = d.trigger?.name;
  const move = d.used_move ? pretty(d.used_move.name) : 'its signature move';
  if (t === 'level-up') parts.push(d.min_level ? `Lv. ${d.min_level}` : d.min_steps ? `Walk ${d.min_steps.toLocaleString('en-US')} steps with it following you, then level up` : 'Level up');
  else if (t === 'in-battle-level-up') parts.push(`Lv. ${d.min_level ?? '?'} (in battle)`);
  else if (t === 'use-item') parts.push(`Use ${pretty(d.item?.name ?? 'item')}`);
  else if (t === 'trade') parts.push('Trade');
  else if (t === 'shed') parts.push('Lv. 20 with a spare slot + Poké Ball');
  else if (t === 'spin') parts.push('Spin around');
  else if (t === 'use-move') parts.push(`Use ${move} ${times(d.min_move_count ?? 20)}`);
  else if (t === 'agile-style-move') parts.push(`Use ${move} in Agile Style ${times(d.min_move_count ?? 20)}`);
  else if (t === 'strong-style-move') parts.push(`Use ${move} in Strong Style ${times(d.min_move_count ?? 20)}`);
  else if (t === 'recoil-damage') parts.push(`Lose ${d.min_damage_taken ?? 294}+ HP from recoil`);
  else if (t === 'take-damage') parts.push(`Lose ${d.min_damage_taken ?? 49}+ HP in battle, then walk under the stone arch`);
  else if (t === 'three-critical-hits') parts.push('Land 3 critical hits in one battle');
  else if (t === 'three-defeated-bisharp') parts.push('Defeat 3 Bisharp that lead Pawniard, then level up');
  else if (t === 'gimmighoul-coins') parts.push('Level up with 999 Gimmighoul Coins');
  else if (t === 'tower-of-darkness') parts.push('Clear the Tower of Darkness');
  else if (t === 'tower-of-waters') parts.push('Clear the Tower of Waters');
  else if (t === 'other') parts.push('Special condition');
  else if (t) parts.push(pretty(t));
  if (d.held_label) parts.push(`holding ${d.held_label}`);
  else if (d.held_item) parts.push(`holding ${pretty(d.held_item.name)}`);
  if (d.trade_species) parts.push(`for ${pretty(d.trade_species.name)}`);
  if (d.min_happiness) parts.push('with high friendship');
  if (d.min_affection) parts.push('with high affection');
  if (d.min_beauty) parts.push('with high Beauty');
  if (d.known_move) parts.push(`knowing ${pretty(d.known_move.name)}`);
  if (d.known_move_type) parts.push(`knowing a ${pretty(d.known_move_type.name)} move`);
  if (d.location) parts.push(`${d.near_special_rock ? 'near the special rock at' : 'at'} ${pretty(d.location.name.replace(REGION_PREFIX, ''))}`);
  if (d.time_label) parts.push(`(${d.time_label})`);
  else if (d.time_of_day) parts.push(d.time_of_day === 'night' ? 'at night' : d.time_of_day === 'day' ? 'during the day' : `at ${d.time_of_day}`);
  if (d.gender === 1) parts.push('(female)');
  if (d.gender === 2) parts.push('(male)');
  if (d.party_species) parts.push(`with ${pretty(d.party_species.name)} in party`);
  if (d.party_type) parts.push(`with a ${pretty(d.party_type.name)} type in party`);
  if (d.relative_physical_stats === 1) parts.push('(Atk > Def)');
  if (d.relative_physical_stats === -1) parts.push('(Atk < Def)');
  if (d.relative_physical_stats === 0) parts.push('(Atk = Def)');
  if (d.needs_overworld_rain) parts.push('while raining');
  if (d.needs_multiplayer) parts.push('in a Union Circle');
  if (d.turn_upside_down) parts.push('with the console upside down');
  if (d.allowed_natures?.length) parts.push('(depends on Nature)');
  const region = d.required_pokemon_form?.name.match(/-(alola|galar|hisui|paldea)/)?.[1];
  if (region) parts.push(`(${REGION_ADJ[region]} form)`);
  if (d.required_pokemon_form?.name.endsWith('-own-tempo')) parts.push('(Own Tempo only)');
  if (d.form_label) parts.push(`→ ${d.form_label}`);
  return parts.join(' ');
}

/**
 * Many rules differ only by gender, time of day or held item (Alcremie has 21).
 * Merge those so the screen says "Spin around holding any Sweet (day, night or dusk)".
 */
function summarize(rules: any[]): string {
  // Name the resulting form when there are only a few (Lycanroc: Midday / Midnight / Dusk),
  // but not for Alcremie's 63 cream-and-sweet combinations. Male/female forms need no label.
  const forms = new Set(rules.map((d) => d.evolved_pokemon_form?.name).filter((n) => n && !/-(male|female)$/.test(n)));
  const showForm = forms.size > 1 && forms.size <= 4;
  if (showForm) rules = rules.map((d) => ({ ...d, form_label: d.evolved_pokemon_form ? formSuffix(d.evolved_pokemon_form.name) : '' }));
  const groups = new Map<string, { d: any; genders: Set<number>; times: Set<string>; items: Set<string> }>();
  for (const d of rules) {
    const key = describe({ ...d, gender: null, time_of_day: '', held_item: null });
    const g = groups.get(key) ?? { d, genders: new Set<number>(), times: new Set<string>(), items: new Set<string>() };
    if (d.gender) g.genders.add(d.gender);
    if (d.time_of_day) g.times.add(d.time_of_day);
    if (d.held_item) g.items.add(d.held_item.name);
    groups.set(key, g);
  }
  const lines = [...groups.values()].map(({ d, genders, times: ts, items }) => {
    const itemNames = [...items];
    const lastWords = new Set(itemNames.map((i) => i.split('-').pop()));
    const heldLabel = itemNames.length > 3 && lastWords.size === 1
      ? `any ${pretty([...lastWords][0]!)}`
      : joinOr(itemNames.map(pretty));
    return describe({
      ...d,
      gender: genders.size === 1 ? [...genders][0] : null, // both genders = gender doesn't matter
      time_of_day: ts.size === 1 ? [...ts][0] : '',
      time_label: ts.size > 1 ? joinOr([...ts]) : '',
      held_item: null,
      held_label: heldLabel,
    });
  });
  const unique = [...new Set(lines.filter(Boolean))];
  // Same rule, different outcome (Wormadam's cloak, Toxtricity's Nature): say the rule once.
  if (showForm && unique.length > 1) {
    const bases = new Set(unique.map((l) => l.replace(/ → .*$/, '')));
    if (bases.size === 1) return `${[...bases][0]} → ${joinOr(unique.map((l) => l.replace(/^.* → /, '')))}`;
  }
  return unique.join(' or ');
}

// Spin-off branches whose evolution rules shouldn't leak into the main-series timeline.
const SIDE_BRANCH = new Set([
  'brilliant-diamond-shining-pearl', 'legends-arceus', 'lets-go-pikachu-lets-go-eevee', 'legends-za', 'mega-dimension', 'champions',
]);

/**
 * Each evolution rule is tagged with the version group it started in and stays valid
 * until a newer rule replaces it. Returns null if the evolution didn't exist yet in this game.
 */
function evolutionText(details: any[], game: Game): string | null {
  if (!details?.length) return '';
  const gameIdx = vgIndex(game.versionGroups[0]);
  // PokéAPI tags Dusk Lycanroc as Sun & Moon, but Own Tempo Rockruff arrived in Ultra Sun & Ultra Moon.
  details = details.filter(
    (d) => !(d.required_pokemon_form?.name === 'rockruff-own-tempo' && gameIdx < vgIndex('ultra-sun-ultra-moon')),
  );
  const own = details.filter((d) => d.version_group && game.versionGroups.includes(d.version_group.name));
  let chosen = own;
  if (!own.length) {
    const untagged = details.filter((d) => !d.version_group);
    const past = details.filter(
      (d) => d.version_group && !SIDE_BRANCH.has(d.version_group.name) && vgIndex(d.version_group.name) <= gameIdx,
    );
    if (past.length) {
      const latest = Math.max(...past.map((d) => vgIndex(d.version_group.name)));
      chosen = past.filter((d) => vgIndex(d.version_group.name) === latest);
    } else if (untagged.length) {
      chosen = untagged;
    } else if (details.every((d) => vgIndex(d.version_group.name) > gameIdx)) {
      return null; // e.g. Sylveon in a Gen 4 game
    } else {
      chosen = details.filter((d) => d.is_default).length ? details.filter((d) => d.is_default) : details;
    }
  }
  return summarize(chosen);
}

export async function evolutionTree(chainUrl: string, game: Game): Promise<EvoNode> {
  const data = await getJSON(chainUrl);
  const walk = (link: any): EvoNode | null => {
    const how = evolutionText(link.evolution_details, game);
    if (how === null) return null;
    return {
      speciesId: idFromUrl(link.species.url),
      name: link.species.name,
      how,
      children: link.evolves_to.map(walk).filter((n: EvoNode | null): n is EvoNode => !!n),
    };
  };
  return walk(data.chain)!;
}

// ---------- Where to find it ----------

export interface Encounter { place: string; methods: string[]; minLv: number; maxLv: number; chance: number; versions: string[] }

const REGION_PREFIX = /^(kanto|johto|hoenn|sinnoh|unova|kalos|alola|galar|hisui|paldea|kitakami|blueberry)-/;

export async function encountersInGame(pokemon: any, game: Game): Promise<Encounter[]> {
  const data: any[] = await getJSON(pokemon.location_area_encounters);
  const out: Encounter[] = [];
  for (const area of data) {
    const vds = area.version_details.filter((v: any) => game.versions.includes(v.version.name));
    if (!vds.length) continue;
    const details = vds.flatMap((v: any) => v.encounter_details);
    out.push({
      place: pretty(area.location_area.name.replace(/-area$/, '').replace(REGION_PREFIX, '')),
      methods: [...new Set<string>(details.map((d: any) => pretty(d.method.name)))],
      minLv: Math.min(...details.map((d: any) => d.min_level)),
      maxLv: Math.max(...details.map((d: any) => d.max_level)),
      chance: Math.max(...vds.map((v: any) => v.max_chance)),
      versions: vds.map((v: any) => v.version.name),
    });
  }
  return out.sort((a, b) => a.place.localeCompare(b.place, undefined, { numeric: true }));
}

export const versionLabel = (v: string) => pretty(v.replace(/^the-(isle-of-armor|crown-tundra|teal-mask|indigo-disk)-/, ''));

export function flavorText(species: any, game: Game): string | null {
  const entries = species.flavor_text_entries.filter(
    (f: any) => f.language.name === 'en' && game.versions.includes(f.version.name),
  );
  const pick = entries[0] ?? species.flavor_text_entries.filter((f: any) => f.language.name === 'en').pop();
  return pick ? pick.flavor_text.replace(/[\f\n­]+/g, ' ').replace(/\s+/g, ' ') : null;
}

export async function abilityText(url: string, game: Game): Promise<string> {
  const a = await getJSON(url);
  const forGame = a.flavor_text_entries.find(
    (f: any) => f.language.name === 'en' && game.versionGroups.includes(f.version_group.name),
  );
  const any = a.flavor_text_entries.filter((f: any) => f.language.name === 'en').pop();
  const short = a.effect_entries?.find((e: any) => e.language.name === 'en')?.short_effect;
  return (forGame ?? any)?.flavor_text?.replace(/\s+/g, ' ') ?? short ?? '';
}

export type { Named };

// Builds the Guide's recommended teams for the DS/3DS games.
//
//   node scripts/recommend.mjs              (all games with a checkpoint file)
//   node scripts/recommend.mjs platinum     (one game)
//
// For each game version, each checkpoint (gym) and each starter, it works out which Pokémon you
// can have by then (wild/gift encounters in reachable areas, evolved as far as the level/items allow)
// and picks a balanced team of 6 that does well against that fight. Output: public/recs/<game>.json.
// PokéAPI responses are cached in scripts/.cache so re-runs are fast and offline-friendly.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = new URL('..', import.meta.url).pathname;
const CACHE = path.join(ROOT, 'scripts/.cache');
fs.mkdirSync(CACHE, { recursive: true });

// ---------- PokéAPI with a disk cache ----------
export async function get(p) {
  const url = p.startsWith('http') ? p : 'https://pokeapi.co/api/v2/' + p;
  const f = path.join(CACHE, crypto.createHash('md5').update(url).digest('hex') + '.json');
  if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8'));
  for (let i = 0; i < 4; i++) {
    const r = await fetch(url);
    if (r.ok) { const j = await r.json(); fs.writeFileSync(f, JSON.stringify(j)); return j; }
    if (r.status === 404) throw new Error('404 ' + url);
    await new Promise((res) => setTimeout(res, 1000 * (i + 1)));
  }
  throw new Error('failed ' + url);
}
export async function pool(items, n, fn) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } }));
  return out;
}
export const idFromUrl = (u) => Number(u.split('/').filter(Boolean).pop());
export const pretty = (s) => s.split('-').filter(Boolean).map((w, i) => (i && ['of', 'the', 'and'].includes(w) ? w : w[0].toUpperCase() + w.slice(1))).join(' ');

// ---------- Games (mirrors src/games.ts) ----------
export const GAMES = {
  'diamond-pearl': { gen: 4, vg: 'diamond-pearl', versions: ['diamond', 'pearl'] },
  platinum: { gen: 4, vg: 'platinum', versions: ['platinum'] },
  'heartgold-soulsilver': { gen: 4, vg: 'heartgold-soulsilver', versions: ['heartgold', 'soulsilver'] },
  // Black & White only has Unova Pokémon until after the Champion (older ones in the data are post-game).
  'black-white': {
    gen: 5, vg: 'black-white', versions: ['black', 'white'], minSpeciesId: 494,
    // The Striaton monkey isn't your pick: you get the one strong against your starter.
    fixedChoice: { group: 'dreamyard-area', byStarter: { snivy: 'pansear', tepig: 'panpour', oshawott: 'pansage' } },
  },
  'black-2-white-2': { gen: 5, vg: 'black-2-white-2', versions: ['black-2', 'white-2'] },
  // X & Y: Professor Sycamore also gives you one Kanto starter before the 3rd gym.
  'x-y': {
    gen: 6, vg: 'x-y', versions: ['x', 'y'], extraStarters: ['bulbasaur', 'charmander', 'squirtle'],
    // Sycamore lets you pick ONE Kanto starter, so the Guide asks which one you took.
    picker: { label: 'Your Kanto starter', group: 'lumiose-city-area', options: ['bulbasaur', 'charmander', 'squirtle'] },
  },
  'omega-ruby-alpha-sapphire': { gen: 6, vg: 'omega-ruby-alpha-sapphire', versions: ['omega-ruby', 'alpha-sapphire'] },
  // Alola's fossils are sold, so you can have more than one: not a one-time choice.
  // Switch games with PokéAPI encounter data.
  'lets-go': {
    gen: 7, vg: 'lets-go-pikachu-lets-go-eevee', versions: ['lets-go-pikachu', 'lets-go-eevee'],
    // Your partner is set by the version and never evolves; the Kanto starters are extra gifts you can all get.
    versionStarter: { 'lets-go-pikachu': 'pikachu', 'lets-go-eevee': 'eevee' }, partnerNeverEvolves: true,
    extraStarters: ['bulbasaur', 'charmander', 'squirtle'], maxSpecies: 151, // only the original 151 (+ Meltan) exist
    // Vermilion's gifts (Squirtle needs the Thunder Badge) are separate gifts, not a pick-one.
    freeChoiceAreas: ['vermilion-city-area'],
  },
  'sword-shield': {
    gen: 8, vg: 'sword-shield', versions: ['sword', 'shield'], maxSpecies: 898, regional: 'galar',
    // Badges cap the level of wild Pokémon you can catch (0 badges: Lv. 20, +5 per badge).
    catchCaps: [20, 25, 30, 35, 40, 45, 50, 55, 100],
  },
  // BD/SP has no encounter data in PokéAPI, but it's a faithful Diamond & Pearl remake:
  // same routes, same gym order, so we reuse D/P's map and encounters with BD/SP's own rules.
  bdsp: {
    gen: 8, vg: 'brilliant-diamond-shining-pearl', versions: ['brilliant-diamond', 'shining-pearl'], maxSpecies: 493,
    checkpointsFrom: 'diamond-pearl', encounterVersion: { 'brilliant-diamond': 'diamond', 'shining-pearl': 'pearl' },
  },
  'sun-moon': { gen: 7, vg: 'sun-moon', versions: ['sun', 'moon'], regional: 'alola', freeChoiceAreas: ['alola-route-8-fossil-restoration-center'] },
  'ultra-sun-ultra-moon': { gen: 7, vg: 'ultra-sun-ultra-moon', versions: ['ultra-sun', 'ultra-moon'], regional: 'alola', freeChoiceAreas: ['alola-route-8-fossil-restoration-center'] },
};
const VG_ORDER = [
  'red-blue', 'yellow', 'gold-silver', 'crystal', 'ruby-sapphire', 'emerald', 'firered-leafgreen',
  'diamond-pearl', 'platinum', 'heartgold-soulsilver', 'black-white', 'black-2-white-2', 'x-y',
  'omega-ruby-alpha-sapphire', 'sun-moon', 'ultra-sun-ultra-moon', 'lets-go-pikachu-lets-go-eevee',
  'sword-shield', 'the-isle-of-armor', 'the-crown-tundra', 'brilliant-diamond-shining-pearl',
  'legends-arceus', 'scarlet-violet', 'the-teal-mask', 'the-indigo-disk', 'legends-za', 'mega-dimension', 'champions',
];
const SIDE_BRANCH = new Set(['brilliant-diamond-shining-pearl', 'legends-arceus', 'lets-go-pikachu-lets-go-eevee', 'legends-za', 'mega-dimension', 'champions']);
const vgIndex = (vg) => { const i = VG_ORDER.indexOf(vg); return i === -1 ? 999 : i; };
const genNumber = (g) => ({ i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9 })[g.replace('generation-', '')] ?? 99;

// ---------- Type chart (same as src/types.ts) ----------
const CHART = {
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
function mult(atk, defTypes, gen) {
  return defTypes.reduce((m, d) => {
    const [se, nve, im] = CHART[atk];
    if (im.includes(d)) return 0;
    if (se.includes(d)) return m * 2;
    if (nve.includes(d)) return m * 0.5;
    if (gen < 6 && d === 'steel' && (atk === 'ghost' || atk === 'dark')) return m * 0.5;
    return m;
  }, 1);
}

// ---------- Encounter rules ----------
// Which `unlocks` key a method needs; null = always usable; missing = never counted.
const METHOD_GATE = {
  walk: null, 'dark-grass': null, 'grass-spots': null, 'cave-spots': null, 'bridge-spots': null,
  'yellow-flowers': null, 'purple-flowers': null, 'red-flowers': null, 'rough-terrain': null, horde: null,
  'ceiling-ambush': null, 'trash-can-ambush': null, 'rustling-bush-ambush': null, 'ground-ambush': null, 'sky-ambush': null,
  gift: null, 'gift-egg': null, static: null, 'berry-trees': null, // SOS calls left out: rare allies aren't a plan
  'old-rod': 'old-rod', 'good-rod': 'good-rod', 'super-rod': 'super-rod', 'super-rod-spots': 'super-rod',
  surf: 'surf', 'surf-spots': 'surf', 'bubbling-spots': 'surf',
  // Switch overworld encounters (Max Raids and weather-only "special" spawns are left out).
  overworld: null, 'overworld-flying': null, 'overworld-dirt': null, wanderer: null, pokeflute: null,
  'overworld-water': 'surf', 'wanderer-water': 'surf', 'rock-smash': 'rock-smash', headbutt: 'headbutt', seaweed: 'dive',
};
const METHOD_LABEL = {
  walk: 'grass/cave', 'dark-grass': 'dark grass', 'grass-spots': 'rustling grass', 'cave-spots': 'dust clouds', horde: 'horde',
  gift: 'gift', 'gift-egg': 'gift egg', static: 'one-time encounter', sos: 'SOS call', surf: 'surfing', 'old-rod': 'Old Rod',
  'good-rod': 'Good Rod', 'super-rod': 'Super Rod', 'rock-smash': 'Rock Smash', headbutt: 'Headbutt trees',
};
const BAD_CONDITION = /^(swarm-yes|radar-on|slot2-|radio-hoenn|radio-sinnoh)/;
// Not worth a team slot, whatever their stats say.
// Ultra Beasts aren't flagged legendary in PokéAPI, and are post-game anyway.
const ULTRA_BEASTS = new Set([793, 794, 795, 796, 797, 798, 799, 803, 804, 805, 806]);
// Starters from other games only show up as post-game gifts (e.g. Birch on ORAS Route 101).
const ALL_STARTERS = new Set(['bulbasaur', 'charmander', 'squirtle', 'chikorita', 'cyndaquil', 'totodile', 'treecko', 'torchic',
  'mudkip', 'turtwig', 'chimchar', 'piplup', 'snivy', 'tepig', 'oshawott', 'chespin', 'fennekin', 'froakie', 'rowlet', 'litten', 'popplio']);
const NEVER = new Set(['unown', 'ditto', 'smeargle', 'wobbuffet', 'wynaut', 'shedinja', 'delibird', 'luvdisc', 'spinda']);

// ---------- Evolution rules (same idea as src/logic.ts evolutionText) ----------
function rulesFor(details, vg) {
  if (!details?.length) return [];
  const gi = vgIndex(vg);
  const own = details.filter((d) => d.version_group?.name === vg);
  if (own.length) return own;
  const past = details.filter((d) => d.version_group && !SIDE_BRANCH.has(d.version_group.name) && vgIndex(d.version_group.name) <= gi);
  if (past.length) { const latest = Math.max(...past.map((d) => vgIndex(d.version_group.name))); return past.filter((d) => vgIndex(d.version_group.name) === latest); }
  const untagged = details.filter((d) => !d.version_group);
  if (untagged.length) return untagged;
  return [];
}

/** Can you do this evolution before checkpoint k? Returns a short "how" or null. */
function canEvolve(rule, k, cap, items, gen) {
  const t = rule.trigger?.name;
  if (rule.required_pokemon_form?.name?.endsWith('-own-tempo')) return null;
  if (t === 'level-up') {
    if (rule.min_level && !rule.held_item && !rule.known_move && !rule.location && !rule.party_species && !rule.trade_species) {
      return rule.min_level <= cap ? `Lv. ${rule.min_level}` : null;
    }
    if (rule.held_item) return items.has(rule.held_item.name) ? `level up holding ${pretty(rule.held_item.name)}` : null;
    if (rule.min_happiness) return k >= 3 ? 'high friendship' : null; // takes a while to raise
    if (rule.min_affection) return k >= 3 ? 'high affection' : null;
    if (rule.known_move || rule.known_move_type) return k >= 3 && cap >= 30 ? `knowing ${pretty((rule.known_move ?? rule.known_move_type).name)}` : null;
    return null; // special places, party members, etc.: skip to stay safe
  }
  if (t === 'use-item') return items.has(rule.item?.name) ? `use ${pretty(rule.item.name)}` : null;
  return null; // trades and other special triggers aren't solo-friendly
}

// ---------- Per-Pokémon data ----------
const speciesCache = new Map();
async function speciesInfo(name) {
  if (speciesCache.has(name)) return speciesCache.get(name);
  const sp = await get(`pokemon-species/${name}`);
  const chain = await get(sp.evolution_chain.url);
  const info = { sp, chain };
  speciesCache.set(name, info);
  return info;
}

function formStats(p, gen) {
  // Base stats / types as they were in this generation.
  const stats = Object.fromEntries(p.stats.map((s) => [s.stat.name, s.base_stat]));
  for (const ps of [...(p.past_stats ?? [])].filter((x) => genNumber(x.generation.name) >= gen).sort((a, b) => genNumber(b.generation.name) - genNumber(a.generation.name))) {
    for (const s of ps.stats) stats[s.stat.name] = s.base_stat;
  }
  const past = [...(p.past_types ?? [])].sort((a, b) => genNumber(a.generation.name) - genNumber(b.generation.name)).find((x) => genNumber(x.generation.name) >= gen);
  let types = (past ? past.types : p.types).sort((a, b) => a.slot - b.slot).map((t) => t.type.name);
  if (gen < 6 && types.includes('fairy')) types = types[0] === 'fairy' ? ['normal', ...types.slice(1)] : types.filter((t) => t !== 'fairy');
  const bst = Object.values(stats).reduce((a, b) => a + b, 0);
  return { stats, types, bst };
}

/** Pick the form of an evolved species: regional form in Alola if the line is regional there. */
async function pickForm(speciesName, regional, fromForm) {
  const { sp } = await speciesInfo(speciesName);
  const varieties = sp.varieties.map((v) => v.pokemon.name);
  if (regional && (fromForm?.includes(`-${regional}`) || ['raichu', 'exeggutor', 'marowak'].includes(speciesName))) {
    const r = varieties.find((n) => n === `${speciesName}-${regional}`);
    if (r) return r;
  }
  return sp.varieties.find((v) => v.is_default).pokemon.name;
}

// ---------- Main ----------
async function build(gameId) {
  const g = GAMES[gameId];
  const cp = JSON.parse(fs.readFileSync(path.join(ROOT, `scripts/checkpoints/${g.checkpointsFrom ?? gameId}.json`), 'utf8'));
  const unlockAt = Object.fromEntries(Object.entries(cp.unlocks ?? {}).map(([k, v]) => [k, cp.checkpoints.findIndex((c) => c.id === v)]));

  // Every area's encounters, once.
  const allAreas = cp.checkpoints.flatMap((c) => c.newAreas);
  const areaData = new Map(await pool(allAreas, 8, async (a) => [a, await get(`location-area/${a}`)]));

  const out = { game: gameId, generated: new Date().toISOString().slice(0, 10), starters: cp.starters, versions: {} };
  if (g.picker) out.picker = { label: g.picker.label, options: g.picker.options };
  if (g.versionStarter) out.versionStarter = g.versionStarter;

  for (const version of g.versions) {
    const encVersion = g.encounterVersion?.[version] ?? version;
    // Let's Go: one partner per version. Everyone else: the usual three starters.
    const vStarters = g.versionStarter ? [g.versionStarter[version]] : cp.starters;
    const starters = new Set(vStarters);
    // One team "path" per starter (and per picker option): what you chose once stays chosen at every later gym.
    const paths = vStarters.flatMap((st) => (g.picker ? g.picker.options.map((o) => ({ key: `${st}+${o}`, starter: st, pick: o })) : [{ key: st, starter: st }]));
    // speciesName -> earliest sighting { k, area, method, form, choiceGroup }
    const found = new Map();
    // You always have your starter from the very first fight.
    for (const s of vStarters) found.set(s, { k: 0, area: 'starter', method: 'gift', form: s });
    const checkpointsOut = [];
    const items = new Set();
    // Branching evolutions (Eevee, Kirlia, Tyrogue…): once a branch is taken, later gyms keep it.
    const branchLock = new Map();
    // Per path: choice group (fossils, gift starters) -> the species you took.
    const choiceLock = new Map(paths.map((pt) => {
      const m = new Map();
      if (g.picker) m.set(g.picker.group, pt.pick);
      if (g.fixedChoice) m.set(g.fixedChoice.group, g.fixedChoice.byStarter[pt.starter]);
      return [pt.key, m];
    }));

    for (let k = 0; k < cp.checkpoints.length; k++) {
      // Version-exclusive leaders (Bea / Allister): each version sees its own label and types.
      const c = { ...cp.checkpoints[k], ...(cp.checkpoints[k].byVersion?.[version] ?? {}) };
      (c.items ?? []).forEach((i) => items.add(i));
      // Re-scan every reachable area: newly unlocked methods (Surf, rods) open older areas too.
      for (let a = 0; a <= k; a++) {
        for (const areaName of cp.checkpoints[a].newAreas) {
          const ad = areaData.get(areaName);
          const giftsHere = [];
          for (const pe of ad.pokemon_encounters) {
            for (const vd of pe.version_details) {
              if (vd.version.name !== encVersion) continue;
              const usable = vd.encounter_details.filter((d) => {
                const m = d.method.name;
                if (!(m in METHOD_GATE)) return false;
                const gate = METHOD_GATE[m];
                if (gate && !(gate in unlockAt && unlockAt[gate] <= k)) return false;
                if (d.condition_values.some((cv) => BAD_CONDITION.test(cv.name))) return false;
                // A Lv. 65 one-off before a Lv. 26 gym is really a post-game catch.
                if (d.min_level > c.aceLevel + 10) return false;
                if (g.catchCaps && d.min_level > g.catchCaps[k]) return false;
                // One-off legends/statics far above the boss (Lv. 65 Volcarona) are post-game in practice.
                if (d.method.name === 'static' && d.min_level > c.aceLevel + 3) return false;
                return true;
              });
              if (!usable.length) continue;
              const ok = usable[0];
              // Too rare to plan a team around. Count only the ways you can use right now;
              // rustling grass / ripples / dust clouds are rare themselves, so they need a higher share.
              const chance = usable.reduce((sum, d) => sum + d.chance, 0);
              const oneOff = usable.some((d) => ['gift', 'gift-egg', 'static'].includes(d.method.name));
              if (!oneOff && chance < (usable.every((d) => d.method.name.endsWith('-spots')) ? 10 : 5)) continue;
              const pk = await get(pe.pokemon.url);
              const speciesName = pk.species.name;
              if (ok.method.name === 'gift' || ok.method.name === 'gift-egg') giftsHere.push(speciesName);
              if (!found.has(speciesName)) {
                found.set(speciesName, { k, area: areaName, method: ok.method.name, form: pk.name, minLevel: ok.min_level });
              }
            }
          }
          // Several different gifts in one place = pick one of them (fossils, Kanto starters in X & Y).
          if (new Set(giftsHere).size > 1 && !(g.freeChoiceAreas ?? []).includes(areaName)) for (const s of giftsHere) { const f = found.get(s); if (f && !f.choiceGroup) f.choiceGroup = areaName; }
        }
      }

      // Evolve everything as far as possible for this fight.
      const cap = c.aceLevel;
      const candidates = [];
      for (const [baseName, f] of found) {
        if (NEVER.has(baseName)) continue;
        const { sp, chain } = await speciesInfo(baseName);
        if (sp.is_legendary || sp.is_mythical || ULTRA_BEASTS.has(sp.id)) continue;
        if (g.minSpeciesId && sp.id < g.minSpeciesId) continue;
        const family = chain.chain.species.name;
        if (ALL_STARTERS.has(family) && !starters.has(family) && !(g.extraStarters ?? []).includes(family)) continue;
        const isPartner = f.area === 'starter';
        // Find this species in its chain, then walk forward.
        const findNode = (n) => (n.species.name === baseName ? n : n.evolves_to.map(findNode).find(Boolean));
        let node = findNode(chain.chain);
        let form = f.form; let how = [];
        let familyRoot = chain.chain.species.name;
        for (let guard = 0; node && guard < 3 && !(isPartner && g.partnerNeverEvolves); guard++) {
          let next = null;
          const locked = branchLock.get(node.species.name);
          for (const child of node.evolves_to) {
            if (locked && child.species.name !== locked) continue;
            if (idFromUrl(child.species.url) > (g.maxSpecies ?? { 4: 493, 5: 649, 6: 721, 7: 807, 8: 898 }[g.gen])) continue;
            const via = rulesFor(child.evolution_details, g.vg).map((r) => canEvolve(r, k, cap, items, g.gen)).find(Boolean);
            if (via) { next = { child, via }; break; }
          }
          if (!next) break;
          if (node.evolves_to.length > 1) branchLock.set(node.species.name, next.child.species.name);
          node = next.child;
          how.push(`${pretty(next.child.species.name)} (${next.via})`);
          form = await pickForm(next.child.species.name, g.regional, form);
        }
        const p = await get(`pokemon/${form}`);
        const { types, bst } = formStats(p, g.gen);
        candidates.push({
          family: familyRoot, base: baseName, isPartner, speciesId: idFromUrl(node.species.url), species: node.species.name,
          pokemonId: p.id, types, bst, how, catchAt: f.area, method: f.method, choiceGroup: f.choiceGroup,
        });
      }

      // Score for this fight: raw strength, plus how it matches up with the opponents' types.
      const opp = c.opponents;
      const score = (m) => {
        let s = m.bst;
        const hits = opp.filter((o) => m.types.some((t) => mult(t, [o], g.gen) > 1));
        const weakTo = opp.filter((o) => mult(o, m.types, g.gen) > 1);
        const resists = opp.filter((o) => mult(o, m.types, g.gen) < 1);
        const w = opp.length > 3 ? 0.35 : 1; // Elite Four: many types, so each matters less
        s += w * (hits.length ? 45 + 15 * (hits.length - 1) : 0);
        s -= w * 40 * weakTo.length;
        s += w * 20 * resists.length;
        return { s, hits, weakTo, resists };
      };

      const teamsByStarter = {};
      for (const { key, starter, pick } of paths) {
        const lock = choiceLock.get(key);
        const pool_ = candidates.filter((m) => (!starters.has(m.family) || m.family === starter || g.versionStarter)
          && !(m.choiceGroup && lock.has(m.choiceGroup) && lock.get(m.choiceGroup) !== m.base));
        const mine = pool_.find((m) => m.isPartner && m.base === starter);
        const team = mine ? [mine] : [];
        // The second starter you picked (X & Y's Kanto starter) is on your team too, once you have it.
        const second = pick && pool_.find((m) => m.base === pick);
        if (second) team.push(second);
        const usedFamilies = new Set(team.map((m) => m.family));
        const usedGroups = new Set();
        while (team.length < 6) {
          let best = null; let bestVal = -Infinity;
          for (const m of pool_) {
            if (usedFamilies.has(m.family) || (m.choiceGroup && usedGroups.has(m.choiceGroup))) continue;
            let v = score(m).s;
            // Variety: don't stack the same types or the same weaknesses.
            for (const t of team) {
              v -= 35 * m.types.filter((x) => t.types.includes(x)).length;
            }
            const sharedWeak = Object.keys(CHART).filter((atk) => mult(atk, m.types, g.gen) > 1 && team.filter((t) => mult(atk, t.types, g.gen) > 1).length >= 2);
            v -= 20 * sharedWeak.length;
            if (v > bestVal) { bestVal = v; best = m; }
          }
          if (!best) break;
          team.push(best); usedFamilies.add(best.family); if (best.choiceGroup) usedGroups.add(best.choiceGroup);
        }
        for (const m of team) if (m.choiceGroup && !lock.has(m.choiceGroup)) lock.set(m.choiceGroup, m.base);
        teamsByStarter[key] = team.map((m) => {
          const sc = score(m);
          const why = [];
          if (sc.hits.length) why.push(`Super effective vs ${sc.hits.map(pretty).join('/')}`);
          if (sc.resists.length && opp.length <= 3) why.push(`Resists ${sc.resists.map(pretty).join('/')}`);
          if (sc.weakTo.length && opp.length <= 3) why.push(`Careful: weak to ${sc.weakTo.map(pretty).join('/')}`);
          return {
            speciesId: m.speciesId, pokemonId: m.pokemonId, name: m.species, types: m.types, bst: m.bst,
            catch: m.isPartner ? (g.versionStarter ? 'Your partner' : 'Your starter')
              : `${pretty(m.base)}: ${pretty(m.catchAt.replace(/-area$/, ''))} (${METHOD_LABEL[m.method] ?? pretty(m.method)})${m.choiceGroup && !(g.picker && m.choiceGroup === g.picker.group) && !(g.fixedChoice && m.choiceGroup === g.fixedChoice.group) ? ' — one-time choice' : ''}`,
            evolve: m.how,
            why,
          };
        });
      }

      checkpointsOut.push({ id: c.id, label: c.label, place: c.place, opponents: c.opponents, aceLevel: c.aceLevel, teams: teamsByStarter });
    }
    out.versions[version] = checkpointsOut;
    console.log(`  ${version}: ${checkpointsOut.length} checkpoints, ${found.size} species seen by the end`);
  }

  fs.mkdirSync(path.join(ROOT, 'public/recs'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, `public/recs/${gameId}.json`), JSON.stringify(out));
}

// Only run when called as `node scripts/recommend.mjs` (scripts/areas.mjs imports the helpers above).
import { pathToFileURL } from 'node:url';
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
const wanted = process.argv.slice(2);
const games = (wanted.length ? wanted : Object.keys(GAMES)).filter((g) => fs.existsSync(path.join(ROOT, `scripts/checkpoints/${GAMES[g].checkpointsFrom ?? g}.json`)));
for (const g of games) { console.log(g); await build(g); }
}

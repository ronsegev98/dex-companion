// Builds the Areas view data: every route/cave/town of a game in story order (grouped by
// "before gym N"), with each Pokémon you can find there, how, at what level, how often and when.
//
//   node scripts/areas.mjs              (every game with a checkpoint file)
//   node scripts/areas.mjs platinum
//
// Output: public/areas/<game>.json. Uses the same PokéAPI cache as scripts/recommend.mjs.

import fs from 'node:fs';
import path from 'node:path';
import { GAMES, get, pool, idFromUrl, pretty } from './recommend.mjs';

const ROOT = new URL('..', import.meta.url).pathname;

const METHOD = {
  walk: 'Grass / cave', 'dark-grass': 'Dark grass', 'grass-spots': 'Rustling grass', 'cave-spots': 'Dust cloud',
  'bridge-spots': 'Bridge shadow', 'surf-spots': 'Rippling water', 'super-rod-spots': 'Fishing ripples', 'bubbling-spots': 'Bubbling spot',
  surf: 'Surf', 'old-rod': 'Old Rod', 'good-rod': 'Good Rod', 'super-rod': 'Super Rod', 'rock-smash': 'Rock Smash',
  headbutt: 'Headbutt tree', 'honey-tree': 'Honey tree', seaweed: 'Dive', gift: 'Gift', 'gift-egg': 'Gift egg',
  static: 'One-time', 'npc-trade': 'In-game trade', horde: 'Horde', sos: 'SOS call', 'sos-from-bubbling-spot': 'SOS (bubbling spot)',
  'rough-terrain': 'Rough terrain', 'yellow-flowers': 'Yellow flowers', 'purple-flowers': 'Purple flowers', 'red-flowers': 'Red flowers',
  'ceiling-ambush': 'Ambush (ceiling)', 'trash-can-ambush': 'Trash can', 'rustling-bush-ambush': 'Ambush (bush)',
  'ground-ambush': 'Ambush (ground)', 'sky-ambush': 'Ambush (sky)', 'berry-trees': 'Berry tree', 'hidden-grotto': 'Hidden Grotto',
  'island-scan': 'Island Scan', 'roaming-grass': 'Roaming', 'roaming-water': 'Roaming (water)', 'pokemon-ranger': 'Pokémon Ranger',
  'devon-scope': 'Devon Scope', 'feebas-tile-fishing': 'Feebas tiles', 'squirt-bottle': 'Squirt Bottle',
  overworld: 'Overworld', 'overworld-flying': 'Overworld (flying)', 'overworld-dirt': 'Overworld (dirt)',
  'overworld-special': 'Overworld (special)', 'overworld-flying-special': 'Overworld (flying, special)',
  'overworld-water': 'Overworld (water)', 'overworld-water-special': 'Overworld (water, special)',
  wanderer: 'Wanderer', 'wanderer-water': 'Wanderer (water)', pokeflute: 'Poké Flute',
};
const SKIP_METHODS = new Set(['max-raid']); // thousands of random raid entries; not useful here

/** Turn a PokéAPI condition into a short tag, or null if it's the "normal" case. */
function conditionTag(n) {
  if (/-(no|off|none)$/.test(n) || n === 'weather-normal' || n.startsWith('max-den') || n.startsWith('berry-tree-type')) return null;
  const m = (re) => n.match(re)?.[1];
  if (m(/^time-(.+)$/)) return pretty(m(/^time-(.+)$/));
  if (m(/^season-(.+)$/)) return pretty(m(/^season-(.+)$/));
  if (m(/^weekday-(.+)$/)) return `${pretty(m(/^weekday-(.+)$/))}s`;
  if (m(/^weather-(.+)$/)) return pretty(m(/^weather-(.+)$/)).replace('Raining', 'Rain');
  if (n === 'swarm-yes') return 'Swarm';
  if (n === 'radar-on') return 'Poké Radar';
  if (m(/^radio-(.+)$/)) return `${pretty(m(/^radio-(.+)$/))} Sound (radio)`;
  if (m(/^slot2-(.+)$/)) return `${({ firered: 'FireRed', leafgreen: 'LeafGreen' })[m(/^slot2-(.+)$/)] ?? pretty(m(/^slot2-(.+)$/))} in DS slot 2`;
  if (n === 'bug-catching-contest-yes') return 'Bug-Catching Contest';
  if (n.startsWith('great-marsh-daily')) return 'Daily (random)';
  if (m(/^headbutt-tree-(.+)$/)) return `${pretty(m(/^headbutt-tree-(.+)$/))} tree`;
  if (n.startsWith('honey-tree')) return null; // the method already says "Honey tree"
  if (m(/^item-(.+)$/)) return `Needs ${pretty(m(/^item-(.+)$/))}`;
  if (m(/^trade-(.+)$/)) return `For your ${pretty(m(/^trade-(.+)$/))}`;
  if (m(/^coins-(\d+)$/)) return `${m(/^coins-(\d+)$/)} coins`;
  if (m(/^trash-can-type-(.+)$/)) return `Trash can (${m(/^trash-can-type-(.+)$/)})`;
  const STORY = { 'hall-of-fame': 'After the Champion', 'before-hall-of-fame': 'Before the Champion', 'national-dex': 'National Dex', 'before-national-dex': 'Before National Dex' };
  if (m(/^story-progress-(.+)$/)) return STORY[m(/^story-progress-(.+)$/)] ?? `After: ${pretty(m(/^story-progress-(.+)$/))}`;
  if (m(/^other-(.+)$/)) return pretty(m(/^other-(.+)$/));
  return pretty(n);
}

const REGION_PREFIX = /^(kanto|johto|hoenn|sinnoh|unova|kalos|alola|galar)-/;
const areaLabel = (a) => pretty(a.replace(/-area$/, '').replace(REGION_PREFIX, ''));

function stepName(id) {
  const m = id.match(/^([a-z]+)(\d*)$/);
  if (!m) return id;
  if (m[1] === 'elite') return 'League';
  return `${{ gym: 'Gym', trial: 'Trial', kahuna: 'Grand trial' }[m[1]] ?? pretty(m[1])} ${m[2]}`;
}

async function build(gameId) {
  const g = GAMES[gameId];
  const cpFile = g.checkpointsFrom ?? gameId;
  const cp = JSON.parse(fs.readFileSync(path.join(ROOT, `scripts/checkpoints/${cpFile}.json`), 'utf8'));
  // Everything with encounters, including post-game areas the Guide leaves out.
  const dump = fs.readFileSync(path.join(ROOT, `scripts/checkpoints/areas/${cpFile}.tsv`), 'utf8').trim().split('\n').map((l) => l.split('\t')[0]);
  const placed = new Set(cp.checkpoints.flatMap((c) => c.newAreas));
  const groups = [
    ...cp.checkpoints.map((c) => ({ id: c.id, label: `Before ${stepName(c.id)} · ${c.label}`, areas: c.newAreas })),
    { id: 'later', label: 'After the Champion & extras', areas: dump.filter((a) => !placed.has(a)) },
  ].filter((gr) => gr.areas.length);

  const encVersion = (v) => g.encounterVersion?.[v] ?? v;
  const versionByEnc = Object.fromEntries(g.versions.map((v) => [encVersion(v), v]));
  const pokemonInfo = new Map();

  const outGroups = [];
  for (const gr of groups) {
    const areas = await pool(gr.areas, 8, async (areaName) => {
      const ad = await get(`location-area/${areaName}`);
      const mons = [];
      for (const pe of ad.pokemon_encounters) {
        // Merge identical (method + conditions) rows; track which versions have each.
        const rows = new Map();
        for (const vd of pe.version_details) {
          const version = versionByEnc[vd.version.name];
          if (!version) continue;
          for (const d of vd.encounter_details) {
            if (SKIP_METHODS.has(d.method.name)) continue;
            const all = d.condition_values.map((c) => c.name);
            const weather = all.filter((c) => c.startsWith('weather-'));
            const tags = all.filter((c) => !c.startsWith('weather-')).map(conditionTag).filter(Boolean);
            // Sword & Shield lists every weather separately: merge them into one row per method.
            const key = `${d.method.name}|${tags.join(',')}|${version}`;
            const r = rows.get(key) ?? { method: METHOD[d.method.name] ?? pretty(d.method.name), tags, version, min: d.min_level, max: d.max_level, chance: 0, byWeather: new Map() };
            r.min = Math.min(r.min, d.min_level); r.max = Math.max(r.max, d.max_level);
            const w = weather[0] ?? 'any';
            r.byWeather.set(w, (r.byWeather.get(w) ?? 0) + d.chance);
            rows.set(key, r);
          }
        }
        if (!rows.size) continue;
        for (const r of rows.values()) {
          r.chance = Math.max(...r.byWeather.values());
          const ws = [...r.byWeather.keys()].filter((w) => w !== 'any');
          // Only worth a tag when it's limited to some weathers (9 = all of them).
          if (ws.length && ws.length < 9 && !r.byWeather.has('any')) r.tags = [...r.tags, ws.map(conditionTag).filter(Boolean).join(', ') || 'Normal weather'];
        }
        // Collapse rows that are identical in every version into one with no version tag.
        const byShape = new Map();
        for (const r of rows.values()) {
          const shape = `${r.method}|${r.tags.join(',')}|${r.min}|${r.max}|${Math.min(r.chance, 100)}`;
          const e = byShape.get(shape) ?? { m: r.method, t: r.tags, lv: r.min === r.max ? `${r.min}` : `${r.min}–${r.max}`, c: Math.min(r.chance, 100), v: [] };
          e.v.push(r.version);
          byShape.set(shape, e);
        }
        const entries = [...byShape.values()].map((e) => ({ ...e, v: e.v.length === g.versions.length ? undefined : e.v }));
        let info = pokemonInfo.get(pe.pokemon.name);
        if (!info) {
          const p = await get(pe.pokemon.url);
          info = { id: p.id, s: idFromUrl(p.species.url), n: pe.pokemon.name };
          pokemonInfo.set(pe.pokemon.name, info);
        }
        mons.push({ ...info, e: entries });
      }
      // Most common first.
      mons.sort((a, b) => Math.max(...b.e.map((x) => x.c)) - Math.max(...a.e.map((x) => x.c)));
      return { id: areaName, name: areaLabel(areaName), mons };
    });
    outGroups.push({ id: gr.id, label: gr.label, areas: areas.filter((a) => a.mons.length) });
  }

  const out = { game: gameId, versions: g.versions, groups: outGroups };
  fs.mkdirSync(path.join(ROOT, 'public/areas'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, `public/areas/${gameId}.json`), JSON.stringify(out));
  const n = outGroups.reduce((s, gr) => s + gr.areas.length, 0);
  console.log(`${gameId}: ${n} areas, ${(JSON.stringify(out).length / 1024).toFixed(0)} KB`);
}

const wanted = process.argv.slice(2);
const games = (wanted.length ? wanted : Object.keys(GAMES)).filter((id) => fs.existsSync(path.join(ROOT, `scripts/checkpoints/${GAMES[id].checkpointsFrom ?? id}.json`)));
for (const id of games) await build(id);

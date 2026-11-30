// Usage: node scripts/checkpoints/validate.mjs <game-id>
// Checks a checkpoint file against the area dump: unknown areas, duplicates, bad ids/types, and which areas went unused.
import fs from 'node:fs';
const game = process.argv[2];
const dir = new URL('.', import.meta.url).pathname;
const cp = JSON.parse(fs.readFileSync(`${dir}${game}.json`, 'utf8'));
const areas = new Set(fs.readFileSync(`${dir}areas/${game}.tsv`, 'utf8').trim().split('\n').map((l) => l.split('\t')[0]));
const TYPES = new Set('normal fire water electric grass ice fighting poison ground flying psychic bug rock ghost dragon dark steel fairy'.split(' '));
const errors = [];
const ids = cp.checkpoints.map((c) => c.id);
if (new Set(ids).size !== ids.length) errors.push('duplicate checkpoint ids');
const seen = new Map();
for (const c of cp.checkpoints) {
  for (const k of ['id', 'label', 'place', 'opponents', 'aceLevel', 'newAreas']) if (c[k] === undefined) errors.push(`${c.id}: missing ${k}`);
  for (const t of c.opponents ?? []) if (!TYPES.has(t)) errors.push(`${c.id}: bad type ${t}`);
  for (const a of c.newAreas ?? []) {
    if (!areas.has(a)) errors.push(`${c.id}: unknown area ${a}`);
    if (seen.has(a)) errors.push(`${c.id}: area ${a} already listed in ${seen.get(a)}`);
    seen.set(a, c.id);
  }
}
for (const [k, v] of Object.entries(cp.unlocks ?? {})) if (!ids.includes(v)) errors.push(`unlock ${k} -> unknown checkpoint ${v}`);
if (cp.starters?.length !== 3) errors.push('need 3 starters');
const unused = [...areas].filter((a) => !seen.has(a));
console.log(errors.length ? 'ERRORS:\n  ' + errors.join('\n  ') : 'OK: no errors');
console.log(`${seen.size} areas used, ${unused.length} unused (fine if post-game/unreachable):\n  ` + unused.join('\n  '));
process.exit(errors.length ? 1 : 0);

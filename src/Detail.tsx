import { useEffect, useMemo, useState } from 'react';
import type { Game } from './games';
import { artworkUrl, getJSON, pool, pretty, spriteUrl, loadGameDex, EXCLUDED_FORMS } from './api';
import {
  abilitiesInGame, abilityText, encountersInGame, evolutionTree, flavorText, formAvailable, machineLabel, machineSortKey, METHOD_LABELS, moveInfo,
  movesInGame, statsInGame, typesInGame, versionLabel, type AbilityRef, type Encounter, type EvoNode, type MoveInfo,
  type MoveMethod,
} from './logic';
import { TYPE_COLORS, defensiveMatchups } from './types';
import { Spinner, TypePill } from './ui';
import { goBack, goHome, openPokemon } from './router';
import { AddToTeamSheet } from './Teams';

type Tab = 'info' | 'moves' | 'evo' | 'where';
const TABS: { id: Tab; label: string }[] = [
  { id: 'info', label: 'Info' }, { id: 'moves', label: 'Moves' }, { id: 'evo', label: 'Evolution' }, { id: 'where', label: 'Where' },
];

const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
};

export function Detail({ game, speciesId }: { game: Game; speciesId: number }) {
  const [species, setSpecies] = useState<any>(null);
  const [forms, setForms] = useState<any[]>([]);
  const [formIdx, setFormIdx] = useState(0);
  const [tab, setTab] = useState<Tab>(() => (store.get('dex.tab') as Tab) || 'info');
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2200); return () => clearTimeout(t); }, [toast]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const sp = await getJSON(`pokemon-species/${speciesId}`);
      const candidates = sp.varieties.filter((v: any) => v.is_default || !EXCLUDED_FORMS.test(v.pokemon.name));
      const loaded = await Promise.all(candidates.map((v: any) => getJSON(v.pokemon.url)));
      let available = loaded.filter((p) => formAvailable(p, game));
      if (!available.length) available = [loaded.find((p) => p.is_default) ?? loaded[0]];
      // Prefer the regional form for this game (e.g. Alolan Vulpix in Sun & Moon).
      const regional = game.regionalForm ? available.findIndex((p) => p.name.includes(`-${game.regionalForm}`)) : -1;
      const def = available.findIndex((p) => p.is_default);
      if (!alive) return;
      setSpecies(sp);
      setForms(available);
      setFormIdx(regional >= 0 ? regional : Math.max(def, 0));
    })().catch((e) => alive && setError(String(e)));
    return () => { alive = false; };
  }, [game, speciesId]);

  useEffect(() => { window.scrollTo(0, 0); }, [speciesId]);

  const pickTab = (t: Tab) => { setTab(t); store.set('dex.tab', t); };

  const pokemon = forms[formIdx];
  const types = pokemon ? typesInGame(pokemon, game) : [];
  const accent = TYPE_COLORS[types[0]] ?? '#888';
  const name = species?.names.find((n: any) => n.language.name === 'en')?.name ?? '';

  return (
    <div className="screen detail" style={{ ['--accent' as any]: accent }}>
      <div className="detail-hero">
        <div className="nav-btns">
          <button className="nav-btn" onClick={goBack} aria-label="Back">‹</button>
          <button className="nav-btn" onClick={goHome} aria-label="Home">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 10.5 12 3l9 7.5" />
              <path d="M5.5 9v11h13V9" />
              <path d="M10 20v-6h4v6" />
            </svg>
          </button>
        </div>
        {pokemon && <button className="team-add-btn" onClick={() => setAdding(true)}>+ Team</button>}
        {pokemon ? (
          <>
            <img className="hero-art" src={pokemon.sprites?.other?.['official-artwork']?.front_default ?? artworkUrl(pokemon.id)} alt={name} />
            <div className="hero-text">
              <span className="hero-num">#{String(speciesId).padStart(4, '0')}</span>
              <h1>{name}</h1>
              <span className="hero-genus">{species.genera.find((g: any) => g.language.name === 'en')?.genus}</span>
              <div className="hero-types">{types.map((t) => <TypePill key={t} type={t} />)}</div>
            </div>
          </>
        ) : error ? <p className="empty">Couldn't load. {error}</p> : <div className="hero-loading"><Spinner /></div>}
      </div>

      {pokemon && (
        <>
          {forms.length > 1 && (
            <div className="form-chips">
              {forms.map((f, i) => (
                <button key={f.name} className={i === formIdx ? 'on' : ''} onClick={() => setFormIdx(i)}>
                  {formLabel(f.name, species.name)}
                </button>
              ))}
            </div>
          )}

          <div className="tabs-wrap">
            <div className="segmented tabs">
              {TABS.map((t) => (
                <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => pickTab(t.id)}>{t.label}</button>
              ))}
            </div>
          </div>

          <div className="detail-body">
            {tab === 'info' && <InfoTab game={game} species={species} pokemon={pokemon} types={types} />}
            {tab === 'moves' && <MovesTab key={pokemon.name} game={game} pokemon={pokemon} />}
            {tab === 'evo' && <EvoTab game={game} species={species} currentId={speciesId} />}
            {tab === 'where' && <WhereTab key={pokemon.name} game={game} pokemon={pokemon} />}
          </div>
        </>
      )}
      {adding && pokemon && (
        <AddToTeamSheet
          game={game}
          member={{ speciesId, pokemonId: pokemon.id, name: species.name }}
          onClose={(msg?: string) => { setAdding(false); if (msg) setToast(msg); }}
        />
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

function formLabel(pokemonName: string, speciesName: string) {
  const rest = pokemonName.replace(speciesName, '').replace(/^-/, '');
  if (!rest) return 'Normal';
  return pretty(rest).replace(/^Alola$/, 'Alolan').replace(/^Galar$/, 'Galarian').replace(/^Hisui$/, 'Hisuian').replace(/^Paldea/, 'Paldean');
}

// ---------------- Info ----------------

function InfoTab({ game, species, pokemon, types }: { game: Game; species: any; pokemon: any; types: string[] }) {
  const stats = statsInGame(pokemon, game);
  const total = stats.reduce((s, x) => s + x.base, 0);
  const abilities = game.hasAbilities ? abilitiesInGame(pokemon, game) : [];
  const entry = flavorText(species, game);
  const matchups = useMemo(() => defensiveMatchups(types, game.gen), [types, game.gen]);
  const groups: { label: string; mult: number[]; tone: string }[] = [
    { label: 'Weak to', mult: [4, 2], tone: 'bad' },
    { label: 'Resists', mult: [0.5, 0.25], tone: 'good' },
    { label: 'Immune to', mult: [0], tone: 'good' },
  ];
  const evs = stats.filter((s) => s.effort > 0).map((s) => `${s.effort} ${s.label}`).join(', ');
  const gender = species.gender_rate === -1 ? 'Genderless' : `${100 - species.gender_rate * 12.5}% ♂ · ${species.gender_rate * 12.5}% ♀`;

  return (
    <>
      {entry && <p className="flavor">{entry}</p>}

      <Card title="Type matchups" hint={game.gen < 6 ? `Gen ${game.gen} chart (no Fairy type)` : undefined}>
        {groups.map((g) => {
          const items = Object.entries(matchups).filter(([, m]) => g.mult.includes(m)).sort((a, b) => b[1] - a[1]);
          if (!items.length) return null;
          return (
            <div key={g.label} className="matchup-row">
              <span className="matchup-label">{g.label}</span>
              <div className="matchup-chips">
                {items.map(([t, m]) => (
                  <span key={t} className="matchup-chip" style={{ background: TYPE_COLORS[t] }}>
                    {pretty(t)}{m === 4 && <b>×4</b>}{m === 0.25 && <b>×¼</b>}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </Card>

      <Card title="Base stats" hint={`Total ${total}`}>
        {stats.map((s) => (
          <div key={s.key} className="stat-row">
            <span className="stat-label">{s.label}</span>
            <span className="stat-val">{s.base}</span>
            <span className="stat-bar"><span style={{ width: `${Math.min(100, (s.base / 180) * 100)}%`, background: statColor(s.base) }} /></span>
          </div>
        ))}
      </Card>

      {abilities.length > 0 && (
        <Card title="Abilities">
          {abilities.map((a) => <AbilityRow key={a.name} ability={a} game={game} />)}
        </Card>
      )}

      <Card title="Training">
        <dl className="facts">
          <Fact k="EV yield" v={evs || '—'} />
          <Fact k="Catch rate" v={String(species.capture_rate)} />
          <Fact k="Base friendship" v={species.base_happiness ?? '—'} />
          <Fact k="Base exp." v={pokemon.base_experience ?? '—'} />
          <Fact k="Growth rate" v={pretty(species.growth_rate.name)} />
        </dl>
      </Card>

      <Card title="Breeding & size">
        <dl className="facts">
          <Fact k="Gender" v={gender} />
          <Fact k="Egg groups" v={species.egg_groups.map((e: any) => pretty(e.name)).join(', ') || '—'} />
          <Fact k="Egg cycles" v={String(species.hatch_counter)} />
          <Fact k="Height" v={`${(pokemon.height / 10).toFixed(1)} m`} />
          <Fact k="Weight" v={`${(pokemon.weight / 10).toFixed(1)} kg`} />
        </dl>
      </Card>
    </>
  );
}

const statColor = (v: number) => (v < 50 ? '#f26d5b' : v < 80 ? '#f5a623' : v < 100 ? '#e8c547' : v < 130 ? '#6cc36c' : '#3cb6a8');

function AbilityRow({ ability, game }: { ability: AbilityRef; game: Game }) {
  const [text, setText] = useState('');
  useEffect(() => { abilityText(ability.url, game).then(setText).catch(() => {}); }, [ability.url, game]);
  return (
    <div className="ability">
      <div className="ability-name">{pretty(ability.name)}{ability.hidden && <span className="tag">Hidden</span>}</div>
      <div className="ability-text">{text}</div>
    </div>
  );
}

function Card({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="card">
      <div className="card-head"><h2>{title}</h2>{hint && <span className="card-hint">{hint}</span>}</div>
      {children}
    </section>
  );
}

const Fact = ({ k, v }: { k: string; v: string | number }) => (<div className="fact"><dt>{k}</dt><dd>{v}</dd></div>);

// ---------------- Moves ----------------

function MovesTab({ game, pokemon }: { game: Game; pokemon: any }) {
  const all = useMemo(() => movesInGame(pokemon, game), [pokemon, game]);
  const methods = (Object.keys(METHOD_LABELS) as MoveMethod[]).filter((m) => all.some((x) => x.method === m));
  const saved = store.get('dex.moveMethod') as MoveMethod | null;
  const [method, setMethod] = useState<MoveMethod>(saved && methods.includes(saved) ? saved : methods[0] ?? 'level-up');
  const [info, setInfo] = useState<Record<string, MoveInfo>>({});
  const [tms, setTms] = useState<Record<string, string | null>>({}); // move name -> "TM24"
  const isTM = method === 'machine';
  const inMethod = all.filter((m) => m.method === method);
  // TMs read in disc order (TM01, TM02…) like the in-game bag, once their numbers have loaded.
  const shown = isTM
    ? [...inMethod].sort((a, b) => machineSortKey(tms[a.name]) - machineSortKey(tms[b.name]) || a.name.localeCompare(b.name))
    : inMethod;

  useEffect(() => {
    let alive = true;
    pool(inMethod.filter((m) => !info[m.name]), 8, async (m) => {
      const i = await moveInfo(m.url, game);
      if (alive) setInfo((s) => ({ ...s, [m.name]: i }));
    }).catch(() => {});
    if (isTM) {
      // Collect all numbers, then update once, so the list doesn't reshuffle row by row.
      const missing = inMethod.filter((m) => !(m.name in tms));
      pool(missing, 8, async (m) => [m.name, await machineLabel(m.url, game).catch(() => null)] as const)
        .then((pairs) => { if (alive && pairs.length) setTms((s) => ({ ...s, ...Object.fromEntries(pairs) })); })
        .catch(() => {});
    }
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [method, pokemon, game]);

  if (!all.length) return <p className="empty">No move data for this game yet.</p>;

  return (
    <>
      <div className="chips-scroll">
        {methods.map((m) => (
          <button key={m} className={`chip${m === method ? ' on' : ''}`} onClick={() => { setMethod(m); store.set('dex.moveMethod', m); }}>
            {METHOD_LABELS[m]} <span className="chip-count">{all.filter((x) => x.method === m).length}</span>
          </button>
        ))}
      </div>
      <section className={`card flush${isTM ? ' tm' : ''}`}>
        <div className="move-head"><span>{method === 'level-up' ? 'Lv' : isTM ? 'TM' : ''}</span><span>Move</span><span>Pow</span><span>Acc</span></div>
        {shown.map((m) => {
          const i = info[m.name];
          return (
            <div key={m.name} className="move-row">
              <span className="move-lv">{method === 'level-up' ? (m.level || 'Evo') : isTM ? (tms[m.name] ?? '') : ''}</span>
              <span className="move-main">
                <span className="move-name">{i?.name ?? pretty(m.name)}</span>
                <span className="move-meta">
                  {i ? (<><TypePill type={i.type} small /><span className={`cat cat-${i.category}`}>{pretty(i.category)}</span></>) : <span className="sk-line short" />}
                </span>
              </span>
              <span className="move-num">{i?.power ?? '—'}</span>
              <span className="move-num">{i?.accuracy ? `${i.accuracy}` : '—'}</span>
            </div>
          );
        })}
      </section>
    </>
  );
}

// ---------------- Evolution ----------------

function EvoTab({ game, species, currentId }: { game: Game; species: any; currentId: number }) {
  const [tree, setTree] = useState<EvoNode | null>(null);
  // speciesId -> the form this game uses (e.g. Alolan Raichu in Sun & Moon)
  const [inGame, setInGame] = useState<Map<number, number> | null>(null);
  useEffect(() => {
    evolutionTree(species.evolution_chain.url, game).then(setTree).catch(() => {});
    loadGameDex(game).then((d) => setInGame(new Map(d.map((x) => [x.speciesId, x.pokemonId])))).catch(() => {});
  }, [species, game]);

  if (!tree) return <div className="center"><Spinner /></div>;
  if (!tree.children.length) return <p className="empty">{pretty(species.name)} doesn't evolve.</p>;

  const renderNode = (n: EvoNode): React.ReactNode => (
    <div className="evo-branch" key={n.speciesId}>
      <a className={`evo-mon${n.speciesId === currentId ? ' current' : ''}${inGame && !inGame.has(n.speciesId) ? ' absent' : ''}`} href={`#/p/${n.speciesId}`} onClick={(e) => openPokemon(n.speciesId, e)}>
        <img src={spriteUrl(inGame?.get(n.speciesId) ?? n.speciesId)} alt="" width={72} height={72} />
        <span>{pretty(n.name)}</span>
        {inGame && !inGame.has(n.speciesId) && <small>Not in {game.region} Dex</small>}
      </a>
      {n.children.length > 0 && (
        <div className="evo-children">
          {n.children.map((c) => (
            <div className="evo-step" key={c.speciesId}>
              <div className="evo-arrow"><span>↓</span>{c.how || 'Special'}</div>
              {renderNode(c)}
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return <section className="card evo">{renderNode(tree)}</section>;
}

// ---------------- Where to find ----------------

function WhereTab({ game, pokemon }: { game: Game; pokemon: any }) {
  const [list, setList] = useState<Encounter[] | null>(null);
  useEffect(() => { encountersInGame(pokemon, game).then(setList).catch(() => setList([])); }, [pokemon, game]);
  if (!list) return <div className="center"><Spinner /></div>;
  if (!list.length) {
    return (
      <p className="empty">
        Not found in the wild in {game.name}.<br />
        <small>Try evolving, breeding, trading or an in-game gift.{game.gen >= 8 ? ' (Location data for newer Switch games is still incomplete.)' : ''}</small>
      </p>
    );
  }
  const multiVersion = game.versions.length > 1;
  return (
    <section className="card flush">
      {list.map((e) => {
        const exclusive = multiVersion && new Set(e.versions.map(versionLabel)).size === 1;
        return (
          <div key={e.place} className="where-row">
            <div className="where-main">
              <span className="where-place">{e.place}</span>
              <span className="where-meta">{e.methods.join(' · ')}</span>
            </div>
            <div className="where-side">
              <span className="where-lv">Lv {e.minLv === e.maxLv ? e.minLv : `${e.minLv}–${e.maxLv}`}</span>
              {exclusive ? <span className="tag">{versionLabel(e.versions[0])} only</span> : <span className="where-chance">{e.chance}%</span>}
            </div>
          </div>
        );
      })}
    </section>
  );
}


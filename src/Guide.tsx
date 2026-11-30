import { useEffect, useMemo, useState } from 'react';
import type { Game } from './games';
import { pretty, spriteUrl } from './api';
import { TypePill } from './ui';
import { openPokemon, openTeam } from './router';
import { createTeam } from './teamStore';

// Shape of public/recs/<game>.json (written by scripts/recommend.mjs).
interface RecMember {
  speciesId: number; pokemonId: number; name: string; types: string[]; bst: number;
  catch: string; evolve: string[]; why: string[];
}
interface Checkpoint { id: string; label: string; place: string; opponents: string[]; aceLevel: number; teams: Record<string, RecMember[]> }
interface Recs { game: string; starters: string[]; versions: Record<string, Checkpoint[]> }

interface Prefs { version?: string; starter?: string; checkpoint?: string }
const prefsKey = (gameId: string) => `dex.guide.${gameId}`;
const readPrefs = (gameId: string): Prefs => { try { return JSON.parse(localStorage.getItem(prefsKey(gameId)) ?? '{}'); } catch { return {}; } };

const versionName = (v: string) => ({ heartgold: 'HeartGold', soulsilver: 'SoulSilver' } as Record<string, string>)[v] ?? pretty(v);

/** "gym3" -> "Gym 3", "kahuna2" -> "Grand trial 2", "elite4" -> "League". */
function stepName(id: string) {
  const m = id.match(/^([a-z]+)(\d*)$/);
  if (!m) return id;
  const [, kind, n] = m;
  if (kind === 'elite') return 'League';
  return `${{ gym: 'Gym', trial: 'Trial', kahuna: 'Grand trial' }[kind] ?? pretty(kind)} ${n}`;
}

export function GuideScreen({ game }: { game: Game }) {
  const [recs, setRecs] = useState<Recs | null>(null);
  const [error, setError] = useState(false);
  const [prefs, setPrefs] = useState<Prefs>(() => readPrefs(game.id));
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    setRecs(null); setError(false); setPrefs(readPrefs(game.id));
    fetch(`./recs/${game.id}.json`).then((r) => (r.ok ? r.json() : Promise.reject())).then(setRecs).catch(() => setError(true));
  }, [game.id]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2200); return () => clearTimeout(t); }, [toast]);

  const choose = (p: Prefs) => {
    const next = { ...prefs, ...p };
    setPrefs(next);
    try { localStorage.setItem(prefsKey(game.id), JSON.stringify(next)); } catch { /* ignore */ }
  };

  const version = recs && (prefs.version && recs.versions[prefs.version] ? prefs.version : Object.keys(recs.versions)[0]);
  const steps = recs && version ? recs.versions[version] : [];
  const step = steps.find((c) => c.id === prefs.checkpoint) ?? steps[0];
  const starter = prefs.starter && recs?.starters.includes(prefs.starter) ? prefs.starter : null;
  const team = step && starter ? step.teams[starter] : null;

  // Keep the chosen step visible in its scrolling row.
  useEffect(() => {
    document.querySelector('.step-chips .chip.on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [step?.id]);

  const saveTeam = () => {
    if (!team || !step) return;
    const t = createTeam(game.id, team.map((m) => ({ speciesId: m.speciesId, pokemonId: m.pokemonId, name: m.name })), `For ${step.label}`.slice(0, 30));
    if (t) openTeam(t.id);
    else setToast('You already have 10 teams — delete one first');
  };

  const versionNames = useMemo(() => (recs ? Object.keys(recs.versions) : []), [recs]);

  return (
    <div className="screen tab-screen">
      <header className="page-header">
        <span className="page-kicker">{game.name}</span>
        <h1 className="large-title">Guide</h1>
      </header>

      {error && <p className="empty">Couldn't load the guide. Check your connection.</p>}
      {!recs && !error && <p className="empty">Loading…</p>}

      {recs && (
        <>
          {versionNames.length > 1 && (
            <div className="segmented guide-versions">
              {versionNames.map((v) => (
                <button key={v} className={v === version ? 'on' : ''} onClick={() => choose({ version: v })}>{versionName(v)}</button>
              ))}
            </div>
          )}

          <h3 className="section-label guide-label">{starter ? 'Your starter' : 'Which starter did you pick?'}</h3>
          <div className="starter-row">
            {recs.starters.map((s) => (
              <button key={s} className={`starter${s === starter ? ' on' : ''}`} onClick={() => choose({ starter: s })}>
                <img src={spriteUrl(steps[0]?.teams[s]?.[0]?.pokemonId ?? 0)} alt="" width={56} height={56} />
                <span>{pretty(s)}</span>
              </button>
            ))}
          </div>

          <h3 className="section-label guide-label">Where are you?</h3>
          <div className="chips-scroll step-chips">
            {steps.map((c) => (
              <button key={c.id} className={`chip${c.id === step?.id ? ' on' : ''}`} onClick={() => choose({ checkpoint: c.id })}>
                {stepName(c.id)}
              </button>
            ))}
          </div>

          {step && (
            <section className="card next-fight">
              <span className="next-kicker">Next up · {stepName(step.id)}</span>
              <h2>{step.label}</h2>
              <span className="next-place">{step.place} · strongest Lv. {step.aceLevel}</span>
              <div className="next-types">{step.opponents.map((t) => <TypePill key={t} type={t} small />)}</div>
            </section>
          )}

          {!starter && <p className="empty">Pick your starter above to see your recommended team.</p>}

          {team && (
            <>
              <section className="card flush rec-team">
                {team.map((m) => (
                  <a key={m.speciesId} className="rec-row" href={`#/p/${m.speciesId}`} onClick={(e) => openPokemon(m.speciesId, e)}>
                    <img src={spriteUrl(m.pokemonId)} alt="" width={56} height={56} />
                    <span className="rec-main">
                      <span className="rec-name">{pretty(m.name)} <span className="rec-types">{m.types.map((t) => <TypePill key={t} type={t} small />)}</span></span>
                      <span className="rec-line">📍 {m.catch}</span>
                      {m.evolve.length > 0 && <span className="rec-line">⤴ Evolve: {m.evolve.join(' → ')}</span>}
                      {m.why.length > 0 && (
                        <span className="rec-why">
                          {m.why.map((w) => <span key={w} className={`why${w.startsWith('Careful') ? ' warn' : ''}`}>{w}</span>)}
                        </span>
                      )}
                    </span>
                  </a>
                ))}
              </section>
              <button className="big-btn" onClick={saveTeam}>Save as my team</button>
              <p className="card-foot guide-foot">
                Picked from Pokémon you can catch in {versionName(version ?? '')} before this fight, evolved as far as their levels and the items
                you can get by then allow. Legendaries, trades and rare/random encounters are left out.
              </p>
            </>
          )}
        </>
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

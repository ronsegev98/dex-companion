import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Game } from './games';
import { pretty, searchKey, spriteUrl } from './api';
import { openPokemon } from './router';

// Shape of public/areas/<game>.json (written by scripts/areas.mjs). Short keys keep the files small.
interface Entry { m: string; t: string[]; lv: string; c: number; v?: string[] } // method, tags, levels, chance %, versions (if not all)
interface Mon { id: number; s: number; n: string; e: Entry[] } // pokemon id, species id, pokemon slug, entries
interface Area { id: string; name: string; mons: Mon[] }
interface Group { id: string; label: string; areas: Area[] }
interface AreaData { game: string; versions: string[]; groups: Group[] }

// Shares the version (and "where am I") with the Guide, so you pick them once.
const prefsKey = (gameId: string) => `dex.guide.${gameId}`;
const readPrefs = (gameId: string): { version?: string; checkpoint?: string } => {
  try { return JSON.parse(localStorage.getItem(prefsKey(gameId)) ?? '{}'); } catch { return {}; }
};
const versionName = (v: string) =>
  ({ heartgold: 'HeartGold', soulsilver: 'SoulSilver', 'lets-go-pikachu': "Let's Go, Pikachu!", 'lets-go-eevee': "Let's Go, Eevee!" } as Record<string, string>)[v] ?? pretty(v);

const REGIONAL: Record<string, string> = { alola: 'Alolan', galar: 'Galarian', hisui: 'Hisuian', paldea: 'Paldean' };
/** "rattata-alola" -> "Alolan Rattata"; everything else via the normal name formatter. */
function monName(slug: string) {
  const m = slug.match(/^(.+?)-(alola|galar|hisui|paldea)(-.*)?$/);
  return m ? `${REGIONAL[m[2]]} ${pretty(m[1])}` : pretty(slug);
}

// Methods where a percentage isn't meaningful (you just walk up to it, or it's guaranteed).
const NO_PERCENT = /^(Gift|Gift egg|One-time|In-game trade|Poké Flute|Overworld|Wanderer|Roaming)/;

export function AreasScreen({ game, hidden }: { game: Game; hidden?: boolean }) {
  const [data, setData] = useState<AreaData | null>(null);
  const [error, setError] = useState(false);
  const [version, setVersion] = useState<string | undefined>(() => readPrefs(game.id).version);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<Set<string>>(new Set());
  const savedScroll = useRef(0);

  // Come back to the same spot after looking at a Pokémon.
  useLayoutEffect(() => { if (!hidden) window.scrollTo(0, savedScroll.current); }, [hidden]);
  useEffect(() => {
    if (hidden) return;
    const onScroll = () => { savedScroll.current = window.scrollY; };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [hidden]);

  useEffect(() => {
    setData(null); setError(false); setVersion(readPrefs(game.id).version); setOpen(new Set());
    fetch(`./areas/${game.id}.json`).then((r) => (r.ok ? r.json() : Promise.reject())).then(setData).catch(() => setError(true));
  }, [game.id]);

  const v = data && (version && data.versions.includes(version) ? version : data.versions[0]);
  const chooseVersion = (nv: string) => {
    setVersion(nv);
    try { localStorage.setItem(prefsKey(game.id), JSON.stringify({ ...readPrefs(game.id), version: nv })); } catch { /* ignore */ }
  };

  // Keep only what exists in your version, then apply the search (area name or Pokémon name).
  const groups = useMemo(() => {
    if (!data || !v) return [];
    const q = searchKey(query);
    return data.groups.map((g) => ({
      ...g,
      areas: g.areas.map((a) => {
        const mons = a.mons
          .map((mon) => ({
            ...mon,
            // "Only in your version" = it doesn't show up here at all in the other version.
            only: mon.e.every((e) => e.v && !e.v.some((x) => x !== v)),
            e: mon.e.filter((e) => !e.v || e.v.includes(v)),
          }))
          .filter((mon) => mon.e.length);
        if (!q || searchKey(a.name).includes(q)) return { ...a, mons, hit: !!q && !searchKey(a.name).includes(q) };
        const matching = mons.filter((mon) => searchKey(monName(mon.n)).includes(q));
        return { ...a, mons: matching, hit: true };
      }).filter((a) => a.mons.length),
    })).filter((g) => g.areas.length);
  }, [data, v, query]);

  const searching = searchKey(query).length > 0;
  const toggle = (id: string) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const jump = (id: string) => document.getElementById(`grp-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const here = readPrefs(game.id).checkpoint;

  return (
    <div className="screen tab-screen" style={{ display: hidden ? 'none' : undefined }}>
      <header className="page-header">
        <span className="page-kicker">{game.name}</span>
        <h1 className="large-title">Areas</h1>
      </header>

      {error && <p className="empty">Couldn't load areas. Check your connection.</p>}
      {!data && !error && <p className="empty">Loading…</p>}

      {data && (
        <>
          {data.versions.length > 1 && (
            <div className="segmented guide-versions">
              {data.versions.map((x) => (
                <button key={x} className={x === v ? 'on' : ''} onClick={() => chooseVersion(x)}>{versionName(x)}</button>
              ))}
            </div>
          )}
          <div className="search areas-search">
            <span className="search-icon">⌕</span>
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search a place or Pokémon" autoCorrect="off" autoCapitalize="off" spellCheck={false} enterKeyHint="search" />
            {query && <button className="search-clear" onClick={() => setQuery('')}>×</button>}
          </div>

          {!searching && (
            <div className="chips-scroll step-chips">
              {data.groups.map((g) => (
                <button key={g.id} className={`chip${g.id === here ? ' on' : ''}`} onClick={() => jump(g.id)}>
                  {g.id === 'later' ? 'Post-game' : g.label.replace(/^Before /, '').split(' · ')[0]}
                </button>
              ))}
            </div>
          )}

          {groups.length === 0 && <p className="empty">Nothing matches “{query}” in {versionName(v ?? '')}.</p>}

          {groups.map((g) => (
            <section key={g.id} id={`grp-${g.id}`} className="area-group">
              <h3 className="section-label">{g.label}</h3>
              <div className="area-list">
                {g.areas.map((a) => {
                  const expanded = searching || open.has(a.id);
                  return (
                    <div key={a.id} className={`area-card${expanded ? ' open' : ''}`}>
                      <button className="area-head" onClick={() => toggle(a.id)} aria-expanded={expanded}>
                        <span className="area-title">
                          <span className="area-name">{a.name}</span>
                          <span className="area-count">{a.mons.length} Pokémon</span>
                        </span>
                        {!expanded && (
                          <span className="area-sprites">
                            {a.mons.slice(0, 6).map((m) => <img key={m.n} src={spriteUrl(m.id)} alt="" width={36} height={36} loading="lazy" />)}
                          </span>
                        )}
                        <span className={`chev${expanded ? ' up' : ''}`}>›</span>
                      </button>
                      {expanded && (
                        <div className="area-mons">
                          {a.mons.map((m) => (
                            <a key={m.n} className="area-mon" href={`#/p/${m.s}`} onClick={(e) => openPokemon(m.s, e)}>
                              <img src={spriteUrl(m.id)} alt="" width={48} height={48} loading="lazy" />
                              <span className="area-mon-main">
                                <span className="area-mon-name">
                                  {monName(m.n)}
                                  {m.only && data.versions.length > 1 && <span className="tag excl">{versionName(v!)} only</span>}
                                </span>
                                {m.e.map((e, i) => (
                                  <span key={i} className="area-entry">
                                    <span className="area-method">{e.m}</span>
                                    <span className="area-lv">Lv {e.lv}</span>
                                    {!NO_PERCENT.test(e.m) && e.c < 100 && <span className="area-rate">{e.c}%</span>}
                                    {e.t.map((t) => <span key={t} className="tag">{t}</span>)}
                                  </span>
                                ))}
                              </span>
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </>
      )}
    </div>
  );
}

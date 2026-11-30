import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Game } from './games';
import { loadGameDex, loadNationalDex, pretty, searchKey, spriteUrl, type DexEntry } from './api';
import { GameSwatch } from './GamePicker';
import { TypePill } from './ui';
import { openPokemon } from './router';
import { TYPE_COLORS, typesForGen } from './types';

type Scope = 'game' | 'all';

export function DexList({ game, onChangeGame, hidden }: { game: Game; onChangeGame: () => void; hidden: boolean }) {
  const [scope, setScope] = useState<Scope>('game');
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string[]>([]); // up to 2 types, e.g. Water + Ground
  const [lists, setLists] = useState<Partial<Record<Scope, DexEntry[]>>>({});
  const [error, setError] = useState<string | null>(null);
  const savedScroll = useRef(0);

  // Remember where you were in the list while a Pokémon page is open, and return there.
  useLayoutEffect(() => {
    if (!hidden) window.scrollTo(0, savedScroll.current);
  }, [hidden]);
  useEffect(() => {
    if (hidden) return;
    const onScroll = () => { savedScroll.current = window.scrollY; };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [hidden]);

  useEffect(() => {
    setLists({});
    setError(null);
    loadGameDex(game).then((l) => setLists((s) => ({ ...s, game: l }))).catch((e) => setError(String(e)));
  }, [game]);

  useEffect(() => {
    if (scope === 'all' && !lists.all) {
      loadNationalDex(game).then((l) => setLists((s) => ({ ...s, all: l }))).catch((e) => setError(String(e)));
    }
  }, [scope, game, lists.all]);

  const list = lists[scope];
  const filtered = useMemo(() => {
    if (!list) return [];
    const byType = typeFilter.length ? list.filter((p) => typeFilter.every((t) => p.types.includes(t))) : list;
    const q = searchKey(query);
    if (!q) return byType;
    if (/^\d+$/.test(q)) return byType.filter((p) => String(p.speciesId) === q.replace(/^0+/, ''));
    return byType.filter((p) => searchKey(pretty(p.name)).includes(q) || searchKey(p.name).includes(q));
  }, [list, query, typeFilter]);

  // Tapping a third type replaces the older pick, so you can never get stuck.
  const toggleType = (t: string) =>
    setTypeFilter((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t].slice(-2)));

  return (
    <div className="screen list-screen" style={{ display: hidden ? 'none' : undefined }}>
      <header className="list-header">
        <button className="game-chip" onClick={onChangeGame}>
          <GameSwatch game={game} size={18} />
          <span>{game.name}</span>
          <span className="chip-chev">⌄</span>
        </button>
        <h1 className="large-title">Pokédex</h1>
        <div className="search">
          <span className="search-icon">⌕</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name or number"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="search"
          />
          {query && <button className="search-clear" onClick={() => setQuery('')}>×</button>}
        </div>
        <div className="segmented">
          <button className={scope === 'game' ? 'on' : ''} onClick={() => setScope('game')}>
            {game.region} Dex{lists.game ? ` · ${lists.game.length}` : ''}
          </button>
          <button className={scope === 'all' ? 'on' : ''} onClick={() => setScope('all')}>
            National{lists.all ? ` · ${lists.all.length}` : ''}
          </button>
        </div>
        <div className="type-filter" role="group" aria-label="Filter by type">
          {typesForGen(game.gen).map((t) => {
            const on = typeFilter.includes(t);
            return (
              <button
                key={t}
                className={`type-chip${on ? ' on' : ''}`}
                style={on ? { background: TYPE_COLORS[t] } : { ['--dot' as any]: TYPE_COLORS[t] }}
                onClick={() => toggleType(t)}
                aria-pressed={on}
              >
                {pretty(t)}
              </button>
            );
          })}
        </div>
      </header>

      {error && <p className="empty">Couldn't load data. Check your connection.<br /><small>{error}</small></p>}
      {!list && !error && <ListSkeleton />}
      {list && filtered.length === 0 && (
        <p className="empty">
          No {typeFilter.map(pretty).join(' + ')} Pokémon{query ? ` match “${query}”` : ' here'}.
          {typeFilter.length > 0 && <><br /><button className="text-btn" onClick={() => setTypeFilter([])}>Clear type filter</button></>}
        </p>
      )}

      <ul className="dex-list">
        {filtered.map((p) => (
          <li key={p.speciesId}>
            <a className="dex-row" href={`#/p/${p.speciesId}`} onClick={(e) => openPokemon(p.speciesId, e)}>
              <img src={spriteUrl(p.pokemonId)} alt="" loading="lazy" width={64} height={64} />
              <span className="dex-row-main">
                <span className="dex-num">#{String(p.speciesId).padStart(4, '0')}</span>
                <span className="dex-name">{pretty(p.name)}</span>
              </span>
              <span className="dex-types">
                {p.types.map((t) => <TypePill key={t} type={t} small />)}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ListSkeleton() {
  return (
    <ul className="dex-list">
      {Array.from({ length: 10 }, (_, i) => (
        <li key={i}><div className="dex-row skeleton"><span className="sk-img" /><span className="sk-line" /></div></li>
      ))}
    </ul>
  );
}

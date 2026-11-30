import { useEffect, useMemo, useState } from 'react';
import type { Game } from './games';
import { loadGameDex, loadNationalDex, pretty, searchKey, spriteUrl, typesById, type DexEntry } from './api';
import { TYPE_COLORS, defensiveMatchups, typesForGen } from './types';
import { TypePill } from './ui';
import { goBack, openPokemon, openTeam } from './router';
import {
  MAX_TEAMS, TEAM_SIZE, addMember, createTeam, deleteTeam, removeMember, renameTeam, useTeam, useTeams,
  type Team, type TeamMember,
} from './teamStore';

/** Types for each form, loaded once per game. */
function useTypes(game: Game) {
  const [map, setMap] = useState<Map<number, string[]> | null>(null);
  useEffect(() => { typesById(game).then(setMap).catch(() => {}); }, [game]);
  return map;
}

// ---------------- All teams ----------------

export function TeamsScreen({ game }: { game: Game }) {
  const teams = useTeams(game.id);
  const full = teams.length >= MAX_TEAMS;
  const add = () => { const t = createTeam(game.id); if (t) openTeam(t.id); };

  return (
    <div className="screen tab-screen">
      <header className="page-header">
        <span className="page-kicker">{game.name}</span>
        <h1 className="large-title">Teams</h1>
      </header>

      {teams.length === 0 && (
        <p className="empty">
          No teams yet.<br /><small>Build up to {MAX_TEAMS} teams for {game.name}. Tip: on any Pokémon page, tap “+ Team”.</small>
        </p>
      )}

      <div className="team-cards">
        {teams.map((t) => (
          <button key={t.id} className="team-card" onClick={() => openTeam(t.id)}>
            <div className="team-card-head">
              <span className="team-card-name">{t.name}</span>
              <span className="team-card-count">{t.members.length}/{TEAM_SIZE}</span>
            </div>
            <div className="team-card-sprites">
              {Array.from({ length: TEAM_SIZE }, (_, i) => {
                const m = t.members[i];
                return m ? <img key={i} src={spriteUrl(m.pokemonId)} alt={pretty(m.name)} width={48} height={48} /> : <span key={i} className="slot-dot" />;
              })}
            </div>
          </button>
        ))}
      </div>

      <button className="big-btn" onClick={add} disabled={full}>
        {full ? `${MAX_TEAMS} teams is the limit — delete one to make room` : '+ New team'}
      </button>
    </div>
  );
}

// ---------------- One team ----------------

export function TeamScreen({ game, teamId }: { game: Game; teamId: string }) {
  const team = useTeam(teamId);
  const types = useTypes(game);
  const [picking, setPicking] = useState(false);

  if (!team) {
    return (
      <div className="screen tab-screen">
        <p className="empty">This team was deleted.<br /><button className="text-btn" onClick={goBack}>Back to teams</button></p>
      </div>
    );
  }

  const onDelete = () => {
    if (window.confirm(`Delete “${team.name}”? This can't be undone.`)) { deleteTeam(team.id); goBack(); }
  };

  return (
    <div className="screen tab-screen">
      <header className="page-header with-back">
        <button className="nav-btn" onClick={goBack} aria-label="Back">‹</button>
        <input
          className="team-name-input"
          value={team.name}
          onChange={(e) => renameTeam(team.id, e.target.value)}
          onBlur={(e) => { if (!e.target.value.trim()) renameTeam(team.id, 'Team'); }}
          aria-label="Team name"
          maxLength={30}
        />
      </header>

      <div className="slots">
        {Array.from({ length: TEAM_SIZE }, (_, i) => {
          const m = team.members[i];
          if (!m) {
            return (
              <button key={i} className="slot empty-slot" onClick={() => setPicking(true)} disabled={i !== team.members.length}>
                {i === team.members.length ? '+ Add' : ''}
              </button>
            );
          }
          return (
            <div key={i} className="slot">
              <a href={`#/p/${m.speciesId}`} onClick={(e) => openPokemon(m.speciesId, e)} className="slot-main">
                <img src={spriteUrl(m.pokemonId)} alt="" width={64} height={64} />
                <span className="slot-name">{pretty(m.name)}</span>
                <span className="slot-types">{(types?.get(m.pokemonId) ?? []).map((t) => <TypePill key={t} type={t} small />)}</span>
              </a>
              <button className="slot-remove" onClick={() => removeMember(team.id, i)} aria-label={`Remove ${pretty(m.name)}`}>×</button>
            </div>
          );
        })}
      </div>

      {team.members.length > 0 && types && <TeamAnalysis game={game} team={team} types={types} />}

      <button className="danger-btn" onClick={onDelete}>Delete team</button>

      {picking && (
        <PokemonPicker
          game={game}
          onClose={() => setPicking(false)}
          onPick={(e) => { addMember(team.id, { speciesId: e.speciesId, pokemonId: e.pokemonId, name: e.name }); setPicking(false); }}
        />
      )}
    </div>
  );
}

/** What the team is weak to as a group, and which types it can't hit hard. */
export function TeamAnalysis({ game, team, types }: { game: Game; team: { members: TeamMember[] }; types: Map<number, string[]> }) {
  const memberTypes = team.members.map((m) => types.get(m.pokemonId) ?? []);
  const all = typesForGen(game.gen);

  const defense = all.map((atk) => {
    let weak = 0, resist = 0;
    for (const t of memberTypes) {
      const m = defensiveMatchups(t, game.gen)[atk];
      if (m > 1) weak++;
      else if (m < 1) resist++;
    }
    return { atk, weak, resist };
  });
  // A real problem: several members weak to it and few (or none) who take it well.
  const problems = defense.filter((d) => d.weak >= 2 && d.weak > d.resist).sort((a, b) => b.weak - b.resist - (a.weak - a.resist));

  // Offense: which types at least one member hits super-effectively with a same-type move.
  const attackTypes = new Set(memberTypes.flat());
  const uncovered = all.filter((def) => ![...attackTypes].some((atk) => defensiveMatchups([def], game.gen)[atk] > 1));

  return (
    <section className="card">
      <div className="card-head"><h2>Team check</h2></div>
      <div className="matchup-row">
        <span className="matchup-label">Weak spots</span>
        <div className="matchup-chips">
          {problems.length === 0 && <span className="ok-note">No shared weaknesses</span>}
          {problems.map((p) => (
            <span key={p.atk} className="matchup-chip" style={{ background: TYPE_COLORS[p.atk] }}>
              {pretty(p.atk)} <b>{p.weak} weak</b>
            </span>
          ))}
        </div>
      </div>
      <div className="matchup-row">
        <span className="matchup-label">Can't hit hard</span>
        <div className="matchup-chips">
          {uncovered.length === 0 && <span className="ok-note">Every type covered</span>}
          {uncovered.map((t) => <span key={t} className="matchup-chip" style={{ background: TYPE_COLORS[t] }}>{pretty(t)}</span>)}
        </div>
      </div>
      <p className="card-foot">Based on each member's own types (same-type moves). Teach coverage moves to fill gaps.</p>
    </section>
  );
}

// ---------------- Pick a Pokémon ----------------

function PokemonPicker({ game, onPick, onClose }: { game: Game; onPick: (e: DexEntry) => void; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [list, setList] = useState<DexEntry[] | null>(null);

  useEffect(() => {
    // Regional Dex first (what you'll meet in the game), then everyone else from the National Dex.
    Promise.all([loadGameDex(game), loadNationalDex(game)]).then(([regional, national]) => {
      const seen = new Set(regional.map((e) => e.speciesId));
      setList([...regional, ...national.filter((e) => !seen.has(e.speciesId))]);
    }).catch(() => setList([]));
  }, [game]);

  const shown = useMemo(() => {
    if (!list) return [];
    const q = searchKey(query);
    const hits = !q ? list : /^\d+$/.test(q)
      ? list.filter((p) => String(p.speciesId) === q.replace(/^0+/, ''))
      : list.filter((p) => searchKey(pretty(p.name)).includes(q));
    return hits.slice(0, 60); // plenty for a phone screen; search narrows the rest
  }, [list, query]);

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet tall" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grabber" />
        <div className="sheet-head">
          <h2>Add Pokémon</h2>
          <button className="text-btn" onClick={onClose}>Cancel</button>
        </div>
        <div className="search sheet-search">
          <span className="search-icon">⌕</span>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name or number" autoFocus autoCorrect="off" autoCapitalize="off" spellCheck={false} />
        </div>
        {!list && <p className="empty">Loading…</p>}
        <ul className="dex-list">
          {shown.map((p) => (
            <li key={p.speciesId}>
              <button className="dex-row picker-row" onClick={() => onPick(p)}>
                <img src={spriteUrl(p.pokemonId)} alt="" loading="lazy" width={56} height={56} />
                <span className="dex-row-main">
                  <span className="dex-num">#{String(p.speciesId).padStart(4, '0')}</span>
                  <span className="dex-name">{pretty(p.name)}</span>
                </span>
                <span className="dex-types">{p.types.map((t) => <TypePill key={t} type={t} small />)}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// ---------------- "+ Team" on a Pokémon page ----------------

export function AddToTeamSheet({ game, member, onClose }: { game: Game; member: TeamMember; onClose: (message?: string) => void }) {
  const teams = useTeams(game.id);
  const label = pretty(member.name);

  const addTo = (t: Team) => {
    if (addMember(t.id, member)) onClose(`Added ${label} to ${t.name}`);
  };
  const addNew = () => {
    const t = createTeam(game.id, [member]);
    onClose(t ? `Started ${t.name} with ${label}` : undefined);
  };

  return (
    <div className="sheet-backdrop" onClick={() => onClose()}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grabber" />
        <div className="sheet-head">
          <h2>Add {label} to…</h2>
          <button className="text-btn" onClick={() => onClose()}>Cancel</button>
        </div>
        <div className="card-group sheet-list">
          {teams.map((t) => {
            const full = t.members.length >= TEAM_SIZE;
            return (
              <button key={t.id} className="game-row" onClick={() => addTo(t)} disabled={full}>
                <span className="game-row-text">
                  <span className="game-row-name">{t.name}</span>
                  <span className="game-row-sub">{full ? 'Full (6/6)' : `${t.members.length}/${TEAM_SIZE}`}</span>
                </span>
                <span className="mini-sprites">
                  {t.members.map((m, i) => <img key={i} src={spriteUrl(m.pokemonId)} alt="" width={32} height={32} />)}
                </span>
              </button>
            );
          })}
          <button className="game-row" onClick={addNew} disabled={teams.length >= MAX_TEAMS}>
            <span className="game-row-text">
              <span className="game-row-name new-team">+ New team</span>
              {teams.length >= MAX_TEAMS && <span className="game-row-sub">{MAX_TEAMS} teams is the limit</span>}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

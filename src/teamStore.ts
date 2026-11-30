// Saved teams live in localStorage on the phone. A tiny store lets every screen
// (the team page, the "Add to team" sheet on a Pokémon page) see changes instantly.

import { useSyncExternalStore } from 'react';

export const MAX_TEAMS = 10; // per game
export const TEAM_SIZE = 6;

export interface TeamMember { speciesId: number; pokemonId: number; name: string }
export interface Team { id: string; gameId: string; name: string; members: TeamMember[]; updated: number }

const KEY = 'dex.teams';
let teams: Team[] = load();
const listeners = new Set<() => void>();

function load(): Team[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function save(next: Team[]) {
  teams = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode: keeps working this session */ }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** This game's teams, most recently changed first. */
export function useTeams(gameId: string): Team[] {
  const all = useSyncExternalStore(subscribe, () => teams);
  return all.filter((t) => t.gameId === gameId).sort((a, b) => b.updated - a.updated);
}

export const getTeam = (id: string) => teams.find((t) => t.id === id) ?? null;
export const useTeam = (id: string) => useSyncExternalStore(subscribe, () => getTeam(id));

const update = (id: string, fn: (t: Team) => Team) =>
  save(teams.map((t) => (t.id === id ? { ...fn(t), updated: Date.now() } : t)));

/** Returns the new team, or null if this game already has the maximum. */
export function createTeam(gameId: string, members: TeamMember[] = [], name?: string): Team | null {
  const mine = teams.filter((t) => t.gameId === gameId);
  if (mine.length >= MAX_TEAMS) return null;
  let n = mine.length + 1;
  while (mine.some((t) => t.name === `Team ${n}`)) n++;
  const team: Team = {
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    gameId,
    name: name ?? `Team ${n}`,
    members: members.slice(0, TEAM_SIZE),
    updated: Date.now(),
  };
  save([...teams, team]);
  return team;
}

export function addMember(teamId: string, m: TeamMember): boolean {
  const t = getTeam(teamId);
  if (!t || t.members.length >= TEAM_SIZE) return false;
  update(teamId, (x) => ({ ...x, members: [...x.members, m] }));
  return true;
}

export const removeMember = (teamId: string, index: number) =>
  update(teamId, (t) => ({ ...t, members: t.members.filter((_, i) => i !== index) }));

export const renameTeam = (teamId: string, name: string) => update(teamId, (t) => ({ ...t, name }));

export const deleteTeam = (teamId: string) => save(teams.filter((t) => t.id !== teamId));

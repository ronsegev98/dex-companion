import { useEffect, useState } from 'react';
import { GUIDE_GAMES, gameById, type Game } from './games';
import { GamePicker } from './GamePicker';
import { DexList } from './DexList';
import { Detail } from './Detail';
import { TeamScreen, TeamsScreen } from './Teams';
import { GuideScreen } from './Guide';
import { AreasScreen } from './Areas';
import { TabBar } from './TabBar';
import { currentTab } from './router';

const GAME_KEY = 'dex.game';

function readStored(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}

function useHashRoute() {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const on = () => setHash(window.location.hash);
    // hashchange: our own navigation; popstate: the Back gesture / Home jumping back in history.
    window.addEventListener('hashchange', on);
    window.addEventListener('popstate', on);
    return () => {
      window.removeEventListener('hashchange', on);
      window.removeEventListener('popstate', on);
    };
  }, []);
  const p = hash.match(/^#\/p\/(\d+)/);
  const t = hash.match(/^#\/teams\/([\w-]+)/);
  return { speciesId: p ? Number(p[1]) : null, teamId: t ? t[1] : null, tab: currentTab() };
}

export default function App() {
  // The chosen game is saved on the phone, so you pick it once and never again.
  const [game, setGame] = useState<Game | null>(() => gameById(readStored(GAME_KEY)));
  const [pickerOpen, setPickerOpen] = useState(false);
  const { speciesId, teamId, tab } = useHashRoute();
  const hasGuide = !!game && GUIDE_GAMES.has(game.id);

  const choose = (g: Game) => {
    setGame(g);
    try { localStorage.setItem(GAME_KEY, g.id); } catch { /* private mode: still works this session */ }
    setPickerOpen(false);
  };

  if (!game) {
    return (
      <div className="screen onboarding">
        <GamePicker current={null} onPick={choose} intro />
      </div>
    );
  }

  return (
    <>
      {/* The list stays mounted (just hidden) so your search, filters and scroll spot survive. */}
      <DexList game={game} onChangeGame={() => setPickerOpen(true)} hidden={speciesId !== null || tab !== 'dex'} />
      {speciesId !== null && <Detail key={`${game.id}-${speciesId}`} game={game} speciesId={speciesId} />}
      {speciesId === null && tab === 'teams' && (teamId ? <TeamScreen key={teamId} game={game} teamId={teamId} /> : <TeamsScreen game={game} />)}
      {speciesId === null && tab === 'guide' && (hasGuide ? <GuideScreen game={game} /> : <p className="empty screen">There's no Guide for {game.name}: it has no gym-by-gym route data.</p>)}
      {/* Areas also stays mounted while a Pokémon page is open from it, so opened areas and scroll survive Back. */}
      {tab === 'areas' && (hasGuide ? <AreasScreen game={game} hidden={speciesId !== null} /> : speciesId === null && <p className="empty screen">There's no Areas list for {game.name}: PokéAPI has no location data for it.</p>)}
      {speciesId === null && <TabBar active={tab} showGuide={hasGuide} />}
      {pickerOpen && (
        <div className="sheet-backdrop" onClick={() => setPickerOpen(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-grabber" />
            <div className="sheet-head">
              <h2>Switch game</h2>
              <button className="text-btn" onClick={() => setPickerOpen(false)}>Done</button>
            </div>
            <GamePicker current={game} onPick={choose} />
          </div>
        </div>
      )}
    </>
  );
}

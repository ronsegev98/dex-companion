import { useEffect, useState } from 'react';
import { gameById, type Game } from './games';
import { GamePicker } from './GamePicker';
import { DexList } from './DexList';
import { Detail } from './Detail';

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
  const m = hash.match(/^#\/p\/(\d+)/);
  return m ? Number(m[1]) : null;
}

export default function App() {
  // The chosen game is saved on the phone, so you pick it once and never again.
  const [game, setGame] = useState<Game | null>(() => gameById(readStored(GAME_KEY)));
  const [pickerOpen, setPickerOpen] = useState(false);
  const speciesId = useHashRoute();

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
      <DexList game={game} onChangeGame={() => setPickerOpen(true)} hidden={speciesId !== null} />
      {speciesId !== null && <Detail key={`${game.id}-${speciesId}`} game={game} speciesId={speciesId} />}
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

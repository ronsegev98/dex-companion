import { CONSOLES, GAMES, type Game } from './games';
import { DexIcon } from './DexIcon';

export function GameSwatch({ game, size = 44 }: { game: Game; size?: number }) {
  const [a, b] = game.colors;
  return (
    <span
      className="swatch"
      style={{ width: size, height: size, background: `linear-gradient(135deg, ${a} 0 50%, ${b} 50% 100%)` }}
    />
  );
}

const CONSOLE_LABEL = { DS: 'Nintendo DS', '3DS': 'Nintendo 3DS', Switch: 'Nintendo Switch' } as const;

export function GamePicker({ current, onPick, intro }: { current: Game | null; onPick: (g: Game) => void; intro?: boolean }) {
  return (
    <div className="picker">
      {intro && (
        <header className="intro">
          <DexIcon size={72} />
          <h1>Which game are you playing?</h1>
          <p>Everything (moves, types, locations, evolutions) will match this game. You pick it once and the app remembers.</p>
        </header>
      )}
      {CONSOLES.map((c) => (
        <section key={c} className="picker-section">
          <h3 className="section-label">{CONSOLE_LABEL[c]}</h3>
          <div className="card-group">
            {GAMES.filter((g) => g.console === c).map((g) => (
              <button key={g.id} className="game-row" onClick={() => onPick(g)}>
                <GameSwatch game={g} />
                <span className="game-row-text">
                  <span className="game-row-name">{g.name}</span>
                  <span className="game-row-sub">{g.region} · Gen {g.gen} · {g.year}</span>
                </span>
                {current?.id === g.id ? <span className="check">✓</span> : <span className="chev">›</span>}
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

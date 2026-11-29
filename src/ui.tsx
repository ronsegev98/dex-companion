import { TYPE_COLORS } from './types';
import { pretty } from './api';

export function TypePill({ type, small }: { type: string; small?: boolean }) {
  return (
    <span className={`type-pill${small ? ' small' : ''}`} style={{ background: TYPE_COLORS[type] ?? '#999' }}>
      {pretty(type)}
    </span>
  );
}

export function Spinner() {
  return <div className="spinner" aria-label="Loading" />;
}

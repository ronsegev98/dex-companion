import { switchTab, type TabId } from './router';

const ICONS: Record<TabId, JSX.Element> = {
  dex: (<><circle cx="12" cy="12" r="9" /><path d="M3 12h6m6 0h6" /><circle cx="12" cy="12" r="3" /></>),
  teams: (<><circle cx="8" cy="9" r="3" /><circle cx="16" cy="9" r="3" /><path d="M2.5 19c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5M13 15.2c.9-.5 1.9-.7 3-.7 2.5 0 4.7 1.5 5.5 4.5" /></>),
  guide: (<><path d="M4 20V5l5-2 6 2 5-2v15l-5 2-6-2-5 2Z" /><path d="M9 3v15m6-13v15" /></>),
};

export function TabBar({ active, showGuide }: { active: TabId; showGuide: boolean }) {
  const tabs: { id: TabId; label: string }[] = [
    { id: 'dex', label: 'Pokédex' },
    { id: 'teams', label: 'Teams' },
    ...(showGuide ? [{ id: 'guide' as TabId, label: 'Guide' }] : []),
  ];
  return (
    <nav className="tab-bar">
      {tabs.map((t) => (
        <button key={t.id} className={active === t.id ? 'on' : ''} onClick={() => switchTab(t.id)} aria-current={active === t.id ? 'page' : undefined}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[t.id]}</svg>
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  );
}

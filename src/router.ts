// Tiny router. Each page we open records how deep we are (a tab's top screen = 0),
// so Home can jump straight back in one step, however deep you went.
//
// Routes: #/ (Pokédex)  #/teams  #/teams/<id>  #/guide  #/areas  #/p/<speciesId>

const depth = (): number => (history.state && typeof history.state.depth === 'number' ? history.state.depth : 0);
const notify = () => window.dispatchEvent(new HashChangeEvent('hashchange'));

function push(hash: string, e?: { preventDefault(): void }) {
  e?.preventDefault();
  history.pushState({ depth: depth() + 1, tab: currentTab() }, '', hash);
  notify();
}

export const openPokemon = (speciesId: number, e?: { preventDefault(): void }) => push(`#/p/${speciesId}`, e);
export const openTeam = (teamId: string) => push(`#/teams/${teamId}`);

export type TabId = 'dex' | 'teams' | 'guide' | 'areas';
const TAB_HASH: Record<TabId, string> = { dex: '#/', teams: '#/teams', guide: '#/guide', areas: '#/areas' };

/** Which bottom tab the current page belongs to (a Pokémon page belongs to the tab you opened it from). */
export function currentTab(): TabId {
  const h = window.location.hash;
  if (h.startsWith('#/teams')) return 'teams';
  if (h.startsWith('#/guide')) return 'guide';
  if (h.startsWith('#/areas')) return 'areas';
  if (h.startsWith('#/p/') && history.state?.tab) return history.state.tab;
  return 'dex';
}

/** Bottom tab bar: jump to a tab's top screen, dropping whatever was open on top. */
export function switchTab(tab: TabId) {
  const d = depth();
  const go = () => { history.replaceState({ depth: 0, tab }, '', TAB_HASH[tab]); notify(); };
  if (d > 0) {
    // Unwind history first so Back doesn't return to pages from the old tab.
    window.addEventListener('popstate', go, { once: true });
    history.go(-d);
  } else go();
}

export function goBack() {
  if (depth() > 0) history.back();
  else goHome(); // opened directly from a link: back means "to the top screen", not "leave the app"
}

export function goHome() {
  const d = depth();
  if (d > 0) {
    history.go(-d);
  } else {
    history.replaceState({ depth: 0, tab: currentTab() }, '', TAB_HASH[currentTab()]);
    notify();
  }
}

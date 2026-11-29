// Tiny router. Each Pokémon page we open records how deep we are (list = 0),
// so Home can jump straight back to the list in one step, however deep you went.

const depth = (): number => (history.state && typeof history.state.depth === 'number' ? history.state.depth : 0);
const notify = () => window.dispatchEvent(new HashChangeEvent('hashchange'));

export function openPokemon(speciesId: number, e?: { preventDefault(): void }) {
  e?.preventDefault();
  history.pushState({ depth: depth() + 1 }, '', `#/p/${speciesId}`);
  notify();
}

export function goBack() {
  if (depth() > 0) history.back();
  else goHome(); // opened directly from a link: back means "to the list", not "leave the app"
}

export function goHome() {
  const d = depth();
  if (d > 0) {
    history.go(-d);
  } else {
    history.replaceState(null, '', '#/');
    notify();
  }
}

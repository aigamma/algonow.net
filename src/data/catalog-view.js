// Which cards Home's catalog shows, from what it has in hand. Pure, so that the
// tests can drive it without a browser.
//
// The catalog starts with its first cards (catalog.first). A practice area, a
// search over every area, or the button that shows every card needs the cards
// of one area or of all of them, and they load one area at a time
// (catalog.load). Until an area it needs has loaded, a view shows the first
// cards that belong in it; once all have, it shows every card of the view, in
// the order of the registry (each record's place).

export const matches = (scenario, query) => `${scenario.title} ${scenario.description} ${scenario.skills.join(' ')}`
  .toLowerCase().includes(query.trim().toLowerCase());

// loaded maps an area's id to its records. Returns the cards to show; the areas
// still to load; whether the cards are every card of the view; and the areas
// that have any published scenario, in the order of areas.
export function catalogView(catalog, loaded, { track = 'all', query = '', everything = false }, areas) {
  const populated = areas.filter((area) => catalog.byTrack[area.id] > 0).map((area) => area.id);
  const searching = query.trim() !== '';
  const needed = everything || (searching && track === 'all') ? populated : (track === 'all' ? [] : [track]);
  const missing = needed.filter((id) => !loaded[id]);
  const inHand = new Map(catalog.first.map((scenario) => [scenario.slug, scenario]));
  for (const id of needed) for (const scenario of loaded[id] || []) inHand.set(scenario.slug, scenario);
  const cards = [...inHand.values()]
    .filter((scenario) => (track === 'all' || scenario.track === track) && (!searching || matches(scenario, query)))
    .sort((a, b) => a.place - b.place);
  // The first view is whole when the first cards are every card; any other once its areas have loaded.
  const complete = missing.length === 0 && (needed.length > 0 || catalog.first.length === catalog.total);
  return { cards, missing, complete, populated };
}

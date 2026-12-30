// Home's view of the published scenarios: how many there are in all and in
// each practice area, the first cards, and a loader for the cards of one area.
// Home shows the first cards at once and loads the others when a reader asks
// for them (an area, a search over every area, or the button that shows every
// card), so that neither the homepage nor the catalog it downloads grows with
// every published scenario. src/data/catalog-view.js decides which cards a
// view shows from what is in hand.
//
// This file computes all of it from the registry, which is how the dev
// server, the tests, and the prerender of the homepage see it. The build
// (scripts/published-scenarios.mjs) gives Home a module of the same two names
// instead, written from the same registry by the same rule: it holds the
// first records only, and each practice area's records come from a chunk of
// their own. scripts/check.mjs holds the oracles for what ships.
import { ENGINEERING_TRACKS } from './engineering-meta.js';
import { LIVE_SCENARIOS } from './engineering.js';

// The cards the homepage carries: a multiple of two, three, and four columns.
export const FIRST_CARDS = 24;

// The catalog of a list of published scenarios, in the order of the list.
// Every record gets its place in that order, so that cards that load one area
// at a time can be shown in the order of the registry again.
export function catalogOf(live) {
  const placed = live.map((scenario, place) => Object.freeze({ ...scenario, place }));
  return Object.freeze({
    total: placed.length,
    byTrack: Object.freeze(Object.fromEntries(ENGINEERING_TRACKS.map((area) => [area.id, placed.filter((scenario) => scenario.track === area.id).length]))),
    first: Object.freeze(placed.slice(0, FIRST_CARDS)),
    load: (track) => Promise.resolve(Object.freeze(placed.filter((scenario) => scenario.track === track))),
  });
}

export const CATALOG = catalogOf(LIVE_SCENARIOS);

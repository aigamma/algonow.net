// Same site, one date. Never send the date, a random ID or a storage value.
const dateKey = "traffic:last-visit-utc";
const dayMs = 86400000;

export async function visitHeaders(browser = globalThis, clock = Date.now) {
  function readAndAdvance() {
    const storage = browser.localStorage;
    const today = new Date(clock()).toISOString().slice(0, 10);
    const last = storage.getItem(dateKey);
    if (last === today) return { "X-Visit-Gap": "0" };
    const ago = last && /^\d{4}-\d{2}-\d{2}$/.test(last) ? (Date.parse(today) - Date.parse(last)) / dayMs : 90;
    // Clock correction must not move a browser backwards or count it a second time.
    if (!Number.isInteger(ago) || ago < 1) return {};
    storage.setItem(dateKey, today);
    if (storage.getItem(dateKey) !== today) return {};
    return { "X-Visit-Gap": String(Math.min(ago, 90)) };
  }

  try {
    // Two tabs arriving together share one first visit. Where a lock is
    // unavailable, keep the read and write together in a synchronous task.
    const locks = browser.navigator?.locks;
    return locks ? await locks.request(dateKey, readAndAdvance) : readAndAdvance();
  } catch {
    // A restricted storage area must never prevent a page view.
    return {};
  }
}

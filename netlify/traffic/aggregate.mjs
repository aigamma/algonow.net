import { PERIODS, categories, channels } from "../../public/stats/traffic.js";

export const key = "traffic-v1";
const dayMs = 86400000;
const dateOf = ms => new Date(ms).toISOString().slice(0, 10);
const startDate = (now, days) => dateOf(now - (days - 1) * dayMs);
const increment = (obj, name, count = 1) => { obj[name] = (obj[name] || 0) + count; };

export function readEvent(req, context) {
  const headers = req.headers;
  if (req.method !== "POST" || headers.get("origin") !== new URL(req.url).origin) return null;
  const page = headers.get("x-page-group");
  if (!categories.has(page)) return null;
  const source = headers.get("x-source-group");
  const limited = !channels.includes(source) || headers.get("dnt") === "1" || headers.get("sec-gpc") === "1";
  const country = limited ? null : context.geo?.country?.code;
  const gap = headers.get("x-visit-gap");
  return {
    page, source: limited ? null : source,
    country: /^[A-Z]{2}$/.test(country) ? country : null,
    gap: /^(?:0|[1-9]|[1-8][0-9]|90)$/.test(gap) ? Number(gap) : null,
    bot: /bot|crawler|spider|headless|monitor|lighthouse|curl|wget|preview/i.test(headers.get("user-agent") || ""),
  };
}

// Retain the old daily totals separately. An address estimate cannot be
// combined with a browser estimate, even on the day of the switch.
function totals(previous, now) {
  const min = startDate(now, 90);
  const days = {};
  if (previous && (new Date(previous.since).toISOString() !== previous.since || !previous.days)) {
    throw new Error("Invalid tracking start");
  }
  for (const [date, row] of Object.entries(previous?.days ?? {})) {
    if (date !== dateOf(date)) throw new Error("Invalid reporting date");
    if (date < min) continue;
    if (row.gaps) days[date] = row;
    else days[date] = {
      views: row.views, bots: row.bots, legacy_visitor_days: row.visitors,
      pages: row.pages, sources: row.sources, countries: row.countries,
      visitors: 0, measured: 0, gaps: {},
    };
  }
  return { days, date: previous?.date ?? dateOf(now), since: previous?.since ?? new Date(now).toISOString() };
}

export function record(previous, event, now) {
  const today = dateOf(now);
  if (previous && today < previous.date) throw new Error("Stale event");
  const state = totals(previous, now);
  state.date = today;
  const row = state.days[today] ??= {
    views: 0, visitors: 0, bots: 0, measured: 0, gaps: {}, pages: {}, sources: {}, countries: {},
  };
  if (event.bot) {
    row.bots++;
    return state;
  }
  row.views++;
  increment(row.pages, event.page);
  if (event.source) increment(row.sources, event.source);
  if (event.country) increment(row.countries, event.country);
  if (Number.isInteger(event.gap) && event.gap >= 0 && event.gap <= 90) {
    row.measured++;
    if (event.gap > 0) {
      row.visitors++;
      increment(row.gaps, event.gap);
    }
  }
  return state;
}

// A first read can retire old active day keys even on a quiet site.
// Conditional writes protect a concurrent page view during the transition.
async function update(store, event, clock) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const current = await store.getWithMetadata(key, { type: "json" });
    if (!event && (!current || !("salt" in current.data || "seen" in current.data))) return current?.data ?? null;
    const next = event ? record(current?.data, event, clock()) : totals(current.data, clock());
    const result = await store.setJSON(key, next, current ? { onlyIfMatch: current.etag } : { onlyIfNew: true });
    if (result.modified) return next;
  }
  throw new Error("Traffic counter busy");
}

export const write = (store, event, clock = Date.now) => update(store, event, clock);
export const readTotals = (store, clock = Date.now) => update(store, null, clock);

export function report(state, now) {
  const count = n => Number.isSafeInteger(n) && n >= 0;
  const allowed = {
    pages: name => categories.has(name),
    sources: name => channels.includes(name),
    countries: name => /^[A-Z]{2}$/.test(name),
  };
  const windows = {};
  const days = Object.entries(totals(state, now).days).sort(([a], [b]) => a.localeCompare(b));
  for (const period of PERIODS) {
    const start = startDate(now, period);
    const row = {
      views: 0, visitors: 0, bots: 0, daily: [], pages: {}, sources: {}, countries: {},
      browsers: null, measured: 0, measured_since: null, legacy_visitor_days: 0,
    };
    for (const [date, day] of days) {
      if (date < start || date > dateOf(now)) continue;
      for (const n of ["views", "visitors", "bots", "measured", "legacy_visitor_days"]) {
        const value = n === "legacy_visitor_days" ? day[n] ?? 0 : day[n];
        if (!count(value)) throw new Error("Invalid count");
        row[n] += value;
      }
      if (day.measured > day.views || day.visitors > day.measured ||
          Object.values(day.gaps).reduce((sum, n) => sum + n, 0) !== day.visitors) {
        throw new Error("Inconsistent browser estimates");
      }
      row.daily.push({ date, views: day.views, visitors: day.measured ? day.visitors : null });
      if (day.measured) {
        row.measured_since ??= date;
        row.browsers ??= 0;
        // A browser contributes exactly when its preceding visit predates this window.
        const offset = (Date.parse(date) - Date.parse(start)) / dayMs;
        for (const [gap, count] of Object.entries(day.gaps)) {
          if (!/^(?:[1-9]|[1-8][0-9]|90)$/.test(gap) || !Number.isSafeInteger(count) || count < 0) {
            throw new Error("Invalid return interval");
          }
          if (Number(gap) > offset) row.browsers += count;
        }
      }
      for (const group of ["pages", "sources", "countries"]) {
        for (const [name, value] of Object.entries(day[group])) {
          if (!allowed[group](name) || !count(value)) throw new Error("Invalid aggregate");
          increment(row[group], name, value);
        }
      }
    }
    for (const group of ["pages", "sources", "countries"]) {
      row[group] = Object.entries(row[group]).filter(([, n]) => group !== "countries" || n >= 5)
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    }
    windows[period] = row;
  }
  return { generated_at: new Date(now).toISOString(), since: state?.since ?? null, windows };
}

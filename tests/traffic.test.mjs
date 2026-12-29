import { test } from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { build } from "esbuild";
import { readTotals, readEvent, record, report, write } from "../netlify/traffic/aggregate.mjs";
import { atlasGroup, categories, referralGroup } from "../public/stats/traffic.js";
import { visitHeaders } from "../public/stats/browser-days.mjs";

const time = Date.parse("2026-12-29T00:00:00Z");
const day = 86400000;
const event = { page: "Home", country: "US", source: "Search" };

test("both Netlify functions bundle the same groups with no lesson or search service", async () => {
  for (const name of ["stats", "track"]) {
    const entry = "netlify/functions/" + name + ".mjs";
    const result = await build({ entryPoints: [entry], platform: "node", format: "esm",
      bundle: true, packages: "external", write: false, metafile: true });
    assert.deepEqual(Object.keys(result.metafile.inputs).sort(), [
      entry, "netlify/traffic/aggregate.mjs", "netlify/traffic/store.mjs", "public/stats/traffic.js",
    ]);
  }
});

test("the page sends only fixed labels and date intervals, including on history restores", async () => {
  const bundle = await build({ entryPoints: ["public/stats/track.js"], platform: "browser",
    format: "iife", bundle: true, write: false });
  async function run(navigator, origin = "https://algonow.net", pageGroup = "AI scenarios") {
    const posts = [];
    let restore;
    const browser = {
      URL, navigator, location: { origin, hostname: new URL(origin).hostname, search: "?q=secret" },
      document: { querySelector: () => ({ dataset: { pageGroup } }), referrer: "https://google.com/?q=hidden" },
      localStorage: { getItem() { throw new Error("disabled"); } },
      fetch: async (url, options) => posts.push({ url, ...options }),
      addEventListener(type, callback) { if (type === "pageshow") restore = callback; },
    };
    browser.window = browser;
    runInNewContext(bundle.outputFiles[0].text, browser);
    restore({ persisted: false });
    restore({ persisted: true });
    await new Promise(resolve => setImmediate(resolve));
    return JSON.parse(JSON.stringify(posts));
  }
  assert.deepEqual(await run({}, "http://localhost:4199"), []);
  assert.deepEqual(await run({}, "https://algonow.net", "/private"), []);
  for (const signal of [{}, { doNotTrack: "1" }, { globalPrivacyControl: true }]) {
    const posts = await run(signal);
    assert.equal(posts.length, 2);
    for (const [i, post] of posts.entries()) {
      const headers = { "X-Page-Group": "AI scenarios" };
      if (!Object.keys(signal).length) headers["X-Source-Group"] = i ? "On site" : "Search";
      assert.deepEqual(post, { url: "/api/track", method: "POST", credentials: "omit",
        referrerPolicy: "no-referrer", keepalive: true, redirect: "error", headers });
    }
  }
});

test("only fixed public groups leave the browser", () => {
  assert.equal(categories.has("/problem/example"), false);
  assert.equal(atlasGroup("/problem/example/"), "Problems");
  assert.equal(atlasGroup("/topic/unknown/"), "Topics");
  assert.equal(atlasGroup("/private/"), undefined);
  assert.equal(categories.has("AI scenarios"), true);
  assert.equal(categories.has("Stats"), true);
  assert.equal(referralGroup("https://www.google.com/path?q=anything"), "Search");
});

test("browser signals keep page counts and suppress source and country without consulting addresses", () => {
  const parse = (extra, limited = false) => readEvent(new Request("https://example.test/api/track", {
    method: "POST", headers: { origin: "https://example.test", "x-page-group": "Home", ...extra },
  }), {
    get ip() { throw new Error("Address accessed"); },
    get geo() {
      if (limited) throw new Error("Geo accessed for a page-only count");
      return {country: {code:"US"}};
    },
  });
  assert.deepEqual(parse({"x-source-group":"Search"}), { ...event, bot: false, gap: null });
  for (const signal of [{}, {dnt:"1","x-source-group":"Search"}, {"sec-gpc":"1","x-source-group":"Social"}]) {
    const limited = parse({...signal, "x-visit-gap":"90"}, true);
    assert.deepEqual(limited, {page:"Home", source:null, country:null, bot:false, gap:90});
    const sample = report(record(null, limited, time), time).windows[30];
    assert.equal(sample.views, 1);
    assert.equal(sample.browsers, 1);
    assert.deepEqual(sample.sources, []);
    assert.deepEqual(sample.countries, []);
  }
  for (const headers of [{origin:"https://other.test"}, {"x-page-group":"__proto__"}]) {
    assert.equal(parse(headers), null);
  }
  assert.equal(parse({"x-source-group":"secret.example"})?.source ?? null, null);
  for (const bad of ["91", "00", "1.5", "-2", "token"]) {
    assert.equal(parse({"x-visit-gap":bad}).gap, null);
  }
  assert.equal(parse({"user-agent": "Googlebot"}).bot, true);
});

function legacy() {
  const since = new Date(time - day).toISOString();
  const date = since.slice(0,10);
  return {salt:"prior-state", seen:{"prior-value":1}, date, since,
    days:{[date]:{views:1, visitors:1, bots:0, pages:{Home:1}, sources:{Search:1}, countries:{US:1}}}};
}

test("previous totals remain separate and unmeasured dates have no browser estimate", () => {
  const previous = legacy();
  assert.equal(report(previous, time).windows[30].legacy_visitor_days, 1);
  const mixed = report(record(legacy(), {...event,gap:90}, time - day),time).windows[30];
  assert.equal(mixed.legacy_visitor_days, 1);
  assert.equal(mixed.browsers, 1);
  assert.equal(mixed.views, 2);
  let state = record(previous, event, time);
  state = record(state, event, time);
  state = record(state, { ...event, bot: true }, time);
  assert.deepEqual(Object.keys(state).sort(), ["date", "days", "since"]);
  assert.equal(state.since, previous.since);
  const snapshot = report(state, time);
  assert.doesNotMatch(JSON.stringify([state, snapshot]), /prior-|salt|seen/);
  assert.deepEqual(snapshot.windows[30].countries, []);
  assert.equal(snapshot.windows[30].views, 3);
  assert.equal(snapshot.windows[30].legacy_visitor_days, 1);
  assert.equal(snapshot.windows[30].browsers, null);
  assert.equal(report(null, time).windows[30].browsers, null);
  assert.deepEqual(snapshot.windows[30].daily.map(day => day.visitors), [null, null]);
  assert.equal(snapshot.windows[30].bots, 1);
});

test("only the UTC date is kept locally, and unavailable storage still allows page volume", async () => {
  const values = new Map();
  const localStorage = {getItem:key => values.get(key), setItem:(key,value) => values.set(key,value)};
  const gap = async stamp => (await visitHeaders({localStorage}, () => stamp))["X-Visit-Gap"];
  assert.equal(await gap(time - 1), "90");
  assert.equal(await gap(time), "1");
  assert.equal(await gap(time + day - 1), "0");
  assert.equal(await gap(time + 120 * day), "90");
  assert.equal(await gap(time), undefined);
  assert.deepEqual([...values.values()], [new Date(time + 120 * day).toISOString().slice(0,10)]);
  assert.deepEqual(await visitHeaders({get localStorage() { throw new Error("disabled"); }}), {});
});

test("a browser counts once per time window when its prior visit is before that window", () => {
  for (const period of [30, 60, 90]) {
    const start = time - (period - 1) * day;
    let data = record(null, {...event,gap:90}, start);
    data = record(data, {...event,gap:period - 1}, time);
    data = record(data, {...event,gap:period}, time);
    data = record(data, {...event,gap:0}, time);
    data = record(data, event, time);
    data = record(data, {...event,bot:true,gap:90}, time);
    const row = report(data, time).windows[period];
    assert.equal(row.browsers, 2);
    assert.equal(row.views, 5);
    assert.equal(row.measured, 4);
    assert.equal(row.measured_since, new Date(start).toISOString().slice(0,10));
    assert.deepEqual(row.daily.map(day => day.visitors), [1, 2]);
    assert.doesNotMatch(JSON.stringify(row), /gaps|salt|seen|X-Visit/);
  }
});

test("reading a quiet store retires only obsolete state and retries a lost conditional write", async () => {
  let stored = {data:legacy(), etag:"v1"};
  let calls = 0;
  const store = {
    async getWithMetadata() { return structuredClone(stored); },
    async setJSON(_, data, options) {
      calls++;
      assert.deepEqual(options, {onlyIfMatch:stored.etag});
      assert.doesNotMatch(JSON.stringify(data), /salt|seen|prior-/);
      if (calls === 1) {
        stored.data.days[stored.data.date].views++;
        stored.etag = "v2";
        return {modified:false};
      }
      stored = {data, etag:"v3"};
      return {modified:true};
    },
  };
  const migrated = await readTotals(store, () => time);
  assert.equal(migrated.since, legacy().since);
  assert.equal(report(migrated,time).windows[30].views, 2);
  assert.equal(report(migrated,time).windows[30].legacy_visitor_days, 1);
  assert.deepEqual(await readTotals(store, () => time), migrated);
  stored = null;
  assert.equal(await readTotals(store, () => time), null);
  assert.equal(calls, 2);
  stored = {data:legacy(), etag:"v4"};
  await write(store, event, () => time);
  assert.equal(calls, 3);
  assert.equal(report(stored.data,time).windows[30].views, 2);
});

test("three UTC periods retain gaps, expire older data and aggregate independent counts", () => {
  let state = null;
  for (const n of [90,89,60,59,30,29,0]) state = record(state, event, time - n * day);
  assert.equal(Object.keys(state.days).length, 6);
  const { windows } = report(state, time);
  assert.deepEqual(Object.keys(windows), ["30","60","90"]);
  for (const [n, total] of [[30,2],[60,4],[90,6]]) {
    const w = windows[n];
    assert.equal(w.views, total);
    assert.equal(w.daily.length, total);
    assert.deepEqual(w.pages, [["Home",total]]);
    assert.deepEqual(w.sources, [["Search",total]]);
    assert.deepEqual(w.countries, total >= 5 ? [["US",total]] : []);
  }
  assert.equal(report(null, time).since, null);
});

test("the public response rejects unexpected labels and private fields in counts", () => {
  for (const patch of [{ views: "private" }, { visitors: "private" }, { sources: { "private.example": 8 } },
    { countries: { "not-a-country": 6 } }, { pages: { "/private": 2 } }]) {
    const state = record(null, event, time);
    Object.assign(state.days[state.date], patch);
    assert.throws(() => report(state, time));
  }
});

test("concurrent updates reload the latest count after a conditional write loses", async () => {
  let stored = null;
  const store = {
    async getWithMetadata() { return structuredClone(stored); },
    async setJSON(_, data, options) {
      if (!stored) {
        assert.deepEqual(options, {onlyIfNew:true});
        stored = { etag:"first", data:record(null,event,time) };
        return { modified:false };
      }
      assert.equal(options.onlyIfMatch,"first");
      stored = { etag:"second",data };
      return { modified:true };
    },
  };
  await write(store,event,()=>time);
  assert.equal(report(stored.data,time).windows[30].views,2);
  store.setJSON = async () => ({modified:false});
  await assert.rejects(write(store,event,()=>time), /busy/);
});

// The lesson's animation, without a DOM: the same cells_of, exact,
// approximate, recall, and probes_for as solution.py (and the approximate
// of the practice answer), run on the same chunks, centers, and queries
// (python/fixtures/vectors.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
import { ease, away, ringsFor, drawRings, CLOSE_IN } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

export const dist = (one, other) => Math.hypot(...one.map((value, place) => value - other[place]));
// Pairs of a distance and a second part sort by the distance, and by the second part when the distances are equal.
const byFirst = (one, other) => one[0] - other[0] || (one[1] < other[1] ? -1 : (one[1] > other[1] ? 1 : 0));

// cells_of: for every center, the chunks that are nearer to it than to any other center.
export function cellsOf(chunks, centers) {
  const cells = centers.map(() => []);
  for (const chunk of chunks) {
    let best = 0;
    centers.forEach((center, place) => { if (dist(chunk[1], center) < dist(chunk[1], centers[best])) best = place; });
    cells[best].push(chunk);
  }
  return cells;
}

// exact: every chunk is measured; the names of the k nearest.
export const exact = (query, chunks, k) => chunks.map(([name, vector]) => [dist(query, vector), name]).sort(byFirst).slice(0, k).map(([, name]) => name);

// The places of the centers, nearest to the query first.
export const nearestCells = (query, centers) => centers.map((center, place) => [dist(query, center), place]).sort(byFirst).map(([, place]) => place);

// approximate: only the cells of the nearest centers are measured, as many cells as there are probes.
export function approximate(query, centers, cells, probes, k) {
  const candidates = nearestCells(query, centers).slice(0, probes).flatMap((place) => cells[place]);
  return { got: exact(query, candidates, k), measured: candidates.length };
}

// approximate of the practice answer: further cells are measured for as long as fewer than k chunks have been.
export function approximateFilled(query, centers, cells, probes, k) {
  let candidates = [];
  let searched = 0;
  for (const place of nearestCells(query, centers)) {
    if (searched >= probes && candidates.length >= k) break;
    candidates = candidates.concat(cells[place]);
    searched += 1;
  }
  return { got: exact(query, candidates, k), measured: candidates.length };
}

// recall: the share of the true neighbors that a search finds over all the queries, and how many chunks it measures
// for a query in the mean.
export function recall(queries, chunks, centers, cells, probes, k, search = approximate) {
  let found = 0, wanted = 0, measured = 0;
  for (const [, query] of queries) {
    const truth = exact(query, chunks, k);
    const one = search(query, centers, cells, probes, k);
    found += one.got.filter((name) => truth.includes(name)).length;
    wanted += truth.length;
    measured += one.measured;
  }
  return { recall: found / wanted, measured: measured / queries.length };
}

// probes_for: the smallest number of probes whose recall reaches the target.
export function probesFor(queries, chunks, centers, cells, target, k) {
  for (let probes = 1; probes < centers.length; probes += 1) if (recall(queries, chunks, centers, cells, probes, k).recall >= target) return probes;
  return centers.length;
}

export function buildTrace(data) {
  const { k, target, chunks, centers } = data;
  const cells = cellsOf(chunks, centers);
  const all = centers.map((_, place) => place + 1);
  const queries = data.queries.map(([name, vector]) => {
    const truth = exact(vector, chunks, k);
    return { name, vector, exact: truth, order: nearestCells(vector, centers),
      byProbes: all.map((probes) => { const one = approximate(vector, centers, cells, probes, k); return { probes, got: one.got, hits: one.got.filter((chunk) => truth.includes(chunk)).length, measured: one.measured }; }) };
  });
  const asked = data.queries.find(([name]) => name === data.practice.query);
  const filled = approximateFilled(asked[1], centers, cells, 1, k);
  const filledAll = recall(data.queries, chunks, centers, cells, 1, k, approximateFilled);
  return { k, target, chunks, centers, cells: cells.map((cell) => cell.map(([name]) => name)), queries,
    recall: all.map((probes) => ({ probes, ...recall(data.queries, chunks, centers, cells, probes, k) })), chosen: probesFor(data.queries, chunks, centers, cells, target, k),
    practice: { query: asked[0], got: filled.got, measured: filled.measured, recall: filledAll.recall, measuredMean: filledAll.measured } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The chunks and the cells, an
// exact search, the search as shipped, all the queries, the search with the
// probes of the rule, recall against work, and the practice variation.
const DURATION = { start: 4.2, exact: 4.2, shipped: 4.6, all: 4.4, rule: 4.6, curve: 4.4, practice: 4.2 };
export const two = (value) => value.toFixed(2);
export const one = (value) => value.toFixed(1);
// Some names in words: c7, c1, and c6.
export const listed = (names) => (names.length === 0 ? 'none' : (names.length === 1 ? names[0] : (names.length === 2 ? `${names[0]} and ${names[1]}` : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`)));
export const probesLong = (probes) => (probes === 1 ? '1 probe' : `${probes} probes`);
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { k, target, chunks, centers, cells, queries, chosen, practice } = trace;
  const first = queries[0];
  const shipped = first.byProbes[0];
  const ruled = first.byProbes[Math.min(chosen, centers.length) - 1];
  const missed = first.exact.filter((name) => !shipped.got.includes(name));
  const wrong = shipped.got.filter((name) => !first.exact.includes(name));
  const wanted = queries.length * k;
  const found = (probes) => queries.reduce((total, query) => total + query.byProbes[probes - 1].hits, 0);
  const asked = queries.find((query) => query.name === practice.query);
  push('start', `A dot is a chunk, at the place of its vector. The index has ${centers.length} centers, and every chunk belongs to the cell of its nearest center: ${listed(cells.map((cell) => String(cell.length)))} chunks.`);
  push('exact', `Exact search measures all ${chunks.length} chunks for query ${first.name}, and finds the ${k} nearest: ${listed(first.exact)}.`);
  push('shipped', `As shipped, the search measures only the cell whose center is nearest to the query: ${several(shipped.measured, 'chunk', 'chunks')}. ${missed.length === 0 ? `Here that cell holds all ${k} of the nearest chunks.` : `${listed(missed)} ${missed.length === 1 ? 'lies' : 'lie'} across a border and ${missed.length === 1 ? 'is' : 'are'} never measured${wrong.length > 0 ? `, and ${listed(wrong)}, further away, ${wrong.length === 1 ? 'is' : 'are'} returned instead` : ''}.`}`);
  push('all', `Over the ${queries.length} queries, one probe finds ${found(1)} of ${wanted} true neighbors: a recall of ${two(trace.recall[0].recall)}. Nothing fails, and every answer looks like an answer.`);
  push('rule', `With ${probesLong(chosen)} the search measures the ${chosen === 1 ? 'nearest cell' : `${chosen} nearest cells`}, ${several(ruled.measured, 'chunk', 'chunks')} for ${first.name}, and finds ${ruled.hits === k ? `all ${k}` : `${ruled.hits} of ${k}`}. Over the ${queries.length} queries it finds ${found(Math.min(chosen, centers.length))} of ${wanted}.`);
  push('curve', `Recall against work: ${trace.recall.map((point) => `${two(point.recall)} with ${probesLong(point.probes)}`).slice(0, 3).join(', ')}, for ${listed(trace.recall.slice(0, 3).map((point) => one(point.measured)))} chunks measured. The rule takes the smallest number of probes that reaches the target of ${two(target)}: ${chosen}.`);
  push('practice', `Practice variation: the cell of ${practice.query} holds ${several(asked.byProbes[0].measured, 'chunk', 'chunks')}, so one probe gives ${several(asked.byProbes[0].got.length, 'name', 'names')}. The search goes on to the next cell while it has measured fewer than ${k} chunks: ${listed(practice.got)}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// The drawable state at `elapsed` seconds: how much of each part is drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  // Rings close on the name of each true neighbor of the first query that one probe misses: red once the search as shipped
  // has come, and green once the search with the probes of the rule has come, if it finds it; and red on every count of
  // one probe under k once every row has come. A ring stands 3 px around its text, at 6.3 px a character.
  const [rings, ring] = ringsFor(beat.kind, local), { k, chunks, queries } = trace, first = queries[0], where = new Map(chunks);
  const around = (x, y, text) => ({ box: [x - 3, y - 11, 6.3 * text.length + 6, 14] });
  for (const name of first.exact) {
    const named = around(planeX(where.get(name)[0]) + 9, planeY(where.get(name)[1]) + 4, name);
    if (first.byProbes[0].got.includes(name)) continue;
    ring(named, RED, 'shipped', 1.3);
    if (first.byProbes[Math.min(trace.chosen, trace.centers.length) - 1].got.includes(name)) ring(named, GREEN, 'rule', 1.3);
  }
  queries.forEach((query, place) => query.byProbes[0].hits < k && ring(around(X_ONE_FOUND, tableY(place), `${query.byProbes[0].hits} of ${k}`), RED, 'all', 2.6));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The plane with its chunks, its centers, and the borders of the cells.
    plane: state('start', 0.4, 0.6),
    // The first query: the exact search, the search as shipped, and the search with the probes of the rule. The
    // picture shows the latest of the three.
    exactOn: state('exact', 0.5, 0.6),
    shippedOn: state('shipped', 0.5, 0.6),
    ruleOn: state('rule', 0.5, 0.6),
    // The table: how many of its rows stand there with what one probe finds, and then with the probes of the rule.
    shippedRows: Math.ceil(state('all', 0.4, 2.0) * trace.queries.length),
    shippedLine: state('all', 3.0, 0.5),
    ruleRows: Math.ceil(state('rule', 1.6, 1.6) * trace.queries.length),
    // The bars of recall: the one of what shipped comes with the table, and the others with their step.
    firstBar: state('all', 2.4, 0.6),
    bars: state('curve', 0.4, 1.4),
    ruleLine: state('curve', 2.6, 0.5),
    // The practice variation.
    practiceMark: state('practice', 0.5, 0.6),
    practiceLine: state('practice', 1.4, 0.5),
    // In motion: how far the rows of the table have come, one after another, and the rings.
    motion: { rows: state('all', 0.4, 2.0) * queries.length, ruled: state('rule', 1.6, 1.6) * queries.length, rings },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// On the left the plane of the vectors, ten units wide and high; on the right the table of the queries and the bars
// of recall.
export const X_NOTE = 28, PLANE = { left: 36, top: 72, size: 250, units: 10 }, GRID = 0.25;
export const X_TABLE = 330, TABLE_HEAD = 92, TABLE_TOP = 112, TABLE_GAP = 18, X_EXACT = 384, X_ONE = 494, X_ONE_FOUND = 606, X_RULE = 668, X_RULE_FOUND = 780;
export const BARS_TOP = 232, BARS_GAP = 18, X_BAR = 408, BAR_WIDE = 240, BAR_HIGH = 8, NOTE_PRACTICE = 344;
export const planeX = (value) => PLANE.left + value * PLANE.size / PLANE.units;
export const planeY = (value) => PLANE.top + (PLANE.units - value) * PLANE.size / PLANE.units;
export const tableY = (place) => TABLE_TOP + place * TABLE_GAP;
export const barY = (place) => BARS_TOP + place * BARS_GAP;
// The borders of the cells: the places on a grid at which two neighbors on the grid have different nearest centers.
export function borders(centers) {
  const owner = (x, y) => nearestCells([x, y], centers)[0];
  const marks = [];
  const count = Math.round(PLANE.units / GRID);
  for (let column = 0; column < count; column += 1) {
    for (let row = 0; row < count; row += 1) {
      const x = (column + 0.5) * GRID, y = (row + 0.5) * GRID;
      if (column + 1 < count && owner(x, y) !== owner(x + GRID, y)) marks.push([x + GRID / 2, y]);
      if (row + 1 < count && owner(x, y) !== owner(x, y + GRID)) marks.push([x, y + GRID / 2]);
    }
  }
  return marks;
}

function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function dot(ctx, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.fillStyle = color;
  ctx.fill();
}

function circle(ctx, x, y, radius, color, width = 1.5) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function line(ctx, fromX, fromY, toX, toY, color, width) {
  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.lineTo(toX, toY);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  // In motion a text that fades in rises into its place as it does, and a line grows out of its start.
  const m = scene.motion, grow = m ? ease(scene.plane) : 1, toward = (from, to, p) => (p < 1 ? from + (to - from) * p : to);
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y + (m ? away(alpha) : 0), color, size, align);
    ctx.globalAlpha = 1;
  };
  const { trace } = scene;
  const { k, target, chunks, centers, cells, queries, chosen, practice } = trace;
  const first = queries[0];
  const where = new Map(chunks);
  const rule = Math.min(chosen, centers.length);
  label_(ctx, 'an approximate index: measure what it loses against exact search', X_NOTE, 30, INK, 13);
  label_(ctx, 'a dot is a chunk at the place of its vector; a cross is a center; dotted lines are the borders of the cells', X_NOTE, 50, DIM);

  // The plane: the borders of the cells, a cross for every center, and a dot for every chunk. In motion its frame closes in
  // and the dots grow as the plane fades in.
  if (scene.plane > 0) {
    const out = CLOSE_IN * (1 - grow);
    ctx.globalAlpha = scene.plane;
    ctx.strokeStyle = TRACK;
    ctx.lineWidth = 1;
    ctx.strokeRect(PLANE.left + 0.5 - out, PLANE.top + 0.5 - out, PLANE.size - 1 + 2 * out, PLANE.size - 1 + 2 * out);
    ctx.fillStyle = TRACK;
    for (const [x, y] of borders(centers)) ctx.fillRect(planeX(x) - 1, planeY(y) - 1, 2, 2);
    for (const center of centers) {
      line(ctx, planeX(center[0]) - 4, planeY(center[1]), planeX(center[0]) + 4, planeY(center[1]), DIM, 1);
      line(ctx, planeX(center[0]), planeY(center[1]) - 4, planeX(center[0]), planeY(center[1]) + 4, DIM, 1);
    }
    ctx.globalAlpha = 1;
  }

  // The first query. Thin lines go to every chunk that the search measures, and thick ones to the chunks that it
  // returns; a circle stands around each of the true neighbors. The picture shows the latest search: exact, as
  // shipped, or with the probes of the rule.
  const mode = scene.ruleOn > 0 ? 'rule' : (scene.shippedOn > 0 ? 'shipped' : (scene.exactOn > 0 ? 'exact' : 'none'));
  const alpha = mode === 'rule' ? scene.ruleOn : (mode === 'shipped' ? scene.shippedOn : scene.exactOn);
  const color = mode === 'rule' ? GREEN : (mode === 'shipped' ? RED : INK);
  const probes = mode === 'rule' ? rule : 1;
  const measured = mode === 'exact' ? chunks.map(([name]) => name) : (mode === 'none' ? [] : first.order.slice(0, probes).flatMap((place) => cells[place]));
  const returned = mode === 'exact' ? first.exact : (mode === 'none' ? [] : first.byProbes[probes - 1].got);
  const queryX = planeX(first.vector[0]), queryY = planeY(first.vector[1]);
  // In motion the lines grow out of the query as the search fades in.
  const reach = (x, y, name, shade, width, p) => line(ctx, x, y, toward(x, planeX(where.get(name)[0]), p), toward(y, planeY(where.get(name)[1]), p), shade, width);
  if (mode !== 'none') {
    ctx.globalAlpha = alpha;
    for (const name of measured) reach(queryX, queryY, name, TRACK, 1, m ? ease(alpha) : 1);
    for (const name of returned) reach(queryX, queryY, name, color, 1.5, m ? ease(alpha) : 1);
    ctx.globalAlpha = 1;
  }
  if (scene.plane > 0) {
    ctx.globalAlpha = scene.plane;
    for (const [name, vector] of chunks) dot(ctx, planeX(vector[0]), planeY(vector[1]), 3 * grow, mode !== 'none' && mode !== 'exact' && measured.includes(name) ? color : (mode === 'none' || mode === 'exact' ? INK : DIM));
    ctx.globalAlpha = 1;
  }
  if (scene.exactOn > 0) {
    ctx.globalAlpha = scene.exactOn;
    for (const name of first.exact) circle(ctx, planeX(where.get(name)[0]), planeY(where.get(name)[1]), 6.5 + (m ? CLOSE_IN * (1 - ease(scene.exactOn)) : 0), INK);
    circle(ctx, queryX, queryY, 4, INK, 2);
    ctx.globalAlpha = 1;
    say(scene.exactOn, first.name, queryX - 8, queryY + 4, INK, 10.5, 'right');
    for (const name of [...new Set([...first.exact, ...returned])]) say(scene.exactOn, name, planeX(where.get(name)[0]) + 9, planeY(where.get(name)[1]) + 4, first.exact.includes(name) ? INK : color);
  }

  // The practice variation: its query, and lines to the chunks that the search finds once it goes on to the next cell.
  if (scene.practiceMark > 0) {
    const asked = queries.find((query) => query.name === practice.query);
    const askedX = planeX(asked.vector[0]), askedY = planeY(asked.vector[1]);
    ctx.globalAlpha = scene.practiceMark;
    for (const name of practice.got) reach(askedX, askedY, name, AMBER, 1.5, m ? ease(scene.practiceMark) : 1);
    circle(ctx, askedX, askedY, 4, AMBER, 2);
    ctx.globalAlpha = 1;
    say(scene.practiceMark, asked.name, askedX + 8, askedY + 13, AMBER);
  }

  // The table: for every query what exact search finds, what one probe finds, and what the probes of the rule find.
  if (scene.shippedRows > 0) {
    label_(ctx, 'query', X_TABLE, TABLE_HEAD, DIM);
    label_(ctx, 'exact search', X_EXACT, TABLE_HEAD, DIM);
    label_(ctx, '1 probe', X_ONE, TABLE_HEAD, RED);
    label_(ctx, 'found', X_ONE_FOUND, TABLE_HEAD, RED);
    if (scene.ruleRows > 0) {
      label_(ctx, probesLong(rule), X_RULE, TABLE_HEAD, GREEN);
      label_(ctx, 'found', X_RULE_FOUND, TABLE_HEAD, GREEN);
    }
  }
  // In motion each row fades and rises in as it comes.
  queries.forEach((query, place) => {
    const y = tableY(place), a = m ? clamp01(m.rows - place) : 1, b = m ? clamp01(m.ruled - place) : 1;
    if (place < scene.shippedRows) {
      const shipped = query.byProbes[0];
      say(a, query.name, X_TABLE, y, INK);
      say(a, query.exact.join(', '), X_EXACT, y, DIM);
      say(a, shipped.got.join(', '), X_ONE, y, DIM);
      say(a, `${shipped.hits} of ${k}`, X_ONE_FOUND, y, shipped.hits < k ? RED : DIM);
    }
    if (place < scene.ruleRows) {
      const ruled = query.byProbes[rule - 1];
      say(b, ruled.got.join(', '), X_RULE, y, DIM);
      say(b, `${ruled.hits} of ${k}`, X_RULE_FOUND, y, ruled.hits < k ? INK : GREEN);
    }
  });

  // The bars: the recall with each number of probes, and how many chunks a search then measures; a line at the target.
  trace.recall.forEach((point, place) => {
    const grown = place === 0 ? scene.firstBar : scene.bars;
    if (grown <= 0) return;
    const y = barY(place);
    const shade = point.probes === 1 ? RED : (point.probes === rule ? GREEN : DIM);
    say(Math.min(1, grown * 3), probesLong(point.probes), X_TABLE, y + 4, shade);
    ctx.fillStyle = TRACK;
    ctx.fillRect(X_BAR, y - BAR_HIGH / 2, BAR_WIDE, BAR_HIGH);
    ctx.fillStyle = shade;
    ctx.fillRect(X_BAR, y - BAR_HIGH / 2, point.recall * BAR_WIDE * (m ? ease(grown) : grown), BAR_HIGH);
    say(grown >= 1 ? 1 : 0, `${two(point.recall)}, ${one(point.measured)} chunks measured`, X_BAR + BAR_WIDE + 10, y + 4, shade);
  });
  if (scene.firstBar > 0) {
    const targetX = X_BAR + target * BAR_WIDE;
    ctx.globalAlpha = scene.firstBar;
    line(ctx, targetX, barY(0) - 10, targetX, barY(trace.recall.length - 1) + 10, INK, 1.5);
    ctx.globalAlpha = 1;
    say(scene.firstBar, `recall; target ${two(target)}`, targetX, barY(0) - 14, INK, 10.5, 'center');
  }

  const wanted = queries.length * k;
  const found = (count) => queries.reduce((total, query) => total + query.byProbes[count - 1].hits, 0);
  say(scene.practiceMark, `${practice.query}: its cell holds ${several(queries.find((query) => query.name === practice.query).byProbes[0].measured, 'chunk', 'chunks')}; searched on, it gets ${listed(practice.got)}`, X_TABLE, NOTE_PRACTICE, AMBER);

  say(scene.shippedLine, `as shipped, with 1 probe: ${found(1)} of ${wanted} true neighbors found, a recall of ${two(trace.recall[0].recall)}, for ${one(trace.recall[0].measured)} of ${chunks.length} chunks measured`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: ${probesLong(rule)} ${rule === 1 ? 'reaches' : 'reach'} the target of ${two(target)}: a recall of ${two(trace.recall[rule - 1].recall)}, for ${one(trace.recall[rule - 1].measured)} of ${chunks.length} chunks measured`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: a search goes on to further cells while it has under ${k} chunks; with 1 probe the recall is then ${two(practice.recall)}`, X_NOTE, 422, AMBER);
  if (m) drawRings(ctx, m.rings, (each) => each.box);

  // The key.
  dot(ctx, 34, 447, 3, INK);
  label_(ctx, 'a chunk', 44, 451);
  circle(ctx, 118, 447, 5.5, INK);
  label_(ctx, 'a true neighbor', 130, 451);
  line(ctx, 248, 447, 266, 447, RED, 1.5);
  label_(ctx, 'returned with 1 probe', 274, 451);
  line(ctx, 430, 447, 448, 447, GREEN, 1.5);
  label_(ctx, 'returned with the rule', 456, 451);
  line(ctx, 618, 447, 636, 447, AMBER, 1.5);
  label_(ctx, 'practice: searched on', 644, 451);
}

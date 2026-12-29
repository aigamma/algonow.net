// The lesson's animation, without a DOM: the same scored, right_at, ordered,
// auc, best_threshold, and strip as solution.py (and both versions of ordered
// of the practice variation), run on the same twelve tickets
// (python/fixtures/tickets.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
import { ramp, ease, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// scored: every ticket as a pair, urgent or not and the score in one column.
export const scored = (tickets, column) => tickets.map((ticket) => [ticket[1], ticket[column]]);
// right_at: how many tickets a threshold gets right. A ticket is flagged when its score reaches the threshold.
export const rightAt = (pairs, threshold) => pairs.filter(([urgent, score]) => (score >= threshold) === urgent).length;
// The pairs of an urgent ticket and one that is not, one row for each urgent ticket: 1 when the urgent one is higher,
// a half for a tie, and 0.
export function grid(pairs) {
  const high = pairs.filter(([urgent]) => urgent), low = pairs.filter(([urgent]) => !urgent);
  return high.map(([, one]) => low.map(([, other]) => (one > other ? 1 : (one === other ? 0.5 : 0))));
}
// ordered: how many pairs have the urgent ticket higher, a tie as half, and the number of pairs.
export function ordered(pairs) {
  const cells = grid(pairs).flat();
  return [cells.reduce((sum, value) => sum + value, 0), cells.length];
}
// auc: the share of pairs in the right order. It needs at least one ticket of each kind.
export function auc(pairs) {
  const [wins, count] = ordered(pairs);
  if (count === 0) throw new Error('no pair: every ticket is urgent, or none is');
  return wins / count;
}
// best_threshold: the threshold that gets the most tickets right, among the scores themselves, and of two that are
// equally good the lower one.
export function bestThreshold(pairs) {
  let best = null, most = -1;
  for (const threshold of [...new Set(pairs.map(([, score]) => score))].sort((a, b) => a - b)) {
    const right = rightAt(pairs, threshold);
    if (right > most) { best = threshold; most = right; }
  }
  return [best, most];
}
// strip: the tickets from the highest score down, u for urgent and n for not, with = between two of one score.
export function strip(tickets, column) {
  const rows = tickets.map((ticket) => [ticket[column], ticket[0], ticket[1]]).sort((a, b) => (b[0] - a[0]) || (a[1] < b[1] ? -1 : 1));
  return rows.map(([score, , urgent], place) => `${place === 0 ? '' : (score === rows[place - 1][0] ? '=' : ' ')}${urgent ? 'u' : 'n'}`).join('');
}
// The practice variation: tickets with a queue. As the practice file shipped, every pair counts; with the answer,
// only pairs of two tickets from the same queue.
export function orderedQueues(tickets, within) {
  let wins = 0, count = 0;
  for (const [, queue, urgent, one] of tickets) {
    if (!urgent) continue;
    for (const [, other, flagged, score] of tickets) {
      if (flagged || (within && queue !== other)) continue;
      count += 1;
      wins += one > score ? 1 : (one === score ? 0.5 : 0);
    }
  }
  return [wins, count];
}

const six = (value) => Math.round(value * 1e6) / 1e6;

export function buildTrace(data) {
  const { threshold, tickets, practice } = data;
  const version = (column) => {
    const pairs = scored(tickets, column), [wins, count] = ordered(pairs);
    return { right: rightAt(pairs, threshold), flagged: tickets.filter((ticket) => ticket[column] >= threshold).map((ticket) => ticket[0]), grid: grid(pairs), wins, pairs: count, auc: six(auc(pairs)), best: bestThreshold(pairs), strip: strip(tickets, column) };
  };
  return { threshold, tickets, versions: { A: version(2), B: version(3) }, practice: { tickets: practice.tickets, every: orderedQueues(practice.tickets, false), within: orderedQueues(practice.tickets, true) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The tickets, the count at the threshold, the pairs of version A, the
// pairs of version B, each version at its own threshold, the order, and the practice variation.
const DURATION = { start: 4.0, shipped: 4.4, pairsA: 4.4, pairsB: 4.2, own: 4.4, order: 4.0, practice: 4.4 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
export const two = (value) => value.toFixed(2);
export const share = ([wins, count]) => (count ? two(wins / count) : 'no pair');
const better = (a, b, more, same) => (a > b ? `version A ${more}` : (a < b ? `version B ${more}` : same));
const cap = (text) => text.slice(0, 1).toUpperCase() + text.slice(1);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { threshold, tickets, practice } = trace;
  const { A, B } = trace.versions;
  const count = tickets.length, urgent = tickets.filter((ticket) => ticket[1]).length;
  const ties = (version) => version.grid.flat().filter((value) => value === 0.5).length;
  push('start', `Orbit scores every ticket for urgency. Here are ${several(count, 'ticket', 'tickets')}, ${urgent} of them urgent, each at its score: version A above and version B below. A ticket is flagged when its score reaches ${two(threshold)}.`);
  push('shipped', `At ${two(threshold)}, version A gets ${A.right} of ${count} tickets right and version B ${B.right}. ${B.flagged.length ? `Version B flags ${several(B.flagged.length, 'ticket', 'tickets')} there` : 'Version B flags nothing there: every one of its scores is lower'}. So ${better(A.right, B.right, 'looks better', 'the two look the same')}.`);
  push('pairsA', `Now take every pair of one urgent ticket and one that is not: ${several(A.pairs, 'pair', 'pairs')}. Version A has the urgent ticket higher in ${A.wins} of them${ties(A) ? `, with ${several(ties(A), 'tie', 'ties')} counted as half` : ''}: ${two(A.auc)}.`);
  push('pairsB', `Version B has ${B.wins} of ${B.pairs} pairs in the right order${ties(B) ? `, with ${several(ties(B), 'tie', 'ties')} counted as half` : ''}: ${two(B.auc)}. ${A.auc === B.auc ? 'The two order the tickets equally well' : `${cap(better(A.auc, B.auc, 'orders the tickets better', ''))}${(B.auc > A.auc && B.right < A.right) || (A.auc > B.auc && A.right < B.right) ? `, though it looked worse at ${two(threshold)}` : ''}`}.`);
  push('own', `Give each version the threshold that suits it best. Version A gets ${A.best[1]} of ${count} right at ${two(A.best[0])}, and version B ${B.best[1]} at ${two(B.best[0])}. The order of the scores decides what any threshold can reach.`);
  push('order', `The pairs look at nothing but the order of the scores. Halve every score, or square it: the order stays, and so does the count of pairs. The count at one threshold can change. Highest score first, version A reads ${A.strip}.`);
  push('practice', `Practice variation: the tickets come in queues, and a score is only compared inside its queue. Every pair: ${practice.every[0]} of ${practice.every[1]}, ${share(practice.every)}. Only pairs inside a queue: ${practice.within[0]} of ${practice.within[1]}, ${share(practice.within)}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// How long a part takes to come into its place.
export const COME = 0.4;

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
  const count = trace.tickets.length;
  const { A, B } = trace.versions;
  const move = state('own', 0.4, 1.6);
  // At its end the bar stands on the threshold itself, and not on a sum that may miss it by a hair.
  const toward = (best, p) => (p >= 1 ? best : trace.threshold + (best - trace.threshold) * p);
  // Rings close on the tickets that the threshold gets wrong, once the count of their version has come; on the share of
  // the pairs of each version, once it has come; and on what each version gets right at its own threshold, once it has
  // moved there. A ring stands 2 px around a ticket, and 3 px around a text, at 6.3 px a character.
  const [rings, ring] = ringsFor(beat.kind, local), around = (x, base, text) => ({ box: [x - 3, base - 11, 6.3 * text.length + 6, 14] });
  [['A', 2, 0.9, 3.6], ['B', 3, 2.2, 3.4]].forEach(([name, column, counted, total]) => {
    const v = trace.versions[name];
    marksOf(trace.tickets, column, LINE[name]).forEach(([x, top, w, h], k) => (trace.tickets[k][column] >= trace.threshold) !== trace.tickets[k][1] && ring({ box: [x - 2, top - 2, w + 4, h + 4] }, RED, 'shipped', counted));
    ring(around(GRID.left, GRID[name] - 6, `${name}: ${v.wins} of ${v.pairs}, ${two(v.auc)}`), GREEN, `pairs${name}`, total);
    ring(around(LINE.note, LINE[name] + 4, `${v.best[1]} of ${count} right at ${two(v.best[0])}`), INK, 'own', 2.0);
  });
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The tickets on the two lines, one after another.
    marks: { A: Math.ceil(state('start', 0.3, 1.2) * count), B: Math.ceil(state('start', 1.8, 1.2) * count) },
    // The count at the threshold for each version, and its result.
    counted: { A: state('shipped', 0.5, 0.4), B: state('shipped', 1.8, 0.4) },
    shippedLine: state('shipped', 3.0, 0.5),
    // The pairs of each version, cell by cell, and the total.
    cells: { A: Math.ceil(state('pairsA', 0.4, 2.6) * A.pairs), B: Math.ceil(state('pairsB', 0.4, 2.4) * B.pairs) },
    totals: { A: state('pairsA', 3.2, 0.4), B: state('pairsB', 3.0, 0.4) },
    // The threshold of each version on its way to the one that suits it best.
    thresholds: { A: toward(A.best[0], move), B: toward(B.best[0], move) },
    ruleLine: state('own', 3.0, 0.5),
    // The two orders, and the practice variation.
    strips: state('order', 0.4, 0.5),
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
    // In motion: how far each ticket has come, one after another, from the moment at which the picture at rest shows it; how
    // far each cell of the pairs has come, in the same way; the thresholds on their way, with the ease of their step; and the
    // rings.
    motion: { marks: { A: trace.tickets.map((ticket, k) => state('start', 0.3 + 1.2 * k / count, COME)), B: trace.tickets.map((ticket, k) => state('start', 1.8 + 1.2 * k / count, COME)) },
      cells: { A: A.grid.flat().map((value, p) => state('pairsA', 0.4 + 2.6 * p / A.pairs, COME)), B: B.grid.flat().map((value, p) => state('pairsB', 0.4 + 2.4 * p / B.pairs, COME)) },
      thresholds: { A: toward(A.best[0], ease(move)), B: toward(B.best[0], ease(move)) }, rings },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// Each version has a line from the score 0 to the score 1, with the urgent tickets over it and the others under
// it, and a bar at its threshold. To the right of the lines stand the pairs of each version, one cell for a pair.
export const X_NOTE = 28, LINE = { left: 110, wide: 360, A: 104, B: 176, note: 484 }, GRID = { left: 716, A: 84, B: 156, cell: 16, row: 13 }, TEXT = { strips: 232, call: 364 };
// Where each ticket stands on the line of a version, as [x, y, width, height]: an urgent one over the line and another
// one under it; two of one kind with one score stand on top of each other.
export function marksOf(tickets, column, y) {
  const seen = {};
  return tickets.map((ticket) => {
    const urgent = ticket[1], score = ticket[column], key = `${urgent}:${score}`, level = seen[key] || 0, x = LINE.left + score * LINE.wide;
    seen[key] = level + 1;
    return urgent ? [x - 4, y - 12 - level * 10, 8, 8] : [x - 3, y + 6 + level * 8, 6, 6];
  });
}

function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  // In motion a text that fades in rises into its place as it does.
  const m = scene.motion;
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y + (m ? away(alpha) : 0), color, size, align);
    ctx.globalAlpha = 1;
  };
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const { tickets, practice } = trace;
  const count = tickets.length;
  label_(ctx, 'two detectors on the same tickets: which one tells urgent from not?', X_NOTE, 30, INK, 13);
  label_(ctx, 'every ticket at its score, a threshold, and every pair of an urgent ticket and one that is not', X_NOTE, 50, DIM);

  for (const [name, column] of [['A', 2], ['B', 3]]) {
    const version = trace.versions[name], y = LINE[name], threshold = (m || scene).thresholds[name];
    const at = (score) => LINE.left + score * LINE.wide;
    // In motion the name, the line, the bar of the threshold, and its number come with the first ticket: the line grows
    // from its left, and the bar down from its top.
    const first = m ? m.marks[name][0] : 1, grow = m ? ease(first) : 1;
    if (scene.marks[name] > 0) {
      say(first, `version ${name}`, X_NOTE, y + 4, INK);
      bar(LINE.left, y, LINE.wide * grow, 1, TRACK);
      ctx.globalAlpha = first;
      bar(at(threshold) - 1, y - 22, 2, 40 * grow, INK);
      ctx.globalAlpha = 1;
      say(first, two(threshold), at(threshold) - 12, y - 26, DIM);
    }
    // The tickets, each where marksOf puts it. When the threshold has been counted, a ticket that it gets wrong is red.
    // In motion each one fades and rises into its place as it comes.
    marksOf(tickets, column, y).slice(0, scene.marks[name]).forEach(([x, top, w, h], k) => {
      const ticket = tickets[k], urgent = ticket[1], a = m ? m.marks[name][k] : 1;
      if (a <= 0) return;
      const wrong = scene.counted[name] > 0 && (ticket[column] >= threshold) !== urgent;
      ctx.globalAlpha = a;
      bar(x, top + (m ? away(a) : 0), w, h, wrong ? RED : (urgent ? INK : DIM));
      ctx.globalAlpha = 1;
    });
    const right = tickets.filter((ticket) => (ticket[column] >= threshold) === ticket[1]).length;
    say(scene.counted[name], `${right} of ${count} right at ${two(threshold)}`, LINE.note, y + 4, INK);

    // The pairs: a row for every urgent ticket, a cell for every ticket that is not. Green when the urgent one is
    // higher, red when it is lower, and half of each for a tie. In motion each cell fades and rises into its place as it
    // comes, and the share rises in.
    const cells = version.grid.flat(), wide = version.grid.length ? version.grid[0].length : 0, done = scene.totals[name];
    if (scene.cells[name] > 0) {
      if (done > 0) say(m ? done : 1, `${name}: ${version.wins} of ${version.pairs}, ${two(version.auc)}`, GRID.left, GRID[name] - 6, GREEN);
      else label_(ctx, `${name}: every pair`, GRID.left, GRID[name] - 6, DIM);
    }
    cells.slice(0, scene.cells[name]).forEach((value, place) => {
      const a = m ? m.cells[name][place] : 1, x = GRID.left + (place % wide) * GRID.cell, top = GRID[name] + Math.floor(place / wide) * GRID.row + (m ? away(a) : 0);
      if (a <= 0) return;
      ctx.globalAlpha = a;
      if (value === 0.5) { bar(x, top, 7, 11, GREEN); bar(x + 7, top, 7, 11, RED); } else bar(x, top, 14, 11, value === 1 ? GREEN : RED);
      ctx.globalAlpha = 1;
    });
  }

  // The order of the tickets under each version, highest score first.
  say(scene.strips, `highest score first   A: ${trace.versions.A.strip}   B: ${trace.versions.B.strip}`, X_NOTE, TEXT.strips, INK);
  say(scene.strips, 'u urgent, n not, = one score: the pairs count this order and nothing else', X_NOTE, TEXT.strips + 18, DIM);

  // The practice variation.
  say(scene.practice, `practice: tickets in queues; every pair ${practice.every[0]} of ${practice.every[1]}, only pairs inside a queue ${practice.within[0]} of ${practice.within[1]}`, X_NOTE, TEXT.call, AMBER);

  const { A, B } = trace.versions;
  say(scene.shippedLine, `at ${two(trace.threshold)}: A gets ${A.right} of ${count} tickets right and B ${B.right}, so ${better(A.right, B.right, 'looks better', 'the two look the same')}`, X_NOTE, 386, RED);
  say(scene.ruleLine, `by pairs: A ${two(A.auc)}, B ${two(B.auc)}; at its own threshold A gets ${A.best[1]} of ${count} right, and B ${B.best[1]}`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: every pair ${share(practice.every)}; only pairs inside a queue ${share(practice.within)}`, X_NOTE, 422, AMBER);
  if (m) drawRings(ctx, m.rings, (each) => each.box);

  // The key.
  bar(29, 443, 8, 8, INK);
  label_(ctx, 'urgent', 44, 451);
  bar(104, 445, 6, 6, DIM);
  label_(ctx, 'not urgent', 117, 451);
  bar(214, 444, 18, 6, GREEN);
  label_(ctx, 'a pair in the right order', 239, 451);
  bar(432, 444, 18, 6, RED);
  label_(ctx, 'wrong: a pair, or a ticket at its threshold', 457, 451);
  bar(778, 444, 18, 6, AMBER);
  label_(ctx, 'practice', 803, 451);
}

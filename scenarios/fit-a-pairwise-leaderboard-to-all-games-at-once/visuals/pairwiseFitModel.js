// The lesson's animation, without a DOM: the same chance, elo, counts,
// centered, fit, and ranked as solution.py (and the on_the_elo_scale of the
// practice answer), run on the same games (python/fixtures/games.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into
// a drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from
// the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// chance: the chance that a rating beats another one; 400 points more are ten wins for one loss.
export const chance = (mine, theirs) => 1 / (1 + 10 ** ((theirs - mine) / 400));

// elo: what shipped, a rating for each player that is moved after every game.
export function elo(games, k, start) {
  const ratings = {};
  for (const [winner, loser] of games) {
    if (!(winner in ratings)) ratings[winner] = start;
    if (!(loser in ratings)) ratings[loser] = start;
    const gain = k * (1 - chance(ratings[winner], ratings[loser]));
    ratings[winner] += gain;
    ratings[loser] -= gain;
  }
  return ratings;
}

const pairOf = (first, second) => (first < second ? `${first} ${second}` : `${second} ${first}`);

// counts: for each player its wins and its losses, and for each pair its games.
export function counts(games) {
  const wins = {};
  const losses = {};
  const met = {};
  for (const [winner, loser] of games) {
    wins[winner] = (wins[winner] ?? 0) + 1;
    wins[loser] = wins[loser] ?? 0;
    losses[loser] = (losses[loser] ?? 0) + 1;
    losses[winner] = losses[winner] ?? 0;
    met[pairOf(winner, loser)] = (met[pairOf(winner, loser)] ?? 0) + 1;
  }
  return { wins, losses, met };
}

// centered: the strengths divided by one number, so that the mean of their logs is 0.
export function centered(strengths) {
  const names = Object.keys(strengths);
  if (names.length === 0) return {};
  let total = 0;
  for (const name of names) total += Math.log(strengths[name]);
  const middle = Math.exp(total / names.length);
  const scaled = {};
  for (const name of names) scaled[name] = strengths[name] / middle;
  return scaled;
}

// fit: the rule, a strength for each player fit to all games at once.
export function fit(games, rounds, small) {
  const { wins, losses, met } = counts(games);
  for (const name of Object.keys(wins)) if (wins[name] === 0 || losses[name] === 0) throw new Error(`${name} never won or never lost: no strength fits`);
  let strengths = {};
  for (const name of Object.keys(wins)) strengths[name] = 1;
  for (let round = 0; round < rounds; round += 1) {
    let fresh = {};
    for (const name of Object.keys(strengths)) {
      let expected = 0;
      for (const other of Object.keys(strengths)) if (other !== name) expected += (met[pairOf(name, other)] ?? 0) / (strengths[name] + strengths[other]);
      fresh[name] = wins[name] / expected;
    }
    fresh = centered(fresh);
    let moved = 0;
    for (const name of Object.keys(fresh)) moved = Math.max(moved, Math.abs(fresh[name] - strengths[name]));
    strengths = fresh;
    if (moved < small) break;
  }
  return strengths;
}

// ranked: the names, the highest score first; equal scores by name.
export const ranked = (scores) => Object.keys(scores).sort((first, second) => (scores[second] - scores[first]) || (first < second ? -1 : (first > second ? 1 : 0)));

// on_the_elo_scale, from the practice answer: 400 points more for ten times the strength, and a mean of 1000.
export function onTheEloScale(strengths) {
  const names = Object.keys(strengths);
  let total = 0;
  for (const name of names) total += Math.log10(strengths[name]);
  const middle = total / names.length;
  const ratings = {};
  for (const name of names) ratings[name] = 1000 + 400 * (Math.log10(strengths[name]) - middle);
  return ratings;
}

const three = (value) => Math.round(value * 1e3) / 1e3;
const six = (value) => Math.round(value * 1e6) / 1e6;

export function buildTrace(data) {
  const { names, games, start, k, rounds, small } = data;
  const back = [...games].reverse();
  const path = (order) => Array.from({ length: order.length + 1 }, (unused, count) => { const ratings = elo(order.slice(0, count), k, start); return Object.fromEntries(names.map((name) => [name, three(ratings[name] ?? start)])); });
  const { wins, losses } = counts(games);
  const strengths = fit(games, rounds, small);
  const strengthsBack = fit(back, rounds, small);
  const order = ranked(strengths);
  const ratings = onTheEloScale(strengths);
  return { names, games, start, wins: names.map((name) => wins[name]), losses: names.map((name) => losses[name]), file: path(games), back: path(back),
    fileOrder: ranked(elo(games, k, start)), backOrder: ranked(elo(back, k, start)),
    fit: Object.fromEntries(names.map((name) => [name, six(strengths[name])])), fitBack: Object.fromEntries(names.map((name) => [name, six(strengthsBack[name])])), fitOrder: order,
    chance: six(strengths[order[0]] / (strengths[order[0]] + strengths[order[1]])), practice: Object.fromEntries(names.map((name) => [name, three(ratings[name])])) };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The games, Elo in the order
// of the file, Elo with the file turned around, what differs, the fit, the
// two results, and the practice variation.
const DURATION = { start: 4.2, file: 4.6, back: 4.6, differ: 4.4, fit: 4.4, totals: 4.2, practice: 4.4 };
export const one = (value) => value.toFixed(1);
export const two = (value) => value.toFixed(2);
export const listOf = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')}${names.length > 2 ? ',' : ''} and ${names[names.length - 1]}`);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { names, games, file, back, fileOrder, backOrder, fitOrder, practice } = trace;
  const last = games.length;
  const late = names.map((name) => [name, games.findIndex((game) => game.includes(name)) + 1]).sort((first, second) => second[1] - first[1])[0];
  const moved = names.map((name) => [name, Math.abs(file[last][name] - back[last][name])]).sort((first, second) => second[1] - first[1])[0];
  const same = names.every((name) => trace.fit[name] === trace.fitBack[name]);
  push('start', `${names.length} prompts and ${last} games, each won by one of two prompts. Every prompt begins at a rating of ${trace.start}.${late[1] > 1 ? ` ${late[0]} plays its first game as number ${late[1]}.` : ''}`);
  push('file', `Elo, game by game, in the order of the file: after every game the winner gains what the loser gives. At the end ${fileOrder[0]} is first with ${one(file[last][fileOrder[0]])}, ahead of ${fileOrder[1]} with ${one(file[last][fileOrder[1]])}.`);
  push('back', `The same ${last} games with the file turned around: now ${backOrder[0]} is first with ${one(back[last][backOrder[0]])}, and ${backOrder[0] === fileOrder[0] ? fileOrder[1] : fileOrder[0]} has ${one(back[last][backOrder[0] === fileOrder[0] ? fileOrder[1] : fileOrder[0]])}. Not one result has changed.`);
  push('differ', `A game moves two ratings by how much its result was a surprise, and that depends on the games before it. So the order of the games is part of the result: ${moved[0]} moved by ${one(moved[1])} points${fileOrder[0] !== backOrder[0] ? ', and the first place changed' : ''}.`);
  push('fit', `The fit takes all games at once: ${fitOrder.map((name) => `${name} ${two(trace.fit[name])}`).join(', ')}${same ? ', for either order' : ''}. A strength of ${two(trace.fit[fitOrder[0]])} against ${two(trace.fit[fitOrder[1]])} is a win in ${(100 * trace.chance).toFixed(0)} of 100 games.`);
  push('totals', `By Elo the first place is ${fileOrder[0]}${fileOrder[0] !== backOrder[0] ? `, or ${backOrder[0]} with the file turned around` : ' for both orders'}. By the fit it is ${fitOrder[0]}, whatever the order of the games.`);
  push('practice', `Practice variation: the strengths on the scale of Elo, with 400 points for ten times the strength and a mean of 1000: ${fitOrder.map((name) => `${name} ${one(practice[name])}`).join(', ')}.`);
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
  const last = trace.games.length;
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The two empty pictures, with their lines for 900, 1000, and 1100.
    axes: state('start', 0.4, 0.6),
    // How many games of the file are played in each picture, and then the ratings at the end.
    fileGames: Math.floor(state('file', 0.4, 2.8) * last),
    fileEnds: state('file', 3.4, 0.5),
    backGames: Math.floor(state('back', 0.4, 2.8) * last),
    backEnds: state('back', 3.4, 0.5),
    // A box around the first place of each picture.
    firsts: state('differ', 0.5, 0.6),
    // How many strengths of the fit are written.
    fitRows: Math.ceil(state('fit', 0.5, 1.6) * trace.names.length),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// Two pictures side by side, games across and ratings upward, and a column for the fit at the right.
export const X_NOTE = 28, PANEL_WIDE = 240, X_FILE = 60, X_BACK = 440, TOP = 84, BOTTOM = 330, LOW = 850, HIGH = 1130, X_FIT = 790, FIT_TOP = 100, FIT_ROW = 16, PRACTICE_TOP = 218, LABEL_GAP = 13;
export const ratingY = (rating) => BOTTOM - (rating - LOW) * (BOTTOM - TOP) / (HIGH - LOW);
export const gameX = (left, count, games) => left + count * PANEL_WIDE / games;
// Where the names stand beside the end of their lines: at the height of their rating, pushed down where two would touch.
export function labelPlaces(ratings) {
  const order = Object.keys(ratings).sort((first, second) => ratings[second] - ratings[first] || (first < second ? -1 : 1));
  const places = {};
  let before = null;
  for (const name of order) {
    let y = ratingY(ratings[name]) + 4;
    if (before !== null && y < before + LABEL_GAP) y = before + LABEL_GAP;
    places[name] = y;
    before = y;
  }
  return places;
}

function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function path(ctx, points, color, width = 1) {
  if (points.length < 2) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  points.forEach(([x, y], place) => (place === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const { trace } = scene;
  const { names, games, file, back, fileOrder, backOrder, fitOrder, practice } = trace;
  const last = games.length;
  label_(ctx, 'a leaderboard from games in pairs: Elo follows the order of the file, and a fit does not', X_NOTE, 30, INK, 13);
  label_(ctx, `the rating of ${names.length} prompts after each of ${last} games: in the order of the file, and with the file turned around`, X_NOTE, 50, DIM);

  // One picture: lines for three ratings, the numbers of the games, a line for each prompt up to the games that are
  // played, and at the end the names with their ratings; a box around the first place, and marks for the practice variation.
  const picture = (left, head, rows, played, ends, order) => {
    if (scene.axes <= 0) return;
    ctx.globalAlpha = scene.axes;
    label_(ctx, head, left, TOP - 12, DIM);
    for (const rating of [900, 1000, 1100]) {
      path(ctx, [[left, ratingY(rating)], [left + PANEL_WIDE, ratingY(rating)]], TRACK);
      label_(ctx, String(rating), left - 6, ratingY(rating) + 4, DIM, 10.5, 'right');
    }
    for (const count of [0, last / 2, last]) label_(ctx, String(count), gameX(left, count, last), BOTTOM + 16, DIM, 10.5, 'center');
    ctx.globalAlpha = 1;
    for (const name of names) path(ctx, rows.slice(0, played + 1).map((row, count) => [gameX(left, count, last), ratingY(row[name])]), RED, 1.5);
    if (ends > 0) {
      const places = labelPlaces(rows[last]);
      for (const name of names) say(ends, `${name} ${one(rows[last][name])}`, left + PANEL_WIDE + 8, places[name], RED);
      if (scene.firsts > 0) { ctx.globalAlpha = scene.firsts; ctx.strokeStyle = RED; ctx.lineWidth = 1.5; ctx.strokeRect(left + PANEL_WIDE + 4, places[order[0]] - 12, 90, 17); ctx.globalAlpha = 1; }
    }
    if (scene.practiceLine > 0) {
      ctx.globalAlpha = scene.practiceLine;
      for (const name of names) path(ctx, [[left + PANEL_WIDE - 10, ratingY(practice[name])], [left + PANEL_WIDE, ratingY(practice[name])]], AMBER, 2);
      ctx.globalAlpha = 1;
    }
  };
  picture(X_FILE, 'in the order of the file', file, scene.fileGames, scene.fileEnds, fileOrder);
  picture(X_BACK, 'with the file turned around', back, scene.backGames, scene.backEnds, backOrder);

  // The fit: a strength for each prompt, the strongest first; and under it the same strengths as ratings.
  if (scene.fitRows > 0) {
    label_(ctx, 'the fit', X_FIT, FIT_TOP - 24, GREEN);
    fitOrder.forEach((name, place) => { if (place < scene.fitRows) label_(ctx, `${name} ${two(trace.fit[name])}`, X_FIT, FIT_TOP + place * FIT_ROW, GREEN); });
    if (scene.fitRows >= names.length) label_(ctx, 'both orders', X_FIT, FIT_TOP + names.length * FIT_ROW + 6, DIM);
  }
  if (scene.practiceLine > 0) {
    say(scene.practiceLine, 'as ratings', X_FIT, PRACTICE_TOP - 18, AMBER);
    fitOrder.forEach((name, place) => say(scene.practiceLine, `${name} ${one(practice[name])}`, X_FIT, PRACTICE_TOP + place * FIT_ROW, AMBER));
  }

  say(scene.shippedLine, `Elo, game by game: first place ${fileOrder[0]} in the order of the file, and ${backOrder[0]} with the file turned around`, X_NOTE, 386, RED);
  say(scene.ruleLine, `fit to all games at once: ${fitOrder[0]} first for both orders; ${fitOrder[0]} beats ${fitOrder[1]} in ${(100 * trace.chance).toFixed(0)} of 100 games`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: the strengths as ratings: ${fitOrder.map((name) => `${name} ${one(practice[name])}`).join(', ')}`, X_NOTE, 422, AMBER);

  // The key.
  path(ctx, [[28, 447], [46, 447]], RED, 1.5);
  label_(ctx, 'Elo after each game', 54, 451);
  ctx.strokeStyle = RED;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(206, 440, 18, 14);
  label_(ctx, 'first place by Elo', 232, 451);
  ctx.fillStyle = GREEN;
  ctx.fillRect(378, 443, 18, 8);
  label_(ctx, 'the fit', 404, 451);
  path(ctx, [[474, 447], [492, 447]], AMBER, 2);
  label_(ctx, 'practice: the fit as a rating', 500, 451);
}

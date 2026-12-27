// The lesson animation must replay the real ratings and the real fit: its
// trace is compared with the fixture the Python suite derives from
// solution.py, practice_answer.py, and starter.py, its timeline must be a
// reading pace, and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, chance, elo, counts, centered, fit, ranked, onTheEloScale, one, two, listOf, ratingY, gameX, labelPlaces,
  X_NOTE, PANEL_WIDE, X_FILE, X_BACK, TOP, BOTTOM, LOW, HIGH, X_FIT, FIT_TOP, FIT_ROW, PRACTICE_TOP, LABEL_GAP, W, H } from '../scenarios/fit-a-pairwise-leaderboard-to-all-games-at-once/visuals/pairwiseFitModel.js';

const at = (relative) => new URL(`../scenarios/fit-a-pairwise-leaderboard-to-all-games-at-once/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('games.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const NAMES = data.names;
const GAMES = data.games;
const BACK = [...GAMES].reverse();
const near = (first, second, by = 1e-9) => Math.abs(first - second) < by;
const fine = (value) => Math.round(value * 1000) / 1000;
// What defines strengths that fit: each player expects, from its games at these strengths, exactly the wins that it has.
const expectedWins = (strengths, games) => { const wins = Object.fromEntries(Object.keys(strengths).map((name) => [name, 0])); for (const [winner, loser] of games) { const both = strengths[winner] + strengths[loser]; wins[winner] += strengths[winner] / both; wins[loser] += strengths[loser] / both; } return wins; };
function seeded(seed) {
  let state = seed;
  const next = () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000) / 10000; };
  const league = (count) => {
    const true_ = { p0: 2, p1: 1.4, p2: 1, p3: 0.6 };
    const names = Object.keys(true_);
    const games = [];
    for (let game = 0; game < count; game += 1) {
      const first = names[Math.floor(next() * 4)];
      let second = first;
      while (second === first) second = names[Math.floor(next() * 4)];
      games.push(next() < true_[first] / (true_[first] + true_[second]) ? [first, second] : [second, first]);
    }
    return games;
  };
  const shuffled = (games) => { const order = [...games]; for (let place = order.length - 1; place > 0; place -= 1) { const other = Math.floor(next() * (place + 1)); [order[place], order[other]] = [order[other], order[place]]; } return order; };
  return { next, league, shuffled };
}
// A context that writes down what is drawn: texts, lines, bars, and boxes, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const paths = [];
  const rects = [];
  const boxes = [];
  const state = { globalAlpha: 1 };
  let points = [];
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'beginPath') points = [];
      if (name === 'moveTo' || name === 'lineTo') points.push([args[0], args[1]]);
      if (name === 'stroke' && points.length > 1) paths.push({ points, color: state.strokeStyle, width: state.lineWidth, alpha: state.globalAlpha });
      if (name === 'fillRect' && state.fillStyle !== BG) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle });
      if (name === 'strokeRect') boxes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, width: state.lineWidth, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, paths, rects, boxes };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
// Where a rating and a game stand, worked out here from the scale: 850 at the bottom, 1130 at the top, 246 units between; 6 units a game.
const RY = (rating) => 330 - (rating - 850) * 246 / 280;
const GX = (left, count) => left + count * 6;
// Where the names stand at the end of a picture: at the height of their rating, and 13 units under the one above where two would touch.
const placesOf = (row) => { const order = [...NAMES].sort((first, second) => row[second] - row[first]); const out = {}; let before = null; for (const name of order) { const y = Math.max(RY(row[name]) + 4, before === null ? -1e9 : before + 13); out[name] = y; before = y; } return out; };
const lines = (picture, left) => picture.paths.filter((path) => path.color === RED && path.points[0][0] === left && path.points[0][1] < 376 && path.points.length > 2);
const ends = (picture, left) => picture.written.filter((entry) => entry.x === left + 248 && entry.color === RED).map((entry) => [entry.text, fine(entry.y)]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
const LAST = 40;

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.fileOrder, trace.backOrder, trace.fitOrder, trace.fit, trace.practice, trace.wins, trace.losses, trace.file.length, trace.chance],
    [['steps', 'strict', 'plain', 'brief'], ['strict', 'steps', 'plain', 'brief'], ['strict', 'steps', 'plain', 'brief'], trace.fitBack, { plain: 986.912, steps: 1049.166, brief: 861.103, strict: 1102.819 }, [14, 14, 5, 7], [15, 9, 13, 3], 41, 0.576604]);
  assert.deepEqual([chance(1000, 1000), fine(chance(1400, 1000)), fine(chance(1100, 1000) + chance(1000, 1100)), elo([], 32, 1000), elo([['plain', 'steps']], 32, 1000), ranked({ b: 1.5, c: 2, a: 1.5 }), one(1055.509), two(1.80737), listOf(['a', 'b'])],
    [0.5, 0.909, 1, {}, { plain: 1016, steps: 984 }, ['c', 'a', 'b'], '1055.5', '1.81', 'a and b']);
  const strengths = fit(GAMES, data.rounds, data.small);
  const wins = counts(GAMES).wins;
  for (const name of NAMES) assert.ok(near(expectedWins(strengths, GAMES)[name], wins[name], 1e-6) && near(fit(BACK, data.rounds, data.small)[name], strengths[name]), `${name}: strengths that fit expect the wins that happened, in either order`);
  assert.ok(near(NAMES.reduce((sum, name) => sum + Math.log(strengths[name]), 0), 0) && near(Object.values(elo(GAMES, data.k, data.start)).reduce((sum, value) => sum + value, 0), 4000, 1e-6), 'the strengths are centered, and Elo gives what it takes');
  const draw = seeded(115);
  let other = 0;
  for (let round = 0; round < 60; round += 1) {
    const games = draw.league(60);
    const tally = counts(games);
    if (Object.keys(tally.wins).length < 4 || Object.values(tally.wins).includes(0) || Object.values(tally.losses).includes(0)) continue;
    const fitted = fit(games, 1000, 1e-9);
    const mixed = draw.shuffled(games);
    const again = fit(mixed, 1000, 1e-9);
    for (const name of Object.keys(fitted)) assert.ok(near(expectedWins(fitted, games)[name], tally.wins[name], 1e-6) && near(again[name], fitted[name]) && fitted[name] > 0, 'a seeded league: the fit expects the wins that happened and does not depend on the order');
    other += ranked(elo(games, 32, 1000)).join() !== ranked(elo(mixed, 32, 1000)).join() ? 1 : 0;
    const ratings = onTheEloScale(fitted);
    assert.ok(near(Object.values(ratings).reduce((sum, value) => sum + value, 0) / 4, 1000, 1e-6) && near(chance(ratings.p0, ratings.p3), fitted.p0 / (fitted.p0 + fitted.p3)), 'the ratings have a mean of 1000 and give the chance of the strengths');
  }
  assert.ok(other > 20, `Elo puts the players in another order for a shuffled file in ${other} of the seeded leagues`);
  assert.throws(() => fit([['a', 'b'], ['a', 'b']], 1000, 1e-9), { message: 'a never won or never lost: no strength fits' });
  assert.deepEqual([onTheEloScale({ a: 1, b: 10, c: 100 }), centered({}), fine(centered({ a: 2, b: 8 }).a), fit([], 1000, 1e-9), fine(fit([['a', 'b'], ['a', 'b'], ['b', 'a']], 1000, 1e-9).a / fit([['a', 'b'], ['a', 'b'], ['b', 'a']], 1000, 1e-9).b)], [{ a: 600, b: 1000, c: 1400 }, {}, 0.5, {}, 2]);
  // Other games, on which the words fall another way: a file whose first place is the same in both orders, and one that begins with every prompt.
  const calm = buildTrace({ ...data, games: [['steps', 'plain'], ['steps', 'brief'], ['plain', 'brief'], ['brief', 'steps'], ['plain', 'steps'], ['steps', 'plain'], ['brief', 'plain'], ['steps', 'brief']], names: ['plain', 'steps', 'brief'] });
  const wordsOf = (given) => buildTimeline(given).beats.map((beat) => beat.caption).join(' ');
  assert.deepEqual([calm.fileOrder[0], calm.backOrder[0], calm.fitOrder[0], wordsOf(calm).includes('By Elo the first place is steps for both orders.'), wordsOf(calm).includes('and the first place changed'), wordsOf(calm).includes('3 prompts and 8 games'), /undefined|null|NaN/.test(wordsOf(calm))],
    ['steps', 'steps', 'steps', true, false, true, false], 'a file whose first place does not depend on the order has its own words');
  assert.deepEqual([GAMES.length, GAMES[0], GAMES[39], data.k, data.start, data.rounds, data.small, NAMES], [40, ['steps', 'plain'], ['plain', 'strict'], 32, 1000, 1000, 1e-9, ['plain', 'steps', 'brief', 'strict']], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'file', 'back', 'differ', 'fit', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['4 prompts and 40 games, each won by one of two prompts. Every prompt begins at a rating of 1000. strict plays its first game as number 24.', 'At the end steps is first with 1055.5, ahead of strict with 1035.2.',
    'The same 40 games with the file turned around: now strict is first with 1058.8, and steps has 1015.6. Not one result has changed.', 'steps moved by 39.9 points, and the first place changed.',
    'The fit takes all games at once: strict 1.81, steps 1.33, plain 0.93, brief 0.45, for either order. A strength of 1.81 against 1.33 is a win in 58 of 100 games.', 'By Elo the first place is steps, or strict with the file turned around. By the fit it is strict, whatever the order of the games.',
    'with 400 points for ten times the strength and a mean of 1000: strict 1102.8, steps 1049.2, plain 986.9, brief 861.1.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['4 prompts and 40 games; a game is won by one of two prompts', '  steps 1055.5, strict 1035.2, plain 996.2, brief 913.1', '  strict 1058.8, steps 1015.6, plain 1012.3, brief 913.3', '  strict 1.81, steps 1.33, plain 0.93, brief 0.45',
    'first place by Elo: steps, and strict with the file turned around', 'first place by the fit: strict, and strict with the file turned around', 'by the fit, strict beats steps in 58 of 100 games']) assert.ok(output.includes(printed), printed);
  assert.ok(practiceOutput.includes('strict 1102.8, steps 1049.2, plain 986.9, brief 861.1'));
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('in the order of the file the four ratings are drawn game by game, and steps ends first', () => {
  const start = drawn(endOf('start'));
  assert.deepEqual(start.paths.filter((path) => path.color === TRACK).map((path) => path.points.map(([px, py]) => [px, fine(py)])), [X_FILE, X_BACK].flatMap((left) => [900, 1000, 1100].map((rating) => [[left, fine(RY(rating))], [left + 240, fine(RY(rating))]])), 'a line for 900, 1000, and 1100 in each picture');
  assert.deepEqual([start.written.filter((entry) => entry.y === TOP - 12).map((entry) => [entry.text, entry.x]), start.written.filter((entry) => entry.y === BOTTOM + 16).map((entry) => [entry.text, entry.x, entry.align]), start.written.filter((entry) => entry.align === 'right' && entry.y < 376).map((entry) => [entry.text, entry.x, fine(entry.y)]), lines(start, X_FILE).length],
    [[['in the order of the file', X_FILE], ['with the file turned around', X_BACK]], [X_FILE, X_BACK].flatMap((left) => [['0', left, 'center'], ['20', left + 120, 'center'], ['40', left + 240, 'center']]), [X_FILE, X_BACK].flatMap((left) => [900, 1000, 1100].map((rating) => [String(rating), left - 6, fine(RY(rating) + 4)])), 0]);
  const local = 0.4 + 1.41;                                                             // a moment that is not on the edge of a game
  const half = drawn(beatOf('file').start + local);
  const played = Math.floor(Math.max(0, Math.min(1, (local - 0.4) / 2.8)) * LAST);
  assert.deepEqual([played, lines(half, X_FILE).map((path) => path.points.length), lines(half, X_BACK).length, ends(half, X_FILE).length], [20, [21, 21, 21, 21], 0, 0], 'after 20 games each line has a point for every game so far and one for the start');
  const file = drawn(endOf('file'));
  assert.deepEqual(lines(file, X_FILE).map((path) => [path.points.map(([px, py]) => [fine(px), fine(py)]), path.width]), NAMES.map((name) => [expected.file.map((row, count) => [GX(X_FILE, count), fine(RY(row[name]))]), 1.5]), 'a point for the rating of every prompt after every game');
  const places = placesOf(expected.file[LAST]);
  assert.deepEqual(ends(file, X_FILE), NAMES.map((name) => [`${name} ${expected.file[LAST][name].toFixed(1)}`, fine(places[name])]), 'at the end the names stand beside their lines with their ratings');
  assert.deepEqual([NAMES.map((name) => expected.file[LAST][name].toFixed(1)), fine(places.strict - places.steps), expected.file.slice(0, 24).every((row) => row.strict === 1000), expected.file[24].strict !== 1000, lines(file, X_BACK).length, file.boxes.filter((box) => box.y < 376).length],
    [['996.2', '1055.5', '913.1', '1035.2'], fine(RY(1035.191) - RY(1055.509)), true, true, 0, 0], 'steps is first; strict stays at 1000 until its first game, number 24');
  assert.deepEqual([ratingY(850), ratingY(1130), gameX(60, 40, 40), [PANEL_WIDE, X_FILE, X_BACK, TOP, BOTTOM, LOW, HIGH, LABEL_GAP], labelPlaces({ a: 1000, b: 1001, c: 900 })], [330, 84, 300, [240, 60, 440, 84, 330, 850, 1130, 13], { b: RY(1001) + 4, a: RY(1001) + 4 + 13, c: RY(900) + 4 }],
    'two names that would touch stand 13 units apart');
});

test('with the file turned around strict ends first, and a box marks the first place of each picture', () => {
  const back = drawn(endOf('back'));
  assert.deepEqual(lines(back, X_BACK).map((path) => path.points.map(([px, py]) => [fine(px), fine(py)])), NAMES.map((name) => expected.back.map((row, count) => [GX(X_BACK, count), fine(RY(row[name]))])));
  const places = placesOf(expected.back[LAST]);
  assert.deepEqual([ends(back, X_BACK), NAMES.map((name) => expected.back[LAST][name].toFixed(1)), fine(places.plain - places.steps), fine(RY(1012.267) - RY(1015.598)) < 13], [NAMES.map((name) => [`${name} ${expected.back[LAST][name].toFixed(1)}`, fine(places[name])]), ['1012.3', '1015.6', '913.3', '1058.8'], 13, true],
    'steps and plain end 3 points apart, so the name of plain is moved down to stand clear of steps');
  assert.deepEqual([lines(back, X_FILE).length, ends(back, X_FILE).length, back.boxes.filter((box) => box.y < 376).length, back.written.filter((entry) => entry.color === GREEN && entry.y < 376).length], [4, 4, 0, 0], 'the first picture stays; no box and no fit yet');
  const differ = drawn(endOf('differ'));
  const first = placesOf(expected.file[LAST]);
  assert.deepEqual(differ.boxes.filter((box) => box.y < 376).map((box) => [box.x, fine(box.y), box.w, box.h, box.color, box.width]), [[X_FILE + 244, fine(first.steps - 12), 90, 17, RED, 1.5], [X_BACK + 244, fine(places.strict - 12), 90, 17, RED, 1.5]], 'a box around steps in the first picture, and around strict in the second');
  assert.ok(X_FILE + 248 + 13 * 6.3 * 1.1 < X_BACK - 6 - 4 * 6.3 * 1.1 && X_BACK + 248 + 13 * 6.3 * 1.1 < X_FIT - 4, 'the names beside a picture end before the next column begins');
});

test('the fit gives one order for both files: strict, steps, plain, brief', () => {
  const local = 0.5 + 0.7;
  const part = drawn(beatOf('fit').start + local);
  assert.deepEqual([part.written.filter((entry) => entry.color === GREEN && entry.x === X_FIT && entry.y >= FIT_TOP && entry.y < 376).length, Math.ceil(Math.max(0, Math.min(1, (local - 0.5) / 1.6)) * 4), part.written.filter((entry) => entry.text === 'both orders').length], [2, 2, 0], 'the strengths are written one after another, the strongest first, and the words both orders wait for the last one');
  const fitted = drawn(endOf('fit'));
  assert.deepEqual(fitted.written.filter((entry) => entry.x === X_FIT && entry.y < 376).map((entry) => [entry.text, entry.y, entry.color]), [['the fit', FIT_TOP - 24, GREEN], ['strict 1.81', 100, GREEN], ['steps 1.33', 116, GREEN], ['plain 0.93', 132, GREEN], ['brief 0.45', 148, GREEN], ['both orders', 170, DIM]]);
  assert.deepEqual([NAMES.map((name) => expected.fit[name] === expected.fitBack[name]), [FIT_TOP, FIT_ROW, X_FIT], X_FIT + 13 * 6.3 * 1.1 < W - 8, fitted.written.filter((entry) => entry.color === AMBER).length], [[true, true, true, true], [100, 16, 790], true, 0], 'the fit of the file turned around is the same to six places');
});

test('the steps come in order: the two pictures, the first places, the fit, and the results', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok(Number.isInteger(now.fileGames) && now.fileGames >= 0 && now.fileGames <= LAST && Number.isInteger(now.backGames) && now.backGames <= LAST && Number.isInteger(now.fitRows) && now.fitRows <= 4, where);
    if (now.fileGames > 0) assert.equal(now.axes, 1, where);
    if (now.fileEnds > 0) assert.equal(now.fileGames, LAST, where);
    if (now.backGames > 0) assert.equal(now.fileEnds, 1, where);
    if (now.backEnds > 0) assert.equal(now.backGames, LAST, where);
    if (now.firsts > 0) assert.equal(now.backEnds, 1, where);
    if (now.fitRows > 0) assert.equal(now.firsts, 1, where);
    if (now.shippedLine > 0) assert.equal(now.fitRows, 4, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  // At every moment the picture agrees with itself: each line has a point for every game that is played, the names
  // stand there only when all games are played, and the boxes only with both pictures finished.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    for (const [left, played] of [[X_FILE, now.fileGames], [X_BACK, now.backGames]]) {
      assert.deepEqual(lines(picture, left).map((path) => path.points.length), played >= 2 ? [played + 1, played + 1, played + 1, played + 1] : [], where);
      if (ends(picture, left).length) assert.equal(played, LAST, where);
    }
    assert.equal(picture.boxes.filter((box) => box.y < 376).length, now.firsts > 0 ? 2 : 0, where);
    assert.equal(picture.written.filter((entry) => entry.color === GREEN && entry.x === X_FIT && entry.y >= FIT_TOP && entry.y < 376).length, now.fitRows, where);
    assert.equal(picture.paths.some((path) => path.color === AMBER && path.points[0][1] < 376), results(picture).some((entry) => entry.color === AMBER), where);
  }
  const totals = drawn(beatOf('totals').start + 1.2);
  assert.deepEqual(results(totals).map((entry) => entry.color), [RED], 'the result by Elo comes before the result of the fit');
  assert.deepEqual([results(drawn(endOf('fit'))).length, results(drawn(endOf('totals'))).map((entry) => entry.color)], [0, [RED, GREEN]], 'no result stands there before the fit is written, and the practice variation waits for its own step');
});

test('the final scene holds both pictures, the fit, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.axes, end.fileGames, end.fileEnds, end.backGames, end.backEnds, end.firsts, end.fitRows, end.shippedLine, end.ruleLine, end.practiceLine], [1, 40, 1, 40, 1, 1, 4, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.axes, now.fileGames, now.fileEnds, now.backGames, now.backEnds, now.firsts, now.fitRows, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needs of ['fillRect', 'fillText', 'strokeRect', 'stroke', 'moveTo', 'lineTo']) assert.ok(calls.has(needs), needs);
  const texts = written.map((entry) => entry.text);
  for (const text of ['a leaderboard from games in pairs: Elo follows the order of the file, and a fit does not', 'the rating of 4 prompts after each of 40 games: in the order of the file, and with the file turned around',
    'Elo, game by game: first place steps in the order of the file, and strict with the file turned around', 'fit to all games at once: strict first for both orders; strict beats steps in 58 of 100 games',
    'practice: the strengths as ratings: strict 1102.8, steps 1049.2, plain 986.9, brief 861.1', 'Elo after each game', 'first place by Elo', 'the fit', 'practice: the fit as a rating']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual(last.written.filter((entry) => entry.color === AMBER && entry.y < 376).map((entry) => [entry.text, entry.x, entry.y]), [['as ratings', X_FIT, PRACTICE_TOP - 18], ['strict 1102.8', X_FIT, 218], ['steps 1049.2', X_FIT, 234], ['plain 986.9', X_FIT, 250], ['brief 861.1', X_FIT, 266]]);
  assert.deepEqual(last.paths.filter((path) => path.color === AMBER && path.points[0][1] < 376).map((path) => [path.points.map(([px, py]) => [px, fine(py)]), path.width]), [X_FILE, X_BACK].flatMap((left) => NAMES.map((name) => [[[left + 230, fine(RY(expected.practice[name]))], [left + 240, fine(RY(expected.practice[name]))]], 2])),
    'a mark for the rating of each prompt by the fit, at the same height in both pictures');
  assert.deepEqual([last.paths.filter((path) => path.points[0][1] > 400).map((path) => [path.color, path.width, path.points[0][0]]), last.boxes.filter((box) => box.y > 400).map((box) => [box.x, box.y, box.w, box.h, box.color]), last.rects.map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[RED, 1.5, 28], [AMBER, 2, 474]], [[206, 440, 18, 14, RED]], [[378, 443, 18, 8, GREEN]], [['Elo after each game', 54, DIM], ['first place by Elo', 232, DIM], ['the fit', 404, DIM], ['practice: the fit as a rating', 500, DIM]]],
    'the key names the lines, the box, the fit, and the mark of the practice variation');
  assert.deepEqual([lines(last, X_FILE).length, lines(last, X_BACK).length, last.boxes.filter((box) => box.y < 376).length, written.filter((entry) => entry.color === AMBER).length], [4, 4, 2, 6]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.paths, out.rects, out.boxes]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

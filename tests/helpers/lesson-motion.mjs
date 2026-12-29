// Shared by the tests of the lesson figures that move: a context that writes down
// what is drawn, and small helpers to sample a step of a timeline.
//
// A figure's own test decides what its motion must show; these only record it.
export const near = (one, other, tolerance = 1e-9) => Math.abs(one - other) < tolerance;
export const micro = (value) => Math.round(value * 1e6) / 1e6;

// Every fillRect (rects), strokeRect (strokes) and fillText (texts) of one frame, each with its color and how solid
// it was drawn, and the bounding box of every path that was filled or stroked (paths). Like a canvas, it keeps a
// stack of its drawing state: restore() puts back the colours and alpha that save() kept, so a colour or an alpha
// set between them does not leak into what is drawn after.
export function motionRecorder(W, H) {
  const rects = [];
  const strokes = [];
  const texts = [];
  const paths = [];
  const state = { globalAlpha: 1, fillStyle: '#000', strokeStyle: '#000' };
  const saved = [];
  let box = null;
  const grow = (x, y) => { box = box ? [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)] : [x, y, x, y]; };
  const methods = {
    fillRect: (x, y, w, h) => rects.push({ x, y, w, h, color: state.fillStyle, alpha: state.globalAlpha }),
    strokeRect: (x, y, w, h) => strokes.push({ x, y, w, h, color: state.strokeStyle, alpha: state.globalAlpha }),
    fillText: (text, x, y) => texts.push({ text: String(text), x, y, color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign, font: state.font }),
    save: () => saved.push({ ...state }),
    restore: () => {
      const previous = saved.pop();
      if (!previous) return;
      for (const key of Object.keys(state)) delete state[key];
      Object.assign(state, previous);
    },
    beginPath: () => { box = null; },
    moveTo: grow,
    lineTo: grow,
    arc: (x, y, r) => { grow(x - r, y - r); grow(x + r, y + r); },
    rect: (x, y, w, h) => { grow(x, y); grow(x + w, y + h); },
    fill: () => box && paths.push({ kind: 'fill', box, color: state.fillStyle, alpha: state.globalAlpha }),
    stroke: () => box && paths.push({ kind: 'stroke', box, color: state.strokeStyle, alpha: state.globalAlpha }),
  };
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (methods[key] || (() => undefined))),
    set: (target, key, value) => { state[key] = value; return true; },
  });
  return { ctx, rects, strokes, texts, paths };
}

// What a figure draws at `seconds`: drawScene(ctx, sceneAt(seconds)), as the page's player draws a frame.
export const frame = (W, H, sceneAt, drawScene, seconds) => { const drawn = motionRecorder(W, H); drawScene(drawn.ctx, sceneAt(seconds)); return drawn; };

// The moments of one step of a timeline, every `every` seconds from its start to its end.
export function momentsOf(timeline, kind, every = 0.05) {
  const beat = timeline.beats.find((item) => item.kind === kind);
  const list = [];
  for (let local = 0; local <= beat.duration + 1e-9; local += every) list.push(beat.start + Math.min(local, beat.duration - 1e-6));
  return list;
}

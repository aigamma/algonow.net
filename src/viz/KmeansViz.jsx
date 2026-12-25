import DiagramViewport from '../components/DiagramViewport.jsx';
import { useEffect, useRef, useState } from 'react';
import { useCanvasLoop, isStill, holdTicks, mulberry32 } from './useCanvasLoop.js';

// The live comparison. The SAME twelve blobs are clustered in both panels
// with the SAME Lloyd's iteration; only the seeding differs. Left: k-means++
// D-squared seeds, one per blob almost every time. Right: uniform random
// seeds, which double up somewhere nearly every run, and the doubled blob
// splits while two other blobs fuse around one stranded center, a defect
// the descent can never repair. The run opens with the seeding itself: the
// twelve centers drop in one at a time (the newest ringed in amber), every
// point takes the hue of its nearest center so far, and the SSE falls as the
// plane is carved. Only then does the descent start, one iteration a second.
// Crosses are centers; the SSE counters are live.
const K = 12;
const PER = 30;
const N = K * PER;
const W = 640;
const PANEL_W = 296;
const PANEL_H = 220;
const H = 8 + 16 + PANEL_H + 34;
const SEED = 20260827;
const SEED_TICKS = 13; // one new center about every half second
const STEP_TICKS = 25; // one Lloyd iteration a second

function makeBlobs(rand) {
  // 12 blob centers on a jittered 4x3 grid inside a panel.
  const centers = [];
  for (let gx = 0; gx < 4; gx++) {
    for (let gy = 0; gy < 3; gy++) {
      centers.push([
        34 + gx * 76 + (rand() - 0.5) * 18,
        36 + gy * 74 + (rand() - 0.5) * 16,
      ]);
    }
  }
  const pts = [];
  for (const [cx, cy] of centers) {
    for (let i = 0; i < PER; i++) {
      const a = rand() * Math.PI * 2;
      const r = Math.abs(rand() + rand() - 1) * 13;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  }
  return pts;
}

const d2 = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;

function seedRandom(pts, rand) {
  const idx = new Set();
  while (idx.size < K) idx.add(Math.floor(rand() * pts.length));
  return [...idx].map((i) => [...pts[i]]);
}

function seedPP(pts, rand) {
  const centers = [[...pts[Math.floor(rand() * pts.length)]]];
  const dist = pts.map((p) => d2(p, centers[0]));
  while (centers.length < K) {
    const total = dist.reduce((a, b) => a + b, 0);
    let r = rand() * total;
    let pick = pts.length - 1;
    for (let i = 0; i < pts.length; i++) {
      r -= dist[i];
      if (r <= 0) {
        pick = i;
        break;
      }
    }
    centers.push([...pts[pick]]);
    for (let i = 0; i < pts.length; i++) {
      dist[i] = Math.min(dist[i], d2(pts[i], centers[centers.length - 1]));
    }
  }
  return centers;
}

function makeRun(pts, centers, label) {
  const assign = pts.map((p) => centers.reduce((best, c, i) => d2(p, c) < d2(p, centers[best]) ? i : best, 0));
  return {
    label,
    pts,
    seeds: centers.map((c) => [...c]),
    centers: centers.map((c) => [...c]),
    assign,
    sse: pts.reduce((sum, p, i) => sum + d2(p, centers[assign[i]]), 0),
    done: false,
    step() {
      if (this.done) return;
      let moved = false;
      for (let i = 0; i < this.pts.length; i++) {
        let best = 0;
        let bd = Infinity;
        for (let c = 0; c < K; c++) {
          const d = d2(this.pts[i], this.centers[c]);
          if (d < bd) {
            bd = d;
            best = c;
          }
        }
        if (best !== this.assign[i]) moved = true;
        this.assign[i] = best;
      }
      const sums = Array.from({ length: K }, () => [0, 0, 0]);
      for (let i = 0; i < this.pts.length; i++) {
        const a = this.assign[i];
        sums[a][0] += this.pts[i][0];
        sums[a][1] += this.pts[i][1];
        sums[a][2] += 1;
      }
      for (let c = 0; c < K; c++) {
        if (sums[c][2]) {
          const next = [sums[c][0] / sums[c][2], sums[c][1] / sums[c][2]];
          if (d2(next, this.centers[c]) > 1e-20) moved = true;
          this.centers[c] = next;
        }
      }
      this.sse = this.pts.reduce((sum, p, i) => sum + d2(p, this.centers[this.assign[i]]), 0);
      if (!moved) this.done = true;
    },
  };
}

const hue = (c) => `hsl(${(c * 137.5) % 360}, 62%, 62%)`;

// `shown` centers have been placed so far. While seeding (shown < K) the
// panel is drawn from the first `shown` seeds alone: every point wears the hue
// of its nearest placed seed and the SSE is the cost of that partial choice.
function drawPanel(ctx, run, x0, colors, shown) {
  const { dim, ink, heur } = colors;
  const seeding = shown < K;
  const centers = seeding ? run.seeds.slice(0, shown) : run.centers;
  let assign = run.assign;
  let sse = run.sse;
  if (seeding) {
    assign = run.pts.map((p) => centers.reduce((best, c, i) => (d2(p, c) < d2(p, centers[best]) ? i : best), 0));
    sse = centers.length ? run.pts.reduce((sum, p, i) => sum + d2(p, centers[assign[i]]), 0) : 0;
  }
  ctx.fillStyle = dim;
  ctx.font = '11px ui-monospace, monospace';
  const status = seeding
    ? (shown ? ` · seed ${shown} of ${K} · SSE ${Math.round(sse).toLocaleString()}` : ' · choosing seeds')
    : ` · SSE ${Math.round(sse).toLocaleString()}${run.done ? ' · converged' : ''}`;
  ctx.fillText(`${run.label}${status}`, x0, 8 + 11);
  const y0 = 8 + 16;
  for (let i = 0; i < run.pts.length; i++) {
    ctx.fillStyle = centers.length ? hue(assign[i]) : dim;
    ctx.fillRect(x0 + run.pts[i][0] - 1.2, y0 + run.pts[i][1] - 1.2, 2.4, 2.4);
  }
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  for (const [cx, cy] of centers) {
    ctx.beginPath();
    ctx.moveTo(x0 + cx - 5, y0 + cy);
    ctx.lineTo(x0 + cx + 5, y0 + cy);
    ctx.moveTo(x0 + cx, y0 + cy - 5);
    ctx.lineTo(x0 + cx, y0 + cy + 5);
    ctx.stroke();
  }
  if (seeding && shown) {
    // The seeding rule is the heuristic, so its newest pick wears amber.
    const [cx, cy] = centers[shown - 1];
    ctx.strokeStyle = heur;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x0 + cx, y0 + cy, 9, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export default function KmeansViz() {
  const canvasRef = useRef(null);
  const cycle = useRef(0);
  const statsRef = useRef({ pp: 0, rand: 0 });
  const [restart, setRestart] = useState(0);
  const [snap, setSnap] = useState({ pp: 0, rand: 0 });

  useEffect(() => {
    const id = setInterval(() => setSnap({ ...statsRef.current }), 400);
    return () => clearInterval(id);
  }, []);

  useCanvasLoop(
    canvasRef,
    {
      width: W,
      height: H,
      stepMs: 40,
      init: () => {
        const rand = mulberry32(SEED + cycle.current * 7919);
        const pts = makeBlobs(rand);
        return {
          pp: makeRun(pts, seedPP(pts, rand), 'k-means++ seeds'),
          rand: makeRun(pts, seedRandom(pts, rand), 'random seeds'),
          tick: 0,
          shown: 0,
          rest: 0,
          stopAtRest: isStill(),
        };
      },
      tick: (s) => {
        if (s.pp.done && s.rand.done) {
          if (s.stopAtRest) return false;
          s.rest += 1;
          if (s.rest > holdTicks(s)) {
            cycle.current += 1;
            const rand = mulberry32(SEED + cycle.current * 7919);
            const pts = makeBlobs(rand);
            Object.assign(s, {
              pp: makeRun(pts, seedPP(pts, rand), 'k-means++ seeds'),
              rand: makeRun(pts, seedRandom(pts, rand), 'random seeds'),
              tick: 0,
              shown: 0,
              rest: 0,
            });
          }
          return true;
        }
        s.tick += 1;
        if (s.shown < K) {
          // Act one: the seeds arrive, one at a time, in the order chosen.
          if (s.tick % SEED_TICKS === 0) {
            s.shown += 1;
            if (s.shown === K) {
              s.tick = 0;
              statsRef.current = { pp: s.pp.sse, rand: s.rand.sse };
            }
          }
          return true;
        }
        if (s.tick % STEP_TICKS === 0) {
          s.pp.step();
          s.rand.step();
          statsRef.current = { pp: s.pp.sse, rand: s.rand.sse };
        }
        return true;
      },
      draw: (ctx, s) => {
        ctx.clearRect(0, 0, W, H);
        const css = getComputedStyle(document.documentElement);
        const colors = {
          dim: css.getPropertyValue('--ink-dim').trim() || '#9aa5bd',
          ink: css.getPropertyValue('--ink').trim() || '#e9edf6',
          heur: css.getPropertyValue('--heur').trim() || '#f0b94b',
        };
        drawPanel(ctx, s.pp, 14, colors, s.shown);
        drawPanel(ctx, s.rand, 14 + PANEL_W + 20, colors, s.shown);
        ctx.fillStyle = colors.dim;
        ctx.font = '11px ui-monospace, monospace';
        ctx.fillText(
          'same blobs and descent · different seeds can trap descent in different local minima',
          14,
          H - 10,
        );
      },
    },
    [restart],
  );

  const ratio = snap.pp > 0 ? (snap.rand / snap.pp).toFixed(2) : null;

  return (
    <>
      <DiagramViewport width={W}>
        <canvas ref={canvasRef} style={{ aspectRatio: `${W} / ${H}` }} aria-hidden="true" />
      </DiagramViewport>
      <div className="viz-controls">
        <button
          type="button"
          className="btn"
          onClick={() => {
            cycle.current += 1;
            setRestart((t) => t + 1);
          }}
        >
          new blobs
        </button>
        <span className="viz-stat">
          {ratio
            ? <>same data, different openings · random seeding is carrying <strong>{ratio}×</strong> the error</>
            : 'opening the shops…'}
        </span>
      </div>
    </>
  );
}

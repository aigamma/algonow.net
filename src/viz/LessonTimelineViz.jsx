import { useEffect, useMemo, useRef, useState } from 'react';
import DiagramViewport from '../components/DiagramViewport.jsx';
import { useCanvasLoop, isStill, holdTicks } from './useCanvasLoop.js';
import { requestedInput, requestedSeconds, tickTimeline } from './lessonTimeline.js';

// The shared driver for a worked lesson's animation. A lesson supplies a pure
// model: a timeline ({ beats, duration, markers }, seconds at the calm
// setting), sceneAt(seconds) for the drawable state at any moment (with a
// caption and a beatIndex), and drawScene(ctx, scene). This component only
// drives the canvas, the live caption, and the step buttons. The site's motion
// preference sets the pace: calm plays once and rests two minutes before
// repeating, slow stretches every movement, still paints the finished state.
//
// A lesson may give instances in place of one timeline and sceneAt: a list of
// { timeline, sceneAt }, its own input first, then further inputs the same
// model replays. The run after each rest plays the next input
// (src/viz/lessonTimeline.js); the counter names the input on show, Restart
// replays it, and Next input moves on at once. The still setting shows the
// lesson's own input unless a link asks for another.

// A deep link such as ?viz-t=12#visual starts the figure paused at that
// second; viz-i=2 picks the second input, and plays it unless viz-t is given.
const deepLink = () => (typeof window === 'undefined' ? '' : `${window.location.search || ''}${window.location.hash || ''}`);

export default function LessonTimelineViz({ width, height, stepMs, timeline, sceneAt, instances, drawScene, ariaLabel }) {
  const inputs = useMemo(() => (instances && instances.length ? instances : [{ timeline, sceneAt }]), [instances, timeline, sceneAt]);
  const canvasRef = useRef(null);
  const seek = useRef(null);                 // { seconds, paused, instance } consumed by the next init
  const [run, setRun] = useState(0);
  const [still, setStill] = useState(false);
  const [snap, setSnap] = useState(() => ({ caption: inputs[0].sceneAt(0).caption, paused: false, beat: 0, elapsed: 0, instance: 0 }));

  useEffect(() => { setStill(isStill()); }, [run]);

  const stateRef = useCanvasLoop(
    canvasRef,
    {
      width,
      height,
      stepMs,
      init: () => {
        const link = deepLink();
        const seconds = requestedSeconds(link);
        const requested = seek.current || { seconds: seconds ?? 0, paused: seconds !== null, instance: requestedInput(link, inputs.length) };
        seek.current = null;
        return { elapsed: requested.seconds, paused: requested.paused, rest: 0, stopAtRest: isStill(), instance: requested.instance };
      },
      tick: (st) => tickTimeline(st, inputs, stepMs, holdTicks),
      draw: (ctx, st) => drawScene(ctx, inputs[st.instance].sceneAt(st.elapsed)),
    },
    [run]
  );

  useEffect(() => {
    const id = setInterval(() => {
      const st = stateRef.current;
      if (!st) return;
      const scene = inputs[st.instance].sceneAt(st.elapsed);
      const elapsed = Math.round(st.elapsed * 4) / 4;   // a quarter second is enough for the progress bar
      setSnap((previous) =>
        previous.caption === scene.caption && previous.paused === st.paused && previous.beat === scene.beatIndex && previous.elapsed === elapsed && previous.instance === st.instance
          ? previous
          : { caption: scene.caption, paused: st.paused, beat: scene.beatIndex, elapsed, instance: st.instance }
      );
    }, 250);
    return () => clearInterval(id);
  }, [inputs, stateRef]);

  const showing = () => (stateRef.current ? stateRef.current.instance : 0);
  const restartAt = (seconds, paused, instance = showing()) => {
    seek.current = { seconds, paused, instance };
    setRun((n) => n + 1);
  };
  const jump = (direction) => {
    const st = stateRef.current;
    const elapsed = st ? st.elapsed : 0;
    const { markers } = inputs[showing()].timeline;
    let current = markers.filter((m) => m <= elapsed + 0.001).length - 1;
    if (current < 0) current = 0;
    const target = direction > 0
      ? Math.min(markers.length - 1, current + 1)
      : (elapsed - markers[current] > 1 ? current : Math.max(0, current - 1));
    restartAt(markers[target], true);
  };
  const togglePause = () => {
    const st = stateRef.current;
    if (!st) return;
    if (still) { restartAt(st.elapsed, !st.paused); return; }
    st.paused = !st.paused;
    setSnap((previous) => ({ ...previous, paused: st.paused }));
  };
  const shownTimeline = (inputs[snap.instance] || inputs[0]).timeline;

  return (
    <div className="viz-frame">
      <DiagramViewport width={width} aspect={`${width} / ${height}`}>
        <canvas ref={canvasRef} style={{ aspectRatio: `${width} / ${height}` }} role="img" aria-label={ariaLabel} />
      </DiagramViewport>
      <div className="viz-progress" role="presentation" aria-hidden="true">
        <div className="viz-progress-fill" style={{ width: `${Math.min(100, (100 * snap.elapsed) / shownTimeline.duration)}%` }} />
        {shownTimeline.markers.map((marker, index) => (
          <span key={index} className={`viz-progress-tick${index <= snap.beat ? ' is-done' : ''}`} style={{ left: `${(100 * marker) / shownTimeline.duration}%` }} />
        ))}
      </div>
      <p className="viz-caption" aria-live="polite">{snap.caption}</p>
      <div className="viz-controls">
        <button type="button" className="btn" onClick={() => jump(-1)}>Previous step</button>
        {!still && <button type="button" className="btn" onClick={togglePause}>{snap.paused ? 'Resume' : 'Pause'}</button>}
        <button type="button" className="btn" onClick={() => jump(1)}>Next step</button>
        <button type="button" className="btn" onClick={() => restartAt(0, false)}>Restart</button>
        {inputs.length > 1 && <button type="button" className="btn" onClick={() => restartAt(0, false, (showing() + 1) % inputs.length)}>Next input</button>}
        <span className="viz-stat">step <b>{snap.beat + 1}</b> of {shownTimeline.beats.length}{inputs.length > 1 && <> · input <b>{snap.instance + 1}</b> of {inputs.length}</>}</span>
      </div>
    </div>
  );
}

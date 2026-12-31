import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import requestsJson from '../python/fixtures/requests.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './sharedDeadlineModel.js';

// The worked example's four requests on a time axis, each as shipped and with
// the shared deadline, played at a reading pace on the lesson's own requests,
// and after each rest on two further inputs (alternate-inputs.json), each
// traced by the Python suite. The model (sharedDeadlineModel.js) runs the same
// functions as solution.py and lays the steps on a timeline; the shared driver
// handles the canvas, the caption, the step buttons, and the change of input.
export default function SharedDeadlineViz() {
  const instances = useMemo(() => [JSON.parse(requestsJson), ...JSON.parse(alternatesJson)].map((data) => {
    const trace = buildTrace(data);
    const timeline = buildTimeline(trace);
    return { timeline, sceneAt: (seconds) => sceneAt(timeline, trace, data, seconds) };
  }), []);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      instances={instances}
      drawScene={drawScene}
      ariaLabel="Four requests on a time axis from 0 to 9.4 seconds, with a line at 3 seconds where the caller stops waiting. Each request has two rows of attempts, as shipped and with the deadline. A healthy request is answered at 600 ms in both rows. A request whose first attempt times out is answered at 2,900 ms in both rows. A request that is slow twice is answered at 5,100 ms as shipped, after 1,700 ms of work past the deadline, and gives up at 3,000 ms with the deadline. With the model down, the request as shipped makes four attempts until 9,400 ms, with 5,200 ms of work past the deadline, and gives up at 3,000 ms with the deadline. In all, 2 of 4 answers come in time either way, and the work after the deadline is 6,900 ms as shipped and 0 ms with the deadline. After each rest the figure plays a further input: a translation API, whose caller waits 3.6 seconds and whose attempts may take 2.5 seconds each, where a short phrase is answered at 700 ms, a request whose first attempt times out is answered at 3,100 ms in both rows, a request stuck twice is answered at 6,500 ms as shipped, after 2,700 ms of work past the deadline, and gives up at 3,600 ms with the deadline, and with the provider down the request as shipped makes three attempts until 7,800 ms, with 4,000 ms of work past the deadline; in all the work after the deadline is 6,700 ms as shipped and 0 ms with the deadline. Then a voice assistant, whose caller waits 4 seconds and whose attempts may take 2.2 seconds each, where setting a timer is answered at 800 ms, a busy request is answered at 3,150 ms in both rows, a request busy three times is answered at 9,550 ms as shipped, on its fourth attempt, after 4,050 ms of work past the deadline, and gives up at 4,000 ms with the deadline, and with the model down the request as shipped makes four attempts until 10,550 ms, with 5,050 ms of work past the deadline; in all 9,100 ms as shipped and 0 ms with the deadline"
    />
  );
}

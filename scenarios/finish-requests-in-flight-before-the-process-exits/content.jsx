import CodeBlock from '../../src/components/CodeBlock.jsx';
import DrainFirstViz from './visuals/DrainFirstViz.jsx';
import solutionSource from './python/src/drain_first/solution.py?raw';
import starterSource from './python/src/drain_first/starter.py?raw';
import answerSource from './python/src/drain_first/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import requestsFixture from './python/fixtures/requests.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit puts a new version of its model server in place several times a day. The old
        process was told to stop, and it exited at once. Every request that it was answering
        at that moment was cut off: a user who was reading a streamed answer saw it end in the
        middle of a sentence.
      </p>
      <p>
        <strong>The action to practice:</strong> drain before you exit. The rule fits in
        three sentences:
      </p>
      <ul>
        <li>After the signal to stop, take no new request: the balancer sends those to another replica.</li>
        <li>Let the requests in flight finish.</li>
        <li>Exit when none is left, or when a period of grace is over, whichever comes first.</li>
      </ul>
      <p>
        <strong>Input.</strong> Eight requests, each with the second it arrives and the
        seconds its answer takes; the second of the signal, 20; and the grace, 30 seconds. All
        of it is inline.
      </p>
      <table>
        <thead><tr><th>request</th><th>ends at second</th><th>as shipped</th><th>with a drain</th></tr></thead>
        <tbody>
          <tr><td>arrives at 9, takes 20</td><td>29</td><td>cut off at 20</td><td>finished</td></tr>
          <tr><td>arrives at 18, takes 60</td><td>78</td><td>cut off at 20</td><td>cut off at 50</td></tr>
          <tr><td>arrives at 22, takes 6</td><td>28</td><td>sent elsewhere</td><td>sent elsewhere</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Expected output.</strong> <code>python solution.py</code> prints exactly this. The file holds its own
        input, so nothing else is needed:
      </p>
      <pre className="expected-output"><code>{expectedOutput}</code></pre>
    </>
  ),

  starter: (
    <>
      <p>
        Change one behavior. The balancer does not learn at once that a process is draining.
        For a few seconds after the signal it goes on sending requests there. As the practice
        file is written, the process refuses them, and each one is an error for a user. Change{' '}
        <code>drained</code> so that a request which arrives within <code>NOTICE</code>{' '}
        seconds of the signal is taken and treated like a request in flight: it may finish, as
        long as it ends within the grace, and the grace still counts from the signal. From{' '}
        <code>NOTICE</code> seconds on, requests are sent elsewhere. The notice is shorter than
        the grace. The file below has the
        eight requests, the notice, <code>drained</code> as shipped, and three checks at the
        bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Leave out the branch that refuses. The two branches that are
        left already say what happens to a request that was taken.
      </p>
      <p>
        <strong>Expected result.</strong> Requests refused: 0; requests cut off: 1.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The answer is the function with one branch less. There are three mistakes to look
          for. Taking requests only in the first second still refuses the one that arrives two
          seconds after the signal. Writing the limit with a greater-than sign takes a request
          at the very second the balancer has stopped sending. And giving a late request a
          grace of its own moves the exit: the grace counts from the signal for every request,
          so that the exit has a second that can be planned. In the measurement, 1,980 requests
          arrived in the 5 seconds after 1,000 signals. As shipped every one was refused; with
          the change 1,822 finished, and 158 were cut off at the end of a grace of 60 seconds.
          Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/drain_first/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: eight requests, a signal, and a grace, at_once (what shipped), drained (what happens to a request when the process drains first), exit_second (when the process exits), cut_off (a count), and a demonstration. Runs alone.' },
    { path: 'python/src/drain_first/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the requests, the seconds for which the balancer goes on sending, drained as shipped, and three checks. Prints NOT OK until a request that arrives in those seconds is taken.' },
    { path: 'python/src/drain_first/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every outcome and every exit against a process that is played second by second, for eight signals and eight graces, the seconds at the edges of the signal and of the grace, that more grace never cuts more, the limits of the rule, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded deploys and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/requests.json', role: 'fixture', language: 'json', source: requestsFixture,
      description: 'The requests, the signal, and the grace exactly as solution.py defines them, and the notice of the practice file; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: with no grace
        a drain is what shipped; a drain changes only requests that were cut off; fewer
        requests are cut off with a drain; with grace to spare the process exits when the last
        request ends; and with nothing in flight it exits at the signal. Run your copy and
        compare its output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is an answer that stops in the middle: the request
        that arrived at second 9 had 9 seconds of work left when the process exited.
      </p>
      <p>
        <strong>What shipped, on the same requests.</strong> As shipped, the process exits at
        second 20, and the 3 requests in flight are cut off. With a drain it exits at second
        50, and 1 is cut off: the answer that takes 60 seconds does not fit in 30 seconds of
        grace. Eight requests are an illustration: the shares come from the measurement.
      </p>
      <p>
        <strong>How it was checked.</strong> Every outcome and every exit is compared with a
        process that is played second by second. Then 1,000 seeded deploys with 143,863
        requests: half of the answers take 8 seconds or less, and one in ten is a long
        streamed answer of 20 to 180 seconds. Those shares are made up; what carries over is
        the shape of the result. A signal finds 6.1 requests in flight on average, 6,112 in
        all, and 3,928 of them are long ones, although only one request in ten is long: a
        request that takes long is in flight for long. As shipped all 6,112 are cut off. With
        30 seconds of grace 2,730 are still cut, with 60 seconds 1,741, and with 120 seconds
        398, for a deploy that waits 92 seconds on average. With 180 seconds none is cut. And
        where one request in 2,000 never ends, 59 of the 1,000 deploys would never exit
        without a limit; with 60 seconds of grace every one exits within 60.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the requests, the signal, and the grace,{' '}
        <code>at_once</code>, <code>drained</code>, <code>exit_second</code>,{' '}
        <code>cut_off</code>, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>Two names from a pair.</strong> <code>arrives, takes = request</code> takes
          a request apart in one line.
        </li>
        <li>
          <strong>Early returns.</strong> Each <code>if</code> settles one case and returns,
          so what is left at the end of the function is the last case.
        </li>
        <li>
          <strong>A text built as a result.</strong>{' '}
          <code>{'f"cut off at {stop + grace}"'}</code> puts the second of the cut into the
          outcome.
        </li>
        <li>
          <strong>min and max.</strong> <code>min(arrives + takes, stop + grace)</code> holds
          an end down to the end of the grace, and <code>max(last, ...)</code> keeps the
          latest of them.
        </li>
        <li>
          <strong>A loop that takes pairs apart.</strong>{' '}
          <code>for arrives, takes in requests</code> names both parts of every request.
        </li>
        <li>
          <strong>startswith.</strong> <code>outcome.startswith("cut off")</code> asks how a
          text begins, whatever second it names.
        </li>
        <li>
          <strong>The last item of a list.</strong> <code>shipped[-1]</code> is the outcome
          that was just appended.
        </li>
        <li>
          <strong>zip over three lists.</strong>{' '}
          <code>zip(REQUESTS, shipped, ruled)</code> gives each request with its two outcomes.
        </li>
        <li>
          <strong>assert inside a loop, and with a message.</strong> Five facts about the
          result are checked before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace the three requests in flight</strong> at second 20, with a grace that ends at second 50.</p>
      <table>
        <thead><tr><th>request</th><th>its answer ends at</th><th>as shipped</th><th>with a drain</th></tr></thead>
        <tbody>
          <tr><td>arrives at 9, takes 20</td><td>29</td><td>cut off at 20</td><td>29 is before 50: finished</td></tr>
          <tr><td>arrives at 16, takes 30</td><td>46</td><td>cut off at 20</td><td>46 is before 50: finished</td></tr>
          <tr><td>arrives at 18, takes 60</td><td>78</td><td>cut off at 20</td><td>78 is after 50: cut off at 50</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> New requests are sent elsewhere from the second
        of the signal, because a request that is taken then only makes the wait longer. The
        grace has an end, because a request that never ends would hold the process, and the
        deploy with it, for good. The grace counts from the signal and is the same for every
        request, so that the exit has a second that can be planned. The outcome is a text, so
        that the second of a cut can be read in the output. And <code>at_once</code> stays in
        the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Stopping is something that a process
        does, and not something that happens to it: stop taking work, finish the work in hand,
        and go, with a limit on how long that may take. The limits: a request that needs
        longer than the grace is cut all the same, and later. The grace has to be chosen from
        how long answers take, and a signal mostly finds the long ones. A long grace makes
        every deploy wait. The balancer has to stop sending, and it does not learn of the
        signal at once: that is the practice variation. And whatever starts and stops the
        process has to wait as long as the grace before it ends the process by force.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <DrainFirstViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own requests at a reading pace: about
          thirty-one seconds in all. Two pictures show the same eight requests as bars on a
          line of seconds. First the frames of the bars come in, then a clock fills them with
          the work that is done up to second 20, where the signal arrives. In the first
          picture, as shipped, the process exits there, and the rest of three bars gets a red
          frame: cut off. In the second picture the clock runs on: the bars of the requests in
          flight go on in green, two of them to their end, and the third to second 50, where
          the grace is over. Lines at the bottom give both results and the result of the
          practice variation. Step through with the buttons. The figure rests for two minutes
          before it plays again, and the motion setting in the site header can slow or stop
          it. Every result comes from the same functions run in the browser and is compared
          with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Exit at the signal (what shipped)',
      preferWhen: 'Every request takes milliseconds and can be asked again without harm, so that a cut costs nothing that a retry does not give back.',
      cost: 'Every request in flight is cut off: 6,112 at 1,000 signals in the measurement, and most of them were the long answers.',
    },
    {
      name: 'Drain within a period of grace (this lesson)',
      preferWhen: 'Answers take seconds or minutes, and a user is reading while they are written.',
      cost: 'A deploy waits for the grace, and a grace that is shorter than the long answers still cuts them: 30 seconds cut 2,730 of 6,112, and 120 seconds cut 398 for a wait of 92 seconds on average.',
    },
    {
      name: 'Wait until every request has ended, with no limit',
      preferWhen: 'No request may ever be cut, and every request is sure to end.',
      cost: 'One request that never ends holds the process for good: where one request in 2,000 hangs, 59 of 1,000 deploys never exit.',
    },
  ],
};

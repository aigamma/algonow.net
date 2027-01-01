import CodeBlock from '../../src/components/CodeBlock.jsx';
import LoadSheddingViz from './visuals/LoadSheddingViz.jsx';
import solutionSource from './python/src/load_shedding/solution.py?raw';
import starterSource from './python/src/load_shedding/starter.py?raw';
import answerSource from './python/src/load_shedding/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s model replica answers one request at a time, in two seconds. A caller waits five
        seconds and then leaves. The server that shipped put every request in line, however long the
        line was. In a burst the line grew past five seconds, and from then on the replica spent its
        time on answers that nobody was waiting for. The burst was over in six seconds, and the
        replica was busy with it for twenty-four.
      </p>
      <p>
        <strong>The action to practice:</strong> look at the line when a request arrives, and refuse
        the request at once when its answer could not come in time. The rule fits in three sentences:
      </p>
      <ul>
        <li>A request would start when it has arrived and the replica is free, whichever is later.</li>
        <li>If its answer would come after the caller has left, it is refused at the door, and takes none of the replica&apos;s time.</li>
        <li>Otherwise it is accepted, and the replica is busy until its answer is given.</li>
      </ul>
      <p>
        <strong>Input.</strong> The arrival times of twelve requests, inline: one every half second,
        from 0.0 to 5.5. One answer takes 2.0 seconds, so the requests come four times as fast as the
        replica can answer them. A caller waits 5.0 seconds.
      </p>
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
        Change one behavior. A caller that is refused wants to know when to come back. As the
        practice file is written, every refused caller is told to come back in one second, whatever
        the line looks like. Change <code>retry_after</code> so that it gives the seconds after which
        the request would be accepted. The file below has the twelve arrivals, <code>refused</code>,
        which lists the requests that the worked example turns away, <code>retry_after</code> as
        shipped, and two checks at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> A request is accepted when its wait for the replica is at most the
        patience less the service time. The replica is free at <code>free_at</code>, so the request
        has to arrive no earlier than <code>free_at - (patience - service)</code>. The answer is how
        far that moment lies after the arrival, and never less than 0.
      </p>
      <p>
        <strong>Expected result.</strong> Request 4, which arrives at 1.5 while the replica is busy
        until 6.0, is told 1.5 seconds: at 3.0 it would be accepted.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The first line is the earliest moment at which a request would be accepted: the moment the
          replica is free, less the wait that a caller can afford before its own answer starts. The
          second line turns that moment into a wait, counted from the arrival, and{' '}
          <code>max</code> with 0.0 keeps it from going below nothing for a request that would be
          accepted now. For the seven requests that are refused the answers are 1.5, 1.0, and 0.5
          seconds. Told one second every time, three of the seven would come back too early and be
          refused again, and two would stay away longer than they had to. There are two mistakes to
          look for: sending the caller away until the replica is free, which is three seconds too
          long here, and leaving the service time out. And the hint is true only while nobody else
          arrives first: it is the earliest moment, not a promise.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/load_shedding/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: twelve arrivals, run_shipped (what shipped: every request waits its turn), run (a request is refused at the door when its answer could not come in time), in_time (the answers that a caller still waited for), busy_until, cell, and a demonstration that prints when every request is answered, both ways, and the totals. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/load_shedding/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the twelve arrivals, refused (the requests that the worked example turns away), retry_after as shipped, and two checks. Prints NOT OK until retry_after gives the seconds after which a refused request would be accepted.' },
    { path: 'python/src/load_shedding/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks what shipped for an idle replica and for requests at the same moment, the rule at the very edge of the patience and with too little of it, both ways against the same replica run by a clock that is stepped a quarter of a second at a time, that no accepted request is ever late and that the refused ones delay nobody, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/arrivals.json', role: 'fixture', language: 'json',
      description: 'The service time, the patience, and the twelve arrivals exactly as solution.py defines them; the animation runs on this copy and a test pins it to the file.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of twelve requests for one replica, that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of requests; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: with the rule more
        requests are answered in time than as shipped; every request is either answered in time or
        refused, so no answer comes too late; and the replica is free sooner. Run your copy and
        compare its output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is an answer that nobody is waiting for. As shipped, request
        4 is answered at 8.0. Its caller left at 6.5, and the two seconds of work are lost.
      </p>
      <p>
        <strong>What shipped, on the same requests.</strong> 3 of 12 answered in time. The other 9
        are answered after their caller left: 18 seconds of work for nobody, and a replica that is
        busy until 24.0 for a burst that ended at 5.5.
      </p>
      <p>
        <strong>How it was checked.</strong> Both ways are compared with the same replica run another
        way, by a clock that is stepped a quarter of a second at a time, with the line kept as a
        list. They agree on 3,000 seeded random sets of arrivals, 21,280 requests in all. In every
        one, no request that the rule accepts is answered late, and the rule never answers fewer in
        time than what shipped. Then 5,000 requests that arrive at random, at four loads. At half of
        what the replica can answer, 4,522 are answered in time as shipped and 4,750 with the rule.
        At nine tenths, 1,827 and 4,154. At 1.2 times what it can answer, 8 and 3,613: as shipped the
        line never stops growing, the longest wait is 26 minutes, and 9,984 seconds of work are for
        nobody. At twice, 3 and 2,475.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the service time, the patience, twelve arrivals, what shipped,
        the rule, two counts, one cell of the table, and a demonstration. Here is its Python,
        construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list of numbers.</strong> The arrivals are moments on one clock, in order.
        </li>
        <li>
          <strong>One number for the whole line.</strong> <code>free_at</code> is the moment the
          replica has answered everything it has accepted. No list of waiting requests is needed.
        </li>
        <li>
          <strong>max of two moments.</strong> <code>max(arrive, free_at)</code> is when a request
          would start: when it has arrived and the replica is free.
        </li>
        <li>
          <strong>A test in the loop.</strong>{' '}
          <code>start + service - arrive &gt; patience</code> asks whether the answer would come
          after the caller has left.
        </li>
        <li>
          <strong>None for no answer.</strong> A refused request gets <code>None</code> in the list,
          so the list stays as long as the arrivals.
        </li>
        <li>
          <strong>continue.</strong> After a refusal the loop goes on with the next request, and{' '}
          <code>free_at</code> is not changed.
        </li>
        <li>
          <strong>is not None.</strong> <code>in_time</code> asks for an answer before it does
          arithmetic with it.
        </li>
        <li>
          <strong>count on a list.</strong> <code>new.count(None)</code> is the number of refusals.
        </li>
        <li>
          <strong>A function that returns text.</strong> <code>cell</code> has three ways out, one
          for each thing that can happen to a request.
        </li>
        <li>
          <strong>A width in an f-string.</strong> <code>{'{moment:4.1f}'}</code> prints one decimal
          in four places, so that 8.0 and 24.0 line up.
        </li>
      </ol>
      <p><strong>Trace four requests</strong> through the rule.</p>
      <table>
        <thead><tr><th>request</th><th>arrives</th><th>replica free at</th><th>would be answered</th><th>after</th><th>what happens</th></tr></thead>
        <tbody>
          <tr><td>3</td><td>1.0</td><td>4.0</td><td>6.0</td><td>5.0 seconds</td><td>accepted: free at 6.0</td></tr>
          <tr><td>4</td><td>1.5</td><td>6.0</td><td>8.0</td><td>6.5 seconds</td><td>refused: free at 6.0 still</td></tr>
          <tr><td>6</td><td>2.5</td><td>6.0</td><td>8.0</td><td>5.5 seconds</td><td>refused</td></tr>
          <tr><td>7</td><td>3.0</td><td>6.0</td><td>8.0</td><td>5.0 seconds</td><td>accepted: free at 8.0</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The request is refused when it arrives, not when its
        turn comes, so the caller learns at once and can go elsewhere. A refusal leaves{' '}
        <code>free_at</code> alone, so it costs the replica nothing. An answer at the very moment the
        caller would leave still counts as in time. The line is one number and not a list, because
        the only thing the rule needs to know is when the replica will be free. And{' '}
        <code>run_shipped</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When more work arrives than can be done in
        time, decide at the door which work to take. The limits: the rule needs the service time and
        the caller&apos;s patience, and both are estimates in practice. An answer that takes longer
        than expected makes accepted requests late after all. A refusal is an error to the caller,
        and callers that try again at once bring the load back, which is the practice variation. One
        replica is the simplest case: with several, the moment the next one is free takes the place
        of <code>free_at</code>. And the rule keeps the replica useful under a load that is too high.
        It does not make the load lower.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <LoadSheddingViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own twelve arrivals at a reading pace: about
          thirty-one seconds in all. A clock of seconds draws out from left to right. At the top a
          tick drops in for each arrival as the clock's hand sweeps past it, all within the first six
          seconds. Under them, the row of what shipped fills with twelve blocks of two seconds each,
          one after another until 24, with the hand at the edge: the first three green, answered in
          time, and the other nine red, answered after the caller left. The caller of request 4 is
          seen waiting from its arrival at 1.5 until it leaves at 6.5, where a dashed line falls,
          before its answer comes at 8, and a ring then closes on the nine late answers. The row of
          the rule then takes the arrivals one by one, a box walking from tick to tick. Five become
          green blocks that grow from their start, for requests 1, 2, 3, 7, and 11, and they end at
          10. The numbers of the other seven fly from their ticks into the list beside the row,
          refused at the door, and the rest of the row stays empty: the replica is free, and those
          seconds are outlined from 10 to 24. Lines at the bottom rise in with the totals both ways
          and the test of the rule, and the last step gives the result of the practice variation,
          each refused caller's answer growing from its arrival to the moment it should come back.
          Step through with the buttons. The figure rests for two minutes
          before it plays again, and the motion setting in the site header can slow or stop it.
          Every result comes from the same functions run in the browser and is compared with the
          Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Put every request in line (what shipped)',
      preferWhen: 'The load is well under what the replica can answer, or the work has no deadline, as in a batch job that may take all night.',
      cost: 'Above that load the line never stops growing, and the replica works for nobody: 3 of 12 in time here, and 8 of 5,000 at 1.2 times its capacity in the simulated arrivals.',
    },
    {
      name: 'Refuse at the door by the wait (this lesson)',
      preferWhen: 'Callers have a deadline, and the service time is known well enough to tell how long the line will take.',
      cost: 'Some callers get an error at once: 7 of 12 here. And it needs an honest estimate of the service time, or accepted requests are late after all.',
    },
    {
      name: 'A line with a fixed number of places',
      preferWhen: 'The service time is not known or changes a great deal: a count of waiting requests needs no estimate.',
      cost: 'The right number of places depends on the service time anyway. In the simulated arrivals at 1.2 times capacity, one place answered 3,368 in time where the rule answered 3,613, and two places answered 2,687 in time and 1,090 too late.',
    },
  ],
};

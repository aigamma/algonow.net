import CodeBlock from '../../src/components/CodeBlock.jsx';
import IdleTimeoutViz from './visuals/IdleTimeoutViz.jsx';
import solutionSource from './python/src/idle_timeout/solution.py?raw';
import starterSource from './python/src/idle_timeout/starter.py?raw';
import answerSource from './python/src/idle_timeout/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import streamsFixture from './python/fixtures/streams.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit's client reads answers as streams of chunks. It waits up to 120 seconds for an
        answer, because a long answer takes that long and is worth the wait. One evening the
        model server stalled: streams began, a few chunks came, and then nothing. Every one of
        those requests held its connection and its user for the full 120 seconds before it
        failed.
      </p>
      <p>
        <strong>The action to practice:</strong> give the stream a second limit, for silence.
        The rule fits in three sentences:
      </p>
      <ul>
        <li>The total limit says how long an answer may take.</li>
        <li>The idle limit says how long the stream may be silent: from the start to the first chunk, and from each chunk to the next.</li>
        <li>Whichever limit comes first ends the wait, and the result says which one it was.</li>
      </ul>
      <p>
        <strong>Input.</strong> Five streams, each with the seconds at which its chunks
        arrived and whether its end marker came; a total limit of 120 seconds and an idle
        limit of 10. All of it is inline.
      </p>
      <table>
        <thead><tr><th>stream</th><th>its last chunk</th><th>as shipped the wait ends</th><th>by the rule the wait ends</th></tr></thead>
        <tbody>
          <tr><td>long answer</td><td>at second 90, with the end marker</td><td>at 90.0</td><td>at 90.0</td></tr>
          <tr><td>stalled</td><td>at second 1.4, and then nothing</td><td>at 120.0</td><td>at 11.4</td></tr>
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
        Change one behavior. The model of the practice file thinks before it writes: its first
        chunk can take 20 seconds and more, and after that the chunks come close together. As
        the practice file is written, <code>with_idle</code> has one idle limit for every
        pause, the wait for the first chunk included, so a stream that thinks for 22 seconds is
        cut as stalled after 5. Change <code>with_idle</code> so that the first chunk has a
        limit of its own, <code>first</code>, and the idle limit holds from the first chunk on.
        The file below has four streams, the two limits, <code>with_idle</code> as shipped,
        and three checks at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Keep the limit that holds right now in a name of its own. It
        begins as <code>first</code>, and becomes <code>idle</code> once a chunk has come.
      </p>
      <p>
        <strong>Expected result.</strong> The stream called thinks first finishes at 23.2, and
        the one that never starts is cut at 30.0.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One name holds the limit of the moment, and one line changes it after a chunk.
          There are three mistakes to look for. Forgetting the first limit when no chunk comes
          at all cuts a stream that never starts after 5 seconds, where its model may think
          for 30. Giving every pause the limit of the first chunk lets a stream that stalls in
          the middle wait 30 seconds. And adding the two limits lets the first chunk take 35.
          On 4,762 seeded healthy streams, of which one in ten thinks for 5 to 25 seconds, one
          idle limit of 5 seconds cuts 578; with 30 seconds for the first chunk it cuts 107.
          Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/idle_timeout/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: five streams with the seconds of their chunks, total_only (what shipped), ended (the limit that comes first), with_idle (the wait with an idle limit), and a demonstration. Runs alone.' },
    { path: 'python/src/idle_timeout/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: four streams of a model that thinks first, two limits, with_idle as shipped, and three checks. Prints NOT OK until the first chunk has a limit of its own.' },
    { path: 'python/src/idle_timeout/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every outcome against a client that is played tick by tick, the limit that comes first, a pause exactly at the limit, the wait for the first chunk, a stream that never pauses for long, the limits of the rule, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The measurement of what shipped on seeded streams is in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/streams.json', role: 'fixture', language: 'json', source: streamsFixture,
      description: 'The streams and the two limits exactly as solution.py defines them, and the streams and limits of the practice file; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the stalled
        stream is cut after 10 seconds of silence, at second 11.4; the stream that never
        started is cut at second 10; the long answer is not cut; as shipped the stalled stream
        waits to the total limit; and the rule waits less in all. Run your copy and compare its
        output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is one limit for two questions. How long an answer
        may take, and how long nothing may happen, are different questions with different
        answers.
      </p>
      <p>
        <strong>What shipped, on the same streams.</strong> As shipped the five waits come to
        340.5 seconds, of which the two broken streams take 120.0 each. By the rule they come
        to 121.9 seconds, and the three healthy streams end as before.
      </p>
      <p>
        <strong>How it was checked.</strong> Every outcome is compared with that of a client
        that is played tick by tick. The measurement is a seeded world of 5,000 streams:
        4,762 healthy ones, 178 that stall, and 60 that never start. Its shares and its pauses
        are made up; the pauses of a real model have to be measured. As shipped every broken
        stream is waited for to the total limit: 98.2 seconds of silence each, on average. By
        the rule none is silent for more than 10 seconds. The rule has a price, and it is
        measured too: an idle limit of 10 seconds cuts 444 healthy streams, 377 of them before
        their first chunk, because their model thinks for longer, and 67 at a long pause later
        on. A shorter limit cuts more and a longer one waits longer: limits of 2, 5, 10, 20,
        and 30 seconds cut 2,852, 578, 444, 136, and 0 healthy streams. A shorter total limit
        alone is no way out: 30 seconds cut 3,598 of the 4,762 healthy streams, because a long
        answer is not a broken one.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the streams, <code>total_only</code>,{' '}
        <code>ended</code>, <code>with_idle</code>, and a demonstration. Here is its Python,
        construct by construct.
      </p>
      <ol>
        <li>
          <strong>A dictionary of pairs.</strong> Each stream is a list of seconds and{' '}
          <code>True</code> or <code>False</code> for its end marker, and{' '}
          <code>for name, (times, done) in STREAMS.items()</code> takes the pair apart in the
          line of the loop.
        </li>
        <li>
          <strong>The last item, with a guard.</strong>{' '}
          <code>times[-1] if times else 0.0</code> asks the list first, because the last item
          of an empty list raises an <code>IndexError</code>.
        </li>
        <li>
          <strong>A function that returns a pair.</strong> Every function here gives how the
          wait ends and when: <code>return "stalled", before + idle</code>.
        </li>
        <li>
          <strong>The value before, in a name of its own.</strong> <code>before</code> holds
          the second of the last chunk, and begins at 0.0, so the wait for the first chunk is
          a pause like any other.
        </li>
        <li>
          <strong>A return from inside a loop.</strong> At the first chunk that comes too
          late, the function is done and the rest of the chunks are not looked at.
        </li>
        <li>
          <strong>A small function used twice.</strong> <code>ended</code> answers the same
          question inside the loop and after it: when does the wait end if nothing more comes?
        </li>
        <li>
          <strong>Two names from one call.</strong> <code>how, stop = ended(...)</code>.
        </li>
        <li>
          <strong>Text of a set width.</strong> <code>{'{left:<22}'}</code> fills a text with
          spaces to 22 places, which keeps the columns of the table straight.
        </li>
        <li>
          <strong>assert with a message.</strong> Five facts about the result are checked
          before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace one stream</strong> both ways: the stalled one, with chunks at seconds 0.5, 1.0, and 1.4.</p>
      <table>
        <thead><tr><th>step</th><th>as shipped</th><th>by the rule</th></tr></thead>
        <tbody>
          <tr><td>the three chunks</td><td>taken as they come</td><td>each within 10 seconds of the one before</td></tr>
          <tr><td>after second 1.4</td><td>no end marker: wait on</td><td>no chunk: the wait ends at 1.4 + 10</td></tr>
          <tr><td>the wait ends</td><td>at second 120.0</td><td>at second 11.4</td></tr>
          <tr><td>how</td><td>timed out</td><td>stalled</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The total limit stays, because a stream that
        sends a chunk now and then for ever would never trip the idle limit. The idle limit
        counts from the last chunk, and not from the start, so a long answer is not cut as
        long as it keeps coming. The wait for the first chunk is counted from 0, so a stream
        that never starts is cut as well. The result names the limit that ended the wait,
        because a stall and a slow answer call for different repairs. And{' '}
        <code>total_only</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Give every wait two limits: one for the
        whole, and one for the silence. The limits of the rule: the idle limit has to be
        longer than the longest pause of a healthy stream, which has to be measured; a model
        that thinks before it writes needs a longer limit for its first chunk, and that is the
        practice variation. The idle limit says that something comes, and not that enough
        comes. And where the server sends a keepalive line while it works, silence means a
        dead connection, and the idle limit can be short.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <IdleTimeoutViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own streams at a reading pace: about
          thirty seconds in all. The five streams come in as lines of 120 seconds, with a tick
          for each chunk. Then the wait as shipped grows as a bar above each line: grey while
          chunks come, and red through the silence of the two broken streams, to second 120.
          The idle limit appears as a short green length of 10 seconds. Then the wait by the
          rule grows as a bar under each line, and for the broken streams it ends after a
          green piece of 10 seconds. A note under each healthy stream gives its longest pause.
          Lines at the bottom give both results and the result of the practice variation. Step
          through with the buttons. The figure rests for two minutes before it plays again,
          and the motion setting in the site header can slow or stop it. Every result comes
          from the same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'One limit for the whole answer (what shipped)',
      preferWhen: 'Answers are short and come in one piece, so that the total limit can be short too.',
      cost: 'A broken stream is waited for to the end: in 5,000 seeded streams, each of the 238 broken ones was silent for 98.2 seconds on average before the client gave up.',
    },
    {
      name: 'A total limit and an idle limit (this lesson)',
      preferWhen: 'Answers come as streams, and a long answer has to stay possible.',
      cost: 'The idle limit cuts healthy streams that pause for longer: 10 seconds cut 444 of 4,762, and 30 seconds cut none and let a broken stream be silent for 30.',
    },
    {
      name: 'A shorter total limit',
      preferWhen: 'No answer worth having takes longer than the limit, and one number is all that the client can set.',
      cost: 'Long answers are cut with the broken ones: a total limit of 30 seconds cut 3,598 of 4,762 healthy streams, and one of 60 seconds cut 2,296.',
    },
  ],
};

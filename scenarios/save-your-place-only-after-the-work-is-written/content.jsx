import CodeBlock from '../../src/components/CodeBlock.jsx';
import StreamPlaceViz from './visuals/StreamPlaceViz.jsx';
import solutionSource from './python/src/stream_place/solution.py?raw';
import starterSource from './python/src/stream_place/starter.py?raw';
import answerSource from './python/src/stream_place/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import streamFixture from './python/fixtures/stream.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit's pipeline reads ticket events from a stream in batches of 4, writes them to
        the training store, and saves its place in the stream, so that a job that is
        started again goes on where the last one stopped. The job that shipped saved its
        place first and wrote the batch after. Jobs are killed: by a deploy, by a full
        disk, by a machine that goes away. Killed between the two, the job had saved a
        place that its work had not reached, and the next run began after events that were
        never written. Nothing failed, and the store had fewer events than the stream.
      </p>
      <p>
        <strong>The action to practice:</strong> save your place only after the work is
        written. The rule fits in three sentences:
      </p>
      <ul>
        <li>The work is written first, and the place is saved after it.</li>
        <li>A job that is killed between the two repeats work and never skips it, so the write is made safe to repeat: every event is written under its own key.</li>
        <li>A batch is small enough to be written, and its place saved, between two kills.</li>
      </ul>
      <p>
        <strong>Input.</strong> Sixteen events, each with an id and a text, the size of a
        batch, and the number of actions after which the first run is killed. All of it is
        inline.
      </p>
      <table>
        <thead><tr><th>job</th><th>events in the store</th><th>lost</th><th>writes</th></tr></thead>
        <tbody>
          <tr><td>as shipped: the place, then the batch</td><td>13 of 16</td><td>e6, e7, e8</td><td>13</td></tr>
          <tr><td>with the rule: the batch, then the place</td><td>16 of 16</td><td>none</td><td>18: two events twice</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Expected output.</strong> <code>python solution.py</code> prints exactly this. The file holds its own
        input, so nothing else is needed.
      </p>
      <pre className="expected-output"><code>{expectedOutput}</code></pre>
    </>
  ),

  starter: (
    <>
      <p>
        Change one behavior. Another sink is a file that can only be appended to: here, a
        list of events. With the rule, a job that is killed and started again writes some
        events a second time, and in a list that is a second copy. Change{' '}
        <code>write</code> so that an event whose id is already in the list is not appended
        again. The file below has sixteen events, <code>write</code> as shipped, and four
        checks at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> 16 events are in the list, with 16 different ids
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The ids that are in the list go into a set, and an event is appended only when
          its id is not in the set. There are three mistakes to look for. Knowing an event
          by its text drops a second event that says the same thing. Comparing the whole
          event lets an id in again with another text, and forgetting to add a new id to
          the set lets it in twice from one batch. And leaving out a whole batch because
          one of its events is known loses the half that is new. The set is built from the
          whole list for every batch here; a sink that is used for long keeps the set, or
          asks its store. Everything outside the marked region is the practice file
          unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/stream_place/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: sixteen events, alive (one action of a job that can be killed), as_shipped (the place, then the batch), by_the_rule (the batch, then the place), until_done (which starts a job again until it is done), lost, and a demonstration that kills both jobs after seven actions and then at every moment in turn. Runs alone.' },
    { path: 'python/src/stream_place/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: sixteen events, write as shipped, and four checks. Prints NOT OK until an event whose id is already in the list is not appended again.' },
    { path: 'python/src/stream_place/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks both jobs against ones played another way from the list of their actions, kills each job at every moment and at seeded ones, checks that with the rule no event before a saved place is ever missing, and the practice variation with four wrong versions of it; it also pins the animation fixtures to the solution. The measurement on 200 seeded streams is in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/stream.json', role: 'fixture', language: 'json', source: streamFixture,
      description: 'The sixteen events, the size of a batch, and the moment of the kill exactly as the files define them; the animation runs its jobs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that the
        rule loses nothing at any of the 19 moments; that as shipped the rest of the second
        batch is lost while the place says that all is done; that with the rule the store
        holds every event, after 18 writes; that a run that is not killed writes every
        event once; and that as shipped only a kill between two batches loses nothing. Run
        your copy and compare its output with the expected output above; they must match
        line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a store with fewer events than the stream,
        and a place that says everything is done. No run failed. The next run finds
        nothing to do. And the missing events are not at the end, where a count would look
        for them: they are in the middle, where a job once died.
      </p>
      <p>
        <strong>What shipped, on the same events.</strong> As shipped: 13 of 16 events in
        the store, with e6, e7, and e8 lost. With the rule: 16 of 16, after 18 writes.
        Killed once at each of 19 moments, the job that shipped loses events at 16 of them,
        and the rule at none.
      </p>
      <p>
        <strong>How it was checked.</strong> Both jobs are compared with ones played
        another way, from the list of their actions. The measurement uses 200 seeded
        streams of 400 events, read in batches of 10, with jobs that are killed again and
        again, after 1 to 120 actions. The streams and the kills are made up. As shipped,
        6,402 of 80,000 events were lost, 8.00 percent, and not one of the 200 streams was
        whole. With the rule no event was lost, and after no kill was an event before the
        saved place missing; 7,458 writes were repeats, 9.32 percent, and the job needed
        1,701 runs where what shipped needed 1,500. The size of a batch decides the price
        either way: with batches of 1 to 100 events, what shipped lost 1.65 to 46.87
        percent, and the rule repeated 1.66 to 262.65 percent. Killed only between two
        batches, what shipped lost nothing, which is how the mistake passes its tests. The
        limits are measured too. A batch that is longer than a run is never done: with
        batches of 200 and runs of at most 120 actions, the rule saved no place in 300
        runs of any of 20 streams. And the write must really be safe to repeat: with a
        list as the sink, 50 streams got 1,713 second copies, until the append of the
        practice variation left every stream in its list once.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: two numbers, the events, <code>alive</code>,{' '}
        <code>as_shipped</code>, <code>by_the_rule</code>, <code>until_done</code>,{' '}
        <code>lost</code>, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A dictionary for what a job leaves behind.</strong>{' '}
          <code>{'{"place": 0, "store": {}, "writes": 0, "fuel": 0}'}</code>: the store is
          a dictionary inside it.
        </li>
        <li>
          <strong>A slice past the end.</strong> <code>events[start:start + SIZE]</code>{' '}
          gives what is there, so a short last batch needs no special case.
        </li>
        <li>
          <strong>A function that says whether it finished.</strong> A job returns{' '}
          <code>False</code> from the middle of its loop when it is killed, and{' '}
          <code>True</code> at the end.
        </li>
        <li>
          <strong>not.</strong> <code>if not alive(state): return False</code>.
        </li>
        <li>
          <strong>A write under a key.</strong> <code>state["store"][key] = text</code>{' '}
          puts an event at its key. A second write of the same key puts the same event in
          the same place, and that is what makes a repeat harmless.
        </li>
        <li>
          <strong>A function handed over as a value.</strong>{' '}
          <code>until_done(as_shipped, EVENTS, [7])</code>: one function runs either job.
        </li>
        <li>
          <strong>A list plus a list.</strong> <code>kills + [-1]</code> is a new list with
          one more run, which is left alone.
        </li>
        <li>
          <strong>break.</strong> The loop over the runs ends when the job is done.
        </li>
        <li>
          <strong>not in.</strong> <code>if key not in state["store"]</code> finds the
          events that are missing.
        </li>
        <li>
          <strong>assert with a message.</strong> Seven facts about the result are checked
          before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace the first run</strong> of both jobs, action by action.</p>
      <table>
        <thead><tr><th>action</th><th>as shipped</th><th>with the rule</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>the place says 4</td><td>e1 is written</td></tr>
          <tr><td>2 to 5</td><td>e1, e2, e3, e4 are written</td><td>e2, e3, e4 are written; the place says 4</td></tr>
          <tr><td>6</td><td>the place says 8</td><td>e5 is written</td></tr>
          <tr><td>7</td><td>e5 is written</td><td>e6 is written</td></tr>
          <tr><td>killed</td><td>the place says 8; e6, e7, e8 are not written</td><td>the place says 4; e5 and e6 are written</td></tr>
          <tr><td>the next run</td><td>starts at 8, after e6, e7, e8</td><td>starts at 4, and writes e5 and e6 again</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> Work first, because the two mistakes are not
        alike: a repeat can be made harmless, and a skip cannot be undone, since nothing
        says that it happened. A key for every event, because written twice must mean the
        same thing in the same place. The job is killed by a count of actions and not by
        chance, so that every moment of a kill can be tried in turn. And what shipped stays
        in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Do the work, then record that it is
        done, and make the work safe to do twice. The limits: every kill costs up to a
        batch of repeated work, and a batch that is longer than the time between two kills
        is never done. Not every write can be made safe to repeat: an append is not, until
        it looks first, and a message that was sent stays sent. And where the place and
        the work can be saved in one write, there is no moment between them, and neither
        order is needed.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <StreamPlaceViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. The top row is the stream: a box for every event, in four
          batches. Under it are the stores of two jobs. A box fills when its event is
          written, and a short line under a row is the place that is saved. As shipped, the
          line runs ahead of the filled boxes: when the job is killed, the place says 8 and
          three boxes of the second batch are empty, and the next run starts after them.
          They stay empty, in red. With the rule the filled boxes run ahead of the line:
          the next run starts at 4 and fills two boxes a second time. A row of small
          squares then tries a kill at every moment, red where events are lost. Last comes
          the list of the practice variation, with its two second copies. Lines at the
          bottom give both results and the practice variation. In motion, each event that
          is written glides down from the stream into its store, the place glides to where
          each save puts it, each kill grows down through its row, and a ring closes on e6,
          e7, and e8, which the place as shipped is past but which were never written, on
          e5 and e6, which the rule wrote past its place, on each moment at which a kill as
          shipped loses nothing, and on each second copy in the list. Step through with the
          buttons. The figure rests for two minutes before it plays again, and the motion
          setting in the site header can slow or stop it. Every result comes from the same
          functions in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Save the place, then write (what shipped)',
      preferWhen: 'An event that is handled twice does more harm than one that is never handled, and losing some is acceptable: a page to a person on call, say.',
      cost: 'Loss without a sign. On the seeded streams 8.00 percent of the events never reached the store, and no run failed.',
    },
    {
      name: 'Write, then save the place, with a write that is safe to repeat (this lesson)',
      preferWhen: 'Every event must arrive, and the store can take the same event twice: a table with a key, a file named by its content.',
      cost: 'Repeated work after every kill, 9.32 percent more writes here, and a batch must fit between two kills.',
    },
    {
      name: 'Save the place and the batch in one write (a transaction)',
      preferWhen: 'The store can change several things at once or none of them, and the place can live in the same store as the data.',
      cost: 'The stream reader and the store are tied together, and every batch is a transaction of the store.',
    },
  ],
};

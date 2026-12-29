import CodeBlock from '../../src/components/CodeBlock.jsx';
import StreamTimingViz from './visuals/StreamTimingViz.jsx';
import solutionSource from './python/src/stream_timing/solution.py?raw';
import starterSource from './python/src/stream_timing/starter.py?raw';
import answerSource from './python/src/stream_timing/practice_answer.py?raw';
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
        Orbit&apos;s dashboard kept one number for each streamed answer: the time from the request
        to the last token. An alert fired when it was above eight seconds. It fired all afternoon
        for long answers that streamed well, and it stayed quiet through an incident in which
        every answer started six seconds late and was short. A user feels two things: how long
        nothing appears, and how fast the text then flows.
      </p>
      <p>
        <strong>The action to practice:</strong> measure the time to the first token, and the
        token rate. The rule fits in three sentences:
      </p>
      <ul>
        <li>The time to the first token runs from the moment the request was sent to its first chunk: it is how long nothing appears.</li>
        <li>The token rate is the tokens after the first chunk, divided by the time from the first chunk to the last: it is how fast the text flows, whatever its length.</li>
        <li>Each has its own limit, a request without any token is a reason of its own, and the total time is reported and not judged.</li>
      </ul>
      <p>
        <strong>Input.</strong> Twelve requests. Each has the millisecond at which it was sent, and
        its chunks: the millisecond at which each arrived, and its number of tokens. All of it is
        inline.
      </p>
      <table>
        <thead><tr><th>requests</th><th>count</th><th>what they are</th></tr></thead>
        <tbody>
          <tr><td>short answers that start at once</td><td>4</td><td>done in 1.3 seconds or less</td></tr>
          <tr><td>long answers that start at once and flow well</td><td>2</td><td>470 and 600 tokens</td></tr>
          <tr><td>a late start</td><td>3</td><td>5.8 to 7.1 seconds before the first token</td></tr>
          <tr><td>a slow flow</td><td>1</td><td>12.5 tokens a second</td></tr>
          <tr><td>a pause in the middle</td><td>1</td><td>5.2 seconds between two chunks</td></tr>
          <tr><td>no token</td><td>1</td><td>the request was sent, and nothing came</td></tr>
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
        Change one behavior. One request of the worked example is quiet with the two measures and
        still felt broken: r07 starts in 0.4 seconds and flows at 24 tokens a second on average,
        but in the middle of it nothing arrives for more than five seconds. An average over the
        whole stream does not show a pause. The team adds a third measure: the longest time
        between two chunks that follow each other. As the practice file is written,{' '}
        <code>longest_gap</code> measures nothing and returns 0. Change it so that it returns the
        longest gap between two neighboring chunks, in milliseconds, and 0 for fewer than two
        chunks. The file below has the requests, the functions of the worked example,{' '}
        <code>longest_gap</code> as shipped, a <code>reasons_with_gap</code> that uses it, and
        four checks at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>range(1, len(chunks))</code> gives the place of every chunk
        but the first, and <code>chunks[place - 1]</code> is the chunk before it.
      </p>
      <p>
        <strong>Expected result.</strong> r07 is stalled, with 5.2 seconds between two of its
        chunks, and there are six alerts where the two measures gave five.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          A loop over the places from the second chunk on. Each gap is the time of a chunk minus
          the time of the one before it, and the longest one is kept. There are three mistakes to
          look for: keeping the last gap in place of the longest; counting the wait before the
          first chunk as a gap, which is the first measure once more; and having no answer for a
          single chunk, which the comparison with the limit cannot take. In the measurement below,
          the two measures leave 82 problems quiet, all of them pauses, and with the gap all 1,905
          are found. The gap is the opposite of an average: one number for the worst moment of a
          stream. Its limit has to fit the way the stream is cut into chunks, because a stream
          that sends large chunks seldom has long gaps by design. Everything outside the marked
          region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/stream_timing/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: twelve requests with their chunks, measure (the milliseconds to the first token, the tokens a second after the first chunk, the milliseconds in total, and the tokens), alert_shipped (what shipped: the total time above its limit), reasons (a slow start, a slow flow, or no token), and a demonstration that prints the measures of every request with the alert of each way. Runs alone.' },
    { path: 'python/src/stream_timing/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the requests, the functions of the worked example, longest_gap as shipped, a reasons_with_gap that uses it, and four checks. Prints NOT OK until longest_gap gives the longest time between two neighboring chunks.' },
    { path: 'python/src/stream_timing/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the four measures of every request against measures found another way from the stream token by token, the rate without the first chunk, what shipped, the reasons at and beyond each limit, the limits of the two measures, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/requests.json', role: 'fixture', language: 'json', source: requestsFixture,
      description: 'The twelve requests and the limits exactly as the lesson files define them; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the four measures
        of r01; that a request without a chunk has nothing to measure, and the reason no token;
        that one chunk has a first token and no flow; and the alerts of each way: r02, r04, r06,
        r07, and r10 as shipped, and r03, r04, r08, r10, and r12 with the two measures. Run your
        copy and compare its output with the expected output above; they must match line for
        line.
      </p>
      <p>
        <strong>The failure case</strong> is an answer that starts late and is short. r03 waits
        6.2 seconds for its first token and is done after 7.0, under the limit of 8. The other way
        round, r02 starts after half a second, streams 600 tokens at 50 a second, and is done
        after 12.3 seconds: an alert for an answer that nobody waited for.
      </p>
      <p>
        <strong>What shipped, on the same requests.</strong> Five alerts: two long answers that
        were fine, one slow flow, one late start that was also long, and r07. Three requests with
        a reason stayed quiet: two late starts, and the request without a token. Both ways
        alert on two requests.
      </p>
      <p>
        <strong>How it was checked.</strong> Every measure is compared with one found another
        way, from the stream spread out token by token. Then 20,000 seeded requests, 1,905 of
        them built with a problem: a late start in 774, a slow flow in 570, a pause in 390, and no
        token in 218. The total time raises 2,265 alerts, and 1,352 of them, 59.7 percent, are
        healthy answers: 888 of the 907 healthy answers of more than 400 tokens raise it. And 992
        of the 1,905 problems, 52.1 percent, are quiet, among them every request without a token.
        The two measures raise 1,823 alerts, none on a healthy answer, and leave 82 problems
        quiet, all of them pauses in a stream whose average rate holds. With the longest gap as
        well, all 1,905 are found. The simulated healthy answers sit far from both limits. Real
        traffic has a gray zone, and the limits have to be set from its own numbers.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: three limits, twelve requests, the measures, what shipped,
        the reasons, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list inside a list of triples.</strong> Each request is an id, a time, and a
          list of chunks, and <code>for name, sent, chunks in REQUESTS</code> takes the three
          apart.
        </li>
        <li>
          <strong>An empty list counts as false.</strong> <code>if not chunks</code> is the case
          of a request without a token.
        </li>
        <li>
          <strong>The ends of a list.</strong> <code>chunks[0]</code> is the first chunk and{' '}
          <code>chunks[-1]</code> the last. A second place reaches into the pair:{' '}
          <code>chunks[0][0]</code> is the time of the first chunk.
        </li>
        <li>
          <strong>A sum in a loop.</strong> <code>tokens += count</code> adds up the tokens of all
          chunks.
        </li>
        <li>
          <strong>None for what cannot be measured.</strong> <code>rate = None</code> stays when
          the first chunk is also the last.
        </li>
        <li>
          <strong>Whole milliseconds.</strong> The times are whole numbers, so their differences
          are exact, and the one division comes last.
        </li>
        <li>
          <strong>Four results from one function.</strong> A <code>return</code> with four values,
          and four names that take them.
        </li>
        <li>
          <strong>is not None and.</strong>{' '}
          <code>{'total is not None and total > LIMIT_TOTAL'}</code> compares only when there is a
          number to compare.
        </li>
        <li>
          <strong>An early return.</strong> <code>{'if first is None: return ["no token"]'}</code>{' '}
          answers the special case first.
        </li>
        <li>
          <strong>A format.</strong> <code>{'f"{milliseconds / 1000:.1f} s"'}</code> writes
          milliseconds as seconds with one decimal.
        </li>
      </ol>
      <p><strong>Trace three requests</strong> through both ways.</p>
      <table>
        <thead><tr><th>request</th><th>tokens</th><th>first token</th><th>tokens a second</th><th>total</th><th>as shipped</th><th>with the two measures</th></tr></thead>
        <tbody>
          <tr><td>r02</td><td>600</td><td>0.5 s</td><td>50.0</td><td>12.3 s</td><td>alert</td><td>quiet</td></tr>
          <tr><td>r03</td><td>48</td><td>6.2 s</td><td>50.0</td><td>7.0 s</td><td>quiet</td><td>slow start</td></tr>
          <tr><td>r04</td><td>200</td><td>0.5 s</td><td>12.5</td><td>16.1 s</td><td>alert</td><td>slow flow</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The total time is the sum of two things that go
        wrong for different reasons: the wait is the queue and the first step of the model, and
        the flow is the speed of generation. One number cannot say which. The rate leaves the
        first chunk out, because its tokens arrived before the clock of the flow started, and
        counting them would make every stream look faster, short ones most. The times are whole
        milliseconds, so no limit hangs on the last digit of a floating point number.{' '}
        <code>None</code>, and not zero, stands for what cannot be measured: a rate of zero would
        be an alarm, and one chunk has no rate at all. No token is a reason of its own, because a
        request that never answered has no first token to be late. And{' '}
        <code>alert_shipped</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Measure what a user feels, each thing
        against its own limit, and report the sum without judging it. The limits: an average rate
        hides a pause, which is the practice variation. A rate over a very short stream says
        little. Both times have to come from one clock, as near to the user as possible: measured
        at the server, the time to the first token leaves the network out. The two limits are
        choices, to be set from the traffic and for each model. The chunks are trusted to be in
        the order of time. And where a stream reports text and not tokens, a count of characters
        has to stand in for the tokens.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <StreamTimingViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own twelve requests at a reading pace: about
          thirty-one seconds in all. Each request is a row on an axis of seconds since it was
          sent. A thin line shows the wait for the first token, and a bar shows the stream, with a
          tick for each chunk. Then the total time is written at the end of each bar. A red line
          is drawn at eight seconds, the limit as shipped, and five bars end beyond it. A green
          line is drawn at two seconds, the limit for the first token, and the three waits that
          cross it turn red. The bar of the one slow stream turns red. Beside each row stand the
          alert as shipped and the reason found with the two measures. Lines at the bottom sum up
          each way, and the last step marks the pause that the practice variation finds. In motion,
          each stream plays out on its own clock as its row comes in, ten times as fast as it ran.
          Step through with the buttons. The figure rests for two minutes before it plays again, and
          the motion setting in the site header can slow or stop it. Every result comes from the
          same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'One total time for each answer (what shipped)',
      preferWhen: 'Answers are of one length, or arrive in one piece, so that the total is all a user sees.',
      cost: 'With streamed answers it measures length: 59.7 percent of its alerts in the simulation were healthy answers, and 52.1 percent of the problems were quiet.',
    },
    {
      name: 'Time to first token and token rate, each with its limit (this lesson)',
      preferWhen: 'Answers are streamed, and their lengths differ.',
      cost: 'Two limits to set and to keep, one clock for both times, and an average rate that hides a pause: 82 of 1,905 problems in the simulation.',
    },
    {
      name: 'Percentiles of each measure over a window of time',
      preferWhen: 'The question is whether the service is healthy and not whether one answer was slow, as for an alert that wakes somebody up.',
      cost: 'It answers later, it needs enough requests in the window to mean anything, and it does not see the one request that is stuck.',
    },
  ],
};

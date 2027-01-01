import CodeBlock from '../../src/components/CodeBlock.jsx';
import SingleFlightViz from './visuals/SingleFlightViz.jsx';
import solutionSource from './python/src/single_flight/solution.py?raw';
import starterSource from './python/src/single_flight/starter.py?raw';
import answerSource from './python/src/single_flight/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit keeps the answer to a prompt in a cache, so that the same question is not sent to the
        model twice. Then a status page linked to one question, and many users asked it within the
        same seconds. The cache was empty, a model call takes three seconds, and every request that
        came before the first call had finished started a call of its own. The cache was filled
        after the first call, too late for the others.
      </p>
      <p>
        <strong>The action to practice:</strong> let identical requests that are in flight together
        share one model call. The rule fits in three sentences:
      </p>
      <ul>
        <li>The first request for a prompt starts a call, and the time at which it will be done is written down.</li>
        <li>A request that arrives while that call is in flight waits for it, and starts none.</li>
        <li>A request that arrives after the call is done is answered from the cache.</li>
      </ul>
      <p>
        <strong>Input.</strong> Twelve requests, each a time of arrival in seconds and a prompt, in
        the order they arrive, and the three seconds that a model call takes. All of it is inline.
      </p>
      <table>
        <thead><tr><th>prompt</th><th>requests</th><th>arrive at</th></tr></thead>
        <tbody>
          <tr><td>refund policy</td><td>8</td><td>0.0, 0.2, 0.5, 1.1, 1.4, 2.6, 3.4, 5.0</td></tr>
          <tr><td>opening hours</td><td>4</td><td>0.9, 2.0, 3.6, 4.2</td></tr>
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
        Change one behavior. An answer does not stay true for ever: the refund policy changes, and
        the cache still gives the old one. The team lets an answer in the cache be used for sixty
        seconds from the moment its call is done. As the practice file is written,{' '}
        <code>fresh</code> says that every answer in the cache is fresh, whatever its age. Change it
        so that an answer is fresh for <code>TTL</code> seconds, and no longer. The file below has
        the twelve requests, six later ones, <code>fresh</code> as shipped, a <code>serve</code>{' '}
        that asks it before it uses the cache, and four checks at the bottom; as shipped it prints{' '}
        <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> The age of an answer is the time of the request minus the time at
        which the call was done. An answer whose age is exactly <code>TTL</code> may still be used.
      </p>
      <p>
        <strong>Expected result.</strong> The eighteen requests need 5 model calls, where an answer
        that never grows old needs 2.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One comparison. The age of the answer is <code>arrival - done</code>, and the answer is
          fresh while that is not more than the time to live. <code>serve</code> looks first whether
          a call for the prompt is in flight, and then whether the answer in the cache is fresh; when
          neither is so, it starts a call, and the new time takes the place of the old one. An
          answer that has grown old is the empty cache again, so the rule of the lesson matters each
          time: the two requests for the refund policy at 64.3 and 64.8 seconds share one call. There
          are three mistakes to look for: a comparison that makes every answer stale; <code>&lt;</code>{' '}
          where <code>&lt;=</code> is meant, so that an answer dies one moment early; and using the
          constant in place of the value that is handed in. Everything outside the marked region is
          the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/single_flight/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: twelve requests with their times of arrival, serve_shipped (what shipped: a model call for every request that misses the cache), serve (one call for a prompt, and the requests that arrive during it wait), waited (the seconds from arrival to answer, added up), and a demonstration that prints what happens to every request both ways, the model calls, and the waiting. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/single_flight/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the twelve requests and six later ones, a time to live, fresh as shipped, a serve that asks it before it uses the cache, and four checks. Prints NOT OK until an answer is fresh for its time to live and no longer.' },
    { path: 'python/src/single_flight/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks what happens to every request both ways and when it is answered, the same found another way by walking through one prompt at a time, the waiting, the limits of the rule, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/requests.json', role: 'fixture', language: 'json',
      description: 'The time of a call and the twelve requests exactly as solution.py defines them, with the time to live and the six later requests of the practice variation; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: what shipped makes 9
        model calls and the rule 2; the rule makes one call for each prompt; and the requests wait
        less in all with the rule than as shipped. Run your copy and compare its output with the
        expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a request that arrives while the answer it needs is
        being made. The request at 2.6 seconds asks for the refund policy. A call for exactly that
        has been running since 0.0 and will be done at 3.0. As shipped, the request starts a call of
        its own and is answered at 5.6. With the rule it waits 0.4 seconds.
      </p>
      <p>
        <strong>What shipped, on the same requests.</strong> Nine model calls for two answers, 27
        seconds of model time where 6 are enough. Only the three requests that came after a call
        was done were answered from the cache. With the rule: two calls, seven requests that wait,
        and the same three from the cache; the requests wait 17.4 seconds in all, and not 27.0.
      </p>
      <p>
        <strong>How it was checked.</strong> Both ways are compared with the same found another way,
        one prompt at a time, for the twelve requests and for 5,000 seeded lists. Then three
        measurements. A burst of 200 requests for one new prompt within four seconds: 154 model
        calls as shipped, and 1 with the rule, with an average wait of 1.08 seconds where it was
        2.31. A steady stream of 20,000 requests for 1,768 prompts, with answers that never grow
        old: 1,835 calls as shipped and 1,768 with the rule, so the rule saves little where nothing
        bursts. And the same stream with answers that live for a minute, where every end of life
        is a small burst: 7,127 calls without sharing and 6,435 with it, and for the prompt that is
        asked most often 131 calls where 16 are enough.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the time of a call, twelve requests, what shipped, the rule,
        the waiting, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A dictionary as memory.</strong> <code>ready</code> holds, for each prompt, a
          time. <code>prompt not in ready</code> asks whether the prompt has been seen.
        </li>
        <li>
          <strong>if, elif, else.</strong> Three cases, and exactly one of them runs: a new prompt,
          an answer that is ready, or a call that is still in flight.
        </li>
        <li>
          <strong>A value read back at once.</strong> <code>ready[prompt] = arrival + duration</code>{' '}
          stores the time, and the next line reads it from the dictionary.
        </li>
        <li>
          <strong>A list of pairs as the result.</strong>{' '}
          <code>answers.append((&quot;wait&quot;, ready[prompt]))</code> adds what happened and
          when. The inner brackets make the pair.
        </li>
        <li>
          <strong>Two values returned.</strong> <code>return calls, answers</code>, and one line
          with two names takes them.
        </li>
        <li>
          <strong>zip.</strong> <code>zip(requests, answers)</code> walks two lists together, and
          the <code>for</code> takes each pair of pairs apart.
        </li>
        <li>
          <strong>A sum that starts as a decimal number.</strong> <code>total = 0.0</code>, and{' '}
          <code>total += answered - arrival</code> for each request.
        </li>
        <li>
          <strong>Text put together.</strong>{' '}
          <code>{"how_shipped + ', answered ' + str(round(at_shipped, 1))"}</code> builds one text,
          so that it can be given a width as a whole.
        </li>
        <li>
          <strong>round.</strong> <code>round(at, 1)</code> keeps one decimal, which hides the last
          digits that adding decimal numbers can leave.
        </li>
        <li>
          <strong>A list without repeats.</strong> The loop with <code>if prompt not in prompts</code>{' '}
          collects each prompt once, in the order first seen.
        </li>
      </ol>
      <p><strong>Trace three requests</strong> for the refund policy through both ways.</p>
      <table>
        <thead><tr><th>arrives</th><th>as shipped</th><th>answered</th><th>with the rule</th><th>answered</th></tr></thead>
        <tbody>
          <tr><td>0.0</td><td>a call</td><td>3.0</td><td>a call, done at 3.0</td><td>3.0</td></tr>
          <tr><td>2.6</td><td>the cache is empty: a call of its own</td><td>5.6</td><td>the call is in flight: it waits</td><td>3.0</td></tr>
          <tr><td>3.4</td><td>the cache</td><td>3.4</td><td>the cache</td><td>3.4</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> One dictionary serves both needs: before the call is
        done, its time says how long to wait, and afterwards it says that the answer is there. The
        request that waits is answered at the time the call is done, and not three seconds after
        its own arrival, which is why the rule saves waiting as well as calls. The prompt is the
        key as it stands, so two prompts that differ in one letter are two calls. And{' '}
        <code>serve_shipped</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Before starting work, look whether the same
        work is already under way, and wait for it. The limits: everybody who waits shares the fate
        of the one call. If it is slow, all of them are slow, and if it fails, all of them have to
        be told, and one of them has to start again. The key decides what counts as the same
        request, so anything that changes the answer, such as the model or the instruction, belongs
        in it. The file is a walk through a list of times; in a server the same rule is kept by a
        table of calls in flight that requests wait on. And where requests for one prompt come
        seconds apart, the cache does the work and this rule adds little.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <SingleFlightViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own twelve requests at a reading pace: about
          thirty-one seconds in all. The requests stand on one clock of seven seconds, in two
          panels, each with a mark at the moment it arrives. In the upper panel, as shipped, a red
          bar of three seconds is drawn for every request that starts a model call: nine bars, most
          of them on top of each other in time. In the lower panel, with the rule, a green bar is
          drawn for the first request for each prompt only. Then the other requests are drawn: a
          thin line from the arrival to the end of the call that the request waits for, or a small
          square for an answer from the cache. Counts beside each panel give the model calls and the
          waiting, and the last step gives the result of the practice variation. In motion, the
          requests rise into their rows with the marks of their arrival, the bars and the thin lines
          grow, and the small squares, the counts and the practice line rise in; red rings close
          around the first call for the refund policy and the five calls that start before it is
          done, a red ring closes on the count as shipped and white rings around the three answers
          from the cache as shipped, green rings close around the two calls with the rule, a white
          ring closes around the wait that is answered the most sooner than its call as shipped and
          then a red ring around that call, and with the totals a red ring closes on the count as
          shipped and a green ring on the count with the rule. Step through with the buttons. The
          figure rests for two minutes before it plays again, and the motion
          setting in the site header can slow or stop it. Every result comes from the same functions
          run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'A cache alone (what shipped)',
      preferWhen: 'Requests for one prompt come far apart, longer than a call takes, so that the answer is in the cache before it is asked for again.',
      cost: 'Every request that arrives before the first answer is done makes a call of its own: 9 calls for 2 answers here, and 154 for 1 in the burst of 200 requests.',
    },
    {
      name: 'One call for requests in flight (this lesson)',
      preferWhen: 'Many users can ask the same thing at the same moment: a link, a start of the day, or an answer in the cache that has just grown old.',
      cost: 'Everybody who waits depends on one call, so its failure has to be passed on to all of them; and it saves little in a steady stream, 67 calls of 1,835 in the measurement.',
    },
    {
      name: 'Make the answer before it is asked for',
      preferWhen: 'The prompts that will be asked are known, such as the questions that a page links to, and the cost of answering them ahead is small.',
      cost: 'Only known prompts are covered, and answers that nobody asks for are paid for; a new question in a burst still needs the rule.',
    },
  ],
};

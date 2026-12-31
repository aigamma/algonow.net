import CodeBlock from '../../src/components/CodeBlock.jsx';
import RequestQueueViz from './visuals/RequestQueueViz.jsx';
import solutionSource from './python/src/request_queue/solution.py?raw';
import starterSource from './python/src/request_queue/starter.py?raw';
import answerSource from './python/src/request_queue/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s model gateway serves chat before embedding jobs, and those before batch jobs. Its queue
        was a heap of pairs: the priority of a request, and its id. When two requests have the same
        priority, a heap compares the next thing in the pair, and that was the id. So inside a kind,
        requests were served in the order of their ids, which is no order at all. A batch job could sit in
        the queue while ninety newer ones went past it.
      </p>
      <p>
        <strong>The action to practice:</strong> build the key of a priority queue so that a tie is decided
        by arrival. The rule fits in three sentences:
      </p>
      <ul>
        <li>The key starts with the priority: a lower number is served first.</li>
        <li>Next comes the number of the arrival, so that inside a priority, first come is first served.</li>
        <li>The id comes last, and is never what decides.</li>
      </ul>
      <p>
        <strong>Input.</strong> Eight requests in the order in which they arrived, inline. Chat has the
        priority 0, embed 1, and batch 2.
      </p>
      <table>
        <thead><tr><th>arrival</th><th>0</th><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th><th>6</th><th>7</th></tr></thead>
        <tbody>
          <tr><td>id</td><td>k7f</td><td>m2c</td><td>d9x</td><td>b4q</td><td>t1a</td><td>w8n</td><td>p3r</td><td>e5w</td></tr>
          <tr><td>kind</td><td>batch</td><td>chat</td><td>batch</td><td>chat</td><td>embed</td><td>chat</td><td>batch</td><td>embed</td></tr>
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
        Change one behavior. Some requests come from accounts on the paid plan. Inside a kind they go
        first; a paid batch job still waits for every chat request. Write <code>key_with_plan</code>: like{' '}
        <code>key</code>, with one more thing in it, so that inside a priority the paid requests come
        before the others, and each of the two groups is served in order of arrival. The file below has the
        requests, <code>key</code>, and <code>served</code> of the worked solution, a{' '}
        <code>key_with_plan</code> that does not look at the plan, and three checks at the bottom; as
        shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> A key is compared from the left. Put a 0 for a paid request and a 1 for any
        other one right after the priority, and before the arrival.{' '}
        <code>request[&quot;id&quot;] in paid</code> says whether a request is paid.
      </p>
      <p>
        <strong>Expected result.</strong> Chat is served w8n, m2c, b4q, and batch is served p3r, k7f, d9x.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The key has one more number in it, in second place. Tuples are compared from the left, so the
          priority still decides first: a paid batch job never passes a chat request. Inside a priority
          the plan decides, 0 before 1, and inside a plan the arrival does. The place of a thing in the
          tuple is the whole rule. With the plan in front of the priority, a paid batch job would be
          served before chat. With the plan after the arrival, nothing would change at all, because no
          two arrivals are equal, so the comparison never gets that far. Everything outside the marked
          region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/request_queue/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: eight requests in order of arrival, key_shipped (what shipped: the priority and then the id), key (the priority, the number of the arrival, and the id), served (the order in which a heap hands the requests out under either key), and a demonstration that prints both orders, the same for every kind, how many requests are out of their turn, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/request_queue/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s requests, key, and served, a key_with_plan that does not look at the plan, and three checks for it. Prints NOT OK until the paid requests of a kind are served first.' },
    { path: 'python/src/request_queue/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks how tuples are compared, the two keys of a request, both orders of service against an order made with a line for every kind and no heap, that the two orders differ only inside a kind, what a heap is, why a request itself cannot stand in a pair, and the practice variation with seven wrong versions of it and under several orders of its set, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/requests.json', role: 'fixture', language: 'json',
      description: 'The priorities and the requests exactly as the lesson files define them, with the paid requests of the practice variation; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further bursts of requests that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further burst; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: with the rule, every kind
        is served in the order in which it arrived; as shipped, chat is served in the order of its ids; and
        chat is served before everything else. Run your copy and compare its output with the expected
        output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a tie: two requests of one priority. The rule decides it by
        the number of the arrival, which no two requests share, so the comparison never reaches the id. Had
        the pair held the request itself in place of its id, Python would have had to compare two
        dictionaries, and would have raised a <code>TypeError</code> at the first tie.
      </p>
      <p>
        <strong>What shipped, on the same requests.</strong> Six of eight requests are served out of their
        turn inside their kind. Chat came m2c, b4q, w8n, and is served b4q, m2c, w8n. The kinds themselves
        come out in the right order, which is why the queue looked correct.
      </p>
      <p>
        <strong>How it was checked.</strong> Both orders equal an order made another way, with a line of
        its own for every kind and no heap, for two thousand seeded random sets of requests. Then a
        simulated gateway with one worker: 35,562 requests arrive in bursts over 40,000 ticks, and at most one is
        served in each tick. As shipped, 16,163 of them are served out of their turn. The mean wait of
        every kind is the same either way: 10.97 ticks for batch. The longest waits are not. As shipped a
        batch job waits up to 312 ticks, and 154 of them wait more than 100; with the rule the longest wait
        is 75. The job that waited 312 ticks saw 90 newer batch jobs served before it.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the priorities, eight requests, the key that shipped, the key with the
        rule, a function that serves, a small helper, and a demonstration. Here is its Python, construct by
        construct.
      </p>
      <ol>
        <li>
          <strong>heapq.</strong> A module of the standard library. It keeps a plain list in such an order
          that the smallest entry is always first, at index 0.
        </li>
        <li>
          <strong>heappush and heappop.</strong> <code>heapq.heappush(heap, entry)</code> puts an entry
          in, and <code>heapq.heappop(heap)</code> takes the smallest one out.
        </li>
        <li>
          <strong>A tuple as a key.</strong> What goes into the heap is a tuple, and the heap compares
          whole tuples.
        </li>
        <li>
          <strong>Tuples compare from the left.</strong> The first things decide. Only when they are
          equal does Python look at the second, and so on. Every thing in the tuple is part of the order,
          also the ones that were meant as a label.
        </li>
        <li>
          <strong>enumerate.</strong> <code>for arrival, request in enumerate(requests)</code> hands out
          the number of the arrival with every request, from 0.
        </li>
        <li>
          <strong>A function as an argument.</strong> <code>served(REQUESTS, key)</code> passes the
          function itself, without parentheses, and <code>make_key(request, arrival)</code> calls
          whichever one came in.
        </li>
        <li>
          <strong>The same parameters.</strong> <code>key_shipped</code> takes the arrival and does not
          use it, so that <code>served</code> can call either function the same way.
        </li>
        <li>
          <strong>while heap.</strong> A list that is not empty counts as true, so the loop runs until
          the heap is empty.
        </li>
        <li>
          <strong>A negative index.</strong> <code>entry[-1]</code> is the last thing in a tuple, however
          long it is. The id is always there.
        </li>
        <li>
          <strong>A dictionary for a rule.</strong> <code>PRIORITY[request[&quot;kind&quot;]]</code> turns a
          kind into its number, and a new kind is one more entry.
        </li>
      </ol>
      <p><strong>Trace the three chat requests</strong> under both keys.</p>
      <table>
        <thead><tr><th>request</th><th>arrival</th><th>key as shipped</th><th>key with the rule</th></tr></thead>
        <tbody>
          <tr><td>m2c</td><td>1</td><td>(0, m2c)</td><td>(0, 1, m2c)</td></tr>
          <tr><td>b4q</td><td>3</td><td>(0, b4q)</td><td>(0, 3, b4q)</td></tr>
          <tr><td>w8n</td><td>5</td><td>(0, w8n)</td><td>(0, 5, w8n)</td></tr>
          <tr><td>smallest first</td><td></td><td>b4q, m2c, w8n</td><td>m2c, b4q, w8n</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The tie is decided by a number of the arrival, not by a time,
        because two requests can arrive in the same instant, and a count never repeats. The id stays in
        the key, last, so that the heap can hand it back; since the arrivals differ, it is never compared.
        One function serves under both keys, so that the whole difference between the two queues is one
        tuple. And <code>key_shipped</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Whatever stands in a tuple that is sorted, or put on
        a heap, is the order: all of it. The limits: the count has to live as long as the queue, and must
        not start again while old entries wait. Strict priorities can starve the last kind when the first
        one fills the worker, which calls for a key that ages. The heap module has no direct operation for removing
        an arbitrary request: a cancelled request is marked and skipped when it comes up. And the mean wait is the same
        with and without the rule, so a dashboard of averages shows neither the mistake nor the repair:
        look at the longest waits.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <RequestQueueViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own requests at a reading pace: about thirty-four
          seconds in all. The top row has the eight requests as they arrived, each joining the line from
          the right with a band in the color of its kind. Under each request its two keys appear: in amber
          the key that shipped, and later in green the key with the rule, which drops out of the amber
          one. The second row is the order in which the heap hands the requests out as shipped: each
          request travels down from where it arrived to its turn, so the ones out of order cross, and a
          red outline grows around every request that is not in its turn inside its kind. The third row is
          the order with the rule, filled the same way, and between the two orders a line in the color of
          each kind is drawn across its places, the same either way. Lines at the bottom count the requests
          out of their turn and name the order of every kind, and the last step gives the order of the
          practice variation. Step through with the buttons. The figure rests for two minutes before it
          plays again, and the motion setting in the site header can slow or stop it. Every result comes
          from the same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'A key of the priority and the id (what shipped)',
      preferWhen: 'Never on purpose. It does no harm only when the ids rise with the arrivals, as numbers from one counter do.',
      cost: 'Inside a kind the ids decide: 16,163 of 35,562 requests out of their turn in the simulated gateway, and a longest wait of 312 ticks against 75, at the same mean.',
    },
    {
      name: 'A key of the priority, the number of the arrival, and the id (this lesson)',
      preferWhen: 'Requests of one priority should be served first come, first served, which is what anyone expects of a queue.',
      cost: 'A count has to live beside the queue and never repeat, and strict priorities still let the first kind starve the last one.',
    },
    {
      name: 'A line of its own for every kind, and no heap',
      preferWhen: 'The kinds are few and fixed: three plain lines, emptied in order of priority, serve exactly as the heap with the rule does.',
      cost: 'Every new rule is another line, or a line inside a line. Paid requests first inside a kind takes one more number in a key, and twice as many lines.',
    },
  ],
};

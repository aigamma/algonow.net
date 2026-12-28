import CodeBlock from '../../src/components/CodeBlock.jsx';
import DueTimeViz from './visuals/DueTimeViz.jsx';
import solutionSource from './python/src/due_time/solution.py?raw';
import starterSource from './python/src/due_time/starter.py?raw';
import answerSource from './python/src/due_time/practice_answer.py?raw';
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
        Orbit&apos;s model gateway has one model slot. It serves chat before
        embedding jobs, and those before batch jobs. When chat comes as fast
        as the slot can serve it, a batch job waits for as long as chat keeps
        coming: the kind alone decides, and how long a request has waited
        counts for nothing. In the measurement below, a batch job waited 429
        seconds in a busy ten minutes, while chat requests that came minutes
        after it went first.
      </p>
      <p>
        <strong>The action to practice:</strong> serve by due time. The rule
        fits in three sentences:
      </p>
      <ul>
        <li>Every kind has a patience in seconds: for that long, requests that come later may go first.</li>
        <li>A request is due at the second it comes plus the patience of its kind.</li>
        <li>The slot serves the request that is due first, and between equal due times the one that came first.</li>
      </ul>
      <p>
        <strong>Input.</strong> Ten requests to one slot, in the order in
        which they come: eight chat requests of two seconds that come every
        two seconds, an embedding job, and a batch job. All of it is inline.
      </p>
      <table>
        <thead><tr><th>kind</th><th>as shipped</th><th>patience with the rule</th></tr></thead>
        <tbody>
          <tr><td>chat</td><td>goes first</td><td>0 s</td></tr>
          <tr><td>embed</td><td>goes second</td><td>4 s</td></tr>
          <tr><td>batch</td><td>goes last</td><td>8 s</td></tr>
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
        Change one behavior. A request can now say how patient it is: some
        carry a patience of their own, in seconds. As shipped,{' '}
        <code>due</code> looks at the kind alone, so a batch job that
        somebody waits for is as patient as any batch job. Change{' '}
        <code>due</code> so that a patience on the request counts in place
        of the patience of its kind. A request without one keeps the
        patience of its kind. The file below has the ten requests, two of
        them with a patience of their own, and five checks at the bottom;
        as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> the batch job b1 waits 3 s and the chat request c4 14 s
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          <code>get</code> gives the patience of the request when it has
          one, also when that is 0, and the patience of its kind when it
          has none. Writing <code>request.get(&quot;patience&quot;) or ...</code>{' '}
          would take a patience of 0 for none, since 0 counts as false.
          Python works out the second value before <code>get</code> looks,
          so a kind without a patience is an error also for a request that
          carries its own. In the measurement every fifth batch job of the
          hour, 20 in all, says that its patience is 10 s. As the starter
          ships, the longest of them waits 228.8 s, and with the answer
          11.2 s. The others pay a little: 18 chat requests wait more than
          ten seconds where 9 did. Everything outside the marked region is
          the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/due_time/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own ten requests. Runs alone.' },
    { path: 'python/src/due_time/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until due looks at a patience on the request.' },
    { path: 'python/src/due_time/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the ten requests of the lesson, by hand, and on small lists of requests made for one purpose each, holds served against a second calculation, and checks the practice variation with seven wrong versions of it. The same functions on a seeded hour of 2,570 requests are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/requests.json', role: 'fixture', language: 'json', source: requestsFixture,
      description: 'The requests and the two tables as the file defines them, the eight requests that come later, and the requests of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        the batch job waits no longer when eight more chat requests come,
        and longer as shipped; that the list of the lesson still has ten
        requests after its copy grew; that a chat request that comes inside the
        patience of a batch job goes before it; that one that comes at the
        end of that patience stands behind it, since the job came first;
        that as shipped the chat request goes first either way; and that an
        idle slot waits for the next request. Run your copy and compare its
        output with the expected output above; they must match line for
        line.
      </p>
      <p>
        <strong>The failure case</strong> is a queue that looks fair. Chat
        goes first because a person waits for it, and on a calm day every
        kind is served at once. Nothing fails on a busy day either: every
        request is served in the end. But a kind that only ever goes last
        has no limit on its wait. As long as chat comes as fast as the slot
        can serve it, a batch job stands still, and a request that came
        minutes after it goes first.
      </p>
      <p>
        <strong>What shipped, on the same requests.</strong> As shipped the
        batch job waits 17 s and the embedding job 13 s, and no chat request
        waits. With the rule they wait 11 s and 5 s, and four chat requests
        now wait, 6 s at most. With eight more chat requests the batch job
        waits 33 s as shipped, and still 11 s with the rule.
      </p>
      <p>
        <strong>How it was checked.</strong> The measurement serves a seeded
        hour of 2,570 requests to one slot, made up: 1,964 chat requests of
        about a second, 505 embedding jobs, and 101 batch jobs of about four
        seconds. The slot has work for 80 in 100 seconds of the hour, and
        for ten minutes chat comes 1.6 times as fast, which is more work
        than the slot can do. As shipped, 95 in 100 chat requests waited
        under 5.8 s, and a batch job waited 429.3 s. With a patience of
        120 s for embedding jobs and 240 s for batch jobs, the longest wait
        of a batch job was 230.8 s. Chat stayed as it was: 5.7 s, and 9 chat
        requests waited over ten seconds where 7 had. The embedding jobs
        paid: their longest wait was 129.9 s where it had been 112.9 s. For
        the batch job that waited longest, the hour was served again
        without the 1,449 requests that come after its due time. With the
        rule it waited 154.2 s both times; as shipped it waited 254.2 s
        without them and 429.3 s with them.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: two tables, the requests,{' '}
        <code>level</code>, <code>due</code>, <code>served</code>,{' '}
        <code>longest</code>, and a demonstration. Here is its Python,
        construct by construct.
      </p>
      <ol>
        <li>
          <strong><code>heapq.heappush(waiting, (key(...), place, requests[place]))</code>.</strong>{' '}
          A heap is a list that hands out its smallest item first. An item
          here is a tuple of three, and tuples are compared from the left:
          the key, and between equal keys the place in which the request
          came. The request stands last and is never compared, since no two
          places are equal.
        </li>
        <li>
          <strong><code>heapq.heappop(waiting)[-1]</code></strong> takes the
          smallest tuple off the heap, and <code>[-1]</code> is its last
          item.
        </li>
        <li>
          <strong><code>served(REQUESTS, level)</code> and <code>served(REQUESTS, due)</code></strong>{' '}
          hand a function over as a value, with no brackets after its name.
          Inside, <code>key(requests[place])</code> calls whichever came in.
          The key is the whole policy: nothing else in{' '}
          <code>served</code> changes.
        </li>
        <li>
          <strong><code>for before, after in zip(requests, requests[1:])</code></strong>{' '}
          walks the neighbors of a list: <code>zip</code> pairs each item
          with the one after it.
        </li>
        <li>
          <strong><code>while place &lt; len(requests) or waiting</code></strong>{' '}
          goes on while a request has yet to come or one waits. A list
          counts as true when it has an item.
        </li>
        <li>
          <strong><code>clock = max(clock, requests[place][&quot;at&quot;])</code>.</strong>{' '}
          An idle slot waits for the next request: the clock jumps to the
          second it comes.
        </li>
        <li>
          <strong><code>starts[request[&quot;id&quot;]] = clock</code>.</strong>{' '}
          A dictionary keeps the order in which its keys went in. So{' '}
          <code>starts</code> holds the order of service as well, and{' '}
          <code>&quot; &quot;.join(old)</code> prints it.
        </li>
        <li>
          <strong><code>more = list(REQUESTS)</code></strong> makes a copy,
          so that <code>append</code> does not change the list of the
          lesson.
        </li>
        <li>
          <strong><code>{'{old[name] - at:>7}'}</code></strong> in an
          f-string writes a value at the right of seven places, and{' '}
          <code>{'{name:<9}'}</code> at the left of nine.
        </li>
        <li>
          <strong><code>assert late_new == longest(...) &lt; late_old</code></strong>{' '}
          is a chained comparison: equal to the first, and less than the
          second.
        </li>
      </ol>
      <p><strong>Trace the slot at second 12</strong> with the rule. Three requests wait.</p>
      <table>
        <thead><tr><th>request</th><th>comes</th><th>patience</th><th>due</th><th>as shipped</th></tr></thead>
        <tbody>
          <tr><td>b1</td><td>1</td><td>8</td><td>9, the first: it gets the slot</td><td>level 2: waits until second 18</td></tr>
          <tr><td>c6</td><td>10</td><td>0</td><td>10</td><td>level 0: had the slot at second 10</td></tr>
          <tr><td>c7</td><td>12</td><td>0</td><td>12</td><td>level 0: gets the slot</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The due time is worked out
        once, when the request comes, and never changes. Two waiting
        requests grow older at one pace, so their order stays as it is, and
        a heap can hold it. A level that sinks while a request waits would
        have to be worked out again for every waiting request at every
        turn. In the measurement that took 14,411 keys where the due time
        takes 2,570, and the order of service was the same for every
        request. The place of arrival stands second in the tuple, so that
        equal due times go to whoever came first, and so that the heap
        never compares two dictionaries, which would stop the file.
        Requests out of order and two requests with one id stop the file
        with a message, since both would give a wrong answer silently.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Serving by a due time
        is known as earliest deadline first, and letting a request gain on
        others while it waits as aging. The patience is a dial: with none
        the requests are served as they come, and with a patience longer
        than the hour the order is the shipped one. The limits: the rule
        moves waiting and removes none. With half the patience a batch job
        waited 139.5 s at most, and 211 chat requests waited over ten
        seconds. When the burst asked for 126 in 100 seconds of the slot,
        chat waited with the rest: 95 in 100 chat requests waited under
        85.0 s, where it was 14.5 s as shipped. The mean wait of all
        requests grows, here from 4.6 s to 5.4 s, since a long job in front
        holds up many short ones. A request that has the slot keeps it. And
        the measurement has one slot and traffic that is made up.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <DueTimeViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. Each request has a lane along an axis of
          seconds, with a mark where it comes. In red, as shipped, a thin
          line runs while a request waits and a bar while it has the slot:
          the batch job starts at second 18, after every chat request. Then
          each request gets its due time, and in green the slot serves
          whoever is due first: the batch job starts at second 12. The wait
          of each request stands at the right, both ways. Three lines give
          the longest waits and what happens when more requests come later.
          Amber shows the practice variation. Step through with the
          buttons. The figure rests for two minutes before it plays again,
          and the motion setting in the site header can slow or stop it.
          Every result comes from the same functions in the browser and is
          compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Serve by the kind alone (what shipped)',
      preferWhen: 'The kinds that go first can never keep the slot busy for long, or the kinds that go last can truly wait without end.',
      cost: 'A wait has no limit: a batch job waited 429.3 s in the seeded hour, and 758.0 s when the burst was heavier.',
    },
    {
      name: 'Serve by due time, the arrival plus the patience of the kind (this lesson)',
      preferWhen: 'Every kind needs a limit on how long later requests may go first.',
      cost: 'The waiting moves to others. The embedding jobs waited 129.9 s at most, against 112.9 s. In the heavier burst 95 in 100 chat requests waited under 85.0 s, against 14.5 s as shipped.',
    },
    {
      name: 'By the kind, with every tenth turn for the request that came first',
      preferWhen: 'Chat has to keep most of the slot whatever happens: in the heavier burst 95 in 100 chat requests waited under 66.5 s.',
      cost: 'No wait has a limit, and the kind in the middle loses turns: an embedding job waited 143.6 s in the seeded hour, longer than as shipped, and 410.6 s in the heavier burst.',
    },
  ],
};

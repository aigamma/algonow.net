import CodeBlock from '../../src/components/CodeBlock.jsx';
import OneQueueViz from './visuals/OneQueueViz.jsx';
import solutionSource from './python/src/one_queue/solution.py?raw';
import starterSource from './python/src/one_queue/starter.py?raw';
import answerSource from './python/src/one_queue/practice_answer.py?raw';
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
        Orbit serves its model from three replicas, and the balancer hands out requests in turn:
        the first to replica 0, the next to replica 1, and so on. Most requests need three
        seconds, and a few are long generations of half a minute. In turn does not look at what a
        replica is doing. So a short request was handed to a replica in the middle of a long one,
        and it waited 24 seconds while another replica stood idle.
      </p>
      <p>
        <strong>The action to practice:</strong> hold requests in one queue in front of all
        replicas. The rule fits in three sentences:
      </p>
      <ul>
        <li>Requests wait in one line at the balancer, in the order they arrive, and not in a line behind each replica.</li>
        <li>A request goes to the replica that is free first, so it waits only while every replica is at work.</li>
        <li>The line keeps the order of arrival, so a short request can still wait when every replica holds a long one.</li>
      </ul>
      <p>
        <strong>Input.</strong> Twelve requests and three replicas. A replica works on one
        request at a time. All of it is inline.
      </p>
      <table>
        <thead><tr><th>requests</th><th>arrive</th><th>need</th></tr></thead>
        <tbody>
          <tr><td>1 and 6</td><td>at the seconds 0 and 10</td><td>30 seconds of work</td></tr>
          <tr><td>the other ten</td><td>one every 2 seconds, up to the second 22</td><td>3 seconds of work</td></tr>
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
        Change one behavior. The worked example takes it that every replica is free from the
        second 0. Orbit starts a third replica when the load rises, and a new replica needs twelve
        seconds to load the model. So the worked example hands the third request, at the second
        4, to a replica that is not there yet. In the practice file <code>serve</code> takes a
        list, <code>ready_at</code>, with the second at which each replica is ready. As the file
        is written, <code>serve</code> does not look at those seconds. Change it so that no
        replica starts work before it is ready. The file below has the requests, the two ways to
        choose, <code>serve</code> as shipped, and three checks at the bottom; as shipped it
        prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>free_at</code> can start as a copy of <code>ready_at</code>.{' '}
        <code>list(ready_at)</code> makes a new list with the same numbers.
      </p>
      <p>
        <strong>Expected result.</strong> The third request goes to replica 1 and waits a second,
        the new replica takes its first request at the second 12, and the longest wait is 7
        seconds where it was 5.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One line changes: <code>free_at</code> starts as a copy of <code>ready_at</code>. There
          are three mistakes to look for. Writing <code>free_at = ready_at</code> gives one list a
          second name, and the function then changes the list of the caller: after one call it
          holds 30, 32, and 42. Sorting the seconds gives the replicas other numbers. And holding
          a request back only when its work starts, with one more argument to <code>max</code>,
          leaves the chooser blind: it still sees the new replica as free, hands it the third
          request, and that request waits 8 seconds. The chooser has to see what is true.
          Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/one_queue/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: twelve requests, three replicas, in_turn (what shipped: the replicas take turns), first_free (the replica that is free first), serve (each request goes to the replica that the chooser names, and gets its replica and its wait), waits and told for the output, and a demonstration. Runs alone.' },
    { path: 'python/src/one_queue/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the requests, the two ways to choose, serve as shipped, and three checks. Prints NOT OK until no replica starts work before it is ready.' },
    { path: 'python/src/one_queue/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the two ways to choose, what shipped, and every replica and every wait from one queue against a queue written another way, which a clock drives second by second, that a request waits only while every replica is at work, the limits of one queue, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/requests.json', role: 'fixture', language: 'json', source: requestsFixture,
      description: 'The twelve requests and the number of replicas exactly as solution.py defines them, and the seconds at which the replicas of the practice file are ready; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: in turn the
        fourth request goes to replica 0 and waits 24 seconds; from one queue it goes to replica
        1 and does not wait; the longest wait from one queue is 5 seconds, and the waits in turn
        add up to 108; and with one replica both ways give the same result. Run your copy and
        compare its output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a short request behind a long one. The fourth
        request arrives at the second 6 and needs 3 seconds. In turn it is the turn of replica 0,
        which works on the first request until the second 30. Replica 1 has been free since the
        second 5.
      </p>
      <p>
        <strong>What shipped, on the same requests.</strong> In turn: a mean wait of 9.00
        seconds, the longest 24, and in 30 seconds of the run a request waits while a replica
        stands idle. From one queue: a mean wait of 1.25 seconds, the longest 5, and no such
        second.
      </p>
      <p>
        <strong>How it was checked.</strong> Every replica and every wait is compared with a
        queue written another way, which a clock drives second by second and which never looks
        ahead. Then a seeded load of 20,000 requests for four replicas: a gap of 0 to 4 seconds
        between arrivals, nine requests in ten with 1 to 4 seconds of work, and one in ten a long
        generation of 20 to 60 seconds. The replicas are at work 78 percent of the time. In turn
        the mean wait is 38.96 seconds, the 95th percentile 138, and the longest 401, and in
        23,821 seconds a request waits while a replica stands idle. From one queue the mean is
        7.55 seconds, the 95th percentile 36, and the longest 87, and no request ever waits
        beside an idle replica. A balancer that binds each request on arrival to the replica with
        the fewest requests in flight gets a mean of 9.62 seconds and a longest wait of 217: a
        count does not say how much work is left. With eight replicas the mean wait is 5.72
        seconds in turn, and 0.02 from one queue.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the requests, two ways to choose a replica,{' '}
        <code>serve</code>, two small functions for the output, and a demonstration. Here is its
        Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list of pairs.</strong> Each request is a tuple, <code>(arrives, needs)</code>:
          the second it arrives, and the seconds of work it needs.
        </li>
        <li>
          <strong>A list times a number.</strong> <code>[0] * replicas</code> is a list of that
          many zeros: the second at which each replica is free.
        </li>
        <li>
          <strong>The remainder.</strong> <code>turn % len(free_at)</code> runs 0, 1, 2, 0, 1, 2:
          the replicas take turns.
        </li>
        <li>
          <strong>min with a key.</strong>{' '}
          <code>{'min(range(len(free_at)), key=lambda replica: free_at[replica])'}</code> gives
          the number of the replica with the lowest second, and of several the first.
        </li>
        <li>
          <strong>A function handed over as a value.</strong> In{' '}
          <code>serve(REQUESTS, REPLICAS, first_free)</code> the name stands without brackets,
          and <code>serve</code> calls it once for each request. Both ways to choose take the
          same two arguments, so <code>serve</code> can call either.
        </li>
        <li>
          <strong>A pair inside the for line.</strong>{' '}
          <code>for turn, (arrives, needs) in enumerate(requests)</code> numbers the requests and
          takes each pair apart.
        </li>
        <li>
          <strong>max of two seconds.</strong>{' '}
          <code>start = max(arrives, free_at[replica])</code>: the work starts when the request
          is there and the replica is free, whichever is later.
        </li>
        <li>
          <strong>One entry of a list is replaced.</strong>{' '}
          <code>free_at[replica] = start + needs</code> changes that replica, and no other.
        </li>
        <li>
          <strong>A pair as a result.</strong>{' '}
          <code>served.append((replica, start - arrives))</code> keeps the replica and the wait
          together, and <code>replica, wait = pair</code> takes them apart again.
        </li>
        <li>
          <strong>assert with a message.</strong> Four facts about the result are checked before{' '}
          <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace one request</strong> both ways: the fourth, which arrives at the second 6.</p>
      <table>
        <thead><tr><th>step</th><th>in turn</th><th>one queue</th></tr></thead>
        <tbody>
          <tr><td>free_at when it arrives</td><td>30, 5, 7</td><td>30, 5, 7</td></tr>
          <tr><td>the replica</td><td>3 % 3 is 0</td><td>1, which has the lowest second</td></tr>
          <tr><td>start</td><td>max(6, 30) is 30</td><td>max(6, 5) is 6</td></tr>
          <tr><td>wait</td><td>24</td><td>0</td></tr>
          <tr><td>free_at afterwards</td><td>33, 5, 7</td><td>30, 9, 7</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> One function serves both ways, and the way to
        choose is handed in, so the two results differ in nothing but the choice. The function
        knows when each replica will be free, because it knows how long every request takes. A
        real balancer does not know how long a generation will take, and one queue does not need
        to know: it holds a request until a replica reports that it is free. That is why this is
        a queue, and not a clever guess. Of several free replicas the lowest number is taken, so
        the result is the same on every run. Whole seconds keep every wait exact. And{' '}
        <code>in_turn</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Do not bind a request to a replica before a
        replica can take it. The limits: the line keeps the order of arrival, so when every
        replica holds a long generation, a short request waits for the first to end. The balancer
        has to hold the waiting requests and to learn when a replica is free. With several
        balancers there are several lines again. A replica that takes several requests at once is
        free while it has a free slot, and the same rule holds with slots in place of replicas.
        And one queue makes the waiting short and fair, but it adds no capacity: when more work
        arrives than the replicas can do, the line grows.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <OneQueueViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own requests at a reading pace: about
          thirty-one seconds in all. The twelve requests are drawn twice on one axis of seconds,
          with a row for each replica. A bar is the work on one request, with its number, and a
          long generation has its own color. A white line that leads into a bar is the wait of
          that request, from the second it arrives. First the replicas take turns: replica 0 and
          replica 2 each get a long request, five short ones wait behind them for 18 to 24
          seconds, and replica 1 is idle most of the time. Then the same requests come from one
          queue: two replicas hold the long requests, the third takes all the rest, and the
          waits are 1 to 5 seconds. Lines at the bottom give the totals each way and the result
          of the practice variation. Step through with the buttons. The figure rests for two
          minutes before it plays again, and the motion setting in the site header can slow or
          stop it. Every result comes from the same functions run in the browser and is compared
          with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'In turn (what shipped)',
      preferWhen: 'Every request needs about the same work, or nothing can hold a request back.',
      cost: 'A short request waits behind a long one beside an idle replica: a mean wait of 38.96 seconds in the measurement, where one queue had 7.55.',
    },
    {
      name: 'One queue in front of all replicas (this lesson)',
      preferWhen: 'Requests differ a lot in length, and one place can hold them and see which replica is free.',
      cost: 'The balancer holds every waiting request and must learn when a replica is free, and a short request still waits when every replica holds a long one.',
    },
    {
      name: 'The replica with the fewest requests in flight, chosen on arrival',
      preferWhen: 'Several balancers share the replicas, or a replica takes many requests at once, so there is no one line to hold.',
      cost: 'A count does not say how much work is left: a mean wait of 9.62 seconds and a longest of 217 in the measurement, against 7.55 and 87.',
    },
  ],
};

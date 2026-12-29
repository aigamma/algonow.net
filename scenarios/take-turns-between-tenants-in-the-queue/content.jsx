import CodeBlock from '../../src/components/CodeBlock.jsx';
import FairTurnsViz from './visuals/FairTurnsViz.jsx';
import solutionSource from './python/src/fair_turns/solution.py?raw';
import starterSource from './python/src/fair_turns/starter.py?raw';
import answerSource from './python/src/fair_turns/practice_answer.py?raw';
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
        Orbit serves the model of several customers, its tenants, from one queue, in the order of
        arrival. One tenant, acme, started a batch job and put eight requests into the queue at
        once. Two other tenants, bolt and core, each with a person waiting at a screen, came a
        moment later and stood behind all eight. Their requests take one tick each, and they
        waited seven.
      </p>
      <p>
        <strong>The action to practice:</strong> let the tenants take turns in the queue. The
        rule fits in three sentences:
      </p>
      <ul>
        <li>The queue remembers for each tenant the tick in which it was last served.</li>
        <li>The next request is the first waiting one of the tenant that was served longest ago, and a tenant that has not been served at all goes before any that has.</li>
        <li>The requests of one tenant keep the order in which they came, and no tick is left idle while a request waits.</li>
      </ul>
      <p>
        <strong>Input.</strong> Eleven requests, each with the tick it arrives and the tenant that
        sent it. One request is served in each tick. All of it is inline.
      </p>
      <table>
        <thead><tr><th>tenant</th><th>requests</th><th>arrive</th></tr></thead>
        <tbody>
          <tr><td>acme</td><td>8</td><td>all in the tick 0: a batch job</td></tr>
          <tr><td>bolt</td><td>2</td><td>in the ticks 1 and 4</td></tr>
          <tr><td>core</td><td>1</td><td>in the tick 2</td></tr>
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
        Change one behavior. Turns keep the small tenants fast, but the queue itself has no end:
        a batch job that sends ten thousand requests has ten thousand of them waiting. In the
        practice file <code>serve</code> asks <code>admit</code> before it lets a request into
        the queue. As the file is written, <code>admit</code> lets every request in. Change it so
        that a tenant can have at most <code>cap</code> requests waiting: one more is refused, and
        the sender can try again later. The requests of other tenants do not count. The file
        below has the requests, <code>take_turns</code>, <code>admit</code> as shipped,{' '}
        <code>serve</code>, and three checks at the bottom; as shipped it prints{' '}
        <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Go through the waiting requests and count the ones of this tenant.
        Each waiting request is a tuple of three, the tick it arrived, its tenant, and its
        number, and the <code>for</code> line can take it apart into three names.
      </p>
      <p>
        <strong>Expected result.</strong> Of the eight requests of acme, five are let in and three
        are refused. bolt and core are served as before, and the last request is served in the
        tick 7.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          A count, a loop with three names in the <code>for</code> line, and one comparison. There
          are three mistakes to look for. <code>{'len(waiting) < cap'}</code> counts the requests
          of everybody, so a queue that is full of acme refuses bolt, which has nothing waiting.{' '}
          <code>{'count < cap - 1'}</code> refuses the fifth request, and{' '}
          <code>{'count <= cap'}</code> lets a sixth in. The limit counts what is waiting, and not
          what was sent: a request that has been served has left its place, so a tenant that sends
          one request in each tick is never refused. Everything outside the marked region is the
          practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/fair_turns/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: eleven requests of three tenants, first_come (what shipped: the request that came first), take_turns (the first request of the tenant that was served longest ago), serve (one request in each tick, chosen by the function that is handed in), waits_of and told for the output, and a demonstration. Runs alone.' },
    { path: 'python/src/fair_turns/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the requests, take_turns, admit as shipped, serve, and three checks. Prints NOT OK until a tenant can have at most five requests waiting.' },
    { path: 'python/src/fair_turns/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks both ways to choose, and every order of service against one made another way, with a line for each tenant, that every request is served once and never before it arrives, that the waiting in all is the same both ways, the limits of the turns, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/requests.json', role: 'fixture', language: 'json', source: requestsFixture,
      description: 'The eleven requests exactly as solution.py defines them, and the limit of the practice file; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: first come, first
        served, the two requests of bolt wait 7 and 6 ticks, and by turns they do not wait at
        all; the last request of the batch job waits 10 ticks where it waited 7; the waits add up
        to the same both ways; and one request is served in every tick, so no tick is idle. Run
        your copy and compare its output with the expected output above; they must match line for
        line.
      </p>
      <p>
        <strong>The failure case</strong> is a batch job in front of people. Eight requests of
        acme arrive in the tick 0. bolt arrives in the tick 1 and is served in the tick 8, and
        core arrives in the tick 2 and is served in the tick 9.
      </p>
      <p>
        <strong>What shipped, on the same requests.</strong> First come, first served: bolt
        waits 6.5 ticks on average and core 7.0, and acme, which filled the queue, 3.5. By turns:
        bolt and core 0.0, and acme 6.0. All waits together are 48 ticks both ways.
      </p>
      <p>
        <strong>How it was checked.</strong> Each order is compared with one made another way:
        first come, first served by a running clock, and the turns with a line for each tenant and
        a key of two parts. Then a seeded load of 3,462 requests in 5,000 ticks: a batch tenant
        that sends 200 requests at once every 1,000 ticks, and twenty tenants with a person
        waiting, each of which sends a request in one tick of 40. First come, first served, a
        request of a person waits 41.27 ticks on average, the 95th percentile is 172, and 959 of
        2,462 wait more than ten ticks. By turns the mean is 0.55 ticks, the 95th percentile is
        3, and one request waits more than ten. The batch tenant pays: its mean wait goes from
        99.9 ticks to 200.1, and its longest from 201 to 424. The waiting in all is 201,504 ticks
        both ways. A fixed rate for the batch tenant, one request in three ticks, also keeps the
        people fast, at 1.13 ticks, but the batch tenant then waits 299.3 ticks on average, and in
        525 ticks nothing is served while a batch request is held back. With the limit of the
        practice variation at 50 waiting requests, 750 of the 1,000 batch requests are refused,
        and no request of anybody else.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the requests, two ways to choose the next request,{' '}
        <code>serve</code>, two small functions for the output, and a demonstration. Here is its
        Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list of pairs.</strong> Each request is a tuple, <code>(0, "acme")</code>:
          the tick it arrives, and the tenant that sent it.
        </li>
        <li>
          <strong>A function handed over as a value.</strong> In{' '}
          <code>serve(REQUESTS, take_turns)</code> the name stands without brackets, and{' '}
          <code>serve</code> calls it once in each tick. Both ways to choose take the same two
          arguments, so <code>serve</code> can call either.
        </li>
        <li>
          <strong>A list times a number, with None.</strong>{' '}
          <code>[None] * len(requests)</code> is a list with a place for each request, and{' '}
          <code>None</code> stands for not served yet.
        </li>
        <li>
          <strong>while with or, and a list as a condition.</strong>{' '}
          <code>{'while arrived < len(requests) or waiting:'}</code> goes on while a request is
          still to come or one is waiting. An empty list counts as false. The{' '}
          <code>while</code> inside it lets in every request whose tick has come.
        </li>
        <li>
          <strong>pop with a place.</strong> <code>waiting.pop(place)</code> takes the item at
          that place out of the list and hands it back, and three names take the tuple apart:{' '}
          <code>arrives, tenant, number</code>.
        </li>
        <li>
          <strong>get with a default.</strong> <code>last_served.get(tenant, -1)</code> is the
          tick in which a tenant was last served, and -1 for a tenant that is not in the
          dictionary yet. That is lower than any tick.
        </li>
        <li>
          <strong>A loop that keeps the best place.</strong> <code>best</code> starts at 0, and a
          later place takes over only when its tenant was served earlier:{' '}
          <code>{'<'}</code>, and not <code>{'<='}</code>, so of equals the first stays.
        </li>
        <li>
          <strong>setdefault to group.</strong>{' '}
          <code>waits.setdefault(tenant, []).append(tick - arrives)</code> starts an empty list
          for a tenant that is new, and adds the wait to the list of that tenant.
        </li>
        <li>
          <strong>zip with a pair in the for line.</strong>{' '}
          <code>for (arrives, tenant), tick in zip(requests, served_at)</code> walks two lists in
          step and takes each request apart.
        </li>
        <li>
          <strong>index for the place of a value.</strong> <code>shipped.index(tick)</code> is
          the number of the request that was served in that tick.
        </li>
        <li>
          <strong>assert with a message.</strong> Four facts about the result are checked before{' '}
          <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace four choices</strong> by turns: the ticks 1 to 4.</p>
      <table>
        <thead><tr><th>tick</th><th>waiting</th><th>last served</th><th>chosen</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>7 of acme, bolt</td><td>acme 0</td><td>bolt: not served yet, and -1 is lower than 0</td></tr>
          <tr><td>2</td><td>7 of acme, core</td><td>acme 0, bolt 1</td><td>core: not served yet</td></tr>
          <tr><td>3</td><td>7 of acme</td><td>acme 0, bolt 1, core 2</td><td>acme: nobody else is waiting</td></tr>
          <tr><td>4</td><td>6 of acme, bolt</td><td>acme 3, bolt 1, core 2</td><td>bolt: 1 is lower than 3</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> One function serves both ways, and the way to
        choose is handed in, so the two results differ in nothing but the choice. A chooser only
        looks: it names a place, and <code>serve</code> takes the request out. A tenant that has
        not been served counts as -1, so a new tenant goes first, once. Of two new tenants the
        one whose request came first is served first, so the result is the same on every run.
        The loop meets the first request of a tenant before its later ones, so the requests of
        one tenant keep their order. And <code>first_come</code> stays in the file, because it
        is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Give the next free tick to the tenant that
        was served longest ago, and not to the request that came first. The limits: turns move
        the waiting, and they make none less. Every request takes one tick here, so the waits
        add up to 48 ticks both ways, and the batch job is done three ticks later. A turn is one
        request, whatever its size: when requests differ in length, count the work that a tenant
        got, and not its requests. A turn belongs to a name, so a customer who sends under two
        names gets two turns. With many tenants in the line, each waits a whole round for every
        turn. <code>take_turns</code> looks through the whole queue for each choice, and a real
        queue keeps a line for each tenant. And the queue still has no end, which is the practice
        variation.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <FairTurnsViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own requests at a reading pace: about
          thirty-one seconds in all. The eleven requests are drawn twice on one axis of ticks. A
          cell is one tick, and the name in it is the tenant whose request is served in that
          tick. A row above shows the tick in which the requests arrive. First the requests are
          served in the order of arrival: acme fills the ticks 0 to 7, and white lines under the
          cells show how long bolt and core wait, 7, 7, and 6 ticks. Then the same requests are
          served by turns: bolt and core are served in the ticks in which they arrive, and a
          mark under the last three cells shows that the batch job of acme is done three ticks
          later. Lines at the bottom give the waits each way and the result of the practice
          variation. In motion, each wait grows from the tick its request arrives to the tick it
          is served, and a ring closes on each cell of bolt and core. Step through with the
          buttons. The figure rests for two minutes before it plays again, and the motion
          setting in the site header can slow or stop it. Every result comes from the same
          functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'First come, first served (what shipped)',
      preferWhen: 'One customer owns the whole queue, or nobody sends much more than the others.',
      cost: 'A batch job of one tenant stands in front of everybody: in the measurement 959 of 2,462 requests of people waited more than ten ticks, and by turns one did.',
    },
    {
      name: 'Turns between tenants (this lesson)',
      preferWhen: 'Several tenants share one queue, and a tenant that sends little should not wait behind one that sends a lot.',
      cost: 'The tenant with the batch job waits twice as long, 200.1 ticks against 99.9 in the measurement, the queue keeps a tick for each tenant, and a turn belongs to a name.',
    },
    {
      name: 'A fixed rate for each tenant',
      preferWhen: 'A tenant has bought a certain rate, or the work behind the queue must be protected whoever is waiting.',
      cost: 'It holds requests back while the model is idle: at one batch request in three ticks, 525 idle ticks and a mean wait of 299.3 for the batch tenant, against 200.1 by turns.',
    },
  ],
};

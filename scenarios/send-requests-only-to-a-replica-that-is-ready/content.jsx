import CodeBlock from '../../src/components/CodeBlock.jsx';
import ReadyNotAliveViz from './visuals/ReadyNotAliveViz.jsx';
import solutionSource from './python/src/ready_not_alive/solution.py?raw';
import starterSource from './python/src/ready_not_alive/starter.py?raw';
import answerSource from './python/src/ready_not_alive/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import rolloutFixture from './python/fixtures/rollout.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit serves its model from three replicas behind a balancer. A replica needs time to
        start: its process is up after a few seconds, and then it loads the model for most of a
        minute. The balancer that shipped asked one question, whether the process is up, and
        sent requests as soon as the answer was yes. Every restart of a replica cost a burst of
        failed requests: one request in three, for as long as the model was loading.
      </p>
      <p>
        <strong>The action to practice:</strong> send requests only to a replica that is ready.
        The rule fits in three sentences:
      </p>
      <ul>
        <li>A replica answers two questions that are not the same: is it alive, so that its process runs, and is it ready, so that its model is loaded and it can answer a request?</li>
        <li>Requests go only to replicas that are ready.</li>
        <li>A replica that is alive and not ready is sent nothing and is left alone to finish loading.</li>
      </ul>
      <p>
        <strong>Input.</strong> A rolling restart of three replicas, with three seconds for
        each: its restart begins, its new process is up, its model is loaded. One request
        arrives in every second, for 180 seconds, and the replicas take turns. All of it is
        inline.
      </p>
      <table>
        <thead><tr><th>replica a, in second</th><th>alive?</th><th>ready?</th><th>as shipped</th><th>by the rule</th></tr></thead>
        <tbody>
          <tr><td>0 to 4: between two processes</td><td>no</td><td>no</td><td>sent nothing</td><td>sent nothing</td></tr>
          <tr><td>5 to 49: loading its model</td><td>yes</td><td>no</td><td>sent every third request, and each one fails</td><td>sent nothing</td></tr>
          <tr><td>50 on: the model is loaded</td><td>yes</td><td>yes</td><td>sent every third request</td><td>sent every third request</td></tr>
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
        Change one behavior. The supervisor restarts replicas, and the one that shipped asked
        the wrong question too: it restarted every replica that was not ready. A model that
        takes 45 seconds to load was restarted after 30, began to load again, and was
        restarted again: it never became ready. Change <code>verdict</code> so that a replica
        is restarted when its process does not run, or when it has been alive for more than{' '}
        <code>LIMIT</code> seconds without becoming ready, and is left alone otherwise. The
        file below has a limit of 120 seconds, a supervisor that looks every 30 seconds, four
        models that take 20, 45, 90, and 200 seconds to load, <code>verdict</code> as shipped,
        and five checks at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> A model that loads in 45 seconds is ready at second
        45, with 0 restarts.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          Two tests, each with its own <code>return</code>, and a last <code>return</code>{' '}
          for everything else. There are four mistakes to look for. Never restarting leaves a
          process that does not run where it is. Restarting only what is not alive lets a
          stuck replica load forever. A limit that forgets to ask whether the replica is ready
          restarts a healthy one that has been up for a long time. And a limit that counts
          the last second ends one look too early. The last line of the output is a warning:
          a model that needs 200 seconds can never start under a limit of 120, so the limit
          has to fit the slowest load. Over the 5,463 seeded restarts of the measurement, the
          verdict that shipped never lets 5,329 replicas become ready; with the change, every
          model that loads within 150 seconds is ready when it is loaded, and the 253 slower
          ones are restarted without end under this limit. Everything outside the marked
          region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/ready_not_alive/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: a rolling restart of three replicas, alive and ready (the two questions), serving (the replicas that pass a check), route (each one in turn), failed (the requests that fail for a check), and a demonstration that prints every stretch of time both ways. Runs alone.' },
    { path: 'python/src/ready_not_alive/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: a supervisor that looks at a starting replica every 30 seconds, verdict as shipped, four load times, and five checks. Prints NOT OK until only a replica that is not alive, or stuck past the limit, is restarted.' },
    { path: 'python/src/ready_not_alive/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks both questions for every replica in every second, checks every count of failed requests against one made from the state of each replica, for the lesson and for 300 seeded rollouts, shows a rollout in which no replica is ready, and checks the practice variation with four wrong versions of it, and pins the animation fixtures to the solution. The measurement on 1,000 seeded rolling restarts is in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/rollout.json', role: 'fixture', language: 'json', source: rolloutFixture,
      description: 'The rollout and the number of seconds exactly as solution.py defines them, and the limit, the interval, and the load times of the practice file; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that a replica
        can be alive and not ready; that between two processes it is neither; that before its
        restart it is both; which replicas are alive and which are ready in second 20; that
        each replica takes its turn, and that nobody does when no replica is there; and the
        two counts, 45 and 0. Run your copy and compare its output with the expected output
        above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is one question asked where two are needed. A process
        that runs has said nothing yet about what it can do.
      </p>
      <p>
        <strong>What shipped, on the same rollout.</strong> As shipped 45 of 180 requests
        failed, 15 for each restart: each went to a replica that was alive and not ready. By
        the rule none failed.
      </p>
      <p>
        <strong>How it was checked.</strong> Every count is compared with one made another
        way, from the state of each replica in each second, for the lesson and for 300 seeded
        rollouts. The measurement is a seeded world of 1,000 rolling restarts of 3 to 8
        replicas, with models that load in 30 seconds and more, half of them within 57 and a
        tail up to 240. Its load times are made up. As shipped 69,296 of 439,360 requests
        failed, 15.8 in 100, and 31 in 100 in the worst rollout. By the rule none failed. The
        limits are measured too. The rule adds no capacity: for 92.6 in 100 of the seconds of
        a rollout one replica is missing, and the others take its requests. And the same
        question has to pace the rollout. Where the next restart began as soon as the process
        before it was up, 43.9 in 100 requests failed as shipped, and 9.2 in 100 still failed
        when requests went only to ready replicas: in 634 of the 1,000 rollouts there were
        seconds in which no replica was ready at all, and no way of routing can help then.
        Waiting for each replica costs time: such a rollout lasts 439 seconds on average,
        where one that does not wait lasts 164.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the rollout, <code>alive</code> and <code>ready</code>,{' '}
        <code>serving</code>, <code>route</code>, <code>failed</code>, and a demonstration.
        Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A dictionary of tuples.</strong> <code>ROLLOUT</code> maps a replica to its
          three seconds, and <code>begins, up, loaded = times</code> gives them names.
        </li>
        <li>
          <strong>A comparison as a result.</strong>{' '}
          <code>{'return second < begins or second >= up'}</code> returns True or False
          straight from two comparisons joined by <code>or</code>.
        </li>
        <li>
          <strong>A function handed over as a value.</strong> <code>serving</code> takes{' '}
          <code>check</code> and calls it; <code>alive</code> or <code>ready</code> is passed
          in by its name, without brackets.
        </li>
        <li>
          <strong>A list built in a loop.</strong> The names that pass the check are appended
          in the order of the rollout.
        </li>
        <li>
          <strong>An empty list counts as false.</strong> <code>if not names</code> is true
          when no replica is there, and the function returns <code>None</code>.
        </li>
        <li>
          <strong>The rest of a division.</strong>{' '}
          <code>{'names[turn % len(names)]'}</code> goes round the list, however long the
          list is at the moment.
        </li>
        <li>
          <strong>A set, and update.</strong> <code>cuts</code> collects every second at
          which something changes, each one once, and <code>sorted</code> puts them in order.
        </li>
        <li>
          <strong>zip of a list with its own tail.</strong>{' '}
          <code>zip(cuts, cuts[1:])</code> gives each stretch of time as its first second and
          the first second of the next.
        </li>
        <li>
          <strong>assert with a message.</strong> Seven facts about the result are checked
          before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace one request</strong> both ways: the one of second 21, while replica a loads.</p>
      <table>
        <thead><tr><th>step</th><th>as shipped</th><th>by the rule</th></tr></thead>
        <tbody>
          <tr><td>the replicas that pass the check</td><td>a, b, c: all three are alive</td><td>b, c: a is not ready</td></tr>
          <tr><td>whose turn</td><td>21 leaves 0 when divided by 3: a</td><td>21 leaves 1 when divided by 2: c</td></tr>
          <tr><td>is that replica ready?</td><td>no: its model loads until second 50</td><td>yes</td></tr>
          <tr><td>the request</td><td>fails</td><td>is answered</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The two questions are two functions, so that
        each caller asks the one it means: the balancer asks <code>ready</code>, and whoever
        restarts replicas asks <code>alive</code>. The check is handed to{' '}
        <code>serving</code> as a value, so that what shipped and the rule run the very same
        code and differ in one word. A request that no replica takes counts as failed, so
        that a rollout which leaves nobody ready cannot look good. And the check for{' '}
        <code>alive</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Ask the question that you mean: can it
        do the work, and not only does it run? The limits: the rule adds no capacity, so the
        replicas that are ready must have room for the requests of the one that is not. The
        rollout has to ask the same question before it restarts the next replica, or all of
        them load at once. A replica has to say truthfully that it is ready: a model that is
        loaded and has never answered may still be slow on its first request, so many
        services send one request of their own first. And a replica that is alive and never
        becomes ready needs a limit of its own, which is the practice variation.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ReadyNotAliveViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own rollout at a reading pace: about
          thirty-one seconds in all. Two bands show the same three replicas over 180 seconds,
          each as a bar: light where the replica is ready, dark where its process is up and
          its model is loading, and empty between two processes. Time runs across the upper
          band, as shipped, and a red tick appears for every request that failed, in the row
          of the replica that it went to. Their counts follow. Then time runs across the
          lower band, by the rule, and a green frame closes off each loading replica: it is
          sent nothing, and no request fails. Lines at the bottom give both results and the
          result of the practice variation. Step through with the buttons. The figure rests
          for two minutes before it plays again, and the motion setting in the site header
          can slow or stop it. Every result comes from the same rules run in the browser and
          is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Requests to every replica that is alive (what shipped)',
      preferWhen: 'A replica can answer as soon as its process is up: it loads nothing, or what it loads is small.',
      cost: 'Every request that goes to a loading replica fails: 15.8 in 100 during the seeded rollouts, and 31 in 100 in the worst one.',
    },
    {
      name: 'Requests only to replicas that are ready (this lesson)',
      preferWhen: 'A replica can say when its model is loaded, and the other replicas have room for its requests in the meantime.',
      cost: 'It adds no capacity and cannot help when no replica is ready: in rollouts that did not wait for readiness, 9.2 in 100 requests still failed.',
    },
    {
      name: 'A fixed wait after the process is up',
      preferWhen: 'A replica cannot say whether it is ready, and its load time hardly varies.',
      cost: 'Too short for the slow loads and too long for the fast ones: with 60 seconds 4.2 in 100 requests failed, and with 120 seconds 1.0 in 100 still did, while a replica stood ready and unused for 54.8 seconds on average.',
    },
  ],
};

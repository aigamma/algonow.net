import CodeBlock from '../../src/components/CodeBlock.jsx';
import SteadyScaleViz from './visuals/SteadyScaleViz.jsx';
import solutionSource from './python/src/steady_scale/solution.py?raw';
import starterSource from './python/src/steady_scale/starter.py?raw';
import answerSource from './python/src/steady_scale/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import loadsFixture from './python/fixtures/loads.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit's model runs on replicas that each answer 10 requests a minute, and a new
        replica loads its model for 2 minutes before it answers anything. The autoscaler
        that shipped set the number of replicas each minute to what the minute before had
        needed. The load wobbles from minute to minute, so the scaler stopped a replica in
        every dip and started one again a minute later. A replica that is loading answers
        nothing, and the fourth replica was never ready when it was needed: 9 starts in 24
        minutes, and 49 of 529 requests turned away.
      </p>
      <p>
        <strong>The action to practice:</strong> scale down only after the load has stayed
        low. The rule fits in three sentences:
      </p>
      <ul>
        <li>The scaler scales up at once: the plan is never under what the minute before needed.</li>
        <li>It scales down only after a whole window of low load: the plan for a minute is the highest number of replicas wanted in the window before it.</li>
        <li>The window is longer than the dips of the load, and no longer, since every minute of it is paid for.</li>
      </ul>
      <p>
        <strong>Input.</strong> The requests of 24 minutes, what one replica answers in a
        minute, the minutes a new replica loads, the window, and the replicas at the start.
        All of it is inline.
      </p>
      <table>
        <thead><tr><th>plan</th><th>starts</th><th>requests turned away</th><th>replica minutes</th></tr></thead>
        <tbody>
          <tr><td>as shipped: what the minute before needed</td><td>9</td><td>49 of 529</td><td>69</td></tr>
          <tr><td>with the rule: the most wanted in the last 5 minutes</td><td>1</td><td>4 of 529</td><td>88</td></tr>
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
        Change one behavior. At night there are minutes without a single request. Then{' '}
        <code>wanted</code> returns 0, the plan falls to no replica at all, and the first
        request of the morning waits while a replica loads its model. Change{' '}
        <code>wanted</code> so that it never returns fewer than <code>least</code>{' '}
        replicas: 1 unless the caller says otherwise, and a caller who passes 0 really means
        none. The file below has the capacity, a night of seven minutes,{' '}
        <code>wanted</code> as shipped, and four checks at the bottom; as shipped it prints{' '}
        <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> replicas wanted with a floor of 1:  [2, 1, 1, 1, 1, 1, 2]
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The answer is the larger of the floor and the count. There are three mistakes to
          look for. Adding the floor to the count gives one replica too many in every busy
          minute. Keeping the floor only in an empty minute forgets a floor of 2 in a
          minute that wants 1. And <code>least or 1</code> takes a floor of 0 for no floor
          at all, since 0 counts as false. Played the way the scaler shipped, with 2
          minutes to load, the night without a floor turns away the first 22 requests of
          the morning, and with a floor of 1 it turns away 5. Everything outside the marked
          region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/steady_scale/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: 24 minutes of load, wanted, as_shipped (the plan that follows the minute before), by_the_rule (the most wanted in the window before), run (which plays a plan against the load), and a demonstration that prints both plans minute by minute with their totals. Runs alone.' },
    { path: 'python/src/steady_scale/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the capacity, a night of seven minutes, wanted as shipped, and four checks. Prints NOT OK until wanted never returns fewer replicas than its floor.' },
    { path: 'python/src/steady_scale/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks both plans and the play of a plan against ones made another way on seeded loads, checks that a longer window never plans fewer replicas, and the practice variation with five wrong versions of it, and pins the animation fixtures to the solution. The measurement on a seeded day of 1,440 minutes is in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/loads.json', role: 'fixture', language: 'json', source: loadsFixture,
      description: 'The requests of the 24 minutes, the capacity, the loading time, the window, and the replicas at the start exactly as the files define them, with the night of the practice variation; the animation plays its plans on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that the
        plan that shipped follows the minute before; that the plan of the rule rises at
        once and holds; that it lets go after five quiet minutes; that as shipped the
        fourth replica is never ready; the totals of both plans; and that a window of 1 is
        what shipped. Run your copy and compare its output with the expected output above;
        they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a scaler that is right every minute. Its plan
        is exactly what the load needed a minute ago, and its log shows a start for every
        rise. But a replica that is started in one minute and stopped in the next was paid
        for and never answered.
      </p>
      <p>
        <strong>What shipped, on the same load.</strong> As shipped: 9 starts, 49 of 529
        requests turned away, 69 replica minutes. With the rule: 1 start, 4 requests turned
        away, 88 replica minutes.
      </p>
      <p>
        <strong>How it was checked.</strong> Both plans and the play of a plan are compared
        with ones made another way, on seeded loads. The measurement uses a seeded day of
        1,440 minutes: the load rises and falls once, from 20 to 100 requests a minute,
        every minute is up to a fifth more or less than that, and now and then a burst of
        ten minutes brings 60 percent more. A new replica loads for 3 minutes. That day is
        made up. As shipped: 603 starts, and 8,398 of 88,267 requests turned away, 9.51
        percent. With a window of 10 minutes: 46 starts and 628 requests turned away, 0.71
        percent, for 17.4 percent more replica minutes. The first minutes of window gain
        the most: 2 minutes nearly halve the losses, and from 30 to 60 minutes nothing is gained
        while 750 replica minutes are paid. Planning for a fifth more load than there is,
        without a window, costs more and loses more: 1,994 requests for 19.1 percent more
        replica minutes. Always running the peak, 19 replicas, turns nothing away and costs
        2.89 times as much. The limits are measured too. On a day without wobble the window
        buys nothing: 8 starts and 32 requests turned away either way, and it costs 72
        replica minutes. And the rule does not make a start faster. With the window of 10
        minutes, a replica that loads for 10 minutes turns away 1,596 requests where one
        that loads at once turns away 265: what is left is the start of every rise.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: four numbers, the load, <code>wanted</code>,{' '}
        <code>as_shipped</code>, <code>by_the_rule</code>, <code>run</code>,{' '}
        <code>row</code>, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list times a number.</strong> <code>[0] * plan[0]</code> is a list of
          that many zeros: one entry for every replica.
        </li>
        <li>
          <strong>A slice that leaves out the last.</strong> <code>loads[:-1]</code>: the
          last minute plans nothing.
        </li>
        <li>
          <strong>max of a slice that cannot begin before zero.</strong>{' '}
          <code>wants[max(0, minute - window):minute]</code> is the window before a minute,
          and <code>max</code> of it is the plan.
        </li>
        <li>
          <strong>enumerate.</strong> <code>for minute, load in enumerate(loads)</code>{' '}
          gives the place with the value.
        </li>
        <li>
          <strong>One list added to another.</strong>{' '}
          <code>ready_at + [minute + warmup] * missing</code> adds the new replicas, each
          with the minute from which it answers.
        </li>
        <li>
          <strong>A list cut short with a slice.</strong>{' '}
          <code>ready_at[:plan[minute]]</code> keeps the oldest replicas and drops the
          newest.
        </li>
        <li>
          <strong>A count kept in a loop.</strong> <code>answering += 1</code> for every
          replica whose minute has come.
        </li>
        <li>
          <strong>Four values from one function.</strong>{' '}
          <code>return ready, away, starts, paid</code>, and <code>run(...)[0]</code> is the
          first of them alone.
        </li>
        <li>
          <strong>A number in three places.</strong> <code>{'f"{number:>3}"'}</code> pushes
          it to the right, and <code>{'{label:<10}'}</code> fills a label to ten places.
        </li>
        <li>
          <strong>assert with a message.</strong> Seven facts about the result are checked
          before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace the plan of the rule</strong>, where it rises and where it falls.</p>
      <table>
        <thead><tr><th>minute</th><th>wanted in the window before it</th><th>plan</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>3</td><td>3</td></tr>
          <tr><td>2</td><td>3, 4</td><td>4: it rises at once, and the new replica answers from minute 4</td></tr>
          <tr><td>3</td><td>3, 4, 3</td><td>4: one low minute does not bring it down</td></tr>
          <tr><td>20</td><td>4, 2, 2, 2, 2</td><td>4</td></tr>
          <tr><td>21</td><td>2, 2, 2, 2, 2</td><td>2: five quiet minutes</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> Up at once and down slowly, because the two
        mistakes do not cost the same: a replica too many costs a replica minute, and a
        replica too few turns requests away for as long as a start takes. The highest of
        the window and not its mean, because a mean still follows a dip halfway.{' '}
        <code>run</code> is one function for both plans, so that they are played the same
        way and can be compared. And what shipped stays in the file, as the rule with a
        window of 1.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Where undoing a step costs more than
        keeping it, come down slower than you went up. The limits: the rule does not make
        a start faster, so the first minutes of every rise are lost either way. Every
        minute of window is paid for, and on a load that does not wobble it buys nothing.
        A window that is too long keeps the replicas of a burst that will not come back.
        And the name to look for: Kubernetes calls this a stabilization window, and its
        autoscaler uses one of 300 seconds for scaling down unless told otherwise.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <SteadyScaleViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. The 24 minutes of load are drawn twice as bars, with lines
          across for what one, two, three, and four replicas can answer. Above is what
          shipped: its plan, a thin line, jumps up and down with the minute before, and the
          replicas that are ready, a thick line, never rise above three. The part of a bar
          that no ready replica could take is red. Below is the rule: its plan rises to four
          at minute 2, the fourth replica is ready two minutes later, and it stays through
          every dip until five quiet minutes have passed. To the right stand the totals of
          both, and a small chart of a night for the practice variation. Lines at the bottom
          give both results and the result of the practice variation. Step through with the
          buttons. The figure rests for two minutes before it plays again, and the motion
          setting in the site header can slow or stop it. Every result comes from the same
          functions in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Follow the load, minute by minute (what shipped)',
      preferWhen: 'A replica is ready at once and the load is smooth: then following is the cheapest plan there is.',
      cost: 'On the seeded day, 603 starts and 9.51 percent of the requests turned away.',
    },
    {
      name: 'Scale down only after a window of low load (this lesson)',
      preferWhen: 'A new replica takes minutes to load, and the load wobbles from minute to minute.',
      cost: 'Replica minutes: 17.4 percent more with a window of ten minutes, for 46 starts and 0.71 percent turned away. It does not make a start faster.',
    },
    {
      name: 'Plan for more load than there is (a margin)',
      preferWhen: 'The load rises faster than a replica loads: then only a spare replica is ready in time.',
      cost: 'It still follows every dip. With a fifth more: 683 starts, 2.26 percent turned away, and 19.1 percent more replica minutes, where the window did better on all three.',
    },
  ],
};

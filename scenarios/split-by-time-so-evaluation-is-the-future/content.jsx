import CodeBlock from '../../src/components/CodeBlock.jsx';
import TimeSplitViz from './visuals/TimeSplitViz.jsx';
import solutionSource from './python/src/time_split/solution.py?raw';
import starterSource from './python/src/time_split/starter.py?raw';
import answerSource from './python/src/time_split/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit trains a ticket router on the tickets it has, and holds some of them back to grade it. The
        split that shipped was random. Tickets about one new feature or one incident arrive within days
        of each other and resemble each other, so a random split puts some of them on each side, and the
        router is graded on tickets from before the ones it learned from. The grade was high. The month
        after was not.
      </p>
      <p>
        <strong>The action to practice:</strong> split at a day, so that the evaluation set is the future
        of the training set. The rule fits in three sentences:
      </p>
      <ul>
        <li>Every ticket from before the cutoff day is for training.</li>
        <li>Every ticket of that day and later is for evaluation, so no day is on both sides.</li>
        <li>A cutoff that leaves one side empty is refused.</li>
      </ul>
      <p>
        <strong>Input.</strong> Twenty tickets, inline: one on every weekday of four weeks. As shipped, a
        quarter of them is held back after a shuffle with seed 4. With the rule, evaluation starts on
        2026-03-23.
      </p>
      <table>
        <thead><tr><th>week of</th><th>tickets</th><th>topics, Monday to Friday</th></tr></thead>
        <tbody>
          <tr><td>2026-03-02</td><td>t01 to t05</td><td>refund, login, billing, refund, export</td></tr>
          <tr><td>2026-03-09</td><td>t06 to t10</td><td>login, refund, billing, login, refund</td></tr>
          <tr><td>2026-03-16</td><td>t11 to t15</td><td>export, billing, login, refund, login</td></tr>
          <tr><td>2026-03-23</td><td>t16 to t20</td><td>passkey, passkey, login, passkey, refund</td></tr>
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
        Change one behavior. The worked example was told the day on which evaluation starts. Find that day
        from a share instead. Write <code>cutoff_for</code>: about <code>share</code> of the tickets, the
        oldest ones, are for training, and evaluation starts on the day of the first ticket after them. A
        day is never cut in two, so training may get a few tickets fewer than the share says. The file
        below has twelve tickets of five days, <code>split_by_time</code> of the worked solution, a{' '}
        <code>cutoff_for</code> that returns the day of the first ticket in the list, and four checks at
        the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Sort the tickets by day and id, as <code>split_by_time</code> does. The
        ticket at the place <code>round(len(tickets) * share)</code> is the first one after the training
        part: return its day, as the text the tickets have. When that place is 0 or past the last ticket,
        one side would be empty: raise <code>ValueError</code>.
      </p>
      <p>
        <strong>Expected result.</strong> With a share of 0.75, evaluation starts on 2026-04-09, and
        training has 8 tickets.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          Three quarters of twelve tickets are nine, so the place is 9, and places count from 0: the
          ticket there is the tenth, p10, of 2026-04-09. Its day is the cutoff. The ninth ticket, p09, is
          of the same day, so it goes to evaluation with it, and training has eight tickets, not nine. A
          cut by count would have put p09 into training and p10 into evaluation: two tickets of one day
          on two sides. The sort is what makes the place mean something: without it, the answer would
          depend on the order of the list. And the one comparison{' '}
          <code>0 &lt; place &lt; len(ordered)</code> refuses a count that would leave either side empty. The split
          itself checks again because moving a whole day can leave training empty too. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/time_split/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: twenty tickets with their days and topics, split_shipped (what shipped: a shuffle and a cut), split_by_time (training before the cutoff day, evaluation from it on), from_the_past and never_seen (what an evaluation set knows of the past, and what is new in it), and a demonstration that prints both splits with those two measures, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/time_split/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: twelve tickets of five days, the worked solution\'s split_by_time, a cutoff_for that returns the day of the first ticket in the list, and four checks for it. Prints NOT OK until the cutoff is found from a share.' },
    { path: 'python/src/time_split/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks how dates and text compare and how round behaves, the shuffle that shipped, the split by time against one made another way (without the date type) for every cutoff, tickets in any order and several on a day, the cutoffs and days that are refused, the two measures, and the practice variation with seven wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/tickets.json', role: 'fixture', language: 'json',
      description: 'The twenty tickets, the share, the seed, and the cutoff exactly as the lesson files define them, the order that the shuffle of that seed gives (a browser cannot make Python\'s random numbers), and the tickets of the practice variation; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of tickets that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of tickets; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: both splits hold back as
        many tickets; by time, no evaluation ticket is older than a training ticket, and as shipped every
        one of them is; and the evaluation set by time has the topic that training never saw, where the
        shuffle has none. Run your copy and compare its output with the expected output above; they must
        match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a ticket whose like arrives later. t16 is the first passkey
        ticket. As shipped it is graded by a router that learned from t17 and t19, which were written one
        day and three days after it.
      </p>
      <p>
        <strong>What shipped, on the same tickets.</strong> All 5 evaluation tickets are older than the
        newest training ticket, and no topic in the evaluation set is new to the router. Nothing in that
        grade says what a new topic will do.
      </p>
      <p>
        <strong>How it was checked.</strong> Of 2,000 random sets of tickets generated from a fixed seed, 1,996 span
        at least two days. On those, the split equals one made another way, without the date type, and no day is on both
        sides. Then a simulated history: 15,000 tickets over 150 days, of which one in four belongs to a
        burst, a new feature or an incident, that lasts three to ten days. A router answers with the topic it saw
        most often for a phrase. Of the first 120 days, hold out a shuffled fifth of the tickets and train on the
        rest. The router gets 95.0% of the held-out tickets right. Train instead on the first 96 days and grade on
        the next 24, and it gets 77.0% right. In the 30 days after, the router trained on everything on hand is right for
        77.2%. Four other seeds of the shuffle say between 95 and 96%.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: three settings, twenty tickets, a helper that reads a day, the split
        that shipped, the split by time, two measures, two small helpers, and a demonstration. Here is its
        Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>date.fromisoformat.</strong> <code>date.fromisoformat(&quot;2026-03-23&quot;)</code> turns
          the text into a date, and raises <code>ValueError</code> for text that is no day.
        </li>
        <li>
          <strong>Dates compare in order of time.</strong> <code>day_of(ticket) &lt; first</code> asks
          whether one day is before another. Text sorts in that order only while every day is written the
          same way, with two digits for the month and the day.
        </li>
        <li>
          <strong>Two results.</strong> <code>return train, evaluation</code> returns both lists, and{' '}
          <code>train, evaluation = split_by_time(...)</code> gives each a name of its own.
        </li>
        <li>
          <strong>A copy.</strong> <code>list(tickets)</code> makes a new list of the same tickets, so
          that the shuffle does not disturb the list it was given.
        </li>
        <li>
          <strong>random.Random(seed).</strong> A generator of its own with a seed. Its{' '}
          <code>shuffle</code> puts a list into the same order on every run.
        </li>
        <li>
          <strong>round.</strong> <code>round(len(shuffled) * share)</code> is a whole number to cut at.
          At exactly a half, <code>round</code> goes to the even number.
        </li>
        <li>
          <strong>sorted with a key.</strong> <code>key=lambda each: (day_of(each), each[&quot;id&quot;])</code>{' '}
          sorts by day, and by id inside a day.
        </li>
        <li>
          <strong>not on a list.</strong> An empty list counts as false, so{' '}
          <code>if not train or not evaluation</code> is true when either side has no ticket.
        </li>
        <li>
          <strong>A set.</strong> <code>seen.add(topic)</code> and <code>topic not in seen</code>. A set
          holds a topic once, and looking one up is quick.
        </li>
        <li>
          <strong>or for a default.</strong> An empty text counts as false as well, so{' '}
          <code>&apos; &apos;.join(...) or &apos;none&apos;</code> gives the word none when there is
          nothing to join.
        </li>
      </ol>
      <p><strong>Trace three tickets</strong> through both splits.</p>
      <table>
        <thead><tr><th>ticket</th><th>day</th><th>topic</th><th>as shipped</th><th>by time</th></tr></thead>
        <tbody>
          <tr><td>t13</td><td>2026-03-18</td><td>login</td><td>evaluation</td><td>training</td></tr>
          <tr><td>t16</td><td>2026-03-23</td><td>passkey</td><td>evaluation</td><td>evaluation</td></tr>
          <tr><td>t17</td><td>2026-03-24</td><td>passkey</td><td>training</td><td>evaluation</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The cutoff is a day, not a count, so that no day is cut in
        two: the tickets of one day are the most alike. The days are compared as dates, not as text. Each
        side comes back in order of time, whatever the order of the list. An empty side is refused,
        because a router that is trained on nothing, or graded on nothing, is a mistake that makes no
        noise. And <code>split_shipped</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> A model that will be used on tomorrow&apos;s data is
        graded on data from after everything it learned from. The limits: the newest data is spent on
        grading, so train again on everything before you ship, and expect about the grade you measured.
        One period stands for the future, and an unusual month gives an unusual grade. The first days
        after a cutoff are the easiest, because what began before it is still going on: in the simulated
        history the router is right for 81.9% of the tickets of the first week and for 75.0% of the rest.
        And when the tickets of one customer span the cutoff, split by group as well.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <TimeSplitViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own tickets at a reading pace: about thirty-one
          seconds in all. The top row has the twenty tickets, dropping in in order of time, a week to a
          group, and a purple band under the three tickets of the new topic. The second row is the split
          that shipped: the tickets land in the order the shuffle drew them, and after a pause at the cut,
          the five held back for evaluation land with an amber band, spread over all four weeks. Then a
          white line runs back in time from the newest training ticket, t20, and a red outline grows around
          each evaluation ticket it passes, as older than that ticket. The third row is the split by time:
          a green line is drawn before 2026-03-23, the tickets before it are for training, and a green band
          marks the five after it. The same check from t15, the newest training ticket by time, passes no
          evaluation ticket. Lines at the bottom say what each evaluation set knows of the
          past, and the last step gives the result of the practice variation. Step through with the
          buttons. The figure rests for two minutes before it plays again, and the motion setting in the
          site header can slow or stop it. Every result comes from the same functions run in the browser
          and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'A shuffle and a cut (what shipped)',
      preferWhen: 'The examples do not depend on when they were made, and the model will not meet newer data than it learned from: a fixed benchmark, for one.',
      cost: 'On data that changes with time, the grade is a grade of the past: 95.0% promised and 77.2% delivered in the simulated history.',
    },
    {
      name: 'A split at a day (this lesson)',
      preferWhen: 'The model will meet data from after its training, as nearly every model that serves does.',
      cost: 'The newest data is spent on grading, and one period stands for the future: an unusual month gives an unusual grade.',
    },
    {
      name: 'Several cutoffs, one after another (walk-forward evaluation)',
      preferWhen: 'One evaluation period is too noisy to decide on: train up to each of several days, and grade on the weeks after each.',
      cost: 'As many training runs as cutoffs, and the earlier runs learn from less.',
    },
  ],
};

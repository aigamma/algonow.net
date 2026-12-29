import CodeBlock from '../../src/components/CodeBlock.jsx';
import AsOfViz from './visuals/AsOfViz.jsx';
import solutionSource from './python/src/as_of/solution.py?raw';
import starterSource from './python/src/as_of/starter.py?raw';
import answerSource from './python/src/as_of/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import tiersFixture from './python/fixtures/tiers.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit trains a model that says how likely a ticket is to be escalated. One of
        its inputs is the support tier of the customer, and the training set was built
        by joining every ticket with the customer table as it is today. But support
        moves a customer to the priority tier after an escalation. So the tier of
        today is partly a result of what the model is asked to predict, and in the
        training set a standard customer hardly ever escalates. In the measurement
        below, a rule made from that set promised to find 289 of 448 escalations and
        found 114 of 246.
      </p>
      <p>
        <strong>The action to practice:</strong> join each example with the value it
        had then. The rule fits in three sentences:
      </p>
      <ul>
        <li>Keep the history of a value, and not only its latest state.</li>
        <li>For each example, take the last change from before the day of the example: a change on the day itself may have come after it, so it does not count.</li>
        <li>When there is no earlier change, the value is not known: say so, and never take a later one.</li>
      </ul>
      <p>
        <strong>Input.</strong> Eleven tickets with their day and whether they
        escalated, and for each of five customers the days on which its tier changed.
        All of it is inline.
      </p>
      <table>
        <thead><tr><th></th><th>standard tickets that escalated</th><th>priority tickets that escalated</th><th>tier not known</th></tr></thead>
        <tbody>
          <tr><td>as shipped: the tier of today</td><td>1 of 4</td><td>4 of 7</td><td>0</td></tr>
          <tr><td>with the rule: the tier from before the day</td><td>4 of 7</td><td>1 of 3</td><td>1</td></tr>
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
        Change one behavior. A change of tier is not always written down on the day
        it comes into force. Support raised acme on March 12 and wrote it down on
        March 20. On March 15 the model that scored a ticket of acme still read
        standard, so that is what the training row has to say too. And a change that
        is planned ahead is on record before it is in force. As the practice file is
        written, <code>on_record</code> gives the tier that was in force when a day
        began, whenever that was written down. Change it so that it gives what the
        record said when the day began: of the changes that had come into force
        before the day and were written down before the day, the last one. The file
        below has three customers, nine tickets, <code>on_record</code> as shipped,
        and five checks at the bottom; as shipped it prints <code>NOT OK</code> and
        stops.
      </p>
      <p>
        <strong>Expected result.</strong> 3 of 9 tickets get another tier from the record than from what was in force: t04, t05, t08
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          Two lines are new: a change that was written down on the day or later is
          passed over with <code>continue</code>, and the loop goes on. The mistake
          to look for is <code>break</code> in that place: a change that was written
          down late does not end the search, because a later change may have been
          written down in time. The other mistakes are to look only at the day a
          change was written down, which takes a planned change too early, and to
          take the change that was written down last, which is not always the one
          that came into force last. In the seeded world, where a raise is written
          down up to nine days late, 19 of 2,151 training tickets fall into such a
          gap. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/as_of/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own eleven tickets and the tiers of five customers over time. Runs alone.' },
    { path: 'python/src/as_of/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until a change counts only once it is written down.' },
    { path: 'python/src/as_of/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the tickets of the lesson and on small inputs made for one purpose each, and checks the practice variation with four wrong versions of it. The same functions in a seeded world, where a training set is built both ways, are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/tiers.json', role: 'fixture', language: 'json', source: tiersFixture,
      description: 'The tickets and the changes of tier as the files define them, with those of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that a
        change does not count on its own day and counts from the day after; that the
        ticket of elm from the day elm was raised is a standard ticket; that a ticket
        from before the first record has no tier; that long after the last change the
        rule gives the tier of today; and both tables. Run your copy and compare its
        output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is the simplest join there is: one row for
        each customer, and it is right for every value that never changes. Nothing
        fails, and no number looks wrong. The table as shipped even looks better than
        the true one, because the tier of today knows how each story ended.
      </p>
      <p>
        <strong>What shipped, on the same tickets.</strong> As shipped: 1 of 4
        standard tickets and 4 of 7 priority tickets escalated. With the rule: 4 of 7
        and 1 of 3, and 5 of the 11 tickets had another tier then.
      </p>
      <p>
        <strong>How it was checked.</strong> The measurement is a seeded world: 600
        customers and 3,258 tickets over 360 days, in which support raises a customer
        after an escalation four times in five, on the same day or up to five days
        later. All of it is made up. As shipped, 828 of the 2,151 tickets of the first
        240 days got a tier that the customer did not have then: 365 of the 689 from
        the first 80 days, and 174 of the 743 from the last 80. An urgent ticket of a
        standard customer escalated 8 times in 100 in that table, 40 times in 100
        with the rule, and 32 times in 100 in the 120 days that followed. A rule that
        sends a ticket to a senior agent when its share is over a quarter promised
        289 of 448 escalations as shipped and found 114 of 246 afterwards; made with
        the tier from before the day, it found 173 of the 246. In a second world,
        where a raise has nothing to do with the tickets and a priority customer
        escalates less, the table as shipped was blurred the other way: it sent 392
        tickets afterwards where the rule sent 272.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the history of each tier, the tickets,{' '}
        <code>latest</code>, <code>as_of</code>, <code>as_shipped</code>,{' '}
        <code>by_the_rule</code>, <code>counted</code>, <code>report</code>, and a
        demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>Days as text that compare.</strong> A day written as{' '}
          <code>"2026-03-09"</code>, with two digits for the month and the day,
          compares as text in the order of time, so <code>{'changed >= day'}</code>{' '}
          needs no date type.
        </li>
        <li>
          <strong>A dictionary of lists of pairs.</strong>{' '}
          <code>HISTORY["acme"]</code> is the list of changes of one customer, each a
          pair of a day and a tier.
        </li>
        <li>
          <strong>An index of -1.</strong> <code>history[-1]</code> is the last
          change, and <code>history[-1][1]</code> its tier: the tier of today.
        </li>
        <li>
          <strong>A loop that keeps the last value before a <code>break</code>.</strong>{' '}
          <code>tier</code> begins as <code>None</code> and takes the tier of each
          change until one is on the day or later. What it holds then is the answer.
        </li>
        <li>
          <strong><code>None</code> for not known, and <code>is None</code>.</strong>{' '}
          A ticket from before the first record keeps <code>None</code>, and the
          demonstration asks for it with <code>is None</code>.
        </li>
        <li>
          <strong><code>zip</code> walks two lists together.</strong> The rows as
          shipped and the rows of the rule are in the same order, so{' '}
          <code>zip</code> gives them pair by pair.
        </li>
        <li>
          <strong>A list inside a dictionary, changed in place.</strong>{' '}
          <code>counts[tier]</code> is a list of two numbers, and{' '}
          <code>{'counts[tier][1] += 1'}</code> changes it where it is.
        </li>
        <li>
          <strong><code>get</code> with a default, <code>join</code>, and assert
          with a message.</strong> <code>{'counts.get(tier, [0, 0])'}</code> gives a
          tier with no ticket two zeros.
        </li>
      </ol>
      <p><strong>Trace three tickets of acme and one of delta.</strong> Acme changed on January 5 and March 12, and delta on February 2.</p>
      <table>
        <thead><tr><th>ticket</th><th>day</th><th>changes before the day</th><th>tier with the rule</th><th>tier as shipped</th></tr></thead>
        <tbody>
          <tr><td>t02, acme</td><td>February 3</td><td>January 5, standard</td><td>standard</td><td>priority</td></tr>
          <tr><td>t05, acme</td><td>March 9</td><td>January 5, standard</td><td>standard</td><td>priority</td></tr>
          <tr><td>t09, acme</td><td>April 8</td><td>January 5, standard; March 12, priority</td><td>priority</td><td>priority</td></tr>
          <tr><td>t01, delta</td><td>January 28</td><td>none</td><td>not known</td><td>standard</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> A change on the day of a ticket does not
        count, because with days and no times nobody can say which came first, and a
        raise that answers an escalation comes after it. In the seeded world 46
        training tickets were opened on the day of a change. 38 of them had
        escalated, and 34 of these would have been counted under the tier that they
        brought about. The other side of that choice was measured too: where a raise counts from its
        own day, the rule is a day behind for the 13 tickets of such a day. With
        times in place of days, the last change before the moment of the ticket is
        exact. And a tier that is not known stays <code>None</code>, because the
        nearest guess is a later value, which is the fault again.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> A training row may hold only
        what was known when the example happened. The same loop serves prices, plans,
        limits, and any other value that changes. A faster search needs care: with{' '}
        <code>bisect</code> the place of the last earlier change is{' '}
        <code>{'bisect_left(days, day) - 1'}</code>, and for a ticket from before the
        first record that is -1, which in Python is no error but the last change.
        Without a check, 83 training tickets of the seeded world got the tier of
        today that way. The limits: the history must exist. A table that keeps only the latest
        state cannot be asked what it said in March, and then the choice is to start
        keeping changes, or copies of the table. And the day of a change is not
        always the day it was written down, which is the practice variation.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <AsOfViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. A line for each of the five customers runs over the
          days, dark while the customer is standard and light from the day it is
          priority. A mark on a line is a ticket, and a tall mark is one that
          escalated. Over each mark, in red, stands the tier that the ticket gets as
          shipped: the tier at the right end of its line. Under it, in green, stands
          the tier from before its day: the line that leads up to the mark. A red bar
          marks the five tickets for which the two differ. Three lines give the
          results, and a last line the practice variation. In motion, the name of
          each customer drops into its place as its line grows from the first
          record to today, and the marks of its tickets grow from the line; the
          tiers drop in over and under the marks one after another, each red bar
          grows from its middle, and the lines of text rise in. Rings close on the
          light ends of the customers that are priority today; on the tickets that
          are priority as shipped; on what each table says of a tier, with the
          marks of the tickets that escalated; on the line that leads up to each
          mark, as its tier comes, and on the ticket opened on the day elm was
          raised; on the three tickets that escalated while their customer was
          still standard, and on the tier that is not known; and on what the
          practice changes. Step through with the buttons. The figure rests for
          two minutes before it plays again, and the motion setting in the site
          header can slow or stop it. Every result comes from the same functions
          in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Join with the table as it is today (what shipped)',
      preferWhen: 'The value never changes, like the day a customer signed up.',
      cost: 'In the seeded world 828 of 2,151 training tickets got a tier that the customer did not have then, and a rule that promised 289 of 448 escalations found 114 of 246.',
    },
    {
      name: 'Join with the last change before the day (this lesson)',
      preferWhen: 'The changes of the value are kept, or can be rebuilt from a log.',
      cost: 'A history for every value that changes, and a tier that is not known for 83 of the training tickets, which have no earlier record. The same rule found 173 of the 246 escalations.',
    },
    {
      name: 'Join with the last copy of the table from before the day',
      preferWhen: 'The source keeps no history, so a copy at fixed times is all there is.',
      cost: 'A whole table for every copy. A copy made every day gave every ticket what the rule gives; one made every 7 days was behind for 16 tickets and one made every 30 days for 63. A copy is never ahead of the day.',
    },
  ],
};

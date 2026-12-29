import CodeBlock from '../../src/components/CodeBlock.jsx';
import ThresholdChoiceViz from './visuals/ThresholdChoiceViz.jsx';
import solutionSource from './python/src/threshold_choice/solution.py?raw';
import starterSource from './python/src/threshold_choice/starter.py?raw';
import answerSource from './python/src/threshold_choice/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import ticketsFixture from './python/fixtures/tickets.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s assistant gives every ticket a score, and a ticket is flagged as urgent when its
        score reaches a threshold. The team had 24 labeled tickets, tried nine thresholds, kept the
        one with the most right decisions, and reported its accuracy on those same 24 tickets. The
        number was the best of nine tries on the tickets that the tries were made on, so it was too
        high, and the next week&apos;s tickets showed it.
      </p>
      <p>
        <strong>The action to practice:</strong> choose on one set, and report on another. The rule
        fits in three sentences:
      </p>
      <ul>
        <li>Split the labeled tickets once, before looking at any result: one part to choose on, and one part to report on.</li>
        <li>Try the thresholds on the first part only, and keep the best.</li>
        <li>Report the accuracy of that one threshold on the second part, which the choice never saw.</li>
      </ul>
      <p>
        <strong>Input.</strong> 24 tickets, each a score and whether it was urgent, and the nine
        thresholds from 0.1 to 0.9. All of it is inline. The first twelve tickets are for choosing,
        and the other twelve for the report.
      </p>
      <table>
        <thead><tr><th>part</th><th>tickets</th><th>urgent</th><th>used for</th></tr></thead>
        <tbody>
          <tr><td>the first 12</td><td>12</td><td>4</td><td>choosing the threshold</td></tr>
          <tr><td>the other 12</td><td>12</td><td>7</td><td>the report</td></tr>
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
        Change one behavior. The two kinds of wrong decision do not cost the same: an urgent ticket
        that is not flagged waits in the wrong line, which costs five times what a false alarm
        costs. As the practice file is written, the worth of a threshold is the number of its right
        decisions, so both kinds count alike. Change <code>worth</code> so that it is minus the cost
        of the wrong decisions: <code>MISS</code> for each urgent ticket that is not flagged, and{' '}
        <code>ALARM</code> for each flagged ticket that is not urgent. The file below has the
        tickets, the two costs, <code>worth</code> as shipped, a <code>best_threshold</code> that
        keeps the candidate with the highest worth, and four checks at the bottom; as shipped it
        prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> A right decision costs nothing. Add up the cost in a loop, and give
        back minus the sum, so that the threshold with the highest worth is still the best one.
      </p>
      <p>
        <strong>Expected result.</strong> On the first twelve tickets the best threshold is 0.4 and
        not 0.7, and on the other twelve it costs 2 where 0.7 costs 20.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The loop looks at each ticket once. <code>urgent and not flagged</code> is a miss, and{' '}
          <code>flagged and not urgent</code> is a false alarm; a ticket can be neither, and then it
          adds nothing. The sum is given back with a minus sign, so{' '}
          <code>best_threshold</code> needs no change: the highest worth is the lowest cost. With a
          miss at five times a false alarm, the best threshold on the first twelve tickets is 0.4,
          lower than before, because flagging a few tickets too many is cheaper than missing one.
          On the other twelve it costs 2, where the threshold that had the most right decisions
          costs 20. There are three mistakes to look for: letting a false alarm cost nothing; paying
          for right decisions, which changes the worth of every threshold by another amount; and
          writing <code>=</code> where <code>+=</code> is meant, so that only the last cost is kept.
          The split stays as it was: the costs are counted for the report on the part that the
          choice never saw. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/threshold_choice/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: 24 tickets with a score and a label, nine thresholds, right (the right decisions of a threshold), accuracy (their share), best_threshold (the first candidate with the most right decisions), report_shipped (what shipped: chosen and reported on the same tickets), report (chosen on one part and reported on the other), and a demonstration that prints the right decisions of every threshold on each part and what is reported both ways. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/threshold_choice/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the tickets, the cost of a miss and of a false alarm, worth as shipped, a best_threshold that uses it, and four checks. Prints NOT OK until the worth of a threshold is minus the cost of its wrong decisions.' },
    { path: 'python/src/threshold_choice/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the right decisions of every threshold against a count by the four kinds of decision, the accuracy, the choice of the first best candidate, what each way reports, the limits of a report on twelve tickets, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/tickets.json', role: 'fixture', language: 'json', source: ticketsFixture,
      description: 'The thresholds, the place of the split, and the 24 tickets exactly as solution.py defines them, with the two costs of the practice variation; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the threshold that
        shipped is 0.5 and the threshold of the rule is 0.7; a threshold looks better on the tickets
        that it was chosen on; and 0.7 decides 11 of the first twelve rightly and 8 of the other
        twelve. Run your copy and compare its output with the expected output above; they must match
        line for line.
      </p>
      <p>
        <strong>The failure case</strong> is in the table of the output. On the first twelve
        tickets, 0.7 is the best threshold, with 11 right. On the other twelve the same threshold
        gets 8 right, and 0.5 would have been the best. The best of nine tries on a small set is
        partly luck, and the luck does not come along to the next set.
      </p>
      <p>
        <strong>What shipped, on the same tickets.</strong> The threshold 0.5, with 20 of 24 right:
        83.3 percent, reported on the tickets that it was chosen on. With the rule: the threshold
        0.7, 91.7 percent on the twelve tickets that it was chosen on, and 66.7 percent on the twelve
        that it never saw.
      </p>
      <p>
        <strong>How it was checked.</strong> The tickets of the lesson are one draw from a known
        model of scores, in which the accuracy that a threshold really has can be worked out: the
        best one is 0.6, with 76.6 percent. Then 5,000 draws of 24 tickets. What shipped reported
        80.7 percent on average, for thresholds that are really worth 73.5 percent: 7.2 points too
        much, and too much in 4,259 of the 5,000 draws. The rule reported 71.8 percent on average for
        thresholds that are worth 71.6 percent. The rule has two prices, and both were measured: a
        report on twelve tickets moves by nearly fifteen points from draw to draw, and a threshold
        chosen on twelve tickets is worth 1.9 points less than one chosen on 24.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the thresholds, the split, 24 tickets, the count of right
        decisions, the accuracy, the choice, what shipped, the report, and a demonstration. Here is
        its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list of pairs.</strong> Each ticket is a score and a label, and{' '}
          <code>for score, urgent in tickets</code> takes the pair apart.
        </li>
        <li>
          <strong>A comparison as a value.</strong> <code>flagged = score &gt;= threshold</code>{' '}
          keeps True or False under a name.
        </li>
        <li>
          <strong>Two truth values compared.</strong> <code>flagged == urgent</code> is true when
          both are true or both are false: a right decision.
        </li>
        <li>
          <strong>A guard.</strong> <code>if not tickets</code> is true for an empty list, and{' '}
          <code>raise ValueError(...)</code> stops with a message where a division by zero would
          have stopped without one.
        </li>
        <li>
          <strong>The best so far.</strong> <code>best = None</code> before the loop, and{' '}
          <code>if best is None or ...</code> inside it: the first candidate is taken, and a later
          one only when it is strictly better.
        </li>
        <li>
          <strong>Two and three values returned.</strong> <code>report</code> gives back the
          threshold and two accuracies, and one line with three names takes them.
        </li>
        <li>
          <strong>A slice.</strong> <code>TICKETS[:SPLIT]</code> is the first twelve, and{' '}
          <code>TICKETS[SPLIT:]</code> the rest.
        </li>
        <li>
          <strong>A function that calls a function.</strong> <code>accuracy</code> uses{' '}
          <code>right</code>, and <code>report</code> uses both.
        </li>
        <li>
          <strong>A share as a percentage.</strong> <code>{'{seen:.1%}'}</code> prints 0.9167 as
          91.7%.
        </li>
        <li>
          <strong>A tuple compared.</strong> <code>(shipped_threshold, threshold) == (0.5, 0.7)</code>{' '}
          checks two values at once.
        </li>
      </ol>
      <p><strong>Trace three thresholds</strong> through the three sets.</p>
      <table>
        <thead><tr><th>threshold</th><th>right of all 24</th><th>right of the first 12</th><th>right of the other 12</th><th>what it is</th></tr></thead>
        <tbody>
          <tr><td>0.5</td><td>20</td><td>9</td><td>11</td><td>the best on all 24: what shipped</td></tr>
          <tr><td>0.6</td><td>19</td><td>9</td><td>10</td><td>the best under the model that the tickets were drawn from</td></tr>
          <tr><td>0.7</td><td>19</td><td>11</td><td>8</td><td>the best on the first 12: what the rule chooses</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The split is made by place, before any count, so that
        nothing about the results can decide who is in which part. The report part is used once: as
        soon as a second threshold is tried on it, it has become a part to choose on. The threshold
        that is reported is the one that was chosen, even where another would have looked better on
        the report part. A tie goes to the first candidate, so that the same tickets always give the
        same threshold. And <code>report_shipped</code> stays in the file, because it is what
        shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Whatever was used to choose, a threshold, a
        prompt, or a model, cannot also say how good the choice is. The limits: the honest number
        costs data. A report on twelve tickets moves by one ticket in twelve, more than eight points,
        and the threshold was chosen on half of what was there. With few labeled tickets, the same
        idea can be turned around several times, each part taking its turn as the report part, which
        costs more runs. And the report says how the threshold does on tickets like these: if next
        month&apos;s tickets are of another kind, no split of this month&apos;s will show it.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ThresholdChoiceViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own 24 tickets at a reading pace: about
          thirty-one seconds in all. The tickets are dots on two lines of scores, the first twelve
          above and the other twelve below; an urgent ticket is a filled dot. Under the lines, the
          right decisions of the nine thresholds are written, on all 24, on the first twelve, and on
          the other twelve. A red line marks the threshold that shipped, 0.5, through both parts,
          and its count of 20 turns red. A green line marks the threshold of the rule, 0.7, on the
          first part, where it has 11 right. Then the green line runs on into the other part, the
          four tickets that it decides wrongly there get a red ring, and its count of 8 turns green.
          Lines at the bottom give what each way reports, and the last step gives the result of the
          practice variation. In motion, the tickets drop onto their lines, a dim cursor steps
          from threshold to threshold as each column of counts drops in, each threshold line is
          drawn down from its top, the rings close in on the counts that decide each way, and at
          the totals the 11, the 8, and the 20 that shipped are ringed in turn. Step through with
          the buttons. The figure rests for two minutes before
          it plays again, and the motion setting in the site header can slow or stop it. Every result
          comes from the same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Choose and report on the same tickets (what shipped)',
      preferWhen: 'Nothing was chosen: the threshold was fixed before the tickets were looked at, so the tickets only measure it.',
      cost: 'The report is the best of the tries on the tickets that the tries were made on: 7.2 points too high on average in the simulated draws, and too high in 4,259 of 5,000.',
    },
    {
      name: 'Choose on one part, report on the other (this lesson)',
      preferWhen: 'Something is chosen by trying, and the number that is reported will be used to decide or to promise.',
      cost: 'Each job gets half of the tickets: the report on twelve moves by nearly fifteen points from draw to draw, and the threshold is worth 1.9 points less than one chosen on all 24.',
    },
    {
      name: 'Every part takes its turn as the report part',
      preferWhen: 'Labeled tickets are few, and the choice can be repeated several times without much cost.',
      cost: 'More runs and more code, and the average that comes out describes the way of choosing and not one threshold: the threshold to ship still has to be chosen once more.',
    },
  ],
};

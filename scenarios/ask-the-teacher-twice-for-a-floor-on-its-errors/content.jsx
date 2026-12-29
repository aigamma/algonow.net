import CodeBlock from '../../src/components/CodeBlock.jsx';
import AskTwiceViz from './visuals/AskTwiceViz.jsx';
import solutionSource from './python/src/ask_twice/solution.py?raw';
import starterSource from './python/src/ask_twice/starter.py?raw';
import answerSource from './python/src/ask_twice/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import askingsFixture from './python/fixtures/askings.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit distills a ticket classifier from a large teacher model, and the
        teacher does not always give the same answer. Before the labels of a whole
        run were bought, the teacher was asked twice about twenty tickets. It gave
        the same label twice for 17 of them, and the plan said that 85 percent of
        its labels are right. Checked by hand, the first asking was right for 70
        percent: a label that comes twice can be wrong twice. In the measurement
        below, a reading like the plan's said that 8.3 percent of the labels are
        wrong where 12.7 percent were.
      </p>
      <p>
        <strong>The action to practice:</strong> ask the teacher twice, and read
        what differs as a floor under its errors. The rule fits in three sentences:
      </p>
      <ul>
        <li>Count the tickets whose two labels differ.</li>
        <li>Where two labels differ, at least one of them is wrong: that count, of all labels of both askings, is a floor under the share of wrong labels.</li>
        <li>Where the two labels are the same, nothing is known: that part is checked by hand.</li>
      </ul>
      <p>
        <strong>Input.</strong> Twenty tickets with the label of the first asking,
        the label of the second asking, and a label that a support lead wrote by
        hand afterwards. All of it is inline.
      </p>
      <table>
        <thead><tr><th>reading</th><th>wrong labels</th><th>of</th></tr></thead>
        <tbody>
          <tr><td>the plan, as shipped</td><td>15.0%</td><td>the 3 tickets that differ, of 20</td></tr>
          <tr><td>the floor of the rule</td><td>7.5% or more</td><td>3 of the 40 labels</td></tr>
          <tr><td>by hand</td><td>27.5%</td><td>11 of the 40 labels</td></tr>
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
        Change one behavior. The teacher was asked a third time about the same
        twenty tickets. As the practice file is written,{' '}
        <code>at_least_wrong</code> looks at the first two askings and counts the
        tickets whose two labels differ. Change it so that it counts for any number
        of askings: of the labels that one ticket got, at most the most frequent one
        is right, so all the others are wrong. <code>zip(*askings)</code> gives the
        labels of one ticket at a time, and <code>labels.count(label)</code> says
        how often one of them is there. The file below has the three askings,{' '}
        <code>differing</code>, <code>at_least_wrong</code> as shipped, and four
        checks at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> at least 5 of the 60 labels are wrong: 8.3% or more
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The star in <code>zip(*askings)</code> hands the lists of the list to{' '}
          <code>zip</code> one by one, so the loop gets a tuple with the labels of
          one ticket: three labels for three askings.{' '}
          <code>labels.count(label)</code> counts how often a label is in that
          tuple, and <code>max</code> keeps the largest count. Whatever the right
          label is, no more labels of the ticket than that can be right, so the
          others are wrong. For two askings this is the count of the worked
          example. In the measurement, three, five, and nine askings gave floors of
          4.1, 4.5, and 4.8 percent, where 12.7 percent of the labels were wrong:
          more askings find more of the tickets about which the teacher is torn,
          and none of its habits. Everything outside the marked region is the
          practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/ask_twice/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own twenty tickets. Runs alone.' },
    { path: 'python/src/ask_twice/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until the floor is counted for any number of askings.' },
    { path: 'python/src/ask_twice/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the twenty tickets of the lesson and on small inputs made for one purpose each, and checks the practice variation with four wrong versions of it. The same functions on a seeded teacher that is asked nine times about 6,000 tickets are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/askings.json', role: 'fixture', language: 'json', source: askingsFixture,
      description: 'The labels of the two askings and the labels by hand as the file defines them, with the third asking of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        three of twenty tickets got two labels; the share that the plan took for
        right; the floor; the two pairs; that by hand the first asking is wrong six
        times, and both askings eleven times; that the floor holds; that four
        tickets got the same wrong label twice; that one asking differs from itself
        nowhere; that a pair is in one order; and that the key puts the largest
        count first. Run your copy and compare its output with the expected output
        above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a habit. A teacher that files a refund
        under billing does so at every asking: the two labels are the same, the plan
        counts them as right, and no further asking shows the mistake. Three of the
        four tickets with the same wrong label twice are refunds under billing.
      </p>
      <p>
        <strong>What shipped, on the same tickets.</strong> 85.0 percent of the
        labels called right, where the first asking is right for 70.0 percent by
        hand. The floor says that 7.5 percent are wrong or more, and 27.5 percent
        are.
      </p>
      <p>
        <strong>How it was checked.</strong> The measurement is a seeded teacher and
        6,000 tickets of four labels. The teacher is sure of four tickets in five,
        torn between two labels for about one in eight, and of a wrong habit for
        about one in twelve, and all of it is made up. Two askings differ for 498
        tickets, so the floor is 4.15 percent of the labels. 12.66 percent are
        wrong, and 1,020 of the 1,519 wrong labels are in tickets that got the same
        label twice. Read as the plan read it, the same two askings say 8.3
        percent. For a teacher that errs by chance alone that reading says 10.97
        percent where 7.65 are wrong, and for one that errs by habit alone 4.2
        percent where 14.23 are: it errs in both directions. The floor held for
        every pair of askings of all three teachers. On 200 tickets it came out
        between 2.25 and 6.25 percent in 950 of 1,000 draws.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the labels, <code>differing</code>,{' '}
        <code>right_as_shipped</code>, <code>wrong_at_least</code>,{' '}
        <code>by_count</code>, <code>wavering</code>, <code>told</code>,{' '}
        <code>wrong</code>, <code>hidden</code>, and a demonstration. Here is its
        Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong><code>zip</code> in the <code>for</code> line.</strong>{' '}
          <code>for one, two in zip(first, second, strict=True)</code> gives the two
          labels of one ticket at a time. With <code>strict=True</code> lists of
          two lengths stop the loop with an error; plain <code>zip</code> ends
          quietly with the shorter one.
        </li>
        <li>
          <strong>A count in a loop.</strong> <code>if one != two</code>, and{' '}
          <code>count += 1</code>.
        </li>
        <li>
          <strong>A pair in one order as a key.</strong>{' '}
          <code>tuple(sorted((one, two)))</code>: <code>sorted</code> gives a list,
          and <code>tuple</code> makes of it a value that can be a key of a
          dictionary. Billing with refund and refund with billing are then one
          pair.
        </li>
        <li>
          <strong>Counting with <code>get</code>.</strong>{' '}
          <code>counts[pair] = counts.get(pair, 0) + 1</code> begins at nothing
          for a pair that is new.
        </li>
        <li>
          <strong><code>sorted</code> with a key function.</strong>{' '}
          <code>by_count</code> returns <code>(-count, pair)</code>. The minus sign
          puts the largest count first, and equal counts come by name.
        </li>
        <li>
          <strong>A pair inside a pair, taken apart.</strong>{' '}
          <code>for (one, two), count in pairs</code>.
        </li>
        <li>
          <strong><code>.1%</code> in an f-string</strong> prints a share as a
          percentage with one decimal. And assert with a message.
        </li>
      </ol>
      <p><strong>Trace the count</strong> for five of the twenty tickets.</p>
      <table>
        <thead><tr><th>ticket</th><th>first</th><th>second</th><th>what two askings say</th><th>by hand</th></tr></thead>
        <tbody>
          <tr><td>6</td><td>billing</td><td>refund</td><td>one of the two is wrong</td><td>refund: the first is wrong</td></tr>
          <tr><td>8</td><td>access</td><td>bug</td><td>one of the two is wrong</td><td>access: the second is wrong</td></tr>
          <tr><td>18</td><td>refund</td><td>billing</td><td>one of the two is wrong</td><td>billing: the first is wrong</td></tr>
          <tr><td>3</td><td>billing</td><td>billing</td><td>nothing</td><td>refund: both are wrong</td></tr>
          <tr><td>14</td><td>access</td><td>access</td><td>nothing</td><td>bug: both are wrong</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The floor is counted in the labels of
        both askings, 3 of 40, because the rule cannot say which of two labels is
        the wrong one. It is a floor and not an estimate, because it holds whatever
        the right labels are: by hand, 11 labels are wrong. The lists are walked
        with <code>strict=True</code>, because one missing label would move every
        later label to another ticket. And the pairs are kept, because they say
        what to do next: the labels that the teacher confuses are the ones to
        define in its prompt, and to check by hand first.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> What two runs of one thing
        disagree on is a floor under its errors. The limits: the floor shows no
        habit. In the measurement two of three wrong labels were in tickets with the
        same label twice. A teacher that gives the same answer every time has a
        floor of nothing, and may still be wrong. The floor is of both askings
        together: of two labels that differ, the first can be the right one every
        time. And on few tickets it scatters, as on the 200 above.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <AskTwiceViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. Each of the twenty columns is a ticket, with the
          label of the first asking and of the second; the columns drop in from the
          left. A red mark grows under the 17 tickets with the same label twice,
          which shipped as right, and a green mark under the 3 that differ, of which
          one label is wrong at the least; a ring marks each of the three. A line
          names the pairs between which the teacher wavers, and rings mark the
          tickets of each pair. Then the labels by hand drop in under them, and the
          cells of the wrong labels go dark: both labels of four tickets with a red
          mark, which rings mark one by one. Three bars on one scale grow to compare
          the share of wrong labels as the plan has it, at the least, and by hand,
          and a ring marks the first and the last once each is whole. Three lines
          give the results, and a last line the practice variation. Step through
          with the buttons. The figure rests for
          two minutes before it plays again, and the motion setting in the site
          header can slow or stop it. Every result comes from the same functions in
          the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Read what agrees as what is right (what shipped)',
      preferWhen: 'As a first look at whether a teacher is steady, and never as the share of its labels that are right.',
      cost: 'It erred in both directions: it said 8.3 percent wrong where 12.66 were, 10.97 where 7.65 were, and 4.2 where 14.23 were.',
    },
    {
      name: 'Halve what differs for a floor (this lesson)',
      preferWhen: 'No label by hand is there yet and a run is about to be bought: a floor above what the student can bear stops it.',
      cost: 'A second asking of the sample, and it shows no habit: 4.15 percent where 12.66 were wrong, and no more than 4.84 with nine askings.',
    },
    {
      name: 'Labels by hand on a sample',
      preferWhen: 'The real share of wrong labels decides something, such as whether to distill from this teacher at all.',
      cost: 'A person reads every ticket of the sample, and the sample has to hold tickets with the same label twice: two of three wrong labels were there.',
    },
  ],
};

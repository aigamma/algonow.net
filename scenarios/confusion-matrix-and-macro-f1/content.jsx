import CodeBlock from '../../src/components/CodeBlock.jsx';
import ConfusionViz from './visuals/ConfusionViz.jsx';
import solutionSource from './python/src/confusion_report/solution.py?raw';
import starterSource from './python/src/confusion_report/starter.py?raw';
import answerSource from './python/src/confusion_report/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every number on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit routes each support ticket to a queue with a small classifier. Its evaluation report said 85 percent
        accuracy, and it shipped. The on-call team then found outage tickets waiting in the billing queue. Nothing in
        the report was false: accuracy counts every ticket the same, seven tickets in ten are billing, and a model that
        handles the common class well scores well while the rare class that pages people goes mostly wrong.
      </p>
      <p>
        <strong>The action to practice:</strong> read a classifier&apos;s errors from a confusion matrix, and report
        macro F1 beside accuracy. The rule fits in three sentences:
      </p>
      <ul>
        <li>Count every pair of gold label and predicted label into a table: a row per gold label, a column per answer.</li>
        <li>For each class, recall is its correct count over its row, and precision is its correct count over its column; F1 combines the two.</li>
        <li>Macro F1 is the plain average of the per-class F1 scores, so a class of four tickets weighs as much as a class of fourteen.</li>
      </ul>
      <p>
        <strong>Input.</strong> Twenty tickets, inline as two lists of labels in the same order: what a reviewer said
        each ticket was, and what the router answered.
      </p>
      <table>
        <thead><tr><th>gold label</th><th>tickets</th><th>the router answered</th></tr></thead>
        <tbody>
          <tr><td>billing</td><td>14</td><td>billing 14 times</td></tr>
          <tr><td>outage</td><td>4</td><td>outage once, billing 3 times</td></tr>
          <tr><td>account</td><td>2</td><td>account twice</td></tr>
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
        Change one behavior. Macro F1 gives every class the same weight, which is why it exposed the outage class.
        Dashboards often report <em>weighted</em> F1 instead: each class&apos;s F1 counts in proportion to its
        support, the number of gold tickets it has. Make <code>summarize</code> return the weighted average in place
        of the plain one and watch what the number does. The file below is the worked solution with a check for the
        new behavior at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> In the loop over labels, add <code>scores[label][&quot;f1&quot;]</code> times{' '}
        <code>scores[label][&quot;support&quot;]</code> to the running sum, and divide by <code>total</code>, the
        number of tickets, where the plain average divided by the number of labels.
      </p>
      <p>
        <strong>Expected result.</strong> Router: accuracy 0.85, weighted F1 0.81. Always billing: accuracy 0.70,
        weighted F1 0.58. The three terms are 12.65 for billing, 1.60 for outage, and 2.00 for account, and their sum
        over 20 is 0.8123. The file prints the terms, the two summary lines, the two rejected calls, and{' '}
        <code>OK</code>.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One line of arithmetic changed, and so did what the number can see. Billing contributes 12.65 of the 16.25
          total, so the weighted average sits at 0.81, next to accuracy at 0.85, and the outage class is hidden again.
          Weighted F1 answers &quot;how good is the average ticket&apos;s class&quot;, which follows traffic; macro F1
          answers &quot;how good is the average class&quot;, which is the question to ask when a rare class is the one
          that matters. When every class has the same support the two are equal, and the tests check that. Dividing
          through <code>ratio</code> keeps the guard for an empty evaluation set. Everything outside the marked region
          is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/confusion_report/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: the twenty label pairs, confusion_matrix, ratio, per_class, summarize, and a demonstration that prints the matrix, a row per class, accuracy beside macro F1 for the router and for a router that always answers billing, the two rejected calls, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/confusion_report/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution with a check for a support-weighted F1. Prints NOT OK until summarize weights each class by its support.' },
    { path: 'python/src/confusion_report/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone, checks every count and score against exact fractions counted straight from the label pairs on the lesson tickets and on seeded random label lists, the zero guards and rejected inputs, the practice variation, and what accuracy and macro F1 each say about the router and the always-billing baseline; pins the animation fixtures to the solution.' },
    { path: 'python/fixtures/tickets.json', role: 'fixture', language: 'json',
      description: 'The labels, the gold list, and the router list exactly as the lesson files define them; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of support tickets, each with its own three classes, that the animation counts after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of tickets; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the outage row reads 3 billing, 1
        outage, 0 account; outage recall is 0.25 with precision 1.00; accuracy is 0.85 for the router and 0.70 for
        always billing; and macro F1 separates the two by more than 0.45. Run your copy and compare its output with
        the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure cases.</strong> Lists of different lengths raise a <code>ValueError</code> from{' '}
        <code>zip</code> itself, because <code>strict=True</code> refuses to pair nineteen answers with twenty labels
        and silently drop one. A label that is not in the list raises one from the function, naming the pair: the
        misspelled <code>&apos;outtage&apos;</code> could otherwise be counted as a separate class. The demonstration prints both as rejected lines.
      </p>
      <p>
        <strong>What shipped, on the same tickets.</strong> Accuracy is 17 of 20, or 0.85. The outage row shows where
        the other three went: all three are outage tickets answered as billing, so outage recall is one in four.
        Billing&apos;s recall is 1.00, which is exactly what accuracy rewards. A router that answers billing to every
        ticket scores 0.70 on accuracy, only 0.15 below the real one, and 0.27 on macro F1, 0.49 below: more than
        three times the gap. The tests check every score against fractions counted straight from the label pairs,
        without a matrix, on these tickets and on three hundred seeded random label lists, and confirm that repairing
        only the outage class moves macro F1 by 0.23 where it moves accuracy by 0.15.
      </p>
      <p>
        <strong>A share of nothing.</strong> The always-billing router never answers outage, so outage precision is
        zero correct out of zero claimed. Python raises <code>ZeroDivisionError</code> for that division; the{' '}
        <code>ratio</code> helper returns 0.0 instead, a stated policy: a class that is never predicted earns nothing.
        The same guard covers F1 when precision and recall are both zero.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the labels and the two lists, a function that counts, a small guard, a function
        that scores each class, one that summarizes, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A dictionary of dictionaries.</strong> <code>matrix</code> maps each gold label to another
          dictionary, which maps each predicted label to a count. <code>matrix[&quot;outage&quot;][&quot;billing&quot;]</code>{' '}
          reads in two steps: first the outage row, then its billing cell.
        </li>
        <li>
          <strong>Building it with nested loops.</strong> The outer loop makes an empty dictionary for each row, and
          the inner loop sets every cell of that row to zero. Filling in all nine cells first means no cell is ever
          missing later: a pair that never occurs reads as 0 instead of raising <code>KeyError</code>.
        </li>
        <li>
          <strong>Walking two lists together.</strong> <code>zip(gold, predicted, strict=True)</code> hands out one
          pair per ticket, and <code>for truth, guess in ...</code> unpacks each pair into two names.{' '}
          <code>strict=True</code> makes a length mismatch an error.
        </li>
        <li>
          <strong>Membership and the update.</strong> <code>truth not in matrix</code> asks whether a label is
          missing from the dictionary&apos;s keys. If either label is unknown the function raises; in the message,{' '}
          <code>{'{truth!r}'}</code> prints the value with its quotes, which makes a stray space or a typo visible.
          Otherwise <code>matrix[truth][guess] += 1</code> adds one to that cell.
        </li>
        <li>
          <strong>A guard as a function.</strong> <code>ratio</code> returns 0.0 when the denominator is zero and the
          plain division otherwise. Writing it once means precision, recall, F1, and accuracy all share one policy for
          a share of nothing.
        </li>
        <li>
          <strong>A row and a column.</strong> <code>matrix[label].values()</code> is every count in one row, and{' '}
          <code>sum</code> adds them: the support, the tickets whose gold label this is. A column has no such
          shortcut, because the rows are separate dictionaries, so a loop over the rows adds{' '}
          <code>matrix[row][label]</code> to <code>claimed</code>: the tickets predicted as this label.
        </li>
        <li>
          <strong>Three scores and a nested result.</strong> Precision is correct over claimed, recall is correct
          over support, and F1 is <code>2 * precision * recall</code> over <code>precision + recall</code>. Each
          class&apos;s four numbers go into a small dictionary stored under its label, so the caller reads{' '}
          <code>scores[&quot;outage&quot;][&quot;recall&quot;]</code>.
        </li>
        <li>
          <strong>Two results.</strong> <code>summarize</code> adds up the diagonal and the row totals for accuracy,
          adds the per-class F1 scores, and returns both numbers separated by a comma; the caller unpacks them with{' '}
          <code>accuracy, macro_f1 = summarize(...)</code>.
        </li>
        <li>
          <strong>The demonstration.</strong> A line of the table is built piece by piece: <code>line</code> starts
          with the row name and <code>line += ...</code> appends one cell at a time, each right aligned in nine
          columns by <code>{'{...:>9}'}</code>. <code>[&quot;billing&quot;] * len(GOLD)</code> repeats a one-item list
          twenty times: the router that never thinks. <code>ROUTER[:19]</code> is a slice, the first nineteen answers,
          used to provoke the length error.
        </li>
      </ol>
      <p><strong>Trace the counts.</strong> Each class reads one row and one column of the matrix:</p>
      <table>
        <thead><tr><th>class</th><th>correct</th><th>row total (support)</th><th>column total (claimed)</th><th>recall</th><th>precision</th><th>F1</th></tr></thead>
        <tbody>
          <tr><td>billing</td><td>14</td><td>14</td><td>17</td><td>14 / 14 = 1.00</td><td>14 / 17 = 0.82</td><td>0.90</td></tr>
          <tr><td>outage</td><td>1</td><td>4</td><td>1</td><td>1 / 4 = 0.25</td><td>1 / 1 = 1.00</td><td>0.40</td></tr>
          <tr><td>account</td><td>2</td><td>2</td><td>2</td><td>2 / 2 = 1.00</td><td>2 / 2 = 1.00</td><td>1.00</td></tr>
        </tbody>
      </table>
      <p>
        The diagonal adds to 14 + 1 + 2 = 17, so accuracy is 17 / 20 = 0.85. Macro F1 is (0.90 + 0.40 + 1.00) / 3 =
        0.77. Outage precision is perfect because the router said outage once and was right; its recall is what
        failed. The three tickets it missed show up as billing&apos;s 17 claimed against 14 correct.
      </p>
      <p>
        <strong>Why these decisions.</strong> The matrix is built before any score because every score is a reading
        of it, and the matrix alone already answers the on-call team&apos;s question: where did the outage tickets
        go. Every cell starts at zero so that reading a pair that never occurred is not an error. Unknown labels are
        rejected because a typo that becomes its own class corrupts every average quietly. F1 is averaged plainly,
        not by traffic, because the report exists to protect the class that traffic would bury.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Count pairs into a table, then read rows and columns: the same
        shape cross-tabulates any two categorical fields, such as which retriever found which document type or which
        prompt version produced which error. Its limits here: with four outage tickets, one ticket moves recall by 25
        points, so the per-class numbers need more examples of the rare class before they mean much; macro F1 treats
        a class with two tickets as seriously as one with two thousand, which is the point and also a way to be
        misled by noise; and returning 0.0 for a never-predicted class is a policy, and some tools report it as
        undefined instead.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ConfusionViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own twenty tickets at a reading pace: about half a minute in all.
          The strip at the top shows each ticket&apos;s gold label over the router&apos;s answer, and red outlines
          close in on the three mismatches. The tickets are counted into the matrix one by one, each flying from the
          strip into the cell of its pair as the count goes up; the diagonal lights up as the 17 right answers, and
          then each class lights its row from the left for recall and its column from the top for precision while its
          line of scores appears. An outline closes in on the three F1 scores while they are averaged. The matrix is
          then swapped for a router that always answers billing, its counts sliding along their rows into the billing
          column, and the practice variation adds the weighted average. Step through with the buttons. The figure
          rests for two minutes before it plays again, and the motion setting in the site header can slow or stop it.
          Every count and score comes from the same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Report accuracy alone (what shipped)',
      preferWhen: 'The classes are balanced and every mistake costs about the same, or the one number is only a smoke test that the model is not broken.',
      cost: 'It follows the common class. Here it read 0.85 while three of four outage tickets went to billing, and a router that never thinks reads 0.70.',
    },
    {
      name: 'A confusion matrix with macro F1 (this lesson)',
      preferWhen: 'A rare class matters as much as a common one, and someone needs to see which class is confused with which before deciding what to fix.',
      cost: 'A rare class with four examples swings by 25 points on one ticket, so the per-class numbers are noisy until more examples are collected. One average also hides the matrix, so the table has to travel with the number.',
    },
    {
      name: 'Weight the errors by what they cost',
      preferWhen: 'The costs are known and unequal: an outage ticket in the billing queue for an hour costs far more than a billing ticket that reaches the outage queue.',
      cost: 'Someone has to put a number on each kind of mistake and defend it, and the score is then only as good as those numbers. It is also harder to compare with results reported elsewhere.',
    },
  ],
};

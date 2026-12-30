import CodeBlock from '../../src/components/CodeBlock.jsx';
import EnsembleViz from './visuals/EnsembleViz.jsx';
import solutionSource from './python/src/teacher_ensemble/solution.py?raw';
import starterSource from './python/src/teacher_ensemble/starter.py?raw';
import answerSource from './python/src/teacher_ensemble/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every number on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit distilled its intent classifier from one teacher run, so the student learned that run&apos;s mistakes
        along with its answers. Two more teacher runs were available and unused. Each run gives, for every ticket,
        a row of probabilities over the three intents, and the three runs do not always agree.
      </p>
      <p>
        <strong>The action to practice:</strong> average several teachers&apos; probability rows into one soft label
        per example. The rule fits in three sentences:
      </p>
      <ul>
        <li>Line the rows up and take the mean of each class, one column at a time. The result is a row that still sums to one.</li>
        <li>A mistake that only one teacher makes can be outweighed by the other two.</li>
        <li>The rows carry how sure each teacher is, so one sure teacher can outweigh two who are guessing, which a vote of top labels cannot do.</li>
      </ul>
      <p>
        <strong>Input.</strong> Six tickets, inline. Each has a gold label and one row per teacher, in the order
        refund, cancel, upgrade.
      </p>
      <table>
        <thead><tr><th>ticket</th><th>gold</th><th>teacher a</th><th>teacher b</th><th>teacher c</th></tr></thead>
        <tbody>
          <tr><td>t1</td><td>refund</td><td>0.80 0.15 0.05</td><td>0.70 0.20 0.10</td><td>0.90 0.05 0.05</td></tr>
          <tr><td>t2</td><td>cancel</td><td>0.55 0.35 0.10</td><td>0.20 0.70 0.10</td><td>0.15 0.75 0.10</td></tr>
          <tr><td>t3</td><td>upgrade</td><td>0.10 0.20 0.70</td><td>0.05 0.15 0.80</td><td>0.10 0.50 0.40</td></tr>
          <tr><td>t4</td><td>cancel</td><td>0.05 0.90 0.05</td><td>0.50 0.40 0.10</td><td>0.45 0.40 0.15</td></tr>
          <tr><td>t5</td><td>refund</td><td>0.75 0.15 0.10</td><td>0.60 0.30 0.10</td><td>0.85 0.10 0.05</td></tr>
          <tr><td>t6</td><td>upgrade</td><td>0.05 0.80 0.15</td><td>0.10 0.75 0.15</td><td>0.10 0.30 0.60</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Expected output.</strong> <code>python solution.py</code> prints exactly this. A star marks an
        answer that is not the gold label. The file holds its own input, so nothing else is needed:
      </p>
      <pre className="expected-output"><code>{expectedOutput}</code></pre>
    </>
  ),

  starter: (
    <>
      <p>
        Change one behavior. The three teachers are not equally good: teacher a is the largest model, and the team
        wants its row to count three times as much as the others. Give <code>average_rows</code> a second
        parameter, <code>weights</code>, so each teacher&apos;s row is multiplied by that teacher&apos;s weight and
        the sum is divided by the total weight. Without weights the function must behave exactly as before. The
        file below is the worked solution with a check for the new behavior at the bottom; as shipped it prints{' '}
        <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Change the signature to <code>average_rows(rows, weights=None)</code>. When{' '}
        <code>weights is None</code>, make it a list of ones, one per row. Inside the loop over columns, walk the
        column and the weights together with <code>zip(column, weights, strict=True)</code>, add{' '}
        <code>probability * weight</code> to a running sum, and divide by <code>sum(weights)</code>.
      </p>
      <p>
        <strong>Expected result.</strong> With weights 3, 1, 1, the row for t4 becomes 0.22 0.70 0.08 (it was 0.33
        0.57 0.10), and five of the six top labels are right, as before. The file prints both rows for every
        ticket, the count, two lines about t2 and t4, the rejected call, and <code>OK</code>.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The weights pull every ticket toward teacher a, for better and for worse. On t4, where a is right, the
          gold label rises from 0.57 to 0.70. On t2, where a is wrong, it falls from 0.60 to 0.50 with refund close
          behind at 0.40, and on t6 the shared mistake gets firmer, 0.62 to 0.69. The count stays at five of six.{' '}
          <code>weights=None</code> is the usual way to give a list parameter a default: the list of ones is built
          inside the function on each call. <code>is None</code> asks whether the caller passed nothing at all.
          The inner <code>zip</code> is strict, so two weights for three teachers raise an error where a plain{' '}
          <code>zip</code> would quietly drop the third teacher. The answer also rejects weights that sum to zero.
          Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/teacher_ensemble/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: the six tickets with three probability rows each, average_rows, top_label, vote, two printing helpers, and a demonstration that prints one line per ticket (each teacher\'s top label, the vote, the averaged row, and its top label), how many answers each method got right, the two rejected calls, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/teacher_ensemble/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution with a check that average_rows accepts one weight per teacher. Prints NOT OK until it does.' },
    { path: 'python/src/teacher_ensemble/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every averaged row against the same mean taken over exact fractions, every top label, vote, and count on the lesson tickets, the tie rules, the rejected inputs, and the practice variation, and pins the animation fixtures to the solution. The seeded property checks and the comparison of one teacher, a vote, and the average are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/tickets.json', role: 'fixture', language: 'json',
      description: 'The labels, the teacher names, the practice weights, and the six tickets exactly as the lesson files define them; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of support tickets, each with its own labels and teachers\' rows, that the animation averages after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of tickets; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: each teacher alone is right on four
        tickets, the vote on four, and the averaged rows on five; on t4 the vote says refund and the average says
        cancel. Run your copy and compare its output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure cases.</strong> Rows of different lengths raise a <code>ValueError</code> from{' '}
        <code>zip</code> itself, because <code>strict=True</code> refuses to line up two probabilities with three.
        A row that does not sum to one raises one from the function: the row 2.1, 0.9, 0.6 is what a teacher
        returns when logits are passed where probabilities were expected, and averaging it in would bury the other
        teachers. The demonstration prints both as rejected lines.
      </p>
      <p>
        <strong>What shipped, on the same tickets.</strong> Teacher a alone is right on four of six: it misses t2
        and t6, and both wrong labels would have gone into the student&apos;s training set. Teachers b and c also
        score four, each missing a different pair. A vote of the three top labels scores four as well, missing t4
        and t6. The averaged rows score five, missing only t6. The tests take the same means over exact fractions,
        with no floating point, on these tickets and on two hundred seeded random sets of rows, and check the vote
        against a second implementation.
      </p>
      <p>
        <strong>The two tickets that teach the most.</strong> On t4, teachers b and c lean toward refund at 0.50
        and 0.45, so two of three top labels are wrong and the vote follows them. Teacher a puts 0.90 on cancel,
        and the average comes out at 0.57 for cancel against 0.33 for refund. On t6, teachers a and b put 0.80 and
        0.75 on cancel, and the average says cancel at 0.62 although the gold label is upgrade. That wrong label is
        held more firmly than the right one on t4, so the averaged row does not warn you about it.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the labels and the tickets, a function that averages rows, one that names a
        row&apos;s top label, a vote for comparison, two printing helpers, and a demonstration. Here is its Python,
        construct by construct.
      </p>
      <ol>
        <li>
          <strong>Nested data.</strong> <code>TICKETS</code> is a list of dictionaries, and each
          dictionary&apos;s <code>&quot;teachers&quot;</code> entry is a list of three rows, each row a list of
          three numbers. <code>ticket[&quot;teachers&quot;][0][1]</code> reads in three steps: the rows, then
          teacher a&apos;s row, then its cancel probability.
        </li>
        <li>
          <strong>An empty list is false.</strong> <code>if not rows:</code> is true when the list has no items,
          and the function raises before it would divide by zero.
        </li>
        <li>
          <strong>A check with a tolerance.</strong> <code>abs(sum(row) - 1.0) &gt; 1e-6</code> asks whether the
          row&apos;s total is more than a millionth away from one. Comparing with <code>==</code> would reject good
          rows, because sums of decimals such as 0.1 + 0.2 are stored a hair off.
        </li>
        <li>
          <strong>The star and zip.</strong> In <code>zip(*rows, strict=True)</code> the star hands the three rows
          to <code>zip</code> as three separate arguments, and <code>zip</code> then yields the first item of every
          row together, then the second items, then the third. Each <code>column</code> is a tuple with one
          class&apos;s probability from every teacher. <code>strict=True</code> makes rows of different lengths an
          error.
        </li>
        <li>
          <strong>The mean of a column.</strong> <code>sum(column) / len(column)</code> is appended to{' '}
          <code>averaged</code>, so the result has one number per class in the order of the labels.
        </li>
        <li>
          <strong>The top label.</strong> <code>max(row)</code> is the largest probability and{' '}
          <code>row.index(...)</code> is the first position where it occurs, so{' '}
          <code>labels[row.index(max(row))]</code> is the label in that position, and the earliest label wins a tie.
        </li>
        <li>
          <strong>max with a key.</strong> In <code>max(labels, key=votes.count)</code> each label is scored by
          calling <code>votes.count(label)</code>, the number of teachers who named it, and the label with the
          highest score is returned. <code>votes.count</code> is written without parentheses: the method itself is
          handed over, to be called once per label.
        </li>
        <li>
          <strong>The demonstration.</strong> <code>zip(names, rows)</code> pairs each teacher&apos;s name with its
          row. <code>right</code> is a dictionary of counters, one per method, and <code>right[name] += 1</code>{' '}
          adds to the one named by the loop variable. The line of the table is built by appending padded cells:{' '}
          <code>{'{...:<9}'}</code> pads a string to nine columns on the left.
        </li>
      </ol>
      <p><strong>Trace two tickets.</strong> One row per class; the column is that class from teachers a, b, and c:</p>
      <table>
        <thead><tr><th>ticket</th><th>class</th><th>column</th><th>sum</th><th>mean</th></tr></thead>
        <tbody>
          <tr><td>t4, gold cancel</td><td>refund</td><td>0.05, 0.50, 0.45</td><td>1.00</td><td>0.33</td></tr>
          <tr><td></td><td>cancel</td><td>0.90, 0.40, 0.40</td><td>1.70</td><td>0.57</td></tr>
          <tr><td></td><td>upgrade</td><td>0.05, 0.10, 0.15</td><td>0.30</td><td>0.10</td></tr>
          <tr><td>t6, gold upgrade</td><td>refund</td><td>0.05, 0.10, 0.10</td><td>0.25</td><td>0.08</td></tr>
          <tr><td></td><td>cancel</td><td>0.80, 0.75, 0.30</td><td>1.85</td><td>0.62</td></tr>
          <tr><td></td><td>upgrade</td><td>0.15, 0.15, 0.60</td><td>0.90</td><td>0.30</td></tr>
        </tbody>
      </table>
      <p>
        On t4 the top labels are cancel, refund, refund, so the vote says refund, and the averaged row says cancel.
        On t6 they are cancel, cancel, upgrade, and both the vote and the averaged row say cancel.
      </p>
      <p>
        <strong>Why these decisions.</strong> The rows are averaged, not the top labels, because a top label
        throws away how sure the teacher was, and that is the information that settles t4. Rows that do not sum to
        one are rejected because a mean of mixed scales is not a probability row at all. Ties go to the earliest
        label so the same input always gives the same answer. The averaged row is kept whole as the training
        target: 0.33 0.57 0.10 tells the student that t4 is probably cancel and plausibly refund, which a hard label
        cannot say.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> <code>zip(*rows)</code> turns rows into columns, and it is
        the tool whenever several lists describe the same positions: per-class scores from several models, metrics
        from several runs, token probabilities from several samples. Its limits here: averaging can remove mistakes
        the teachers make separately and keep the ones they share, as t6 shows; it assumes the teachers&apos;
        probabilities are comparable, so one overconfident teacher can dominate; it costs one teacher pass per row;
        and six tickets say nothing about how often each case occurs in real traffic.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <EnsembleViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own six tickets at a reading pace: about half a minute in all.
          On the left is one ticket at a time as a small table, a row per teacher and a column per class, with the
          averaged row underneath; the bars of its cells grow as it comes on show. For the first ticket the columns
          are averaged one by one, slowly, because that walk is what <code>zip(*rows)</code> does: the amber band
          slides onto a column, its three values travel down into the averaged row, and the mean is written as they
          arrive. The later tickets sweep through it. Beside each row is that teacher&apos;s top label, green when it
          is the gold label and red with a star when it is not, and under the table is what a vote of the three
          would say. On the right the results collect, ticket by ticket, and then the counts drop in one after
          another: four for each teacher alone, four for the vote, five for the averaged rows. The last
          step adds the practice variation&apos;s weights. Step through with the buttons. The figure rests for two
          minutes before it plays again, and the motion setting in the site header can slow or stop it. Every
          number comes from the same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Labels from one teacher run (what shipped)',
      preferWhen: 'Only one teacher pass is affordable, or one teacher is far better than any other you could add.',
      cost: 'Every mistake of that run goes straight into the student. Here two of six labels were wrong, and nothing in a single run marks which two.',
    },
    {
      name: 'Average the probability rows (this lesson)',
      preferWhen: 'The teachers return probabilities on the same scale and tend to make different mistakes: different checkpoints, prompts, or models. The student then trains on a soft label that keeps the doubt.',
      cost: 'One teacher pass per row, so three teachers cost three times the labeling. A mistake the teachers share survives and can look confident, as on t6, and a teacher whose probabilities are inflated pulls the mean toward itself.',
    },
    {
      name: 'Vote on the top labels',
      preferWhen: 'The teachers return only an answer, with no probabilities, such as sampled generations from an API. Agreement between samples is then the only signal there is.',
      cost: 'It ignores how sure each teacher was: on t4 two unsure teachers outvoted the one that was right. Ties need a rule, and a hard label drops the uncertainty the student could have learned from.',
    },
  ],
};

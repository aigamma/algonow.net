import CodeBlock from '../../src/components/CodeBlock.jsx';
import ErrorBreakdownViz from './visuals/ErrorBreakdownViz.jsx';
import solutionSource from './python/src/error_breakdown/solution.py?raw';
import starterSource from './python/src/error_breakdown/starter.py?raw';
import answerSource from './python/src/error_breakdown/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit distilled a large intent classifier into a small one, and the report had two numbers: the teacher
        gets 75% of twenty test tickets right, and the student 70%. Five points were lost, and the plan was to
        distill for longer. But two numbers do not say where the student&apos;s errors come from. An error that
        the student copied from its teacher cannot be cured by copying the teacher better.
      </p>
      <p>
        <strong>The action to practice:</strong> tell the errors a student inherited from the ones it made
        itself. The rule fits in three sentences:
      </p>
      <ul>
        <li>Put the label, the teacher&apos;s answer, and the student&apos;s answer for every test ticket side by side.</li>
        <li>Give each ticket one outcome: both right, an inherited error, an error of the student&apos;s own, both wrong in different ways, or fixed by the student.</li>
        <li>Count the outcomes, and let the counts say what to do next: more distillation for the student&apos;s own errors, a better teacher for the inherited ones.</li>
      </ul>
      <p>
        <strong>Input.</strong> Twenty test tickets, inline, each with its label, the teacher&apos;s answer, and
        the student&apos;s answer. The labels are billing, bug, and access.
      </p>
      <table>
        <thead><tr><th>label</th><th>tickets</th><th>teacher right</th><th>student right</th></tr></thead>
        <tbody>
          <tr><td>billing</td><td>8</td><td>7</td><td>7</td></tr>
          <tr><td>bug</td><td>7</td><td>7</td><td>6</td></tr>
          <tr><td>access</td><td>5</td><td>1</td><td>1</td></tr>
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
        Change one behavior. Three inherited errors in twenty tickets say that the teacher has a weak spot. They
        do not say where. Make the same breakdown for each label. Write <code>breakdown_by_label</code>: a
        dictionary from each label to a Counter of the outcomes of its tickets. The file below is the worked
        solution with a version of that function that has one entry for all the tickets, and a check at the
        bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>by_label.setdefault(label, Counter())</code> returns the Counter of a label,
        and makes a new one the first time that label is seen. Add 1 to its entry for{' '}
        <code>outcome(label, teacher, student)</code>, as the worked <code>breakdown</code> does for all the
        tickets together.
      </p>
      <p>
        <strong>Expected result.</strong> All three inherited errors are access tickets. The teacher gets one of
        the five access tickets right, and the student copies it.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The line does two lookups in a row. <code>setdefault</code> finds the Counter of the label, or stores
          a new one, and the square brackets after it reach into that Counter. Because{' '}
          <code>setdefault</code> returns the stored Counter itself, adding to it changes what is in the
          dictionary. The result reads like a table: access is where the teacher fails, with one ticket of five
          right, and the student follows it there three times. That turns a vague plan into a precise one:
          relabel or add access tickets for the teacher. Everything outside the marked region is the practice
          file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/error_breakdown/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: twenty rows of label, teacher, and student, the five outcomes with their meanings, outcome (one word for a ticket), breakdown (a count of the outcomes), share_right (the two numbers that shipped), and a demonstration that prints the report, the breakdown, the agreement, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/error_breakdown/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s rows, outcome, and breakdown with a breakdown_by_label that has one entry for all the tickets, and a check for it. Prints NOT OK until there is a breakdown for each label.' },
    { path: 'python/src/error_breakdown/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the five outcomes against an independent table for every combination of three answers, the breakdown and the shares of the lesson, the refusal of an empty list, and the practice variation, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/rows.json', role: 'fixture', language: 'json',
      description: 'The twenty rows and the meanings of the five outcomes exactly as the lesson files define them; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further test sets that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further test set; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: every ticket has exactly one
        outcome; the two shares that shipped follow from the breakdown, both right plus the student&apos;s own
        errors for the teacher, and both right plus fixed for the student; and three errors are inherited
        against two of the student&apos;s own. Run your copy and compare its output with the expected output
        above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is an empty list of tickets. A share of nothing is not a number, and{' '}
        <code>share_right</code> raises a <code>ValueError</code> for it, where a plain division would stop with
        an error about dividing by zero that names no cause.
      </p>
      <p>
        <strong>What shipped, on the same tickets.</strong> The report said 75% and 70%. Another student with
        the same 70% can be the opposite case: one that is right wherever the teacher is wrong, with six errors
        that are all its own. The two numbers are the same, and the advice is reversed. On these tickets, four
        of the student&apos;s six errors sit where the teacher is wrong as well, and a perfect copy of the
        teacher would get 15 of 20 right, one more than the student gets now.
      </p>
      <p>
        <strong>How it was checked.</strong> All 27 combinations of three answers get the outcome of an
        independent table. On three hundred seeded random sets of rows, every ticket has one outcome and the
        shares follow from the breakdown. On two thousand simulated tickets from a teacher with a weak spot, a
        student that copies it loses 3.2 points and 83.1% of its errors are inherited; a student that never saw
        the teacher loses 5.2 points and 13.8% of its errors coincide with the teacher&apos;s.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: twenty rows, the five outcomes and what they mean, a function that names
        the outcome of a ticket, a count, the two numbers that shipped, and a demonstration. Here is its Python,
        construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list of tuples.</strong> Each row is a tuple of three strings: the label, the teacher&apos;s
          answer, and the student&apos;s. <code>for label, teacher, student in rows</code> names the three
          parts.
        </li>
        <li>
          <strong>Two names in one assignment.</strong> <code>TEACHER, STUDENT = 1, 2</code> gives names to the
          two positions in a row, so that <code>row[who]</code> reads as what it means.
        </li>
        <li>
          <strong>A dictionary that keeps its order.</strong> <code>NOTES</code> maps each outcome to a sentence,
          and a loop over <code>NOTES.items()</code> visits them in the order they were written. That order is
          the order of the printout.
        </li>
        <li>
          <strong>Early returns.</strong> <code>outcome</code> asks one question at a time and returns as soon
          as it knows. Each <code>return</code> ends the function, so the lines below it run only for the cases
          that are left.
        </li>
        <li>
          <strong>A Counter keyed by a word.</strong> <code>counts[outcome(...)] += 1</code> calls the function
          and uses the word it returns as the key. An outcome that never happens reads as 0.
        </li>
        <li>
          <strong>An index held in a variable.</strong> <code>row[who] == row[0]</code> compares the answer of
          whoever was asked for with the label.
        </li>
        <li>
          <strong>An empty list is false.</strong> <code>if not rows</code> is true for an empty list, and the{' '}
          <code>raise</code> under it refuses to divide by zero.
        </li>
        <li>
          <strong>Percent without the arithmetic.</strong> <code>:.0%</code> prints 0.75 as 75%.
        </li>
        <li>
          <strong>Columns in an f-string.</strong> <code>:&lt;11</code> pads a word to eleven characters on the
          right, and <code>:&gt;3</code> pads a number to three on the left.
        </li>
      </ol>
      <p><strong>Trace the six tickets</strong> that the student gets wrong.</p>
      <table>
        <thead><tr><th>ticket</th><th>label</th><th>teacher</th><th>student</th><th>outcome</th></tr></thead>
        <tbody>
          <tr><td>3</td><td>access</td><td>bug</td><td>bug</td><td>inherited</td></tr>
          <tr><td>8</td><td>bug</td><td>bug</td><td>billing</td><td>own</td></tr>
          <tr><td>10</td><td>access</td><td>bug</td><td>bug</td><td>inherited</td></tr>
          <tr><td>12</td><td>billing</td><td>billing</td><td>access</td><td>own</td></tr>
          <tr><td>14</td><td>access</td><td>bug</td><td>billing</td><td>both wrong</td></tr>
          <tr><td>17</td><td>access</td><td>bug</td><td>bug</td><td>inherited</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> Every ticket gets exactly one outcome, so the counts add up to the
        number of tickets, and nothing is counted twice. The outcomes are words and not numbers, because the
        counts are read by people. Both wrong with different answers is kept apart from inherited, because the
        student did not copy there. And the two shares that shipped are still computed, so that the breakdown
        can be checked against them.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When one number compares two systems, look at the cases
        one by one and sort them by who was right. The same pattern compares two prompts, two versions of a
        model, or a model and a rule. Its limits here: twenty tickets are few, and three inherited errors are a
        hint, not a rate. An inherited error may be the label&apos;s fault and not the teacher&apos;s: if the
        teacher and the student agree against the label, look at the label first. An error is called the
        student&apos;s own whenever the teacher is right, although more distillation may not cure it if the
        student is too small. The breakdown shows which errors the two models share. It cannot tell us whether the student copied them, or how costly they are.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ErrorBreakdownViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own twenty tickets at a reading pace: about half a minute in
          all. Each ticket is a column of three boxes, dropping in one after another: its label, the
          teacher&apos;s answer, and the student&apos;s answer, and an answer that is not the label is outlined
          in red. First the two numbers that shipped appear under the grid. Then a colored mark grows under each
          ticket, in turn: the three inherited errors and the ticket both get wrong, then the two errors of the
          student&apos;s own, then the thirteen tickets both get right and the one the student fixes. As each
          mark is set, a copy of it flies down into the bar of its outcome, which grows by one beside its name
          and its meaning. Two lines then give the verdict: the student
          agrees with the teacher on 16 of 20 tickets, and a perfect copy of the teacher would get 15 right.
          The last step states the practice variation. Step through with the buttons. The figure rests for two
          minutes before it plays again, and the motion setting in the site header can slow or stop it. Every
          result comes from the same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Compare two accuracies (what shipped)',
      preferWhen: 'You only need to know whether the student is good enough to ship, and not what to do if it is not.',
      cost: 'The same two numbers fit a student that copies every error of its teacher and one that makes all its errors alone. Here they hid that 4 of 6 errors sit where the teacher is wrong too.',
    },
    {
      name: 'Sort every ticket by who was right (this lesson)',
      preferWhen: 'You have to decide where the next week goes: into more distillation, or into the teacher and its labels.',
      cost: 'It needs the teacher\'s answers on the test tickets, and with a small test set the counts are small. Three tickets are a direction to look in, not a measurement.',
    },
    {
      name: 'Score the student against the teacher only',
      preferWhen: 'There are no labels for the test tickets, and agreement with the teacher is all you can measure.',
      cost: 'Agreement counts an inherited error as a success. Here the student agrees on 80% of the tickets and is right on 70%.',
    },
  ],
};

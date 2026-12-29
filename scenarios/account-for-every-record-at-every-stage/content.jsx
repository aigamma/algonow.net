import CodeBlock from '../../src/components/CodeBlock.jsx';
import RecordLedgerViz from './visuals/RecordLedgerViz.jsx';
import solutionSource from './python/src/record_ledger/solution.py?raw';
import starterSource from './python/src/record_ledger/starter.py?raw';
import answerSource from './python/src/record_ledger/practice_answer.py?raw';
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
        Orbit&apos;s nightly pipeline turns exported tickets into training examples in four
        stages: parse, filter, dedupe, and a join with the labels. It printed one line, the number
        of examples written. For three weeks that number was lower than before and nobody saw it,
        because nobody knew what it should be. A change in the label export had left every ticket
        of the billing product without a label, and the join dropped them without a word.
      </p>
      <p>
        <strong>The action to practice:</strong> account for every record at every stage. The
        rule fits in three sentences:
      </p>
      <ul>
        <li>Every stage returns what it keeps and what it drops, and each dropped record carries a reason.</li>
        <li>For every stage, what came in is what was kept plus what was dropped: a ledger keeps the three numbers, and a check refuses a stage that does not add up.</li>
        <li>The drops are counted by reason and by a field of the record, such as the product, so that a loss that falls on one group is seen.</li>
      </ul>
      <p>
        <strong>Input.</strong> 24 tickets, each with an id, a product, and a text, and the labels
        of 18 of them. All of it is inline.
      </p>
      <table>
        <thead><tr><th>what becomes of a ticket</th><th>count</th><th>stage</th></tr></thead>
        <tbody>
          <tr><td>it has no text</td><td>2</td><td>parse</td></tr>
          <tr><td>its text has fewer than three words</td><td>2</td><td>filter</td></tr>
          <tr><td>its text is that of an earlier ticket</td><td>2</td><td>dedupe</td></tr>
          <tr><td>it has no label</td><td>6</td><td>join</td></tr>
          <tr><td>it is written</td><td>12</td><td></td></tr>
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
        Change one behavior. Last week a stage was added in front of the others, in a hurry. Some
        tickets are edited after the export and arrive again with the same id and a higher
        version, and the new stage keeps the newest version of each. It does that with a
        dictionary, where a later version takes the place of an earlier one, and it says nothing
        about the versions that it replaces. The ledger of the worked example notices: 27 records
        came in, 24 were kept, and none was dropped. Change <code>newest</code> so that it also
        returns every version that it does not keep, with the reason <em>older version</em>. The
        file below has the tickets, three later versions, the four stages and the ledger of the
        worked example, <code>newest</code> as shipped, and four checks at the bottom; as shipped
        it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>get</code> asks a dictionary for a key and gives{' '}
        <code>None</code> when the key is not there. The record that loses its place is either the
        one in the dictionary or the one that just arrived.
      </p>
      <p>
        <strong>Expected result.</strong> <code>newest</code> gets 27 records, keeps 24, and drops
        3 as older versions, and every stage accounts for all that it got.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          Three cases for each record. Its id is new, and it is stored. It is newer than the
          version that is stored, and then the stored one is dropped and it takes the place. Or it
          is not newer, and it is dropped itself. There are four mistakes to look for: keeping the
          first version that was seen; another word for the reason; moving the newest version to
          the end, away from where its ticket stood; and taking the later record for the newer
          one, which is wrong when an old version arrives late. A dictionary that takes a new
          value under an old key is the commonest silent drop there is: the line has no way to
          complain. In the measurement below, the stage as shipped lost 2,305 records of 52,305
          in that way, and the check named it. Everything outside the marked region is the
          practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/record_ledger/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: 24 tickets and 18 labels, four stages that each return what they keep and what they drop with a reason (parse, long_enough, dedupe, join), run (the stages one after another, with a ledger), check (what does not add up), tally (the drops by reason and by a field), shipped (what shipped: one number), and a demonstration that prints the ledger, the drops by reason and product, and what is written of each product. Runs alone.' },
    { path: 'python/src/record_ledger/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the tickets, three later versions, the stages and the ledger of the worked example, newest as shipped, and four checks. Prints NOT OK until newest returns the versions that it does not keep.' },
    { path: 'python/src/record_ledger/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks each stage, the ledger against the fate of every record found another way in one pass, a check that names a stage that drops or writes without a word, the tally, the limits of the ledger, and the practice variation with four wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/tickets.json', role: 'fixture', language: 'json', source: ticketsFixture,
      description: 'The 24 tickets and the labels exactly as solution.py defines them, with the later versions of the practice variation; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the number that
        shipped is the number written, 12; the ledger adds up; the join drops 5 billing tickets
        and 1 of the app; and of the 5 billing tickets that came in, none is written. Run your
        copy and compare its output with the expected output above; they must match line for
        line.
      </p>
      <p>
        <strong>The failure case</strong> is a stage that drops for a reason nobody is watching.
        The join keeps a record only when its id has a label, and its code is right. The label
        export had lost one product, so the join dropped every billing ticket. The final number,
        12, says nothing about it.
      </p>
      <p>
        <strong>What shipped, on the same tickets.</strong> One line: 12 examples written. With
        the ledger: four rows that add up, 12 drops with their reasons, and a table by product in
        which billing has 0 of 5.
      </p>
      <p>
        <strong>How it was checked.</strong> The fate of every record that the ledger tells is
        compared with its fate found another way, in one pass in which each record is asked the
        four questions on its own. Then 50,000 seeded tickets of four products go through the
        stages twice. With every label, 44,955 are written, about nine in ten of each product.
        Without the labels of the billing product, 39,426 are written, 12.3 percent fewer, and
        the first three stages are unchanged. The tally names the loss: the join drops 6,213, and
        5,600 of them, 90.1 percent, are billing tickets, of which 0 of 6,153 are written. For
        the practice variation, a stream with 2,305 later versions goes through the stage that
        says nothing, and the check names it: 52,305 came in, 50,000 were kept, and 0 were
        dropped.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the tickets, the labels, four stages of one shape, the list
        of stages, the run with its ledger, the check, the tally, and a demonstration. Here is
        its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list of dictionaries.</strong> Each ticket is a dictionary, and{' '}
          <code>{'record["text"]'}</code> reads one of its fields.
        </li>
        <li>
          <strong>An empty text counts as false.</strong> <code>{'if record["text"]'}</code> keeps
          the tickets that have one.
        </li>
        <li>
          <strong>Two lists built in one loop.</strong> Every record goes into{' '}
          <code>kept</code> or into <code>dropped</code>, and <code>return kept, dropped</code>{' '}
          gives both.
        </li>
        <li>
          <strong>A pair as an item.</strong> <code>{'dropped.append((record, "no text"))'}</code>{' '}
          keeps the record together with its reason.
        </li>
        <li>
          <strong>A set for what was seen.</strong> <code>seen.add(...)</code> remembers a text,
          and <code>in seen</code> asks for it.
        </li>
        <li>
          <strong>Functions as values.</strong> <code>STAGES</code> is a list of pairs of a name
          and a function, and <code>stage(current)</code> calls whichever one the loop holds.
        </li>
        <li>
          <strong>A dictionary as a row.</strong> <code>ledger.append({'{...}'})</code> writes one
          row for each stage: what came in, what was kept, and what was dropped.
        </li>
        <li>
          <strong>A dictionary inside a dictionary.</strong>{' '}
          <code>{'counts.setdefault(reason, {})'}</code> gives the inner dictionary of a reason,
          and makes it the first time.
        </li>
        <li>
          <strong>A line built piece by piece.</strong> <code>line += ...</code> adds one column,
          and <code>rstrip</code> takes the spaces off the end.
        </li>
        <li>
          <strong>assert on a dictionary.</strong> Two dictionaries are equal when they hold the
          same keys with the same values.
        </li>
      </ol>
      <p><strong>Trace three tickets</strong> through the stages.</p>
      <table>
        <thead><tr><th>ticket</th><th>product</th><th>text</th><th>what becomes of it</th></tr></thead>
        <tbody>
          <tr><td>r05</td><td>app</td><td>none</td><td>dropped by parse: no text</td></tr>
          <tr><td>r12</td><td>web</td><td>the text of r02</td><td>kept twice, then dropped by dedupe: duplicate</td></tr>
          <tr><td>r03</td><td>billing</td><td>six words</td><td>kept three times, then dropped by the join: no label</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> A stage that returns only what it keeps makes a
        loss invisible by its shape. Returning the drops turns the question of where they went
        into something the run can answer. The reason is written by the stage, where it is known.
        The ledger is built by <code>run</code> and not by the stages, so a new stage cannot
        forget it. The check is plain arithmetic: it cannot say whether a drop is right, only
        whether it was said, and that is what finds the stage nobody suspects. The tally is by
        product because a total hides a loss that falls on one group. And{' '}
        <code>shipped</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Make every stage say what it drops and why,
        and make the numbers add up in code. The limits: the ledger counts, and it does not read.
        A stage that damages every text and keeps every record adds up. One record lost and
        another reported by mistake cancel each other. A reason is only as good as the words of
        its stage. The ledger says what happened in this run, not whether that is normal, so the
        shares of each product have to be compared with those of other days. At scale the dropped
        records are too many to keep, and a count with a sample of each reason takes their place.
        And the tally needs a field to count by that every stage leaves alone.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <RecordLedgerViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own 24 tickets at a reading pace: about
          thirty-one seconds in all. Each ticket is a small square in the color of its product,
          and it keeps its place from column to column. The first column holds all 24; they drop
          in one by one, and a ring marks each of the five billing tickets. Then the stages follow
          one by one: what came in glides into a new column, which shows what the stage keeps. Each
          ticket that the stage drops falls out of its place into the row under the column, where
          a red edge closes in on it, and leaves a dark square that marks a ticket that is no
          longer there. Then the reason and the sum that has to hold drop in, and a ring marks the
          sum. The join drops six, and five of them have the color of the billing product. Then a
          row for each product shows what is written of it: the written tickets glide down into
          the rows, and a ring marks billing, of which none of the five is written. Lines at the
          bottom give the one number that shipped and what the ledger says, and the last step
          gives the result of the practice variation. Step through with the buttons. The figure
          rests for two minutes before it plays again, and the motion setting in the site header
          can slow or stop it. Every result comes from the same functions run in the browser and
          is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'One number at the end (what shipped)',
      preferWhen: 'The pipeline is one stage, and the count of what goes in is known by heart.',
      cost: 'A loss looks like a quieter day: the number fell by 12.3 percent in the measurement, and a whole product was gone.',
    },
    {
      name: 'A ledger of every stage, with reasons and a tally by group (this lesson)',
      preferWhen: 'Several stages drop records, each for its own reasons, and the groups in the data matter.',
      cost: 'Every stage has to return what it drops, which is a change to each of them; the ledger counts and does not read; and it says what happened, not whether that is normal.',
    },
    {
      name: 'A monitor on the final count, with an alert when it leaves a band',
      preferWhen: 'The stages cannot be changed, or as a second line behind the ledger.',
      cost: 'It needs days of history and a band wide enough for ordinary days, so a loss of an eighth may pass; and when it fires, it does not say which stage or which product.',
    },
  ],
};

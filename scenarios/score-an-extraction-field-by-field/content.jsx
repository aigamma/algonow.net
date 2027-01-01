import CodeBlock from '../../src/components/CodeBlock.jsx';
import FieldScoresViz from './visuals/FieldScoresViz.jsx';
import solutionSource from './python/src/field_scores/solution.py?raw';
import starterSource from './python/src/field_scores/starter.py?raw';
import answerSource from './python/src/field_scores/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s extractor reads invoices and returns a record for each: vendor, date, total,
        currency, and order number. The report that shipped counted a record as right only when every
        field matched, and it said 0 of 6. That number could not tell an extractor that gets one
        field wrong from one that gets all of them wrong, and it did not say which field to fix.
      </p>
      <p>
        <strong>The action to practice:</strong> compare each field by itself. The rule fits in three
        sentences:
      </p>
      <ul>
        <li>Every expected field of every record gets one verdict: right, wrong, or missing.</li>
        <li>The verdicts are counted for each field, so that the report says where the errors are.</li>
        <li>A field that was extracted though nobody expects it counts against precision, and a field that was left out counts against recall.</li>
      </ul>
      <p>
        <strong>Input.</strong> Six expected records and six extracted ones, inline. The vendor and
        the currency are right in all six. The rest differs like this:
      </p>
      <table>
        <thead><tr><th>record</th><th>expected date</th><th>extracted date</th><th>what else differs</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>2026-03-02</td><td>2026-02-03</td><td></td></tr>
          <tr><td>2</td><td>2026-03-05</td><td>2026-05-03</td><td></td></tr>
          <tr><td>3</td><td>2026-03-09</td><td>2026-09-03</td><td>the order number is left out</td></tr>
          <tr><td>4</td><td>2026-03-12</td><td>2026-12-03</td><td>a field named terms, which nobody expects</td></tr>
          <tr><td>5</td><td>2026-03-16</td><td>2026-03-16</td><td>the order number is left out</td></tr>
          <tr><td>6</td><td>2026-03-20</td><td>2026-03-20</td><td>the total is 754.00 where 745.00 is expected</td></tr>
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
        Change one behavior. In the practice file two totals are written as the invoice prints them,
        with a comma between the thousands, and one has lost its last zero: 1,200.00, 2,310.50, and
        86.4. As the file is written, every field is compared as text, so those three count as wrong
        though the amounts are right. Change <code>same</code> so that a total is compared as a
        number. The file below has the records, <code>same</code> as shipped, <code>by_field</code>{' '}
        with its comparison moved into <code>same</code>, and five checks at the bottom; as shipped it
        prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Take the commas out with <code>replace</code>, and compare{' '}
        <code>float</code> of one with <code>float</code> of the other. A total that is no number at
        all makes <code>float</code> raise <code>ValueError</code>: catch it, and call the value wrong.
      </p>
      <p>
        <strong>Expected result.</strong> The total is right in 5 records of 6, not in 2. The one that
        is left is 754.00 where 745.00 was expected.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          Only the total is read as a number. The commas are taken out of both texts,{' '}
          <code>float</code> turns each into a number, and two amounts are the same when the numbers
          are. Text that is no number makes <code>float</code> raise <code>ValueError</code>, and the{' '}
          <code>except</code> branch calls such a total wrong. Every other field is still compared as
          text. There are four mistakes to look for: taking the commas out and still comparing text,
          so that 86.4 is not 86.40; calling every total right; leaving out the <code>except</code>;
          and reading every field as a number, so that no vendor is ever right. The answer has limits
          of its own: an amount written with a comma for the decimal point, such as 1.200,00, is not
          read as 1200. And what counts as the same value is a decision for each field: this one is
          about amounts only. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/field_scores/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: six expected records and six extracted ones, exact_shipped (what shipped: the records that match in every field), by_field (for each field the counts of right, wrong, and missing, and the fields that nobody expects), totals (the share of the extracted fields that is right, and of the expected ones), and a demonstration that prints what shipped, the table for the five fields, and the two shares. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/field_scores/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the records with three totals written another way, same as shipped, the worked by_field with its comparison moved into same, and five checks. Prints NOT OK until a total is compared as a number.' },
    { path: 'python/src/field_scores/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks that the wrong dates are the ones whose day could be a month, what shipped for records with a field changed, left out, or added, the table of counts against one made from a flat list of verdicts, the two shares for an extraction of nothing, a field that is made up, and a field that is left out, and the practice variation with five wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/records.json', role: 'fixture', language: 'json',
      description: 'The five fields, the six expected records, the six extracted ones, and the extracted records of the practice variation, exactly as the lesson files define them; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further batches of six invoices, and what the extractor made of them, that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further batch of invoices; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: no record is right in
        every field; the date is right in two records and wrong in four; the order number is missing
        in two, and one field is made up; and more than three quarters of the expected fields are
        right. Run your copy and compare its output with the expected output above; they must match
        line for line.
      </p>
      <p>
        <strong>The failure case</strong> is one wrong field that sinks a whole record. Record 1 has
        four right fields and one wrong date, and as shipped it counts for nothing.
      </p>
      <p>
        <strong>What shipped, on the same records.</strong> 0 of 6. An extractor that got every field
        of every record wrong would be given the same 0 of 6.
      </p>
      <p>
        <strong>How it was checked.</strong> Every table is compared with one made another way, from a
        flat list that holds a verdict for every field of every record. They agree on the six records
        and on 3,000 seeded random extractions, in which a field can be changed, left out, or made up.
        Then two simulated extractors read 300 records of eight fields. One fails in one place: a
        single field is wrong in 196 records, and another is missing in 46. The other fails a little
        everywhere: each field is wrong in 13 to 38 records. Counted in whole records, the second is
        far ahead, 143 against 82. Field by field they are level, with 90.8 and 89.9 percent of the
        expected fields right. And the table names the one field to fix in the first.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the fields, six expected records, six extracted ones, what
        shipped, the table, the two shares, and a demonstration. Here is its Python, construct by
        construct.
      </p>
      <ol>
        <li>
          <strong>Two lists in step.</strong> The expected and the extracted records stand in the same
          order, and <code>range(len(expected))</code> walks both by position.
        </li>
        <li>
          <strong>Two dictionaries compared.</strong>{' '}
          <code>extracted[place] == expected[place]</code> is true only when both have the same keys
          with the same values.
        </li>
        <li>
          <strong>A dictionary of dictionaries.</strong>{' '}
          <code>counts[field][&quot;wrong&quot;] += 1</code> reaches the count with two pairs of
          brackets.
        </li>
        <li>
          <strong>in on a dictionary.</strong> <code>field not in got</code> asks whether the key is
          there, whatever its value.
        </li>
        <li>
          <strong>if, elif, else.</strong> Exactly one of three branches runs, so every field gets one
          verdict.
        </li>
        <li>
          <strong>One set less another.</strong> <code>set(got) - set(fields)</code> is the keys that
          were extracted and that nobody expects.
        </li>
        <li>
          <strong>Two values returned.</strong> <code>by_field</code> hands back the table and a
          count, and <code>counts, made_up = by_field(...)</code> takes them apart.
        </li>
        <li>
          <strong>Three names started at once.</strong>{' '}
          <code>right = wrong = missing = 0</code> gives three separate counts.
        </li>
        <li>
          <strong>A guard before a division.</strong>{' '}
          <code>right / extracted if extracted &gt; 0 else 0.0</code> does not divide by zero when
          nothing was extracted.
        </li>
        <li>
          <strong>Decimals in an f-string.</strong> <code>:.1f</code> prints one place after the
          point, and <code>:.0f</code> none.
        </li>
      </ol>
      <p><strong>Trace record 4</strong> through the table.</p>
      <table>
        <thead><tr><th>field</th><th>expected</th><th>extracted</th><th>verdict</th></tr></thead>
        <tbody>
          <tr><td>vendor</td><td>Harbor Co</td><td>Harbor Co</td><td>right</td></tr>
          <tr><td>date</td><td>2026-03-12</td><td>2026-12-03</td><td>wrong</td></tr>
          <tr><td>total</td><td>59.90</td><td>59.90</td><td>right</td></tr>
          <tr><td>currency</td><td>USD</td><td>USD</td><td>right</td></tr>
          <tr><td>order</td><td>PO-1050</td><td>PO-1050</td><td>right</td></tr>
          <tr><td>terms</td><td>not expected</td><td>net 30</td><td>made up</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The fields to compare are given as a list and not read
        from the records, so a field that the extractor made up cannot become part of the standard.
        Missing is a verdict of its own and not a kind of wrong, because it is fixed in another way.
        Values are compared exactly, as text, since what counts as the same value is a decision for
        each field, which is the practice variation. And <code>exact_shipped</code> stays in the file,
        because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Score the parts before the whole, and keep the
        counts for each part. The limits: the table says where and not why. Four wrong dates are a
        count; that all four have day and month the other way round is something to read in the rows.
        Every field counts the same, though a wrong total may cost more than a wrong vendor. The
        records are paired by position, so a list of line items needs a pairing step first. And the
        share of whole records is still the number to quote when a record is used only if all of it is
        right. Report both.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <FieldScoresViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own six records at a reading pace: about
          thirty-one seconds in all. The extracted records drop into a grid one after another, one row
          for a record and one column for a field, with the extracted value in each cell. A last column
          asks whether every field matches: a white box runs down the records, and the answer is no six
          times, which is what shipped. Then the box runs across the fields, and the cells take their
          colors, column by column, from the top down: green for right, red for wrong, and an amber
          outline with the word missing where a field was left out. Under each column the counts drop
          into place, and the four wrong dates are outlined one after another. A cell slides in beside
          record 4 with the field that nobody expects. Lines at the bottom give what shipped, the counts field by field, and the two
          shares, and the last step gives the result of the practice variation. Step through with the
          buttons. The figure rests for two minutes before it plays again, and the motion setting in
          the site header can slow or stop it. Every result comes from the same functions run in the
          browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Whole records (what shipped)',
      preferWhen: 'A record is used only when all of it is right, as when it is posted to a ledger without review. Then this is the share that needs no person.',
      cost: 'It cannot tell one wrong field from five, and it names no field: 0 of 6 here. In the simulated extractors it put the one that fails everywhere far ahead of the one with a single field to fix, 143 records against 82.',
    },
    {
      name: 'Field by field (this lesson)',
      preferWhen: 'The extractor is being improved, or its fields are reviewed one at a time: the table says which field to fix.',
      cost: 'It can look comfortable while no record is whole: 77 percent of the expected fields are right here, and 0 records. Report both numbers.',
    },
    {
      name: 'Token F1 on the values',
      preferWhen: 'A field holds free text, such as an address or a description, in which a value can be partly right.',
      cost: 'It gives credit for a date or an amount that is half right, and a half-right amount is as useless as a wrong one.',
    },
  ],
};

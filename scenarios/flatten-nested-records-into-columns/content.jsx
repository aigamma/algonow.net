import CodeBlock from '../../src/components/CodeBlock.jsx';
import FlatRecordsViz from './visuals/FlatRecordsViz.jsx';
import solutionSource from './python/src/flat_records/solution.py?raw';
import starterSource from './python/src/flat_records/starter.py?raw';
import answerSource from './python/src/flat_records/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import recordsFixture from './python/fixtures/records.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();
const logLines = JSON.parse(recordsFixture).records.map((record) => JSON.stringify(record)).join('\n');

export const content = {
  brief: (
    <>
      <p>
        Orbit logs every model call as a record with records inside it: the token counts sit under{' '}
        <code>usage</code>, the cache counts one level deeper, and the tool calls are a list. The nightly export
        wrote these records to a CSV file with the columns of the first record. The token counts landed in one
        cell as the text of a Python dictionary, which no spreadsheet can add up. And the one request that
        failed lost its <code>error</code> field, because the first record had none.
      </p>
      <p>
        <strong>The action to practice:</strong> flatten nested records into columns. The rule fits in three
        sentences:
      </p>
      <ul>
        <li>Walk into every record, and keep the names on the way.</li>
        <li>At a plain value, join the names with dots and make that the column.</li>
        <li>Give the table every column that any record has, and leave a cell empty where a record has no such value.</li>
      </ul>
      <p>
        <strong>Input.</strong> Four log records, inline. Here they are, one on a line:
      </p>
      <pre className="expected-output"><code>{logLines}</code></pre>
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
        Change one behavior. The worked example gives every item of a list its own columns:{' '}
        <code>tools.0.name</code>, <code>tools.1.name</code>, and so on. One record with fifty tool calls would
        add a hundred columns to the table. Change what happens to a list: it becomes one column with its
        length, named after the list with <code>.count</code> at the end, and nothing inside the list is looked
        at. The file below has the records and the functions of the worked solution, a version of the new
        function that is still the <code>collect</code> of the worked example, and a check at the bottom; as
        shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Write <code>collect_counting</code> like <code>collect</code>, with another
        branch for a list: put <code>len(value)</code> into the row under{' '}
        <code>&quot;.&quot;.join(path + [&quot;count&quot;])</code>. The branch for a dictionary has to call{' '}
        <code>collect_counting</code>, not <code>collect</code>, or a list deeper down is still spread out.
      </p>
      <p>
        <strong>Expected result.</strong> Nine columns in place of twelve, with <code>tools.count</code> holding
        1, 0, 2, and 0.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          Only the branch for a list has changed. It no longer calls the function again, so the walk ends
          there, and one value goes into the row: the length of the list. The branch for a dictionary calls{' '}
          <code>collect_counting</code>, the new function, and that is the part that is easy to get wrong:
          with a call to the old <code>collect</code>, a list at the top of a record would be counted and a
          list deeper down would still be spread over numbered columns. What it buys: a record with fifty
          tool calls adds one column to the table, where it added a hundred. And an empty list and a missing
          list now differ, as 0 and an empty cell. What it costs: the names of the tools are no longer in the
          table. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/flat_records/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: four nested log records, put (store a value under a column name that is still free), collect (the function that calls itself for values inside values), flatten (one flat row for one record), columns (every column that any row has), to_csv, shipped_csv (what shipped), and a demonstration that prints the columns, the CSV text, the totals, what shipped, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/flat_records/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s records, put, collect, flatten, and columns, a collect_counting that is still the collect of the worked example, and a check for it. Prints NOT OK until a list becomes one column with its length.' },
    { path: 'python/src/flat_records/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, reads every value of a flat row back out of its record by walking the dotted name, compares the row with a walk that uses a stack and never calls itself, checks the refusal of two values for one column, the CSV text with cells that need quoting, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/records.json', role: 'fixture', language: 'json', source: recordsFixture,
      description: 'The four records exactly as the lesson files define them, and the cells of the CSV that shipped, which hold the text Python gives a dictionary; the animation runs on this copy, and a test pins it to the files and writes those cells again.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of records that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of records; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the name of the second tool of
        the third record is in the column <code>tools.1.name</code>; the word error is nowhere in what shipped;
        and the totals are 2,337 input tokens, 812 read from the cache, and one failed request, r4. Run your
        copy and compare its output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is two values that want one column. A key that already has a dot in
        it can land on the name of a nested value, and <code>put</code> raises a <code>ValueError</code> that
        names the column, where one value would otherwise replace the other without a word. A record that is
        not a dictionary is refused as well.
      </p>
      <p>
        <strong>What shipped, on the same records.</strong> Four columns, where the records hold values under
        twelve different names. The cell for <code>usage</code> is text that cannot be turned into a number,
        so nothing can be added up. And the error field of the failed request is missing only because of where the request stood: with
        that record first in the file, what shipped would have had a column for its error. The flat table has
        the same twelve columns in any order of the records.
      </p>
      <p>
        <strong>How it was checked.</strong> On three hundred seeded random records, nested up to four levels,
        with lists, texts that need quoting, missing values, and booleans, every value of a flat row can be
        read back out of its record by walking the dotted name, and the row equals a walk over the record that
        uses a stack and never calls itself: 1,381 values, none lost and none added. On a hundred random
        tables the CSV text reads back to the same cells.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: four records, a function that stores a value in a row, the function that
        walks into a record, a function that makes a row, the columns, the CSV text, what shipped, and a
        demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A function that calls itself.</strong> <code>collect</code> has three cases. For a dictionary
          and for a list it calls <code>collect</code> again, on each thing inside. For a plain value it stores
          the value and calls nothing. Every call works on something smaller, so the calls come to an end.
        </li>
        <li>
          <strong>Asking what kind of value this is.</strong> <code>isinstance(value, dict)</code> is true for
          a dictionary, and <code>isinstance(value, list)</code> for a list.
        </li>
        <li>
          <strong>A path that is one name longer.</strong> <code>path + [key]</code> makes a new list for the
          call below. The list of the caller is not changed, so when the call returns, the path is what it
          was, and nothing has to be undone.
        </li>
        <li>
          <strong>Positions of a list.</strong> <code>enumerate(value)</code> gives each item with its
          position, counted from zero, and <code>str(position)</code> turns the number into text, because{' '}
          <code>join</code> wants text.
        </li>
        <li>
          <strong>A dictionary as a row.</strong> A row maps a column name to a value. <code>put</code> first
          asks <code>name in row</code>, and refuses a name that is taken.
        </li>
        <li>
          <strong>Each name once, in the order first seen.</strong> <code>columns</code> appends a name only if
          it is <code>not in</code> the list yet. That keeps id and model in front.
        </li>
        <li>
          <strong>A file that lives in memory.</strong> <code>io.StringIO()</code> behaves like an open file,
          and <code>getvalue()</code> returns everything that was written to it, as one string.
        </li>
        <li>
          <strong>Rows written from dictionaries.</strong> <code>csv.DictWriter</code> writes one line for a
          dictionary, in the order of <code>fieldnames</code>. <code>restval=&quot;&quot;</code> is what it
          writes for a column that a row lacks. It puts quotation marks around a cell that contains a comma.
        </li>
        <li>
          <strong>A default for a missing column.</strong> <code>row.get(&quot;usage.cache.read&quot;, 0)</code>{' '}
          returns 0 for the record that has no cache counts.
        </li>
      </ol>
      <p><strong>Trace the path</strong> for four values of the third record.</p>
      <table>
        <thead><tr><th>value</th><th>the names on the way</th><th>column</th></tr></thead>
        <tbody>
          <tr><td>&quot;large&quot;</td><td>model</td><td>model</td></tr>
          <tr><td>310</td><td>usage, output</td><td>usage.output</td></tr>
          <tr><td>0</td><td>usage, cache, read</td><td>usage.cache.read</td></tr>
          <tr><td>&quot;get_order&quot;</td><td>tools, 1, name</td><td>tools.1.name</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The path is handed down as a new list and never appended to, so
        each call has its own and no copy is needed later. The column is named by the whole way to a value,
        because that name says where the value came from and no two values of a record share it. The items of
        a list are spread by position, so that nothing is lost. A value keeps its type in the row, a number
        stays a number, and only the CSV text turns it into text. And <code>shipped_csv</code> stays in the
        file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> A function that calls itself fits data that holds data
        of the same kind: nested JSON, a folder of folders, the spans of a trace. The limits here: an empty
        list and a missing list look the same in the table, as two empty cells. Lists that are spread by
        position make the table as wide as the longest list: a record with fifty tool calls adds a hundred
        columns. A key that has a dot in it can collide with a nested name, and then another mark has to join
        the names. Python stops a function that calls itself about a thousand levels deep, which no log
        reaches, but data from outside can. And a CSV file has no types: read back, every cell is text, and
        the number 0 and the text 0 are the same.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <FlatRecordsViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own records at a reading pace: about thirty-five seconds
          in all. On the left is the third record as it is logged, with each name on a line and what is inside
          it indented under it; its lines drop in one by one. First the amber lines at the bottom show what
          shipped for this record: everything under usage, then everything under tools, comes down into one
          cell that holds the text of a Python dictionary or a Python list. Then the walk begins. A white bar
          goes from value to value as each is read, the names on the way to it turn green, and under the record
          the path is written out as a list and joined by dots. On the right a table turned on its side fills
          in: each value travels from its line to its cell for the third record, while its column name comes up
          in green from the path joined by dots. After the ten values of that record, the other three records
          fill their cells from the top down, with a short mark for an empty one, and the last record brings the
          two error columns. Then the values of two columns travel down into a green line that adds them up,
          and the last step states the practice variation. Step through with the buttons. The figure rests for two minutes
          before it plays again, and the motion setting in the site header can slow or stop it. Every result
          comes from the same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Write each record as it is, with the columns of the first one (what shipped)',
      preferWhen: 'The records are flat, and every one of them has the same keys.',
      cost: 'A nested value becomes one cell of Python text, and a field that the first record lacks is dropped. Here that left 4 columns for 12 names, no number that could be added up, and the one error lost.',
    },
    {
      name: 'A column for every value, named by the way to it (this lesson)',
      preferWhen: 'The records are nested a few levels deep, their lists are short, and the reader wants one table.',
      cost: 'The table is as wide as the longest list, an empty list and a missing one look the same, and a CSV file keeps no types.',
    },
    {
      name: 'One table for the records, and a second one with a row for every item of a list',
      preferWhen: 'The lists are long or differ a lot in length, and the items are what you count: every tool call, with the id of its record beside it.',
      cost: 'Two files in place of one, and a join for every question that needs both, such as the tokens of the requests that called a certain tool.',
    },
  ],
};

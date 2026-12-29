import CodeBlock from '../../src/components/CodeBlock.jsx';
import SortedGroupsViz from './visuals/SortedGroupsViz.jsx';
import solutionSource from './python/src/sorted_groups/solution.py?raw';
import starterSource from './python/src/sorted_groups/starter.py?raw';
import answerSource from './python/src/sorted_groups/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import streamFixture from './python/fixtures/stream.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit bills its customers by the tokens they used in a day. The job reads the
        usage records of the day, which come sorted by customer, and adds up the
        tokens in one pass: when the customer changes, it writes the total of the one
        before. One day the records came as two files, each sorted, and the job read
        one after the other. A customer in both files got two totals, and the table
        kept the last one. Nothing failed, and customers were billed for a part of
        what they used. In the measurement below, 1,625 of 2,000 customers got a
        wrong total this way, and 38.3 percent of the tokens were billed.
      </p>
      <p>
        <strong>The action to practice:</strong> group a sorted stream, and refuse
        one that is not. The rule fits in three sentences:
      </p>
      <ul>
        <li>Keep the customer whose group is open, and write its total when the customer changes.</li>
        <li>A customer that comes after a later one means that the stream is not sorted: stop there, and say where.</li>
        <li>Write no total of a stream that was refused: it may be half of the truth.</li>
      </ul>
      <p>
        <strong>Input.</strong> Eight usage records in the order they were read: five
        of a first file and three of a second. All of it is inline.
      </p>
      <table>
        <thead><tr><th>customer</th><th>tokens used</th><th>billed as shipped</th><th>billed with the records in order</th></tr></thead>
        <tbody>
          <tr><td>acme</td><td>2400</td><td>400</td><td>2400</td></tr>
          <tr><td>birch</td><td>1200</td><td>700</td><td>1200</td></tr>
          <tr><td>cedar</td><td>2300</td><td>2300</td><td>2300</td></tr>
          <tr><td>dune</td><td>900</td><td>900</td><td>900</td></tr>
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
        Change one behavior. The records of the day come as two files, each sorted
        by customer. As the practice file is written, <code>read</code> gives the
        records of the first file and then those of the second, and the job stops at
        the first record of the second file. Change <code>read</code> so that it
        gives the records of both files in their common order, so that the job can
        add them up in one pass. Every record must be there once, also two requests
        of one customer with as many tokens, and the two lists that{' '}
        <code>read</code> is given are not changed. The standard library has{' '}
        <code>heapq.merge</code> for sorted lists, and it takes a key. The file
        below has the two files, <code>groups</code>, <code>read</code> as shipped,
        and three checks at the bottom; as shipped it prints <code>NOT OK</code> and
        stops.
      </p>
      <p>
        <strong>Expected result.</strong> acme 2400, birch 1000, cedar 2300, dune 900
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          <code>heapq.merge</code> looks at the first waiting record of each file and
          gives the one whose key is smaller, again and again, so it never holds more
          than one record of a file. <code>key=customer_of</code> hands it a function
          with no brackets: the merge calls it for every record and compares what it
          returns. <code>list</code> takes all that the merge gives; the job could
          also read the merge as it is, one record at a time. Its documentation
          says that it assumes each input to be sorted already. The files are
          sorted by customer and not by tokens, so the merge is told to compare the
          customer and nothing more. Sorting both files together gives the same
          totals, and holds every record at once. In the
          measurement, the four files of the seeded day, read this way two at a time,
          gave every one of 2,000 customers the right total. Everything outside the
          marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/sorted_groups/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own eight usage records. Runs alone.' },
    { path: 'python/src/sorted_groups/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until two sorted files are read in their common order.' },
    { path: 'python/src/sorted_groups/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the records of the lesson and on small inputs made for one purpose each, and checks the practice variation with four wrong versions of it. The same functions on a seeded day of 30,794 records in four files are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/stream.json', role: 'fixture', language: 'json', source: streamFixture,
      description: 'The eight records as the files define them, with the two files of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        the stream is as it was read; that as shipped two customers got two totals,
        and the table kept the last of them; the totals of the records in order;
        that no record and one record work; that the last group is written too; that
        on a sorted stream the two functions agree; that <code>dict</code> keeps the
        last value of a key; and how text is compared. Run your copy and compare its
        output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is silent twice over. The pass writes more
        totals than there are customers, and nobody counts them. Then the table,
        which has one row for a customer, takes each new total for a correction of
        the one before.
      </p>
      <p>
        <strong>What shipped, on the same records.</strong> Six totals for four
        customers, and 4,300 tokens billed of 6,800. With the rule the job stops at
        record 6, and with the records in order it bills 6,800.
      </p>
      <p>
        <strong>How it was checked.</strong> The measurement is a seeded day: 2,000
        customers with 1 to 30 requests each, written by four regions into four
        files, each sorted by customer. That is 30,794 records and 62,224,009 tokens,
        and all of it is made up. Read one file after the other, the job wrote 4,940
        totals. The 1,625 customers with records in more than one file were all
        billed too little, and 23,846,156 tokens were billed, 38.3 percent. The rule
        stopped at record 7,609, the first of the second file. With the files read in
        their common order, as in the practice variation, one pass gave every
        customer what it used. And one record moved to the end of the stream was
        enough to bill its customer 1,905 tokens of 56,214.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the records, <code>groups_as_shipped</code>,{' '}
        <code>groups</code>, <code>told</code>, <code>used</code>, and a
        demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A pair taken apart beside a counted place.</strong>{' '}
          <code>for place, (customer, tokens) in enumerate(stream, start=1)</code>{' '}
          gives the number of a record, counted from 1, and its two parts.
        </li>
        <li>
          <strong><code>None</code>, and <code>is not None</code>.</strong> Before
          the first record no group is open, and <code>current</code> is{' '}
          <code>None</code>. No total is written for it.
        </li>
        <li>
          <strong>Once more after the loop.</strong> A group is closed by the
          customer that follows it, and nothing follows the last one. So its total
          is written after the loop. Leaving that out is the usual mistake of this
          pattern.
        </li>
        <li>
          <strong><code>&lt;</code> on text.</strong> Text is compared letter by
          letter: <code>"acme" &lt; "birch"</code>. A capital letter comes before
          every small one, and <code>"c10"</code> comes before <code>"c9"</code>.
        </li>
        <li>
          <strong><code>raise</code>, <code>try</code>, and <code>except</code>.</strong>{' '}
          <code>raise ValueError(...)</code> stops the function with a message, and
          nothing is returned. <code>except ValueError as error</code> takes the
          error up where the function was called, and the f-string prints its
          message.
        </li>
        <li>
          <strong><code>dict</code> of a list of pairs.</strong>{' '}
          <code>dict(shipped)</code> keeps the last value of a key. Here that is
          the table, and the mistake. <code>table.items()</code> gives its pairs
          back, and <code>table.values()</code> the totals alone.
        </li>
        <li>
          <strong><code>sorted</code> of pairs, <code>sum</code>, and assert with a message.</strong>{' '}
          <code>sorted(STREAM)</code> puts the pairs in the order of their first
          part, and then of their second.
        </li>
      </ol>
      <p><strong>Trace the pass</strong> over the records as they were read.</p>
      <table>
        <thead><tr><th>record</th><th>the group that is open</th><th>the total that is written</th></tr></thead>
        <tbody>
          <tr><td>1: acme 1200</td><td>none</td><td></td></tr>
          <tr><td>2: acme 800</td><td>acme 1200</td><td></td></tr>
          <tr><td>3: birch 500</td><td>acme 2000</td><td>acme 2000</td></tr>
          <tr><td>4: cedar 2000</td><td>birch 500</td><td>birch 500</td></tr>
          <tr><td>5: cedar 300</td><td>cedar 2000</td><td></td></tr>
          <tr><td>6: acme 400</td><td>cedar 2300</td><td>cedar 2300 as shipped; the rule stops here</td></tr>
          <tr><td>7: birch 700</td><td>acme 400</td><td>acme 400</td></tr>
          <tr><td>8: dune 900</td><td>birch 700</td><td>birch 700</td></tr>
          <tr><td>after the loop</td><td>dune 900</td><td>dune 900</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> One pass with one open group is what
        lets the stream be larger than memory: the job holds one name and one number.
        It is right only for a sorted stream, so it checks the one thing it depends
        on, at the cost of one comparison a record. It stops at the first record out
        of place and repairs nothing, because by then a total has been closed that
        should not have been. And it raises where it could return what it has, so
        that a caller cannot take a part for the whole.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> A job that needs its input in
        order checks the order itself. The limits: the rule asks for more than it
        needs. A stream in which every customer comes in one run gives right totals
        in one pass, and is refused all the same when the runs come in another
        order: names sorted with no regard to capital letters, or numbers sorted as
        numbers. The rule finds a record out of place only when it reads it. One
        record at the very end of the seeded day was found at record 30,794, so no
        total may be given out before the pass has ended. And a refusal is not a
        repair: someone has to bring the files into order, which the practice
        variation does for two sorted files without sorting them again.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <SortedGroupsViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. The upper row has a box for each of the eight records
          in the order they were read. Under it a red box appears for every total
          that is written as shipped, as wide as the records it adds up: six totals
          for four customers. A line then gives the table that keeps the last total
          of a customer, with acme and birch in red, and a green bar marks the sixth
          record, where the rule stops. The lower row has the same records in order,
          and under it a green box for each of the four customers. Three lines give
          the results, and a last line the practice variation. In motion, each record drops
          into its box, each total grows from its left, the customers of the table drop in
          one after another, and the bar of the rule grows from its middle. Rings close on
          each file as it comes in; on the two totals of acme and then of birch; on the last
          total of each customer, which the table keeps, then on acme and the records it used,
          and on what is billed; on the record where the rule stops, the one before it, and
          what the rule says; on the records of each customer in order; on the four green
          totals and what they bill; and on what the practice changes. Step through with the
          buttons. The figure rests for two minutes before it plays again, and the
          motion setting in the site header can slow or stop it. Every result comes
          from the same functions in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'One pass that trusts the order (what shipped)',
      preferWhen: 'The stream comes from one sorted source that cannot be read out of order, such as one query that sorts its rows.',
      cost: 'A stream that is not sorted gives several totals for a customer, and a table that keeps the last one: 1,625 of 2,000 customers were billed too little, and 38.3 percent of the tokens were billed.',
    },
    {
      name: 'One pass that checks the order (this lesson)',
      preferWhen: 'The records are sorted by agreement, and there are more customers than fit in memory.',
      cost: 'It stops and repairs nothing, it refuses a stream that is grouped in another order, and it finds a record out of place only on reading it: at record 7,609 here, and for one late record at the last of 30,794.',
    },
    {
      name: 'Add up in a dictionary, in any order',
      preferWhen: 'The customers fit in memory, and the records come in no order that can be relied on.',
      cost: 'A total for every customer is held until the end, 2,000 here, where one pass holds one; and nothing can be written before the last record is read.',
    },
  ],
};

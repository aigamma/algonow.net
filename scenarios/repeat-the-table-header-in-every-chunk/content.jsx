import CodeBlock from '../../src/components/CodeBlock.jsx';
import TableChunksViz from './visuals/TableChunksViz.jsx';
import solutionSource from './python/src/table_chunks/solution.py?raw';
import starterSource from './python/src/table_chunks/starter.py?raw';
import answerSource from './python/src/table_chunks/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import tableFixture from './python/fixtures/table.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit's help center has a table of its plans. The chunker that shipped cuts every page
        into chunks of four lines. So the first chunk of the table has the header, and the
        chunks after it have rows only: a name and three numbers, and nothing that says which
        number is the seats and which is the price. A question about the Team plan finds such
        a chunk, and the model has to guess.
      </p>
      <p>
        <strong>The action to practice:</strong> begin every chunk of a table with its header.
        The rule fits in three sentences:
      </p>
      <ul>
        <li>The header of a table is its first two lines: the names of the columns, and the rule under them.</li>
        <li>A chunk is the header and then as many rows as fit under it, so that the chunk is no longer than it may be.</li>
        <li>Every row is in one chunk, whole, and in its order.</li>
      </ul>
      <p>
        <strong>Input.</strong> A table of seven rows as nine lines, and the most lines that a
        chunk may have: four. All of it is inline.
      </p>
      <table>
        <thead><tr><th>chunk</th><th>as shipped, by lines</th><th>with the header in every chunk</th></tr></thead>
        <tbody>
          <tr><td>first</td><td>the header, Free, Starter</td><td>the header, Free, Starter</td></tr>
          <tr><td>second</td><td>Team, Business, Scale, Campus</td><td>the header, Team, Business</td></tr>
          <tr><td>third</td><td>Enterprise</td><td>the header, Scale, Campus</td></tr>
          <tr><td>fourth</td><td>there is none</td><td>the header, Enterprise</td></tr>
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
        Change one behavior. The table has a caption, a line above it that says what the
        numbers are. As the practice file is written, <code>with_caption</code> puts the
        caption on top of the first chunk only, and that chunk is one line longer than it may
        be. Change <code>with_caption</code> so that every chunk begins with the caption, then
        the header, then rows, with at most <code>size</code> lines in all. No row may be left
        out. The file below has the table, the caption, <code>with_header</code> from the
        worked example, <code>with_caption</code> as shipped, and three checks at the bottom;
        as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> A chunk with a caption has room for one line less. Ask{' '}
        <code>with_header</code> for chunks of <code>size - 1</code>, and put the caption on
        top of each.
      </p>
      <p>
        <strong>Expected result.</strong> 4 of 4 chunks begin with the caption, and the longest
        has 5 lines.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The worked example does the cutting, with one line less of room, and the caption goes
          on top of each chunk. There are three mistakes to look for. The caption at the end of
          a chunk is there, but a reader meets the numbers first. The caption on every chunk of
          the full size makes every chunk one line too long. And a loop of your own that takes
          two rows and steps over three loses a row at every chunk. Asking{' '}
          <code>with_header</code> for one line less avoids all three, and it still refuses a
          size with no room for a row. Everything outside the marked region is the practice
          file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/table_chunks/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: a table of seven rows, by_lines (what shipped), with_header (every chunk begins with the header), name_of and chunk_of (to find the chunk of a row), readable (the rows in a chunk with the header), and a demonstration. Runs alone.' },
    { path: 'python/src/table_chunks/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the table with a caption, with_header, with_caption as shipped, and three checks. Prints NOT OK until every chunk begins with the caption and is no longer than it may be.' },
    { path: 'python/src/table_chunks/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every list of chunks against one made another way for many sizes, that no row is lost or written twice and that no chunk is too long, a size with no room for a row, the chunk of a row, the count of rows that can be read, the limits of the rule, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded tables and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/table.json', role: 'fixture', language: 'json', source: tableFixture,
      description: 'The table, the size of a chunk, and the lines of the header exactly as solution.py defines them, and the caption and the size of the practice file; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: every chunk
        begins with the header; no chunk has more lines than it may; every row is there once,
        in its order; a table that fits is one chunk; and a table without rows gives no chunk.
        Run your copy and compare its output with the expected output above; they must match
        line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a chunk that is complete as text and cannot be
        read alone: the row of Team, with 25, 60, and 99, and no names over them.
      </p>
      <p>
        <strong>What shipped, on the same table.</strong> As shipped, 2 of the 7 rows are in a
        chunk that says what the columns are. With the header in every chunk it is 7 of 7. The
        price: the header is written 4 times, so there are 15 lines where there were 9.
      </p>
      <p>
        <strong>How it was checked.</strong> Every list of chunks is compared with one made
        another way, in which each line goes to the chunk whose number is its place divided by
        the size. Then 400 seeded tables with 7,647 rows, in chunks of at most eight lines. By
        lines, 2,176 rows are in a chunk with the header, and only in the 146 tables that fit
        in one chunk is every row. With the header it is all 7,647, in 1,425 chunks where
        there were 1,204, and with 24 in 100 more text. Of 2,000 questions about one row of a
        table drawn at random, 1,182 find a chunk with the names of the columns as shipped,
        and all 2,000 with the header. With up to seven lines of prose before each table,
        1,051 rows are with their header as shipped, and on 100 of the 400 pages no row is.
        Whether a row can be read is counted the plain way: its chunk holds the names of the
        columns. No model was asked.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the table, <code>by_lines</code>,{' '}
        <code>with_header</code>, <code>name_of</code>, <code>chunk_of</code>,{' '}
        <code>readable</code>, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list of lines.</strong> The table is a list with one text for each line,
          and a chunk is a shorter list of the same kind.
        </li>
        <li>
          <strong>range with a step.</strong> <code>range(0, len(lines), size)</code> gives the
          places where a chunk begins: 0, 4, and 8.
        </li>
        <li>
          <strong>A slice that runs past the end.</strong>{' '}
          <code>lines[start:start + size]</code> gives what is there, and no error, so the last
          chunk can be short.
        </li>
        <li>
          <strong>Two names from two slices.</strong>{' '}
          <code>header, body = lines[:HEAD], lines[HEAD:]</code> parts the table in one line.
        </li>
        <li>
          <strong>A list plus a list.</strong> <code>header + body[start:start + rows]</code>{' '}
          is a new list, and the header stays as it is.
        </li>
        <li>
          <strong>raise ValueError.</strong> A size with no room for a row is refused with a
          message, before any chunk is made.
        </li>
        <li>
          <strong>split and strip.</strong> <code>row.split("|")</code> gives the cells of a
          row, and <code>strip</code> takes the spaces off a cell.
        </li>
        <li>
          <strong>A conditional expression.</strong>{' '}
          <code>{'cells[1].strip() if len(cells) > 2 else ""'}</code>: a line that is no row of
          a table has no name.
        </li>
        <li>
          <strong>return inside two loops.</strong> <code>chunk_of</code> returns the first
          chunk that holds the row, and <code>None</code> when no chunk does.
        </li>
        <li>
          <strong>join with a line break.</strong> <code>{'"\\n    ".join(chunk)'}</code>{' '}
          prints a chunk line by line.
        </li>
        <li>
          <strong>assert inside a loop, and with a message.</strong> Five facts about the
          result are checked before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace one row</strong> both ways: the row of Team.</p>
      <table>
        <thead><tr><th>step</th><th>as shipped, by lines</th><th>with the header</th></tr></thead>
        <tbody>
          <tr><td>where the row is</td><td>place 4 of the page, counted from 0</td><td>place 2 among the rows</td></tr>
          <tr><td>where its chunk begins</td><td>at place 4</td><td>at place 2, under the header</td></tr>
          <tr><td>what the chunk holds</td><td>Team, Business, Scale, Campus</td><td>the header, Team, Business</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The header is two lines, because the rule under
        the names is part of how the table is written. The size counts the header, so that a
        chunk is never longer than it may be: of four lines, two are left for rows. A size with
        no room is an error, and not an empty result, because an empty result would lose every
        row without a word. A chunk ends between two rows, so that no row is cut. And{' '}
        <code>by_lines</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When a piece is cut out of something,
        give it what it needs to be read alone. For a table that is the header. The limits: the
        header is written once for each chunk, and that is text: in the measurement 24 in 100
        more in chunks of eight lines, and 83 in 100 more in chunks of four. The function has
        to be given the table alone: finding the table on a page is a step of its own, and with
        prose in front it takes the prose for the header. A chunk is counted in lines, so a
        table with many columns still gives long chunks. A header of more than two lines needs
        another <code>HEAD</code>. And a cell that spans several rows, or a total at the
        bottom, is not understood.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <TableChunksViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own table at a reading pace: about
          thirty-one seconds in all. On the left the table comes in as nine lines, and then it
          comes apart into the chunks that shipped. A strip at the left of a chunk is green
          when the chunk begins with the header, and red when it does not: two of the three are
          red. The row of Team turns violet, with three numbers and nothing over them. On the
          right the chunks with the header come in, one after the other, each under the names
          of the columns, and the same row can be read. Lines at the bottom give both results
          and the result of the practice variation. In motion, the lines of the table rise in,
          the cut eases the chunks apart, the strips grow down, rings close on each header, on
          the row of Team, and on the chunks without a header, each chunk on the right grows
          down over its lines, and every text rises in. Step through with the buttons. The
          figure rests for two minutes before it plays again, and the motion setting in the
          site header can slow or stop it. Every result comes from the same functions run in
          the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Chunks of a fixed number of lines (what shipped)',
      preferWhen: 'The page is prose, where a line can be read without the lines before it.',
      cost: 'A row of a table cannot: 2,176 of 7,647 rows were in a chunk with their header in the measurement, and with prose before the table 1,051.',
    },
    {
      name: 'The header in every chunk of a table (this lesson)',
      preferWhen: 'Pages have tables that are longer than a chunk, and questions ask about single rows.',
      cost: 'The header is written once for each chunk: 24 in 100 more text in chunks of eight lines and 83 in 100 more in chunks of four, and the table has to be found on the page first.',
    },
    {
      name: 'Each row as a sentence with the names of its columns',
      preferWhen: 'Chunks are small, or rows are looked up one at a time: "plan Team: seats 25, gigabytes 60, euros 99" can be read alone.',
      cost: 'The names are written in every row: 17 in 100 more text than the table, which is less than the header costs in chunks of eight lines and more than it costs in chunks of sixteen, and several rows no longer read as a table.',
    },
  ],
};

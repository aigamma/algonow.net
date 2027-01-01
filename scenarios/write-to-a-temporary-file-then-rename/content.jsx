import CodeBlock from '../../src/components/CodeBlock.jsx';
import AtomicWriteViz from './visuals/AtomicWriteViz.jsx';
import solutionSource from './python/src/atomic_write/solution.py?raw';
import starterSource from './python/src/atomic_write/starter.py?raw';
import answerSource from './python/src/atomic_write/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s pipeline writes its training tickets to one JSONL file every night, and the
        trainer reads that file in the morning. The job that shipped opened the file itself for
        writing. One night the source went away part of the way through. In the morning the file held
        the first records of the new export. It read cleanly, and nothing said that it was short.
        Yesterday&apos;s complete file was gone.
      </p>
      <p>
        <strong>The action to practice:</strong> write under a temporary name, and rename when the
        file is whole. The rule fits in three sentences:
      </p>
      <ul>
        <li>Write the records to a temporary file beside the real one.</li>
        <li>When every record is written, flush the buffer and force the bytes to the disk.</li>
        <li>Then put the temporary file in place of the real one with one rename, so that a reader finds the old file or the new one, and never a part.</li>
      </ul>
      <p>
        <strong>Input.</strong> Eight tickets, inline. Yesterday&apos;s file holds the first six.
        Tonight&apos;s export holds all eight, and its source goes away after three.
      </p>
      <table>
        <thead><tr><th>ticket</th><th>t01</th><th>t02</th><th>t03</th><th>t04</th><th>t05</th><th>t06</th><th>t07</th><th>t08</th></tr></thead>
        <tbody>
          <tr><td>label</td><td>billing</td><td>outage</td><td>billing</td><td>account</td><td>outage</td><td>billing</td><td>account</td><td>billing</td></tr>
          <tr><td>in yesterday&apos;s file</td><td>yes</td><td>yes</td><td>yes</td><td>yes</td><td>yes</td><td>yes</td><td>no</td><td>no</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Expected output.</strong> <code>python solution.py</code> prints exactly this. The file holds its own
        input and works in a temporary folder, so nothing else is needed:
      </p>
      <pre className="expected-output"><code>{expectedOutput}</code></pre>
    </>
  ),

  starter: (
    <>
      <p>
        Change one behavior. The rename protects a reader from half a file. It does not protect
        anyone from a whole file that is wrong: when an export comes back with no records, the worked
        example puts an empty file in place of yesterday&apos;s. Change{' '}
        <code>write_then_rename</code> so that with no records at all it leaves the file as it was:
        it removes the temporary file and raises <code>ValueError</code>. The file below has the
        tickets, <code>write_then_rename</code> as the worked solution has it, <code>read</code>, and
        four checks at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Count the records as they are written. After the <code>with</code>{' '}
        block, and before the rename, look at the count.
      </p>
      <p>
        <strong>Expected result.</strong> An empty export is refused, the file still holds 6 records,
        and no temporary file is left.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          A counter goes up by one for each record that is written. After the <code>with</code>{' '}
          block the temporary file is closed, and the count says whether there is anything to put in
          place. With no records the temporary file is removed, so that nothing is left lying beside
          the real file, and the error says what happened. Only then would the rename come, so the
          real file is never touched. The count is taken while writing, and not with{' '}
          <code>len</code> before it, because the records can come one at a time from a source that
          has no length. There are three mistakes to look for: leaving without an error, so that
          nobody learns that the export was empty; raising the error after the rename, when the empty
          file is already in place; and leaving the empty temporary file behind. A source that goes
          away before its first record is another case: that is a failure, with its own error, and
          the file is left alone as before. Everything outside the marked region is the practice file
          unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/atomic_write/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: yesterday\'s six tickets and tonight\'s eight, export (a source that hands out tickets and can go away part of the way), write_shipped (what shipped: open the file itself and write), write_then_rename (write under a temporary name, flush, force the bytes to the disk, and rename), read, and a demonstration in a temporary folder that prints what the file holds after a run that failed, both ways, and after the run again. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/atomic_write/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the tickets, the worked solution\'s write_then_rename and read, and four checks. Prints NOT OK until an export with no records is refused with ValueError, the file is left as it was, and no temporary file is left.' },
    { path: 'python/src/atomic_write/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, and checks on real files in a temporary folder: the bytes that each way of writing leaves after a run that ended and after one that failed, the order of flush, fsync, and the rename, what a reader finds when the source is stopped after every possible number of records, a first run that fails, a temporary file left by an earlier run, text with quotes and line breaks, and the practice variation with four wrong versions of it; it also pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/tickets.json', role: 'fixture', language: 'json',
      description: 'The tickets of yesterday and of tonight, and the record after which the source goes away, exactly as solution.py defines them; the animation runs on this copy and a test pins it to the file.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further nights of the export that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further night; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: as shipped, a reader
        finds the first three records of tonight&apos;s file; with the rule it finds yesterday&apos;s
        six, whole; and after the run again it finds tonight&apos;s eight, with no temporary file left.
        Run your copy and compare its output with the expected output above; they must match line for
        line.
      </p>
      <p>
        <strong>The failure case</strong> is a file that is short and reads cleanly. Three whole lines
        of JSON stand where there should be eight. A reader cannot tell, because every line parses.
      </p>
      <p>
        <strong>What shipped, on the same tickets.</strong> 3 of 8 records, which is 37.5 percent, and
        yesterday&apos;s 6 are gone. They were gone from the moment the file was opened, before one
        new record was written.
      </p>
      <p>
        <strong>How it was checked.</strong> The source was stopped after every possible number of
        records, from none to all eight. As shipped, a reader finds that many records each time. With
        the rule it finds yesterday&apos;s six every time, and tonight&apos;s eight once the run has
        ended. For 400 seeded random pairs of an old and a new file, with text that holds quotes, line
        breaks, and letters outside ASCII, the file is byte for byte the old one after a failure and
        the new one after a run that ends. A test watches the calls: the buffer is flushed before the
        fsync, and the fsync comes before the rename. When tonight&apos;s 270 bytes are cut at every
        possible byte instead,
        262 cuts leave a last line that does not parse, and 8 leave a short file that reads cleanly.
        Then a seeded year of nightly runs, in which the source goes away on 18 nights. As shipped
        the trainer reads a short file on 18 mornings, with 57.8 percent of the records on average and
        less than half on 8 of them. With the rule the file is whole every morning: one night old on
        17 of those mornings, and two nights old on one.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the tickets, a source that can go away, what shipped, the rule, a
        reader, and a demonstration in a temporary folder. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>Two lists joined.</strong> <code>YESTERDAY + [...]</code> makes a new list: six
          tickets and two more.
        </li>
        <li>
          <strong>A generator.</strong> <code>yield</code> hands out one ticket and waits to be asked
          for the next. A <code>raise</code> inside it ends the stream with an error, part of the way.
        </li>
        <li>
          <strong>with and open.</strong> The file is closed at the end of the block, also when an
          error passes through it.
        </li>
        <li>
          <strong>The mode &quot;w&quot;.</strong> Opening a file for writing empties it at once. As
          shipped, that is the moment at which yesterday&apos;s records are lost.
        </li>
        <li>
          <strong>One record, one line.</strong> <code>json.dumps(record) + &quot;\n&quot;</code>{' '}
          turns a dictionary into text and ends the line.
        </li>
        <li>
          <strong>A name beside the file.</strong> <code>path + &quot;.tmp&quot;</code> is in the same
          folder, so the rename stays on one disk.
        </li>
        <li>
          <strong>flush, then fsync.</strong> <code>out.flush()</code> empties Python&apos;s buffer,
          and <code>os.fsync(out.fileno())</code> asks the system to put the bytes on the disk.
        </li>
        <li>
          <strong>os.replace.</strong> One rename, after the <code>with</code> block, so the file is
          closed and complete before it gets the real name.
        </li>
        <li>
          <strong>try and except.</strong> The demonstration catches the <code>ConnectionError</code> and uses <code>pass</code> to continue so it can inspect what the failure left behind.
        </li>
        <li>
          <strong>A folder that cleans up.</strong>{' '}
          <code>tempfile.TemporaryDirectory()</code> is removed at the end of its block, and{' '}
          <code>os.path.join</code> builds a path inside it.
        </li>
      </ol>
      <p><strong>Trace the run that fails</strong> through both functions.</p>
      <table>
        <thead><tr><th>moment</th><th>as shipped: the file</th><th>with the rule: the file</th><th>the temporary file</th></tr></thead>
        <tbody>
          <tr><td>before the run</td><td>6 records</td><td>6 records</td><td>no such file</td></tr>
          <tr><td>the file is opened</td><td>0 records</td><td>6 records</td><td>0 records</td></tr>
          <tr><td>the source goes away</td><td>3 records</td><td>6 records</td><td>3 records</td></tr>
          <tr><td>the run again, all written</td><td></td><td>6 records</td><td>8 records</td></tr>
          <tr><td>after the rename</td><td></td><td>8 records</td><td>no such file</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The temporary file is beside the real one and not in a
        temporary folder somewhere else, because the documentation of <code>os.replace</code> warns
        that a rename may fail across file systems. The rename is the last step and stands outside
        the <code>with</code> block, so only a closed and complete file is ever given the real name.
        The flush comes before the fsync, as the documentation of <code>os.fsync</code> asks. A
        temporary file that a failed run leaves is not removed: the next run writes over it, and
        until then it shows how far the run came. And <code>write_shipped</code> stays in the file,
        because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Give a file its real name only when it is whole.
        The documentation of <code>os.replace</code> calls a successful rename an atomic operation,
        and names that a requirement of POSIX. The limits: the rename protects against half a file,
        and not against a whole file that is wrong. An empty export is put in place just the same,
        which is the practice variation, and a source that stops early without an error looks like a
        complete one. Two runs at the same time would share the temporary name. After a failure the
        file is stale, one night old here, and something should say so. And while the write is under
        way, both files take up space.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <AtomicWriteViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own tickets at a reading pace: about thirty-one
          seconds in all. Three files are drawn as boxes of records, and yesterday&apos;s records
          drop into them row by row. On the left is the one file of the job that shipped. Its six
          records from yesterday shrink away together as the file is opened, three of
          tonight&apos;s records drop in as they are written, and a red mark grows across the row
          where the source went away. On the right are the two files of the rule. The file keeps
          yesterday&apos;s six records while the temporary file beside it fills with three and stops
          at the same red mark. The run again empties the temporary file, its records shrinking
          away, and fills it with all eight. Then the eight records move across in one step and take
          the place of the six, and the temporary file is gone. Lines at the
          bottom say what a reader finds both ways, and the last step gives the result of the practice
          variation. Step through with the buttons. The figure rests for two minutes before it plays
          again, and the motion setting in the site header can slow or stop it. Every result comes
          from the same functions run in the browser against files held in memory, and is compared
          with the Python run on real files.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Write into the file itself (what shipped)',
      preferWhen: 'Readers wait for the job to report success and you can afford to lose the previous file.',
      cost: 'From the moment the file is opened until the last record, a reader finds a part: 3 of 8 records here, and a short file on 18 mornings of the simulated year.',
    },
    {
      name: 'Write to a temporary file, then rename (this lesson)',
      preferWhen: 'A file is replaced as a whole and may be read at any time: a dataset, a manifest, a vocabulary, a checkpoint.',
      cost: 'Twice the space while the write is under way, a stale file after a failure, and no help against a whole file that is wrong.',
    },
    {
      name: 'A new file for each run, and a pointer to the newest',
      preferWhen: 'Old versions have to stay, for a rollback or to repeat a training run: each night writes a file with the date in its name, and a small file holds the name of the newest.',
      cost: 'The pointer itself has to be replaced with a rename, every reader has to go through it, and someone has to remove the old versions.',
    },
  ],
};

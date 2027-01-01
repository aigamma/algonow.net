import CodeBlock from '../../src/components/CodeBlock.jsx';
import LabelingResumeViz from './visuals/LabelingResumeViz.jsx';
import solutionSource from './python/src/labeling_resume/solution.py?raw';
import starterSource from './python/src/labeling_resume/starter.py?raw';
import answerSource from './python/src/labeling_resume/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit pays a large teacher model to label prompts for a small one. The job that shipped kept the
        labels in memory and wrote the file when it was done. When a run was killed, nothing was on disk,
        and the next run paid for every label again.
      </p>
      <p>
        <strong>The action to practice:</strong> make the output file the memory of the job. The rule fits
        in three sentences:
      </p>
      <ul>
        <li>Every label is written to the file as soon as it arrives, one record to a line.</li>
        <li>A run reads the file first, and asks the teacher only for the prompts that have no record.</li>
        <li>A line that is not a complete record counts as nothing.</li>
      </ul>
      <p>
        <strong>Input.</strong> Eight prompts, inline, and a stand-in for the teacher that counts its
        calls. The first run is killed during call 6.
      </p>
      <table>
        <thead><tr><th>prompt</th><th>text</th><th>the teacher says</th></tr></thead>
        <tbody>
          <tr><td>p01</td><td>I was charged twice this month</td><td>billing</td></tr>
          <tr><td>p02</td><td>The reset link never arrives</td><td>login</td></tr>
          <tr><td>p03</td><td>Where is my refund</td><td>refund</td></tr>
          <tr><td>p04</td><td>Export the invoices as CSV</td><td>export</td></tr>
          <tr><td>p05</td><td>My card was declined</td><td>billing</td></tr>
          <tr><td>p06</td><td>I cannot sign in on my phone</td><td>login</td></tr>
          <tr><td>p07</td><td>Cancel my plan</td><td>plan</td></tr>
          <tr><td>p08</td><td>The export is missing a column</td><td>export</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Expected output.</strong> <code>python solution.py</code> prints exactly this. The file holds its own
        input and writes its output files into a temporary directory, so nothing else is needed:
      </p>
      <pre className="expected-output"><code>{expectedOutput}</code></pre>
    </>
  ),

  starter: (
    <>
      <p>
        Change one behavior. The teacher was replaced by a newer one between two runs. A label that the
        old teacher made must not count as finished: its prompt is labeled again. Every record now has the
        name of the teacher that made it. Write <code>finished_by</code>: like <code>finished</code>, and
        only the records of the named teacher count. A record that names no teacher is by no teacher. The
        file below has the lines of an output file that two teachers wrote, one of them cut off,{' '}
        <code>finished</code> of the worked solution, a <code>finished_by</code> that counts the records of
        every teacher, and four checks at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>record.get(&quot;teacher&quot;)</code> is the name in a record, and{' '}
        <code>None</code> when the record has none. Test it before a record&apos;s label is taken, so that
        a record of another teacher can neither count nor replace one that does.
      </p>
      <p>
        <strong>Expected result.</strong> For the teacher t2, p03 is refund and p01 is invoice.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The function is <code>finished</code> with one more test. A line is first judged as a record or
          not, as before, so a record of another teacher is not counted as a broken line: it is skipped.
          Then <code>record.get(&quot;teacher&quot;) == name</code> decides whether its label is taken.
          Square brackets would raise <code>KeyError</code> on the record of p04, which names no teacher;{' '}
          <code>get</code> gives <code>None</code> for it, and <code>None</code> equals no name. Because the
          test comes before the label is stored, the later record of p01, by t2, cannot replace the one by
          t1 when t1 is asked for. A version that reads every record first and sorts the teachers out
          afterwards loses p01 for t1. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/labeling_resume/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: eight prompts, a stand-in for the teacher that counts its calls and is killed during one of them, label_all_shipped (what shipped: label everything, then write the file), finished (read an output file: the labels of the complete records, the lines that are none, and whether the file ends with a whole line), label_all (ask only for what the file does not have, and write every label as it arrives), and a demonstration that runs both twice, the first run killed during call 6, and prints the calls and the labels in the file. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/labeling_resume/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the lines of an output file that two teachers wrote, the worked solution\'s finished, a finished_by that counts the records of every teacher, and four checks for it. Prints NOT OK until only the records of the named teacher count.' },
    { path: 'python/src/labeling_resume/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone, compares their output byte for byte, and checks that they leave no file behind; checks append and write, the stand-in teacher, that what shipped writes nothing until it is done, the reading of whole, cut, blank, and foreign lines against a reading made another way, that every label is in the file before the next call, a kill during each of the eight calls with and without a cut line, labels that are already in the file, and the practice variation with seven wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/prompts.json', role: 'fixture', language: 'json',
      description: 'The eight prompts, the rules of the stand-in teacher, the call of the kill, and the cut line exactly as the lesson files have them, with the lines of the practice variation; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further labeling jobs that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further labeling job; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: both ways end with every
        label; with the rule no label was paid for twice, and as shipped five were; and the line that was
        cut off was ended before a record was added. Run your copy and compare its output with the
        expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a kill in the middle of a write. The sixth line of the file
        is <code>{'{"id": "p06", "lab'}</code>. It does not parse, so p06 has no record, and is asked for
        again. The next run writes a line break first; without it, the new record of p06 would be glued to
        the cut line and lost with it.
      </p>
      <p>
        <strong>What shipped, on the same prompts.</strong> The first run makes 6 calls and leaves no
        file. The second makes all 8 again: 14 calls for 8 labels, and 5 labels paid for twice. The later
        the kill, the larger that bill.
      </p>
      <p>
        <strong>How it was checked.</strong> For 300 seeded jobs that are killed at random calls, some of
        them in the middle of a line, the file ends with every label and no prompt twice, and the calls
        are the prompts plus one for every kill. Then a hundred simulated jobs of 1,000 prompts each, in
        which any call may be the one of the kill, one time in 400. As shipped, the 100,000 labels take
        430,537 calls, 4.3 a label: the job in the middle takes 3,584 calls, the dearest one 21,729, and
        nine jobs are never killed. With the rule they take 100,250 calls: one a label, and one a kill.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: eight prompts, the call of the kill, a stand-in for the teacher, the
        job that shipped, a function that reads an output file, the job with the rule, two small helpers,
        and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>open for appending.</strong> <code>open(path, &quot;a&quot;, ...)</code> writes at the end
          of a file, and makes the file when it is not there. <code>&quot;w&quot;</code> starts the file
          again, and throws away what it held.
        </li>
        <li>
          <strong>with.</strong> <code>with open(...) as handle:</code> closes the file when the block
          ends, also when an error ends it.
        </li>
        <li>
          <strong>One record, one line.</strong> <code>json.dumps(row) + &quot;\n&quot;</code> is a
          dictionary as text, and a line break after it.
        </li>
        <li>
          <strong>flush.</strong> <code>handle.flush()</code> hands the line to the operating system now.
          Without it, Python may keep the line until the file is closed.
        </li>
        <li>
          <strong>Reading by lines.</strong> <code>handle.read()</code> is the whole file as text, and{' '}
          <code>text.split(&quot;\n&quot;)</code> its lines.
        </li>
        <li>
          <strong>try and except.</strong> <code>json.loads(line)</code> raises{' '}
          <code>json.JSONDecodeError</code> for a line that was cut off. The <code>except</code> counts it,
          and <code>continue</code> goes on with the next line.
        </li>
        <li>
          <strong>isinstance.</strong> <code>isinstance(record, dict)</code> asks whether the line was a
          dictionary, before <code>&quot;id&quot; in record</code> asks for a key.
        </li>
        <li>
          <strong>Three results.</strong> <code>return labels, broken, whole</code> returns three things,
          and <code>labels, broken, whole = finished(path)</code> gives each a name.
        </li>
        <li>
          <strong>in on a dictionary.</strong> <code>if prompt[&quot;id&quot;] in labels: continue</code>{' '}
          skips a prompt that has a record.
        </li>
        <li>
          <strong>raise, and except with pass.</strong> The stand-in raises{' '}
          <code>ConnectionError</code> for the call of the kill. The demonstration catches it and, if the output
          file exists, writes a fragment of the sixth line to simulate an interrupted write. Then it starts the
          second run.
        </li>
      </ol>
      <p><strong>Trace the file</strong> as the second run with the rule reads it.</p>
      <table>
        <thead><tr><th>line</th><th>read as</th><th>the second run</th></tr></thead>
        <tbody>
          <tr><td>{'{"id": "p01", "label": "billing"}'}</td><td>p01 is billing</td><td>skips p01</td></tr>
          <tr><td>four more whole lines</td><td>p02 to p05</td><td>skips them</td></tr>
          <tr><td>{'{"id": "p06", "lab'}</td><td>no record</td><td>writes a line break, then asks for p06</td></tr>
          <tr><td>nothing yet</td><td></td><td>asks for p07 and p08</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The file is the only memory the job has: what is not in it
        was not done. A line is written before the next call is made, so a kill can cost one call, the
        one it comes in. The cut line is not repaired or removed. A line break is written after it, and it
        stays in the file as a line that is no record. A label that is in the file is never asked for
        again, also when a person put it there. And <code>label_all_shipped</code> stays in the file,
        because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Work that costs money is written down as soon as it
        is done, and looked up before it is done again. The limits: <code>flush</code> hands a line to the
        operating system, not to the disk, and a machine that loses power can still lose it;{' '}
        <code>os.fsync</code> closes that gap, slowly. One writer at a time: two runs that append to one
        file ask twice. A record says nothing of what made it, so after a change of teacher the old labels
        still count, which is the practice variation. And the file only grows: a label is corrected by a
        later record of the same id, not by editing a line.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <LabelingResumeViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own prompts at a reading pace: about thirty-four
          seconds in all. The top row has the eight prompts. Under it, the job is shown twice, as shipped
          and with the rule, each with four rows: what the first run asks the teacher, the file after it,
          what the second run asks, and the file at the end. A tile with an amber or a green edge is a
          call, dropping into its row in turn, and a red outline marks the call of the kill. As shipped the
          file after the first run is empty, and the second run asks for all eight again; only when that run
          is done does the whole file fall out of it at once. With the rule each label falls into the file
          out of its call as soon as the call returns, so the kill leaves five labels and a line that was
          cut off, in red; reading the file, the second run takes those five, which fall into its row, and
          asks for three. Lines at the
          bottom count the calls either way, and the last step gives the result of the practice variation.
          Step through with the buttons. The figure rests for two minutes before it plays again, and the
          motion setting in the site header can slow or stop it. Every result comes from the same
          functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Write the file when the run is done (what shipped)',
      preferWhen: 'A run is short and costs nothing: when it is killed, running it again loses nothing.',
      cost: 'Every label before a kill is paid for again: 4.3 calls a label over a hundred simulated jobs, and 21.7 for the unluckiest one.',
    },
    {
      name: 'Append each label, and read the file first (this lesson)',
      preferWhen: 'A call costs money or time, and a run may be stopped at any moment.',
      cost: 'A file that only grows, one writer at a time, and a reader that has to cope with a line that was cut off.',
    },
    {
      name: 'A cache keyed by the prompt and by what shapes the answer',
      preferWhen: 'The same prompts come back across jobs: a key of the text, the teacher, and its settings finds an answer wherever it was made.',
      cost: 'A store to run, and a key to get right: leave the teacher out of it, and an old label answers for a new model.',
    },
  ],
};

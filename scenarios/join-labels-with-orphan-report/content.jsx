import CodeBlock from '../../src/components/CodeBlock.jsx';
import LabelJoinViz from './visuals/LabelJoinViz.jsx';
import solutionSource from './python/src/label_join/solution.py?raw';
import starterSource from './python/src/label_join/starter.py?raw';
import answerSource from './python/src/label_join/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit builds a fine-tuning set from two files: the tickets it exported, and the labels a vendor sent back
        for them. What shipped turned the labels into a dictionary and kept every ticket whose id was in it. Two
        tickets without a label vanished. Two label rows that matched no ticket were ignored. And for a ticket that
        two annotators had labeled differently, the later row won. Nothing was reported, so nobody knew the
        training set was smaller than the export and held a label decided by the order of the vendor&apos;s file.
      </p>
      <p>
        <strong>The action to practice:</strong> join two tables by id and account for every row. Here is the rule.
      </p>
      <ul>
        <li>Group the label rows by ticket id, so that every label a ticket was given is in one place.</li>
        <li>Join a ticket only when its labels agree. Hold a ticket back when they disagree, and list it.</li>
        <li>List what has no partner on either side: tickets with no label, and labels with no ticket.</li>
      </ul>
      <p><strong>Input.</strong> Six tickets and eight label rows, inline:</p>
      <table>
        <thead><tr><th>tickets</th><th>label rows, in the order the vendor sent them</th></tr></thead>
        <tbody>
          <tr><td>t1 refund not received</td><td>t1 billing</td></tr>
          <tr><td>t2 cannot log in</td><td>t2 account</td></tr>
          <tr><td>t3 site is down</td><td>t3 outage</td></tr>
          <tr><td>t4 charged twice</td><td>t4 billing</td></tr>
          <tr><td>t5 reset my password</td><td>t3 outage</td></tr>
          <tr><td>t6 export my data</td><td>T5 account</td></tr>
          <tr><td></td><td>t7 security</td></tr>
          <tr><td></td><td>t4 account</td></tr>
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
        Change one behavior. One label row carries the id <code>T5</code> where the ticket is <code>t5</code>, so
        the join reports a ticket without a label and a label without a ticket. They are the same ticket: the
        vendor&apos;s tool changed the letter case. Write <code>join_with_clean_ids</code>: it strips spaces from
        both ends of every id, lowercases it, and then joins. The file below is the worked solution with a version
        of that function that cleans nothing and a check at the bottom; as shipped it prints <code>NOT OK</code>{' '}
        and stops.
      </p>
      <p>
        <strong>Hint.</strong> Build two new lists. For every ticket append{' '}
        <code>(ticket_id.strip().lower(), text)</code>, and do the same for every label row. Then return what{' '}
        <code>join_with_report</code> gives for the two new lists. The worked function already refuses two tickets
        with the same id, and that still has to hold after cleaning.
      </p>
      <p>
        <strong>Expected result.</strong> Four rows are joined, t1, t2, t3, and t5; only t6 has no label and only
        t7 has no ticket.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          <code>strip()</code> removes spaces from both ends and <code>lower()</code> lowercases, and the two are
          chained with a dot. The cleaning happens before the join, on both sides, and the join itself is the
          worked function unchanged. One consequence matters: cleaning can turn two different ids into the same
          one. Because the cleaned tickets go through the worked function, two tickets that collide are rejected
          and not quietly merged. The check in the practice file tries exactly that. Everything outside the
          marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/label_join/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: six tickets and eight label rows, join_with_report (the joined rows and a report of everything that was not joined), join_silently (what shipped), and a demonstration that prints the joined rows, the report, the accounting of every ticket and every label row, what shipped, the rejected call, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/label_join/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s data and join_with_report with a join_with_clean_ids that cleans nothing and a check for it. Prints NOT OK until the ids are stripped and lowercased on both sides before joining.' },
    { path: 'python/src/label_join/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the join and its report on the lesson rows against an independent join that scans the label list for each ticket, the accounting of every row, the rejected input, and the practice variation, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/tables.json', role: 'fixture', language: 'json',
      description: 'The six tickets and the eight label rows exactly as the lesson files define them; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further pairs of tables that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further pair of tables; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the joined tickets, the tickets
        without a label, and the tickets in conflict add up to all six tickets; the label rows that were used, in
        conflict, or without a ticket add up to all eight; and what shipped holds t4 with the label of its later
        row. Run your copy and compare its output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case.</strong> Two tickets with the same id raise a <code>ValueError</code> that names
        the id, because a label could then belong to either. Repeated label rows are not an error: they are what
        the report is for. Empty tables are not an error either.
      </p>
      <p>
        <strong>What shipped, on the same rows.</strong> It returns four rows where three are safe. The fourth is
        t4 with the label account, taken from the later of two rows that disagree; give it the same eight rows in
        the opposite order and t4 becomes billing. Tickets t5 and t6 are simply missing, and four of the eight
        label rows have no effect on the result at all. The report also shows something the silent join hides: one
        ticket without a label is t5 and one label without a ticket is T5.
      </p>
      <p>
        <strong>How it was checked.</strong> On three hundred seeded random tables, the join equals an independent
        one that scans the whole label list for each ticket. On three hundred more, every ticket lands in exactly
        one of the three groups and every label row is counted exactly once. On those tables what shipped is the
        safe rows plus one row for every conflict: 166 of the 300 ship at least one contested label, and 809 of
        1,759 tickets disappear without notice. And on another three hundred, shuffling the label rows never
        changes what is joined.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: two lists of pairs, the join with its report, what shipped, a helper that
        prints rows, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A lookup built by hand.</strong> <code>texts</code> maps each ticket id to its text. Building it
          in a loop, and not with <code>dict(tickets)</code>, leaves room for the check that an id is not already
          there.
        </li>
        <li>
          <strong>A dictionary of lists.</strong> <code>found.setdefault(ticket_id, [])</code> returns the list
          stored under the id, storing an empty one first if there is none, and <code>.append(label)</code> adds
          to it. Every label a ticket was given ends up in one list, in file order.
        </li>
        <li>
          <strong>Set arithmetic on keys.</strong> <code>found.keys() - texts.keys()</code> is the set of ids that
          have labels and no ticket. The keys of a dictionary can be subtracted like sets, and{' '}
          <code>sorted</code> turns the result into a list in a fixed order.
        </li>
        <li>
          <strong>A default for a missing key.</strong> <code>found.get(ticket_id, [])</code> returns an empty
          list for a ticket with no labels, and never raises.
        </li>
        <li>
          <strong>A set to test agreement.</strong> <code>set(given)</code> drops repeats, so its length is the
          number of different labels. More than one means the annotators disagree.
        </li>
        <li>
          <strong>Three branches, one per outcome.</strong> <code>if</code>, <code>elif</code>, and{' '}
          <code>else</code> send every ticket to exactly one place: no label, labels in conflict, or joined.
        </li>
        <li>
          <strong>Two values out.</strong> The function returns the rows and the report together, and the caller
          unpacks them with <code>rows, report = ...</code>.
        </li>
        <li>
          <strong>What shipped.</strong> <code>dict(labels)</code> builds a dictionary from the pairs in one step,
          and when an id repeats, the later pair replaces the earlier one without a word.
        </li>
        <li>
          <strong>The demonstration.</strong> <code>used = in_conflict = without_ticket = 0</code> sets three
          counters at once, and <code>TICKETS + [...]</code> makes a longer list without changing the original.
        </li>
      </ol>
      <p><strong>Trace the ids.</strong> One row per id that appears anywhere:</p>
      <table>
        <thead><tr><th>id</th><th>ticket?</th><th>labels given</th><th>outcome</th><th>what shipped did</th></tr></thead>
        <tbody>
          <tr><td>t1</td><td>yes</td><td>billing</td><td>joined</td><td>joined</td></tr>
          <tr><td>t2</td><td>yes</td><td>account</td><td>joined</td><td>joined</td></tr>
          <tr><td>t3</td><td>yes</td><td>outage, outage</td><td>joined once; noted as labeled twice</td><td>joined</td></tr>
          <tr><td>t4</td><td>yes</td><td>billing, account</td><td>held back: the labels disagree</td><td>joined as account</td></tr>
          <tr><td>t5</td><td>yes</td><td>none</td><td>listed: no label</td><td>dropped</td></tr>
          <tr><td>t6</td><td>yes</td><td>none</td><td>listed: no label</td><td>dropped</td></tr>
          <tr><td>T5</td><td>no</td><td>account</td><td>listed: no ticket</td><td>ignored</td></tr>
          <tr><td>t7</td><td>no</td><td>security</td><td>listed: no ticket</td><td>ignored</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> A ticket with conflicting labels is held back because choosing one
        by file order hides a disagreement that a person should settle. Labels that agree are joined once and
        still noted, because a vendor sending rows twice is worth knowing. The comparison of ids is exact, so the
        function does not guess that T5 means t5; it puts them in the report where a person can see it. And the
        report is returned, not printed, so that a pipeline can stop when it is not empty.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When two tables are combined, count what goes in and what
        comes out, and name every row that was not combined. The same pattern joins predictions to gold answers,
        or usage records to accounts. Its limits here: both tables fit in memory; a conflict is any difference at
        all, including letter case in a label; the function reports and does not repair, so deciding what to do
        with the report is still someone&apos;s job; and the practice variation shows the one repair that is
        usually safe, cleaning the ids.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <LabelJoinViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own six tickets and eight label rows at a reading pace: a
          little under half a minute in all. Tickets slide in on the left and label rows on the right. First what
          shipped: an amber line is drawn out from each of four tickets to the last label row that carries its id,
          so t4 is tied to its second label. Then the label rows are grouped by id, and a grey line is drawn out
          from every row to its ticket. Green lines are drawn over those of t1, t2, and t3: joined. Red ones over
          the two lines of t4, because its labels disagree. Then a dashed amber outline grows out of the middle
          of each row with no partner: tickets t5 and t6, and label rows T5 and t7. A panel on the right fills in the report and then the accounting of every row, and the last step
          states the practice variation. Step through with the buttons. The figure rests for two minutes before it
          plays again, and the motion setting in the site header can slow or stop it. Every result comes from the
          same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'A dictionary and whatever matches (what shipped)',
      preferWhen: 'Both tables are known to be clean: every id unique on both sides, and every ticket labeled. Then it is a few lines and returns the same rows.',
      cost: 'Every way the tables can be wrong is silent. Here two tickets vanished, four label rows had no effect, and t4 took whichever label came later in the file.',
    },
    {
      name: 'A join with a report (this lesson)',
      preferWhen: 'The tables come from different systems or people, and the size and the labels of the result have to be explainable. Nothing is joined on a guess.',
      cost: 'Someone has to read the report. Rows that could have been repaired, like T5, stay out until that happens, and conflicts wait for a decision.',
    },
    {
      name: 'Refuse the whole join on the first problem',
      preferWhen: 'The data feeds something where a partial result is worse than none, such as a regulated report, and the source can be fixed and sent again.',
      cost: 'One bad row blocks thousands of good ones, and the error names only the first problem, so the file comes back once for every kind of mistake in it.',
    },
  ],
};

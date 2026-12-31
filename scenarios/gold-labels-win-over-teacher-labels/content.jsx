import CodeBlock from '../../src/components/CodeBlock.jsx';
import GoldFirstViz from './visuals/GoldFirstViz.jsx';
import solutionSource from './python/src/gold_first/solution.py?raw';
import starterSource from './python/src/gold_first/starter.py?raw';
import answerSource from './python/src/gold_first/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit trains a small model to sort support tickets, on labels that a large teacher model wrote.
        Support leads had also labeled some tickets by hand, mostly the ones the teacher gets wrong. The two
        sets of labels were merged with <code>{'{**gold, **teacher}'}</code>. In a merge like that the later
        dictionary wins. So wherever both had a label, the teacher&apos;s label replaced the human one, and
        the corrections were gone.
      </p>
      <p>
        <strong>The action to practice:</strong> merge two sources of labels with a stated rank. Here is the rule.
      </p>
      <ul>
        <li>Where a ticket has a gold label, that label is used. Otherwise the teacher&apos;s is.</li>
        <li>Every label keeps its source.</li>
        <li>The tickets on which the two disagree are listed, not hidden.</li>
      </ul>
      <p>
        <strong>Input.</strong> The teacher&apos;s labels for ten tickets, t01 to t10, and gold labels for
        five, inline. These are the five:
      </p>
      <table>
        <thead><tr><th>ticket</th><th>the teacher says</th><th>gold says</th></tr></thead>
        <tbody>
          <tr><td>t02</td><td>login</td><td>login</td></tr>
          <tr><td>t05</td><td>refund</td><td>chargeback</td></tr>
          <tr><td>t07</td><td>shipping</td><td>shipping</td></tr>
          <tr><td>t09</td><td>billing</td><td>refund</td></tr>
          <tr><td>t11</td><td>no label</td><td>chargeback</td></tr>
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
        Change one behavior. Some of the tickets with a gold label are kept for evaluation: the model is
        scored on them, so it must never train on them. Write <code>training_table</code>: the merged
        labels, without the tickets that are held out. The file below has the labels and{' '}
        <code>merged</code> of the worked solution, a set of two tickets that are held out, a{' '}
        <code>training_table</code> that leaves nothing out, and four checks at the bottom; as shipped it
        prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Loop over the items of <code>merged(gold, teacher)</code>, and skip a ticket
        with <code>continue</code> when it is in <code>held_out</code>. With <code>in</code>, a set answers
        whether a value is in it.
      </p>
      <p>
        <strong>Expected result.</strong> With t05 and t07 held out, the table has 9 tickets, and t09 still
        has its gold label.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The loop walks the merge, and <code>continue</code> skips a ticket that is held out, so that it
          never reaches the table. <code>in</code> works on a set as it does on a dictionary. The merge
          itself is untouched, so the rule about gold is still written once. The function builds a new
          table, and deletes nothing from the labels that came in: the fourth check catches a version that
          does. One more thing is in the lines that print. The held out tickets are sorted before they are
          shown, because a set has no order of its own: the same two names can come out the other way round
          on the next run. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/gold_first/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: the teacher\'s labels for ten tickets and gold labels for five, merged_shipped (what shipped: the later dictionary wins, and that is the teacher), merged (the gold label where there is one, each label with its source), disagreements, and a demonstration that prints both merges side by side for every ticket, how many gold labels each table holds, the sources, the tickets on which the two disagree, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/gold_first/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s labels and merged, a set of tickets held out for evaluation, a training_table that leaves nothing out, and four checks for it. Prints NOT OK until the held out tickets stay out of the table.' },
    { path: 'python/src/gold_first/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks which dictionary wins in a merge and where a key stands afterwards, both merges against the same merge stated ticket by ticket, that every label has its source, which gold labels the shipped merge keeps, the disagreements and their order, that the two tables differ exactly where the sources disagree, and the practice variation with six wrong versions of it and under several orders of its set, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/labels.json', role: 'fixture', language: 'json',
      description: 'The two sets of labels exactly as the lesson files define them, in their order, and the tickets held out in the practice variation; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of labels that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further input; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: every gold label is in the
        table, with the source gold; both tables hold all eleven tickets; t01 has the teacher&apos;s label;
        and as shipped, three gold labels are kept and the sources disagree on two tickets. Run your copy
        and compare its output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a ticket with two different labels. The rule takes the gold
        one, and the ticket is listed: t05 and t09 here. A ticket that only one of the two labeled is no
        disagreement.
      </p>
      <p>
        <strong>What shipped, on the same labels.</strong> Three of five gold labels are in its table. The
        two that are missing are exactly the two disagreements: the corrections. When the sources never
        disagree, the two merges give the same labels, which is why the mistake is easy to miss.
      </p>
      <p>
        <strong>How it was checked.</strong> Both merges equal the same merge stated ticket by ticket, in
        which no dictionary is written over another, for two thousand seeded random sets of labels. In a
        simulated run of 10,000 tickets the true intent of every ticket is known. The teacher is right on
        90.2% of them, and 805 were checked by hand. The two sources disagree on 124 tickets. As shipped,
        every one of those 124 corrections is lost: 984 labels in the table are wrong, against 860 with the
        rule. Chargebacks, which the teacher mixes up with refunds, carry the right label 58.3% of the time
        as shipped and 64.1% with the rule. And the shipped table agrees with the teacher on every one of
        the 805 tickets, so it can no longer show where the teacher is wrong.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the teacher&apos;s labels, the gold labels, the merge that shipped, the
        merge with the rule, a function that lists the disagreements, and a demonstration. Here is its
        Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>Two stars unpack a dictionary.</strong> <code>{'{**gold, **teacher}'}</code> is a new
          dictionary with the entries of both.
        </li>
        <li>
          <strong>The later one wins.</strong> A key that is in both gets the value of the dictionary that
          comes later. That one sentence is the bug: the teacher came later. The same holds for{' '}
          <code>gold | teacher</code>, and for <code>update</code>.
        </li>
        <li>
          <strong>A key keeps its first place.</strong> In the merged dictionary, the tickets of the first
          one stand where they stood, with new values where the second one had some, and its other tickets
          follow.
        </li>
        <li>
          <strong>A loop over items.</strong> <code>for ticket, label in teacher.items()</code> hands out a
          key and its value together.
        </li>
        <li>
          <strong>Assigning to a key writes or replaces.</strong> <code>labels[ticket] = ...</code> adds
          the ticket, or replaces what it had. So the order of the two loops is the rank: the later loop
          wins. It is the same rule as before, and now it can be read.
        </li>
        <li>
          <strong>A tuple as a value.</strong> <code>(label, &quot;gold&quot;)</code> keeps two things under
          one key, and <code>label, source = labels[ticket]</code> takes them apart again.
        </li>
        <li>
          <strong>in asks about keys.</strong> <code>ticket in teacher</code> is true when the teacher has
          a label for that ticket.
        </li>
        <li>
          <strong>and stops early.</strong> In{' '}
          <code>ticket in teacher and teacher[ticket] != label</code>, the second part is looked at only
          when the first is true, so a ticket that is not there is never looked up.
        </li>
        <li>
          <strong>get with a default.</strong> <code>TEACHER.get(ticket, &quot;-&quot;)</code> gives a dash
          where a plain lookup would raise an error.
        </li>
        <li>
          <strong>sorted on a dictionary.</strong> <code>sorted(labels)</code> is its keys in order. The
          ticket names have two digits, so that as text they sort in the order of the tickets.
        </li>
      </ol>
      <p><strong>Trace t05</strong>, which the teacher calls a refund and a person calls a chargeback.</p>
      <table>
        <thead><tr><th></th><th>as shipped</th><th>with the rule</th></tr></thead>
        <tbody>
          <tr><td>first</td><td>the gold labels: t05 is chargeback</td><td>the teacher&apos;s labels: t05 is refund, from the teacher</td></tr>
          <tr><td>then</td><td>the teacher&apos;s labels: t05 becomes refund</td><td>the gold labels: t05 becomes chargeback, from gold</td></tr>
          <tr><td>in the table</td><td>refund</td><td>chargeback, from gold</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> One line would do the merge as well, with the two
        dictionaries the other way round. The two loops are longer, and they say which source wins in the
        order in which they are written, and where every label came from. The source is kept because
        somebody will ask for it: to weigh gold labels more, to evaluate on them only, or to find the
        teacher&apos;s labels again. The disagreements are listed because each one is a mistake of the
        teacher that somebody has already found. And <code>merged_shipped</code> stays in the file, because
        it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When two sources overlap, decide the rank on purpose,
        write it so that it can be read, and count where they differ. The limits: a gold label can be
        wrong as well, and two people can disagree, which needs a rule of its own. The share of tickets on
        which the two agree measures the teacher on the tickets that were checked, and those are not a fair
        sample: in the simulated run it is 84.6%, where the teacher is right on 90.2% of all tickets. A
        ticket that the model is scored on must not be in the table at all, which is the practice
        variation. And all of this stands on ticket names that are unique and do not change.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <GoldFirstViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own labels at a reading pace: about thirty-four seconds
          in all. Every ticket is a row. A label of the teacher is a box with a violet outline, and a gold
          label is a filled box. Every label of a merged column flies along its row from the column it is
          read from. The column in the middle is the merge as shipped: the gold labels go in first, and
          then the teacher&apos;s labels fly in and land on top of them, which leaves t05 and t09 with the
          teacher&apos;s label, marked in red. The next column is the merge with the rule: the
          teacher&apos;s labels go in first and the gold labels land over them, and the source of every
          label stands beside it. Lines at the bottom count the gold labels in each table, as bars that
          grow, and name the tickets on which the two disagree. The last step marks the two tickets that
          the practice variation holds out. Step through with the buttons. The figure rests for two minutes before it plays again, and
          the motion setting in the site header can slow or stop it. Every result comes from the same
          functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Let the later dictionary win, with the teacher later (what shipped)',
      preferWhen: 'Never on purpose here: it is right only when the later source is the better one.',
      cost: 'Every correction is thrown away without a word: 124 of them in the simulated run, in a table that then agrees with the teacher on every checked ticket.',
    },
    {
      name: 'Gold first in rank, with the source kept (this lesson)',
      preferWhen: 'One source is trusted more than the other, and somebody will ask where a label came from.',
      cost: 'An entry is a pair, which every reader of the table has to take apart, and a gold label that is wrong wins too.',
    },
    {
      name: 'Leave out the tickets on which the two disagree',
      preferWhen: 'The hand labels are doubtful themselves, as crowd labels can be: then a disagreement proves nothing either way.',
      cost: 'It leaves out the tickets that teach the most. In the simulated run those are 124, and 91 of them are refunds and chargebacks, the pair that the teacher mixes up.',
    },
  ],
};

import CodeBlock from '../../src/components/CodeBlock.jsx';
import AnswerMarkerViz from './visuals/AnswerMarkerViz.jsx';
import solutionSource from './python/src/answer_marker/solution.py?raw';
import starterSource from './python/src/answer_marker/starter.py?raw';
import answerSource from './python/src/answer_marker/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit distills a large model into a small classifier of support tickets. The teacher is asked
        to reason first and to end with a line that starts with <code>Answer:</code> and holds one of
        four labels. The parser that shipped took whatever followed the first marker. Where the
        reasoning itself contained the marker, a piece of the reasoning became the label, and an
        output without a marker became a label as a whole. The training file had eleven different
        labels where the task has four.
      </p>
      <p>
        <strong>The action to practice:</strong> read the label out of a model output. The rule fits
        in three sentences:
      </p>
      <ul>
        <li>The answer is what follows the last marker, not the first.</li>
        <li>It counts only when, cleaned of the spaces and full stops around it and in lower case, it is one of the labels.</li>
        <li>An output without such an answer is set aside with its reason, and never becomes a label.</li>
      </ul>
      <p>
        <strong>Input.</strong> Twelve outputs of the teacher, inline, each with the id of its
        ticket, and the four labels: account, exchange, refund, and shipping.
      </p>
      <table>
        <thead><tr><th>outputs</th><th>what they hold</th></tr></thead>
        <tbody>
          <tr><td>t01, t02, t06, t08, t12</td><td>reasoning, then the marker and a label</td></tr>
          <tr><td>t03, t05</td><td>the marker twice: once inside the reasoning, and once before the answer</td></tr>
          <tr><td>t04, t11</td><td>the label with a capital and a full stop, or in capitals</td></tr>
          <tr><td>t07</td><td>a word after the marker that is not one of the labels</td></tr>
          <tr><td>t09</td><td>no marker at all</td></tr>
          <tr><td>t10</td><td>two labels after the marker</td></tr>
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
        Change one behavior. Three more outputs arrive, and the teacher has begun to write below its
        answer: a note about its confidence, or a remark on a later line. As the practice file is
        written, <code>clean</code> takes everything after the marker, so an answer with a note under
        it is not one of the labels, and two good outputs are set aside. Change <code>clean</code> so
        that it takes the first line that follows the marker and holds any text. The file below has
        the outputs, the three new ones, <code>clean</code> as shipped, the <code>read</code> and{' '}
        <code>collect</code> of the worked example, and four checks at the bottom; as shipped it
        prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>strip</code> without a value removes spaces and line ends at
        both ends, and <code>splitlines</code> gives the lines of a text as a list. A text of nothing
        has no first line.
      </p>
      <p>
        <strong>Expected result.</strong> Of the fifteen outputs, eleven are kept and four are set
        aside.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          Three lines. The first removes the white space around what follows the marker and cuts the
          rest into lines, so that the answer is the first of them even when it stands on the line
          below the marker. The second deals with nothing: a list without lines has no first one, and{' '}
          <code>lines[0]</code> would stop the run with an error, so the empty text goes back, which
          is not a label. The third cleans the one line as before. The two outputs with a note under
          the answer are kept now, and the one with nothing after the marker is still set aside:
          eleven kept, four set aside. There are three mistakes to look for: taking the first line as
          it stands, which is empty when the answer is one line down; asking for the first line
          without looking whether there is one; and forgetting the full stop and the capital. A note
          on the same line as the answer still spoils it, and it should: the output is set aside for
          a person to look at. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/answer_marker/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: twelve teacher outputs, label_shipped (what shipped: whatever follows the first marker), clean (the answer without the spaces, line ends, and full stops around it, in lower case), read (the label after the last marker, or the reason why there is none), collect (the pairs to train on and the pairs set aside), short (a text on one line for a table), and a demonstration that prints the label of every output both ways and the totals. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/answer_marker/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the outputs, three more with a note under the answer, clean as shipped, the read and collect of the worked example, and four checks. Prints NOT OK until clean takes the first line after the marker that holds any text.' },
    { path: 'python/src/answer_marker/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks what the shipped parser takes, the cleaning, the label or the reason for every output, the same found another way by walking back from the end of each output, the two lists of collect, the limits of the rule, and the practice variation with four wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/outputs.json', role: 'fixture', language: 'json',
      description: 'The marker, the labels, and the twelve outputs exactly as solution.py defines them, with the three outputs of the practice variation; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of twelve outputs of the teacher, that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of outputs; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: what shipped wrote
        eleven different labels, and five examples with one of the four; the rule keeps nine examples
        whose labels are exactly the four; and the three outputs that are set aside are the ones
        named, each with its reason. Run your copy and compare its output with the expected output
        above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is an output that holds the marker twice. In t05 the
        teacher begins with <code>Answer: shipping?</code>, argues against it, and ends with{' '}
        <code>Answer: refund</code>. After the first marker stands the whole argument, and that is
        what shipped as the label.
      </p>
      <p>
        <strong>What shipped, on the same outputs.</strong> Twelve examples with eleven different
        labels. Five carry one of the four labels. The other seven are two pieces of reasoning, a
        whole output, <code>Account.</code>, <code>ACCOUNT</code>, <code>billing</code>, and{' '}
        <code>refund or exchange</code>. Four of them hold a clear decision of the teacher, which the
        rule reads.
      </p>
      <p>
        <strong>How it was checked.</strong> Every label is compared with one found another way: a
        walk back from the end of the output, one place at a time, to the last marker, with the
        cleaning done by hand. The two agree on the twelve outputs, on 20,000 texts put together at
        random from pieces, and on 5,000 seeded teacher outputs of eight kinds. Of those 5,000, 4,412
        hold a decision. What shipped writes 464 different labels into the training file, and only
        the 3,434 plain outputs get the label that the teacher meant. The rule keeps 4,205 examples,
        every one with the label that was meant, and sets 795 aside; 207 of those hold a decision
        with a note under it, which the practice variation keeps.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the marker, the labels, twelve outputs, what shipped, the
        cleaning, the reading, the collecting, a helper for the table, and a demonstration. Here is
        its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A set.</strong> <code>{'{"refund", "exchange", ...}'}</code> holds the labels, and{' '}
          <code>label in labels</code> asks whether a text is one of them.
        </li>
        <li>
          <strong>partition and rpartition.</strong> Both cut a text in three at a marker: what
          stands before, the marker, and what stands after. <code>partition</code> cuts at the first
          place, and <code>rpartition</code> at the last.
        </li>
        <li>
          <strong>Three names for three parts.</strong> <code>before, marker, after = ...</code>{' '}
          takes the result apart. Without the marker in the text, the middle part is empty.
        </li>
        <li>
          <strong>strip with a value.</strong> <code>{'after.strip(" .\\n")'}</code> removes spaces,
          full stops, and line ends from both ends, and nothing from the middle.
        </li>
        <li>
          <strong>Two values returned.</strong> <code>return None, &quot;no marker&quot;</code>{' '}
          hands back a label and a reason, and one of the two is always <code>None</code>.
        </li>
        <li>
          <strong>is None.</strong> <code>if label is None</code> asks whether there is a label at
          all. An empty text would be something else.
        </li>
        <li>
          <strong>Two lists in one loop.</strong> Every output goes into <code>kept</code> or into{' '}
          <code>rejected</code>, so nothing is lost without a trace.
        </li>
        <li>
          <strong>A dictionary from pairs.</strong> <code>dict(kept)</code> makes a dictionary from
          the list of pairs, to look a ticket up.
        </li>
        <li>
          <strong>A slice and a join.</strong> <code>text[:width - 3]</code> is the start of a text,
          and <code>{'", ".join(sorted(LABELS))'}</code> writes the labels in a line.
        </li>
        <li>
          <strong>The last of a list.</strong> <code>shipped[-1]</code> is the item that was just
          added.
        </li>
      </ol>
      <p><strong>Trace three outputs</strong> through both ways. What follows the last marker is shown in quotes, with the space that it begins with.</p>
      <table>
        <thead><tr><th>output</th><th>as shipped: after the first marker</th><th>after the last marker</th><th>cleaned</th><th>result</th></tr></thead>
        <tbody>
          <tr><td>t04</td><td><code>Account.</code></td><td><code>{"' Account.'"}</code></td><td><code>account</code></td><td>kept as account</td></tr>
          <tr><td>t05</td><td><code>shipping? The tracking page ...</code></td><td><code>{"' refund'"}</code></td><td><code>refund</code></td><td>kept as refund</td></tr>
          <tr><td>t10</td><td><code>refund or exchange</code></td><td><code>{"' refund or exchange'"}</code></td><td><code>refund or exchange</code></td><td>set aside: not a label</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The last marker is the one that the instruction asked
        for; an earlier one is the teacher thinking aloud. The answer has to be one of the labels,
        because a parser that keeps whatever it finds turns every surprise into a new class. The
        cleaning is small on purpose: spaces, line ends, full stops, and case. Anything more would
        be a guess, and an output that needs a guess is better looked at by a person. The marker is
        tested before anything else, because <code>rpartition</code> puts a text without the marker
        whole into its last part. A reason travels with every output that is set aside, so that the
        list can be read and the instruction to the teacher improved. And{' '}
        <code>label_shipped</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Read a model output with a strict rule, check
        what was read against the values that are allowed, and set everything else aside with its
        reason. The limits: the rule trusts the last marker, so a remark after the answer that holds
        the marker and a label wins. A marker in another spelling, or signs around the label, are
        set aside and not read. The outputs that are set aside are lost to the training set until
        somebody looks at them, and if they are of one kind, the set is skewed. And a label that is
        read correctly is still only what the teacher said: whether the teacher is right is a
        question for a sample checked by people.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <AnswerMarkerViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own twelve outputs at a reading pace: about
          thirty-one seconds in all. Each output is a strip that grows as long as its text, with a
          tick where the marker stands. First the part that shipped as the label grows red:
          everything after the first marker, and the whole strip where there is no marker; the text
          it took leaves the end of the strip for the column of what shipped. Then a reading head
          runs back from the end of each output to its last marker, and the part after that marker
          grows green. Where the marker stands twice, a red piece of reasoning is left between the
          two ticks; where it stands nowhere, the head searches the whole output and finds nothing.
          On the right the text after the last marker is shown; then what clean removes falls away
          and the answer closes up in small letters; then a label turns green, and a word that is
          not one is struck out and gives way to the reason why the output is set aside. Lines at
          the bottom give the two totals, and the last step gives the result of the practice
          variation. Step through with the buttons. The figure rests for two minutes before it plays
          again, and the motion setting in the site header can slow or stop it. Every result comes
          from the same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Whatever follows the first marker (what shipped)',
      preferWhen: 'The output is the answer and nothing else, with no reasoning before it that could hold the marker.',
      cost: 'Every surprise becomes a label: eleven different labels for four here, and 464 in the 5,000 simulated outputs, where only the plain outputs got the label that was meant.',
    },
    {
      name: 'After the last marker, checked against the labels (this lesson)',
      preferWhen: 'The teacher reasons in free text and ends with a marked answer from a known set.',
      cost: 'Outputs are set aside, 795 of the 5,000 simulated ones, and somebody has to look at them; a remark after the answer that holds the marker and a label is read as the answer.',
    },
    {
      name: 'Ask the teacher for a structured output, and validate it',
      preferWhen: 'The teacher can be made to return a record with a field for the label, so that nothing has to be cut out of prose.',
      cost: 'The record still has to be checked, since a field can hold a word that is not a label, and the outputs that were already paid for in free text still need this rule.',
    },
  ],
};

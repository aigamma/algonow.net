import CodeBlock from '../../src/components/CodeBlock.jsx';
import OtherClassViz from './visuals/OtherClassViz.jsx';
import solutionSource from './python/src/other_class/solution.py?raw';
import starterSource from './python/src/other_class/starter.py?raw';
import answerSource from './python/src/other_class/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import answersFixture from './python/fixtures/answers.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit trains a small student model to send tickets to a queue. It
        learns from the answers that a large teacher model gave for old
        tickets. The teacher was told to answer with the name of a queue. For
        a ticket that belongs in none, a job application or an offer from an
        agency, it said so, each time in other words: none, N/A, not sure. The
        pipeline kept the rows whose answer was the name of a queue and
        dropped the rest as bad rows. So the student never saw such a ticket,
        and it has no way to say so. In the measurement below, all 1,077
        tickets that belong to no queue were sent to one.
      </p>
      <p>
        <strong>The action to practice:</strong> keep what the teacher could
        not place as a class of its own. The rule fits in three sentences:
      </p>
      <ul>
        <li>An answer that is the name of a queue keeps its row under that name.</li>
        <li>Every other answer keeps its row too, under one label of its own.</li>
        <li>The student is trained with that label as a class, and what it puts there goes to a person.</li>
      </ul>
      <p>
        <strong>Input.</strong> Eleven old tickets with the answer of the
        teacher for each, and four new tickets. All of it is inline.
      </p>
      <table>
        <thead><tr><th>the teacher said</th><th>rows</th><th>as shipped</th><th>with the rule</th></tr></thead>
        <tbody>
          <tr><td>billing</td><td>4</td><td>kept</td><td>billing</td></tr>
          <tr><td>shipping</td><td>3</td><td>kept</td><td>shipping</td></tr>
          <tr><td>none, N/A, none of these, not sure</td><td>4</td><td>dropped</td><td>other</td></tr>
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
        Change one behavior. A teacher does not always keep to the form: it
        writes Billing with a capital, BILLING in capitals, billing with a
        full stop, or the name with a blank or a line end around it. The
        worked example takes only the exact name for a queue, so each of these
        rows lands under <code>other</code>, and the student learns to send
        tickets about billing to a person. Change <code>placed</code> so that
        it reads the name of a queue in these forms too, and gives back the
        name as <code>QUEUES</code> has it. An answer that names two queues
        still places the ticket in none. The file below has twelve answers
        and four checks at the bottom; as shipped it prints{' '}
        <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> 12 answers of the teacher: billing 4, shipping 3, and other 5
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One line does the reading: <code>strip</code> takes the blanks off
          both ends, <code>lower</code> makes the letters small, and{' '}
          <code>strip</code> with a full stop takes full stops off both ends.
          The order matters: with the full stops taken off first, a full stop
          that a line end follows stays where it is. The name that goes back
          is the cleaned one, so that Billing and billing are one class and
          not two. In the measurement the teacher wrote 599 of 3,000 answers
          untidily. As the starter ships each of those rows is a row of{' '}
          <code>other</code>: the student then sent 111 tickets of a queue to
          a person and was right for 62 fewer. A version that looks for a name
          anywhere inside the answer reads billing or shipping as billing: it
          put 34 of 76 such answers into the wrong queue. Everything outside
          the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/other_class/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own eleven answers and four tickets. Runs alone.' },
    { path: 'python/src/other_class/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until placed reads the name of a queue in its untidy forms.' },
    { path: 'python/src/other_class/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the eleven answers of the lesson and on small rows made for one purpose each, and checks the practice variation with seven wrong versions of it. The same functions on 3,000 seeded tickets are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/answers.json', role: 'fixture', language: 'json', source: answersFixture,
      description: 'The answers and the tickets as the file defines them, and those of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        the name of a queue keeps its name and N/A becomes <code>other</code>;
        that Billing with a capital and an empty answer are{' '}
        <code>other</code> too, since only the exact name is a queue; that no
        row is dropped, four of billing, three of shipping and four of{' '}
        <code>other</code>; that the student that shipped gives a queue for
        the ticket about a job; that the student of the rule gives{' '}
        <code>other</code> for it and for the ticket from the agency, and
        billing and shipping for the two others; and that with no word a label
        is as likely as its rows are many. Run your copy and compare its
        output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a filter that looks like cleaning.{' '}
        <code>if answer in QUEUES</code> reads as a check for bad rows, and
        the rows that it throws away are the only ones that say what a ticket
        of no queue looks like. Nothing fails afterwards. The student always
        answers, and its answer is always the name of a queue.
      </p>
      <p>
        <strong>What shipped, on the same answers.</strong> The student learns
        from seven rows and knows 16 words. Not one of the seven words of the
        ticket about a job is among them. So neither queue explains it, and
        shipping, which has the fewest words of its own, comes out ahead.
      </p>
      <p>
        <strong>How it was checked.</strong> The measurement is 3,000 seeded
        tickets with the answers of a stand-in teacher, and 6,000 more that
        are served. The tickets are made up: 18 in 100 belong to no queue, and
        for 85 in 100 of those the teacher says so. It could not place 458 of
        the 3,000. Without those rows the student sent all 1,077 served
        tickets of no queue to a queue: 358 to account, 268 to shipping, 235
        to returns and 216 to billing. With the rows under a label of their
        own it put 1,041 of the 1,077 there, and no ticket of a queue. It was
        right for the same 4,847 of 4,923 tickets of a queue either way. A
        separate calculation of the scores, with a counter for each label,
        agrees for 200 tickets.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the answers and the tickets,{' '}
        <code>placed</code>, <code>trained</code>, <code>scores</code>,{' '}
        <code>label_of</code>, and a demonstration. Here is its Python,
        construct by construct.
      </p>
      <ol>
        <li>
          <strong><code>if answer in queues</code></strong> asks whether a
          list has an item: this exact one.
        </li>
        <li>
          <strong><code>def placed(answer, queues=QUEUES)</code>.</strong> A
          default argument: called with one argument, the queues are those of
          the file.
        </li>
        <li>
          <strong><code>seen.get(label, 0) + 1</code></strong> counts with a
          dictionary: <code>get</code> gives 0 for a label that is new.
        </li>
        <li>
          <strong><code>counts.setdefault(label, {'{}'})</code></strong> gives
          back the dictionary of a label, and puts an empty one in the first
          time.
        </li>
        <li>
          <strong><code>return seen, counts</code></strong> gives two values
          back, and <code>seen, counts = model</code> takes them apart.
        </li>
        <li>
          <strong><code>known.update(words)</code></strong> adds the keys of a
          dictionary to a set, which holds each word once.
        </li>
        <li>
          <strong><code>score += math.log(share)</code>.</strong> Logarithms
          are added where the shares would be multiplied, so many small shares
          do not round to nothing.
        </li>
        <li>
          <strong><code>(words.get(word, 0) + 1)</code></strong> adds one to
          every count, so that a word the label has never had is unlikely and
          not impossible.
        </li>
        <li>
          <strong><code>max(found, key=found.get)</code></strong> is the key
          with the largest value, and the first of two that tie.
        </li>
      </ol>
      <p><strong>Trace the two students</strong> through what they learn from.</p>
      <table>
        <thead><tr><th>student</th><th>rows</th><th>billing</th><th>shipping</th><th>other</th><th>a job, an agency</th></tr></thead>
        <tbody>
          <tr><td>as shipped</td><td>7</td><td>4 rows, 12 words</td><td>3 rows, 9 words</td><td>none</td><td>shipping, shipping</td></tr>
          <tr><td>with the rule</td><td>11</td><td>4 rows, 12 words</td><td>3 rows, 9 words</td><td>4 rows, 19 words</td><td>other, other</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> There is one label for all the
        ways of saying none: kept as they came, none, N/A and not sure would
        be three classes of one or two rows each. The row is kept whole,
        because its text is what shows the student such a ticket. The label
        goes to a person and not to a queue: in the measurement, rows that
        were forced into the largest queue sent 1,054 of the 1,077 tickets
        there. And <code>placed</code> takes only the exact name, so that an
        answer like not billing is never read as billing. Reading untidy
        names is the practice variation.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When a teacher is asked
        to choose and says that nothing fits, that is a label, and the student
        needs it. The limits: the class knows the kinds of ticket that the
        teacher saw. Of a kind that was never among the rows the student
        caught 334 of 600. The teacher is not always right: it named a queue
        for 80 of the 538 tickets of no queue, and the student learns those
        rows as they are. And the numbers come from a made-up world in which
        every kind of ticket has words of its own.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <OtherClassViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. On the left the eleven old tickets come with
          what the teacher said. A column in red shows what shipped did with
          each row: kept, or dropped. On the right four new tickets come, and
          the student that shipped names a queue for each, in red. Then a
          column in green gives each row its label under the rule, and the
          four rows that were dropped have the label other. The second
          student, in green, says other for two of the new tickets. Two lines
          give the rows that each student learns from. Amber shows the
          practice variation. Three lines give the results. In motion, each
          row drops into its place, and so does what shipped did with it. Under
          the rule each label glides along its row from what the teacher said
          to its own column. The line between the two tables grows down, each
          new ticket drops in, and the lines under the tables rise in. Rings
          close on what each step points at: white on the answers that name no
          queue and on the old tickets the first student never saw, red on the
          rows that are dropped and on the tickets that still get a queue, green
          on each other, and amber on the practice variation. Step through with
          the buttons. The figure rests for two minutes before it plays again,
          and the motion setting in the site header can slow or stop it. Every
          result comes from the same functions in the browser and is compared
          with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Drop the rows whose answer is no queue (what shipped)',
      preferWhen: 'Never for an answer that means none of these. Only for a row that is truly broken, as an answer that was cut off.',
      cost: 'The student sent all 1,077 served tickets of no queue to a queue, and nothing in what it says shows it.',
    },
    {
      name: 'Keep them under one label of their own (this lesson)',
      preferWhen: 'The teacher can say that nothing fits, and tickets like those come again.',
      cost: 'One more class to route, and it knows only the kinds that the teacher saw: 1,041 of 1,077 of those, and 334 of 600 of a new kind.',
    },
    {
      name: 'A floor on the score of the best label',
      preferWhen: 'New kinds of ticket are to be expected, or the rows of the teacher are gone. It goes well together with the label.',
      cost: 'It needs a floor and tickets to set it on. Set to catch 1,023 of the 1,077, and 597 of 600 of a new kind, it sent 49 tickets of a queue to a person, 31 of which the student had right.',
    },
  ],
};

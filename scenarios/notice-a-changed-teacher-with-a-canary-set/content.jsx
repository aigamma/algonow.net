import CodeBlock from '../../src/components/CodeBlock.jsx';
import CanarySetViz from './visuals/CanarySetViz.jsx';
import solutionSource from './python/src/canary_set/solution.py?raw';
import starterSource from './python/src/canary_set/starter.py?raw';
import answerSource from './python/src/canary_set/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import canaryFixture from './python/fixtures/canary.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit labels support tickets with a large teacher model, to train a small student on
        the labels. The run takes four days, one part a day. The teacher is called by a name,
        and on the third day another model stood behind that name. The script that shipped
        checked the name, which was the same, and went on. Half of the labels come from a
        teacher that files refund tickets under billing, and the student learned two rules for
        the same tickets.
      </p>
      <p>
        <strong>The action to practice:</strong> keep a canary set, and label it again before
        every part of the run. The rule fits in three sentences:
      </p>
      <ul>
        <li>Keep a small fixed set of tickets with the labels that the teacher gave them at the start.</li>
        <li>Before each part, label them again and count the labels that are the same, place by place.</li>
        <li>When the share of same labels is under the limit, stop the run and look.</li>
      </ul>
      <p>
        <strong>Input.</strong> Ten canary labels from the start, and for each of four parts
        the name of the teacher and the ten labels that it gave that day; the limit is 0.8.
        All of it is inline.
      </p>
      <table>
        <thead><tr><th>part</th><th>the name of the teacher</th><th>labels the same as at the start</th></tr></thead>
        <tbody>
          <tr><td>tuesday</td><td>teacher-large</td><td>9 of 10</td></tr>
          <tr><td>wednesday</td><td>teacher-large</td><td>6 of 10</td></tr>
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
        Change one behavior. When the canary stops a run, the next question is what changed.
        As the practice file is written, <code>moved</code> counts the changed labels by what
        they were, so it says that refund tickets changed, and not what they became. Change{' '}
        <code>moved</code> so that it counts by the pair: what a label was, and what it became.
        The file below has the canary labels of the start and of the day the run was stopped,{' '}
        <code>moved</code> as shipped, and three checks at the bottom; as shipped it prints{' '}
        <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> A pair in round brackets can be the key of a dictionary:{' '}
        <code>counts[(old, new)] = counts.get((old, new), 0) + 1</code>.
      </p>
      <p>
        <strong>Expected result.</strong> Refund became billing for 3 tickets, and login became
        order for 1.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One line changes: the key is a pair, where it was one label. There are three
          mistakes to look for. Counting every pair counts the labels that stayed as well.
          Putting the new label first turns every pair around. And joining the two labels into
          one text gives a key that reads well and cannot be taken apart again. On 2,000
          seeded checks of a changed teacher with 20 canary tickets, the most frequent pair is
          refund to billing in 1,979: the pairs name the change. Everything outside the marked
          region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/canary_set/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: ten canary labels from the start, four parts with the name of the teacher and its labels of the day, same_name (what shipped), same (the count of same labels, place by place), goes_on (the share against the limit), and a demonstration. Runs alone.' },
    { path: 'python/src/canary_set/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the canary labels of the start and of the day the run was stopped, moved as shipped, and three checks. Prints NOT OK until the changed labels are counted by the pair of what they were and what they became.' },
    { path: 'python/src/canary_set/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every count against one made another way, the lists of different lengths and the empty canary that are refused, the decision at the limit, the labels that changed on each day, the limits of the rule, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The measurement of what shipped on seeded canary checks is in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/canary.json', role: 'fixture', language: 'json', source: canaryFixture,
      description: 'The name, the canary labels, the four parts, and the limit exactly as solution.py defines them, and the labels of the practice file; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: a list agrees
        with itself in every place; on tuesday 9 labels are the same, which is over the limit,
        so the run goes on; on wednesday 6 are the same; and the run is monday and tuesday,
        stops before wednesday, and as shipped two parts ran too late. Run your copy and
        compare its output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a name that stays while the thing behind it
        changes.
      </p>
      <p>
        <strong>What shipped, on the same days.</strong> As shipped 4 of 4 parts run, 2 of
        them after the canary fell under the limit. By the rule the run stops before wednesday,
        after 2 of 4 parts.
      </p>
      <p>
        <strong>How it was checked.</strong> Every count is compared with one made another
        way, place by place. The measurement is a seeded world: tickets of four kinds, and a
        teacher that gives a ticket its kind in 95 of 100 calls, so that two runs of the same
        teacher agree on about nine labels in ten. A changed teacher files the tickets of one
        kind under another in 7 of 10 calls. Its shares are made up. Each setting is 2,000
        checks. The name check notices none of the changes. A canary of ten tickets, as in this
        lesson, misses 563 of 2,000 changes in the most frequent kind and stops 106 runs of an
        unchanged teacher; fifty tickets miss 37 and stop 17; a hundred miss none and stop 2.
        The limit trades one mistake for the other: with 20 tickets, a limit of 0.7 misses 847
        changes, and a limit of 1.0 stops 1,723 runs of an unchanged teacher. And one limit
        for all tickets lets a change in the rarest kind pass: at least 1,297 of 2,000 of
        them, whatever the size of the canary. With 25 tickets of each kind and a limit for
        each kind none of them passes, and 224 runs of an unchanged teacher are stopped.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the name, the canary labels, the four parts,{' '}
        <code>same_name</code>, <code>same</code>, <code>goes_on</code>, and a demonstration.
        Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list of triples.</strong> Each part is a day, a name, and a list of
          labels, and <code>for day, name, labels in PARTS</code> takes one apart into three
          names.
        </li>
        <li>
          <strong>zip.</strong> <code>zip(before, now)</code> gives the labels of both lists
          pair by pair: the first of each, then the second of each, and so on.
        </li>
        <li>
          <strong>strict=True.</strong> As it comes, <code>zip</code> stops at the end of the
          shorter list without a word. With <code>strict=True</code> it raises a{' '}
          <code>ValueError</code> when one list is shorter, so a canary with a label missing
          is refused, and not compared on nine tickets.
        </li>
        <li>
          <strong>A count in a loop.</strong> <code>count += 1</code> where the two labels
          are equal.
        </li>
        <li>
          <strong>not, on a list, with raise.</strong> <code>if not before</code> is true for
          an empty list, and the error keeps the next line from dividing by zero.
        </li>
        <li>
          <strong>A share against a limit.</strong>{' '}
          <code>same(before, now) / len(before) &gt;= limit</code> is one division and one
          comparison.
        </li>
        <li>
          <strong>is None.</strong> <code>stopped is None</code> asks whether the run has
          stopped yet.
        </li>
        <li>
          <strong>append.</strong> The parts that ran are collected in a list.
        </li>
        <li>
          <strong>assert with a message.</strong> Five facts about the result are checked
          before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace one part</strong> both ways: wednesday.</p>
      <table>
        <thead><tr><th>step</th><th>as shipped</th><th>by the rule</th></tr></thead>
        <tbody>
          <tr><td>what is compared</td><td>the name of the teacher, then and now</td><td>the ten labels of the canary, place by place</td></tr>
          <tr><td>what is found</td><td>teacher-large both times</td><td>6 labels the same, and 4 that differ</td></tr>
          <tr><td>the decision</td><td>go</td><td>6 of 10 is 0.6, under 0.8: stop</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The labels are compared, and not the name,
        because a name can stay while the model behind it changes. The canary is fixed, the
        same tickets every time, so that a change in what comes in cannot look like a change
        of the teacher. The limit is under 1, because a teacher that is not perfectly
        repeatable gives another label now and then: on tuesday one label differs, and the run
        goes on. <code>zip</code> is strict, so that a missing label stops the check. And{' '}
        <code>same_name</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Keep a small set of inputs with the
        outputs that you trust, and run it again before you rely on the thing that made them.
        The limits: ten tickets are a small canary, and the measurement shows how often it is
        wrong. The limit has to sit under the agreement of the teacher with itself, which has
        to be measured first. One limit for all tickets lets a change in a rare kind pass. And
        the canary says that the labels changed, and not what changed; that is the practice
        variation.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <CanarySetViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own labels at a reading pace: about
          thirty seconds in all. The ten labels of the start come in as a row of boxes. Then
          the four days appear, each with the decision as shipped, which is go on all of them.
          Then the labels of each day fill their row, in red where a label is another one than
          at the start: one on tuesday, four on wednesday, and four on thursday. The counts of
          same labels follow, and then the decision by the rule, with a green line above
          wednesday, where the run stops. Lines at the bottom give both results and the result
          of the practice variation. In motion, each box drops into its place, a red ring closes
          on each label that is another one than at the start, and the line of the stop grows
          across. Step through with the buttons. The figure rests for two
          minutes before it plays again, and the motion setting in the site header can slow or
          stop it. Every result comes from the same functions run in the browser and is
          compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Compare the name of the teacher (what shipped)',
      preferWhen: 'The name stands for one fixed version, and its provider says that it will not change.',
      cost: 'A name that moves gives no sign: in 2,000 seeded checks with a changed teacher, the name check noticed none.',
    },
    {
      name: 'A canary set, labeled again before each part (this lesson)',
      preferWhen: 'The teacher is called by a name that can move, or you cannot see what stands behind it.',
      cost: 'Extra calls before each part, and two kinds of mistakes: ten tickets missed 563 of 2,000 changes and stopped 106 runs of an unchanged teacher, and fifty missed 37 and stopped 17.',
    },
    {
      name: 'Compare the shares of the labels in each part with the first part',
      preferWhen: 'The mix of the tickets is steady from part to part: it costs no extra call, and it has every label of the part to go on.',
      cost: 'A changed mix looks like a changed teacher: with fewer refund tickets on one day and the same teacher, it stopped 1,968 of 2,000 runs.',
    },
  ],
};

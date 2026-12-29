import CodeBlock from '../../src/components/CodeBlock.jsx';
import GoldAuditViz from './visuals/GoldAuditViz.jsx';
import solutionSource from './python/src/gold_audit/solution.py?raw';
import starterSource from './python/src/gold_audit/starter.py?raw';
import answerSource from './python/src/gold_audit/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import casesFixture from './python/fixtures/cases.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit compares a new ticket model with the old one on a test set that has a
        gold label for every ticket. The gold labels were made in a hurry: the old
        model proposed a label, and a person kept it or changed it. So some gold
        labels are copies of the old model's mistakes, and on those the old model is
        counted right and a better model wrong. The old model scored 11 of 12, the
        new one 9, and the new model was about to be rejected.
      </p>
      <p>
        <strong>The action to practice:</strong> check the gold labels where the two
        models differ. The rule fits in three sentences:
      </p>
      <ul>
        <li>List the test cases where the two models give different answers: only those can change which model wins.</li>
        <li>Have a person check the gold label of each of those cases, and correct it when it is wrong.</li>
        <li>Score both models again, and say how many labels changed.</li>
      </ul>
      <p>
        <strong>Input.</strong> Twelve test cases, each with its gold label, the
        answers of the two models, and what a careful person says when asked. All of
        it is inline.
      </p>
      <table>
        <thead><tr><th></th><th>old model</th><th>new model</th><th>cases a person looked at</th></tr></thead>
        <tbody>
          <tr><td>as shipped</td><td>11 of 12</td><td>9 of 12</td><td>0</td></tr>
          <tr><td>with the rule</td><td>9 of 12</td><td>11 of 12</td><td>4</td></tr>
          <tr><td>by what the person says about every case</td><td>8 of 12</td><td>10 of 12</td><td>12</td></tr>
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
        Change one behavior. After the check of the worked example one wrong gold label
        is left: c09, where both models give the answer of the gold label. No check of
        the cases where the models differ can find it. Change <code>to_check</code> so
        that the person also looks at every third case on which the two models agree,
        beginning with the first of those. What that sample finds says how wrong the
        labels are that nobody has looked at. The file below has the same cases,{' '}
        <code>to_check</code> as shipped, and three checks at the bottom; as shipped it
        prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> 7 of 12 cases checked: the 4 where the models differ, and 3 of the 8 where they agree
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          A count goes on only with the cases on which the models agree, and{' '}
          <code>%</code> picks every third of them. There are two mistakes to look
          for. One is a count that goes on with every case, which takes every third
          case of all. The other is a count that never goes on, which sends every
          case to the person. With three sampled cases the estimate is rough: it says
          2 wrong labels among the 5 that nobody checked, and there is none. In the
          seeded measurement the sample was 542 cases; it found 20 wrong labels,
          which says about 40 among the 1,082 that nobody looked at, where there
          were 34. Everything outside the marked region is the practice file
          unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/gold_audit/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own twelve test cases. Runs alone.' },
    { path: 'python/src/gold_audit/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until a sample of the other cases is checked as well.' },
    { path: 'python/src/gold_audit/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the twelve cases of the lesson and on small inputs made for one purpose each, and checks the practice variation with six wrong versions of it. The same functions on 2,000 seeded test cases are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/cases.json', role: 'fixture', language: 'json', source: casesFixture,
      description: 'The twelve cases as the files define them, with the sample that the practice variation expects; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that as
        shipped the old model is ahead; which four cases the models differ on; that two
        gold labels were copies of the old model's mistakes; that after the check the
        new model is ahead; that the gold labels that were given are left as they
        were; that the difference is the true one; and that a wrong label is left
        where both models agree with it. Run your copy and compare its output with
        the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> looks like a fair test: the same cases, the
        same labels, and one number for each model. But the labels were not made apart
        from the models. One of the two had a hand in them.
      </p>
      <p>
        <strong>What shipped, on the same cases.</strong> As shipped: old model 11 of
        12, new model 9. With the rule: old model 9, new model 11.
      </p>
      <p>
        <strong>How it was checked.</strong> After a check of the cases where the
        models differ, the difference between the two scores is the true one, for any
        labels at all: where the models agree, both get the same point or none. That
        is tested on 300 seeded sets of cases. The measurement has 2,000 seeded cases,
        with 169 wrong gold labels, 155 of them the answer of the old model. All of it
        is made up. As shipped, the old model had 1,823 and the new one 1,670; in
        truth the new one is 72 cases ahead. With the rule a person looked at 376
        cases and changed 115 labels, and the scores were 1,710 and 1,782: 72 apart.
        In 200 such test sets the new model was ahead in none as shipped, and in all
        200 with the rule. The rule does not give the scores themselves: 54 wrong
        labels were left, and each score was 28 too high. A person who was wrong
        about 5 cases in 100 moved the difference by 19 at the most.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the cases, <code>score</code>,{' '}
        <code>differing</code>, <code>checked</code>, and a demonstration. Here is its
        Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A table of tuples.</strong> Each case is one tuple of five texts,
          and the for line takes it apart into five names.
        </li>
        <li>
          <strong>Four dictionaries filled in one loop.</strong> Each has the name of
          a case as its key: the gold label, two answers, and what the person says.
        </li>
        <li>
          <strong>A loop over a dictionary.</strong> It gives the keys, in the order
          in which they were put in.
        </li>
        <li>
          <strong><code>==</code> and <code>!=</code>.</strong> Two labels are compared
          as texts.
        </li>
        <li>
          <strong>A count in a loop.</strong> <code>right += 1</code> for every answer
          that is the gold label.
        </li>
        <li>
          <strong>A copy of a dictionary.</strong> <code>dict(gold)</code> is a new
          dictionary, so the labels that were given stay as they were.
        </li>
        <li>
          <strong>Two results from one function.</strong> <code>checked</code> gives
          the corrected labels and the list of cases that changed.
        </li>
        <li>
          <strong><code>in</code> on a list.</strong> <code>case in changed</code>{' '}
          chooses the line that is printed.
        </li>
        <li>
          <strong>assert with a message.</strong> Seven facts are checked before{' '}
          <code>OK</code>.
        </li>
      </ol>
      <p><strong>Trace the rule</strong> through the four cases where the models differ.</p>
      <table>
        <thead><tr><th>case</th><th>gold label</th><th>old model</th><th>new model</th><th>the person says</th><th>the gold label</th></tr></thead>
        <tbody>
          <tr><td>c03</td><td>billing</td><td>billing</td><td>shipping</td><td>shipping</td><td>is corrected</td></tr>
          <tr><td>c06</td><td>login</td><td>login</td><td>shipping</td><td>shipping</td><td>is corrected</td></tr>
          <tr><td>c11</td><td>login</td><td>login</td><td>billing</td><td>login</td><td>stays</td></tr>
          <tr><td>c12</td><td>shipping</td><td>login</td><td>shipping</td><td>shipping</td><td>stays</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The cases where the models differ, and
        not the cases where a model and the gold label differ, because on a case where
        both models give the same answer, both get the point or neither does,
        whatever the label says. A check of the cases where the old model and the
        gold label differ looked at 177 cases in the measurement and left the old
        model 154 ahead. A copy, because the labels that were given are the
        record of what shipped. And the number of changes is reported, because 115
        changed labels of 376 say how far the test set can be trusted.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Compare two things on the cases
        where they differ; the others cannot tell them apart. The limits: the rule
        says which model is better, and not how good either is. Each score is off by
        the wrong labels on which both models agree. The person has to be right.
        With three models, check every case on which any two differ. And when the
        gold labels were made without any of the models, their mistakes fall on both
        alike: in the measurement such labels ranked the models right in 200 of 200
        test sets, with both scores too low.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <GoldAuditViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. A column for each of the twelve cases, with its gold
          label, the answer of the old model, and the answer of the new one. First
          every answer that is not the gold label turns red: one of the old model and
          three of the new. Then a thin bar marks the four cases where the two models
          differ, and a fourth row shows what a person says about each. Two gold
          labels turn green with the corrected label, and the answers are judged
          again: three red for the old model, one for the new. A red line names the
          wrong label that is left. A last line gives the practice variation. In
          motion, a ring closes on each answer or label that a step points at, and
          each mark grows as it comes. Step through with the buttons. The figure
          rests for two minutes before it plays again, and the motion setting in the
          site header can slow or stop it. Every result comes from the same functions
          in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Score on the gold labels as they are (what shipped)',
      preferWhen: 'The labels were made without any of the models that are compared, and only the order of the models matters.',
      cost: 'With labels that the old model had proposed, the old model looked 153 cases of 2,000 ahead when it was 72 behind.',
    },
    {
      name: 'Check the labels where the two models differ (this lesson)',
      preferWhen: 'Two models are compared, and a person can look at a fifth of the cases.',
      cost: 'A person looked at 376 of 2,000 cases. The difference was the true one; 54 wrong labels were left, and each score was still 28 too high.',
    },
    {
      name: 'Check every label',
      preferWhen: 'The score itself is promised to someone, or the test set is small.',
      cost: 'A person looks at all 2,000 cases, five times as many, to change 169 labels.',
    },
  ],
};

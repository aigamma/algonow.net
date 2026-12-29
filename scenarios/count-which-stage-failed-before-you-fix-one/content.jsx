import CodeBlock from '../../src/components/CodeBlock.jsx';
import StageSplitViz from './visuals/StageSplitViz.jsx';
import solutionSource from './python/src/stage_split/solution.py?raw';
import starterSource from './python/src/stage_split/starter.py?raw';
import answerSource from './python/src/stage_split/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import logFixture from './python/fixtures/log.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit's assistant answers a question in two stages. A retriever picks three
        chunks, and a generator writes the answer from them. The evaluation reported one
        number, 7 of 12 questions right, and the team spent two weeks on the prompt of the
        generator. The log of the evaluation already said where the wrong answers came
        from. For 4 of the 5, the chunk that holds the answer had not been retrieved, so
        the generator had nothing to answer from.
      </p>
      <p>
        <strong>The action to practice:</strong> count which stage failed before you fix
        one. The rule fits in three sentences:
      </p>
      <ul>
        <li>For every wrong answer, first ask whether the passage that answers the question was among the retrieved chunks.</li>
        <li>Count the wrong answers by the stage that failed: the retriever when the passage was not there, the generator when it was.</li>
        <li>Work out what a perfect version of each stage could reach, and work on the stage with more to gain.</li>
      </ul>
      <p>
        <strong>Input.</strong> The log of an evaluation: twelve questions, each with the
        chunk that holds its answer, the three chunks that were retrieved, and whether
        the answer was graded right. All of it is inline.
      </p>
      <table>
        <thead><tr><th></th><th>answer right</th><th>answer wrong</th><th>right, of all in the row</th></tr></thead>
        <tbody>
          <tr><td>the passage was retrieved</td><td>6</td><td>1, the generator failed</td><td>6 of 7</td></tr>
          <tr><td>the passage was not retrieved</td><td>1</td><td>4, the retriever failed</td><td>1 of 5</td></tr>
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
        Change one behavior. The retriever is itself two steps: it first finds six
        candidates, and then it keeps the best three of them for the generator. So "the
        retriever failed" still does not say what to work on. A passage that was never a
        candidate needs a better search, and a passage that was a candidate and was not
        kept needs a better ranking. Change <code>stage</code> so that it names the
        step: <code>candidates</code>, <code>cut</code>, or <code>generator</code>. The
        file below has the log with the six candidates of every question,{' '}
        <code>stage</code> as shipped, and four checks at the bottom; as shipped it
        prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> of 5 wrong answers: 1 never a candidate, 3 lost at the cut, 1 with the generator
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The questions are asked in the order of the pipeline, and the first step that
          did not have the passage is the one that failed. There are three mistakes to
          look for. One is to change the two names over. Another is to ask about the
          three kept chunks first, so that every miss is blamed on the cut. The third is
          to name a step for an answer that was right: an answer that is right without
          its passage is luck, and not a failure. Everything outside the marked region is
          the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/stage_split/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own log of twelve questions. Runs alone.' },
    { path: 'python/src/stage_split/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until a failure of the retriever is named after the step that lost the passage.' },
    { path: 'python/src/stage_split/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the log of the lesson and on small logs made for one purpose each, and checks the practice variation with four wrong versions of it. The same functions on a seeded log, and the measurement of what each fix gains, are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/log.json', role: 'fixture', language: 'json', source: logFixture,
      description: 'The log as the files define it, with the six candidates of the practice variation; the animation counts this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the wrong
        answers by stage; that every wrong answer has a stage and every question is in
        one of the four counts; that a right answer has no failed stage, even without its
        passage; that here the retriever has more to gain; and that a log in which nothing
        was retrieved gives no estimate for the retriever. Run your copy and compare its
        output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a true number that says too little. Two logs
        can both have 7 of 12 right, one with every wrong answer on the retriever and one
        with every wrong answer on the generator. The number is the same, and the work
        that helps is not. Whoever sees only the number works on the stage that writes
        the answer, because that is where the wrong answer appears.
      </p>
      <p>
        <strong>What shipped, on the same log.</strong> As shipped: 7 of 12 right, 5
        wrong answers, and nothing on where they went wrong. With the rule: 4 of the 5
        had no passage to answer from. A perfect retriever could reach about 86 percent,
        27 points more, and a perfect generator at most 67 percent, 8 points more.
      </p>
      <p>
        <strong>How it was checked.</strong> The functions are compared with ones made
        another way, on seeded logs. The measurement uses a seeded log of 2,000 questions
        in which what a real log hides is known: how hard each question is, and whether
        its answer would be right with the passage and without it. The questions and both
        stages are made up. As shipped, the log says 1,062 right and 938 wrong. With the
        rule, 754 of the 938 had no passage, and 184 had it. A retriever that finds the
        passage 20 points more often gained 282 right answers, 14.1 points; a generator
        that is 10 points better with the passage gained 88, 4.4 points. The ceiling for
        the generator was exact: 1,246 right, as the split said. The ceiling for the
        retriever is an estimate, and it was 2.9 points too high: the split said 84.3
        percent, and with every question given its passage it was 81.4. The questions
        that the retriever misses are the harder ones, so the generator does less well on
        them than on the ones it gets a passage for today. When difficulty counted for
        more, the estimate was 5.1 points too high; when it did not count, it was right
        to a tenth of a point. And a small log is rough: in 40 logs of 25 questions the
        retriever had the most wrong answers in 39, but the estimate ran from 60 to 100
        percent.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the log, <code>as_shipped</code>,{' '}
        <code>stage</code>, <code>by_the_rule</code>, <code>table</code>,{' '}
        <code>ceilings</code>, and a demonstration. Here is its Python, construct by
        construct.
      </p>
      <ol>
        <li>
          <strong>A record taken apart in the for line.</strong>{' '}
          <code>for name, gold, retrieved, graded in log</code> gives the four parts of
          a record their names.
        </li>
        <li>
          <strong>in and not in on a list.</strong> <code>gold not in retrieved</code>{' '}
          asks whether the passage is among the three chunks, wherever it stands.
        </li>
        <li>
          <strong>A function with three answers.</strong> <code>stage</code> returns{' '}
          <code>None</code>, <code>"retriever"</code>, or <code>"generator"</code>, and
          each <code>return</code> ends it.
        </li>
        <li>
          <strong>None as no.</strong> <code>if where:</code> is false for{' '}
          <code>None</code>, so a right answer is not counted.
        </li>
        <li>
          <strong>A pair of truth values as a key.</strong>{' '}
          <code>counts[(gold in retrieved, graded)] += 1</code> counts every question
          under two answers at once.
        </li>
        <li>
          <strong>A dictionary that starts with its zeros.</strong> A stage with no
          failure is still in the result, with a zero.
        </li>
        <li>
          <strong>A guard before a division.</strong> When nothing was retrieved there is
          nothing to divide by, and <code>ceilings</code> returns <code>None</code>.
        </li>
        <li>
          <strong>Two results from one function.</strong>{' '}
          <code>retriever, generator = ceilings(counts)</code> takes both.
        </li>
        <li>
          <strong>A percent in a format.</strong> <code>{'f"{share:.0%}"'}</code> prints
          0.857 as 86%.
        </li>
        <li>
          <strong>assert with a message.</strong> Six facts about the result are checked
          before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace three questions</strong> through <code>stage</code> and <code>table</code>.</p>
      <table>
        <thead><tr><th>question</th><th>answer in</th><th>retrieved</th><th>graded</th><th>stage that failed</th><th>counted under</th></tr></thead>
        <tbody>
          <tr><td>q2</td><td>c7</td><td>c1 c3 c8</td><td>wrong</td><td>retriever</td><td>not retrieved, wrong</td></tr>
          <tr><td>q4</td><td>c11</td><td>c11 c4 c1</td><td>wrong</td><td>generator</td><td>retrieved, wrong</td></tr>
          <tr><td>q7</td><td>c13</td><td>c2 c8 c4</td><td>right</td><td>none</td><td>not retrieved, right</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The stages are asked in the order of the
        pipeline, because a stage cannot be blamed for what an earlier one did not hand
        it. A right answer without its passage is counted apart: it is luck or what the
        model already knew, and it would not be lost if the retriever got better. The
        ceiling of the retriever is called an estimate in the code and in the output,
        because it rests on a guess about questions that were never answered with their
        passage. And what shipped stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When a result comes out of several
        stages, count the failures stage by stage before you choose one to work on. The
        limits: the log must name the chunk that holds the answer, and for a question
        with several such chunks the test for the passage must accept any of them. The
        estimate for the retriever is too high when hard questions are also the ones the
        retriever misses, and the way to measure it is a run in which every question is
        given its passage. A ceiling says what a perfect stage could reach, and not what
        two more weeks of work will reach. And twelve questions, or twenty five, give
        rough numbers.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <StageSplitViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. Each row is a question with its grade. The report that
          shipped had one number, and the five wrong answers turn red. Then the log is
          read: the chunk that holds each answer, and the three chunks that were
          retrieved, with a frame around the passage where it is among them. Each wrong
          answer then gets the stage that failed. On the right come the counts and three
          bars: the score of today, and what a perfect version of each stage could reach.
          A last column gives the step of the practice variation. In motion, rings close
          on the five wrong grades, the three chunks of each row are laid from the left,
          the frames close in on the passage, rings close on the chunks of each wrong
          answer as its stage comes and on the bars of the two perfect stages, the bars
          grow, and every text rises in. Step through with the buttons. The figure rests
          for two minutes before it plays again, and the motion setting in the site
          header can slow or stop it. Every result comes from the same functions in the
          browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'One number for the whole pipeline (what shipped)',
      preferWhen: 'The question is whether the product got better, and not what to work on next.',
      cost: 'On the seeded log it said 938 wrong answers and nothing else, and a generator that is 10 points better gained 4.4 points where a better retriever gained 14.1.',
    },
    {
      name: 'The wrong answers counted by the stage that failed (this lesson)',
      preferWhen: 'A log names the chunk that holds each answer, and a stage has to be chosen to work on.',
      cost: 'Its ceiling for the retriever is an estimate, 2.9 points too high on the seeded log, and a small log gives rough numbers.',
    },
    {
      name: 'A second run in which every question is given its passage',
      preferWhen: 'The estimate is not enough: this run measures what a perfect retriever would reach, 81.4 percent on the seeded log where the split said 84.3.',
      cost: 'One more run of the generator over every question, and it says nothing about how to make the retriever better.',
    },
  ],
};

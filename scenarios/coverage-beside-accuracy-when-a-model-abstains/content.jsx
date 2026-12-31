import CodeBlock from '../../src/components/CodeBlock.jsx';
import AbstainScoresViz from './visuals/AbstainScoresViz.jsx';
import solutionSource from './python/src/abstain_scores/solution.py?raw';
import starterSource from './python/src/abstain_scores/starter.py?raw';
import answerSource from './python/src/abstain_scores/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();
const answersAtAGlance = `question   1  2  3  4  5  6  7  8  9 10 11 12
model A    +  +  +  +  +  x  x  +  +  +  x  +
model B    +  +  .  +  +  .  .  .  .  .  .  +

+ right    x wrong    . left open`;

export const content = {
  brief: (
    <>
      <p>
        Orbit compares two models on the same support questions. Model B may say that it does not know. The
        evaluation that shipped divided the correct answers by the questions that were answered. B answered
        five questions of twelve, all of them correctly, and topped the table with 100%, ahead of a model
        that answered all twelve and got nine right.
      </p>
      <p>
        <strong>The action to practice:</strong> score a model that may abstain so that its silence shows.
        The rule fits in three sentences:
      </p>
      <ul>
        <li>Count three things for every model: correct answers, wrong answers, and questions left open.</li>
        <li>
          Report the coverage beside the accuracy when answering, and with them the correct answers of all
          the questions.
        </li>
        <li>A model that answers nothing has no accuracy when answering: say so, and divide nothing by zero.</li>
      </ul>
      <p>
        <strong>Input.</strong> The right answers to twelve questions, and the answers of two models,
        inline. <code>None</code> stands for &quot;I do not know&quot;.
      </p>
      <pre className="expected-output"><code>{answersAtAGlance}</code></pre>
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
        Change one behavior. Which of the two models is better depends on what a wrong answer costs. Write{' '}
        <code>utility</code>: one point for every correct answer, minus <code>penalty</code> points for
        every wrong one, and nothing for a question that is left open. The file below has the answers and{' '}
        <code>scored</code> of the worked solution, a <code>utility</code> in which a wrong answer costs
        nothing, and four checks at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>scored(answers, gold)</code> already has the counts. The correct
        answers are <code>result[&quot;correct&quot;]</code>, and the wrong ones are{' '}
        <code>result[&quot;wrong&quot;]</code>.
      </p>
      <p>
        <strong>Expected result.</strong> With a penalty of 1, model A scores 6 and model B scores 5. With
        a penalty of 3, A scores 0, and B still 5.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The counting is already done, so the function reads two counts out of the dictionary and does
          one line of arithmetic. An open question is in neither count: it earns nothing and costs
          nothing, which is why B has 5 points at every penalty. The penalty is multiplied as it comes,
          so half a point works as well as three. The last line of the output turns the table around: A
          is ahead while a wrong answer costs less than 4/3 correct ones. The models tie at that price, and B is
          ahead above it. The break-even price is the difference in correct answers, 4, divided by the difference in
          wrong ones, 3.
          Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/abstain_scores/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: the right answers to twelve questions and the answers of two models, accuracy_shipped (what shipped: correct answers divided by answered questions), scored (the three counts, the coverage, the accuracy when answering, and the correct answers of all questions), and a demonstration that prints all of it for both models beside the number that shipped, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/abstain_scores/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s answers and scored, a utility in which a wrong answer costs nothing, and four checks for it. Prints NOT OK until a wrong answer costs the penalty.' },
    { path: 'python/src/abstain_scores/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every count against one taken by itself, that the number that shipped is the accuracy when answering, how the three rates belong together, the model that answers nothing, that only None is silence, that answers and questions have to match in number, and the practice variation with five wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/answers.json', role: 'fixture', language: 'json',
      description: 'The right answers and the answers of the two models exactly as the lesson files define them, with the penalties of the practice variation; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of answers that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further input; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: B is right every time it
        answers, and answers five questions of twelve; of all the questions, A answers more correctly; and
        a model that answers nothing has no accuracy when answering. Run your copy and compare its output
        with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a model that never answers. Its accuracy when answering is{' '}
        <code>None</code>, not 0 and not 100%, and its coverage is 0. What shipped divides by zero there,
        and stops with an error. And when the answers and the questions differ in number,{' '}
        <code>scored</code> raises a <code>ValueError</code> that names both numbers.
      </p>
      <p>
        <strong>What shipped, on the same answers.</strong> B is ahead with 100% against 75%, having
        answered 5 of 12 questions. The arithmetic was right. It is the accuracy when answering, shown
        without the two numbers that belong beside it.
      </p>
      <p>
        <strong>How it was checked.</strong> Every count equals one taken by itself over the questions, for
        three thousand seeded random sets of answers. Then one simulated model that answers 2,000
        questions with a confidence, and is right about as often as it says. Told to stay silent below a
        threshold, it looks better as shipped with every step towards silence:
      </p>
      <table>
        <thead><tr><th>it answers when its confidence is at least</th><th>answered, of 2,000</th><th>as shipped</th><th>correct of all</th></tr></thead>
        <tbody>
          <tr><td>anything</td><td>2,000</td><td>71.5%</td><td>71.5%</td></tr>
          <tr><td>0.7</td><td>1,151</td><td>82.6%</td><td>47.5%</td></tr>
          <tr><td>0.9</td><td>216</td><td>91.7%</td><td>9.9%</td></tr>
          <tr><td>0.99</td><td>4</td><td>100.0%</td><td>0.2%</td></tr>
        </tbody>
      </table>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the right answers, the answers of two models, the score that shipped,
        the score with three counts, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>None.</strong> Python&apos;s value for nothing. Here it stands for a question that the
          model left open.
        </li>
        <li>
          <strong>is None.</strong> It asks for exactly that value. A plain <code>if not answer</code>{' '}
          would also take an empty text and a zero for silence.
        </li>
        <li>
          <strong>zip.</strong> <code>zip(answers, gold)</code> walks two lists side by side. It stops at
          the shorter one without a word, which is why <code>scored</code> compares the lengths first.
        </li>
        <li>
          <strong>if, elif, else.</strong> Three outcomes, and exactly one of them for every question:
          open, correct, or wrong.
        </li>
        <li>
          <strong>continue.</strong> In the function that shipped, it skips the rest of the pass. That
          one line is where the open questions disappear from the score.
        </li>
        <li>
          <strong>A value chosen by a condition.</strong>{' '}
          <code>correct / answered if answered else None</code> is the division when there is something
          to divide by, and <code>None</code> otherwise. A number that is 0 counts as false.
        </li>
        <li>
          <strong>A dictionary as a result.</strong> Seven values go back under their names, and the
          caller reads <code>result[&quot;coverage&quot;]</code> and not the fifth thing in a list.
        </li>
        <li>
          <strong>raise with a message.</strong> The f-string puts both numbers into the error, so that
          whoever reads it knows what did not match.
        </li>
        <li>
          <strong>A loop over pairs.</strong>{' '}
          <code>{'for name, answers in (("A", MODEL_A), ("B", MODEL_B))'}</code> runs the same lines for
          both models, with a name for each.
        </li>
        <li>
          <strong>A percentage.</strong> <code>{'{rate:.0%}'}</code> prints 0.4167 as 42%.
        </li>
      </ol>
      <p><strong>Trace model B</strong> through <code>scored</code>.</p>
      <table>
        <thead><tr><th>what</th><th>how</th><th>value</th></tr></thead>
        <tbody>
          <tr><td>correct, wrong, open</td><td>counted in the loop</td><td>5, 0, 7</td></tr>
          <tr><td>answered</td><td>correct + wrong</td><td>5</td></tr>
          <tr><td>coverage</td><td>answered / 12</td><td>42%</td></tr>
          <tr><td>accuracy when answering</td><td>correct / answered</td><td>100%</td></tr>
          <tr><td>correct of all</td><td>correct / 12</td><td>42%</td></tr>
          <tr><td>as shipped</td><td>the fourth line, alone</td><td>100%</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The counts come first and the rates are made from them,
        because counts can be added up over more questions later, and rates cannot. A model without
        answers gets <code>None</code> for its accuracy, because 0 would say that it was always wrong, and
        a number that does not exist should be missing. The lengths are checked, because a lost answer
        would otherwise shorten the test without a word. Only <code>None</code> is silence: turning a
        sentence such as &quot;I am not sure&quot; into <code>None</code> is the job of whoever reads the
        model&apos;s output, before the scoring. And <code>accuracy_shipped</code> stays in the file,
        because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> A rate has a denominator: say what is in it, and when
        things can drop out of it, say how many did. The limits: three numbers do not choose a model. That
        takes a price for a wrong answer against an open question, which is the practice variation.
        Coverage can be bought as well, by answering everything. Five right of five is thin evidence for
        100%, so small counts need an interval. And correct here means equal to the right answer: an
        answer that is half right needs a scorer of its own.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <AbstainScoresViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own answers at a reading pace: about thirty-four
          seconds in all. Each model has a row of twelve tiles, one for a question, each dropping into
          its place: filled for a correct answer, red for a wrong one, and an empty outline for a
          question left open. Under each row, the amber line is the number that shipped and the green
          line has the three rates, and each number grows as a bar at the right, on the row of its
          line: as shipped, the bar of B is the longer one. When the shipped number is on show for both,
          a red ring grows around each of the seven open questions of model B: they are what that number
          does not count. Lines at the bottom say how many of all the questions each model answers
          correctly, and the two bars of that count come down beside them, where the one of A is the
          longer; the next line sets the wrong answers of one against the open questions of the other,
          as a red bar and an outline. The last step gives the points of the practice variation. Step
          through with the buttons. The figure rests for two minutes before it plays again, and the motion setting in the
          site header can slow or stop it. Every result comes from the same functions run in the browser
          and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Correct answers of the answered questions, alone (what shipped)',
      preferWhen: 'Every model answers every question: then it is the same number as the correct answers of all.',
      cost: 'A model climbs by answering less. In the simulated run the top score, 100%, belongs to the setting that answers 4 questions of 2,000.',
    },
    {
      name: 'Coverage, accuracy when answering, and correct of all, side by side (this lesson)',
      preferWhen: 'A model may abstain, or an answer may fail to parse, so that the denominator can shrink.',
      cost: 'Three numbers do not rank models by themselves: somebody still has to say what a wrong answer costs.',
    },
    {
      name: 'One score with a penalty for a wrong answer',
      preferWhen: 'The price of a wrong answer against an open question is known, as it is when one means a refund and the other a person.',
      cost: 'The ranking turns on the penalty. In the simulated run the best threshold is 0.5 with a penalty of 1, and 0.9 with a penalty of 9.',
    },
  ],
};

import CodeBlock from '../../src/components/CodeBlock.jsx';
import EvalModeViz from './visuals/EvalModeViz.jsx';
import solutionSource from './python/src/eval_mode/solution.py?raw';
import starterSource from './python/src/eval_mode/starter.py?raw';
import answerSource from './python/src/eval_mode/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import modelFixture from './python/fixtures/model.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit validates every checkpoint of a fine-tune and keeps the best one. The validation
        script scored one checkpoint three times and got 7, 8, and 6 of 10 examples right. After
        export the same checkpoint got 9. The script never switched the model to evaluation mode,
        so dropout was still on: in every pass it switched off half of the inputs of the last
        layer, at random.
      </p>
      <p>
        <strong>The action to practice:</strong> evaluate with dropout switched off. The rule
        fits in three sentences:
      </p>
      <ul>
        <li>A model has two modes: in training mode, dropout switches off a random part of the inputs of a layer and makes the rest larger, and in evaluation mode it does nothing.</li>
        <li>Before a validation, switch the model to evaluation mode, so that one checkpoint gets one score.</li>
        <li>After the validation, switch it back, or the rest of the fine-tune runs without dropout.</li>
      </ul>
      <p>
        <strong>Input.</strong> A model as a dictionary: the six weights of its last layer, a
        dropout rate of one half, and its mode. And ten examples, each with the six inputs of
        that layer and a label. All of it is inline. Three of the examples:
      </p>
      <table>
        <thead><tr><th>example</th><th>its six inputs</th><th>label</th><th>score without dropout</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>0.6 0.6 0.4 1.1 0.2 0.2</td><td>0</td><td>-1.10</td></tr>
          <tr><td>6</td><td>0.0 0.9 1.3 0.7 0.9 0.2</td><td>1</td><td>+1.67</td></tr>
          <tr><td>10</td><td>1.3 0.7 1.5 1.0 0.9 0.2</td><td>1</td><td>-0.32, the one that the checkpoint gets wrong</td></tr>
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
        Change one behavior. The worked example switches the model to evaluation mode for a
        validation, and leaves it there. In a fine-tune a validation runs between training steps.
        So every step after the first validation then runs without dropout, and the
        regularization that the recipe asked for is gone without a word. Change{' '}
        <code>validate</code> so that after it the model is in the mode it was in before,
        whatever happens in between. The file below has the model, the examples, the functions of
        the worked example, <code>validate</code> as shipped, and four checks at the bottom; as
        shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Keep the mode in a name before you change it. Then{' '}
        <code>try</code> and <code>finally</code>: the lines under <code>finally</code> run when
        the lines under <code>try</code> end, with a result or with an error.
      </p>
      <p>
        <strong>Expected result.</strong> 9 of 10 right, and all six steps of the small loop at
        the bottom run in training mode.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The mode is kept in a name, and <code>finally</code> puts it back. The{' '}
          <code>return</code> under <code>try</code> works out the result first; then the line
          under <code>finally</code> runs; then the result goes to the caller. There are three
          mistakes to look for. Wrapping the call in <code>try</code> and forgetting{' '}
          <code>return</code> hands back <code>None</code>. Setting the mode to{' '}
          <code>True</code> afterwards is wrong for a model that was in evaluation mode before,
          for example one that is being exported. And putting the mode back on a plain line
          after the call leaves the model in evaluation mode when an example raises an error,
          which a training loop may catch and survive. Everything outside the marked region is
          the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/eval_mode/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: a model as a dictionary, ten examples, dropout (switches values off and divides the rest), forward (the score of one example, with dropout only in training mode), count_right, validate_shipped (what shipped: the model is scored in the mode it is in), validate (switches to evaluation mode first), and a demonstration. Runs alone.' },
    { path: 'python/src/eval_mode/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the model, the examples, the functions of the worked example, validate as shipped, and four checks. Prints NOT OK until the model is in the mode it was in before, after every validation.' },
    { path: 'python/src/eval_mode/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks dropout value by value, every score in training mode against one found another way, in which the inputs that stay are named beforehand, that evaluation mode draws no random number, what shipped, the mean of many scores with and without the division, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/model.json', role: 'fixture', language: 'json', source: modelFixture,
      description: 'The model and the ten examples exactly as solution.py defines them, and for each of the three runs in training mode the inputs that stay, as the generator of that seed names them; the animation runs on this copy and a test pins it to the file.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: three runs in
        training mode give 7, 8, and 6 right; two runs in evaluation mode give 9 and 9; the mean
        of 10,000 scores of the sixth example in training mode is within 0.05 of its score in
        evaluation mode; and after <code>validate</code> the model is in evaluation mode. Run
        your copy and compare its output with the expected output above; they must match line
        for line.
      </p>
      <p>
        <strong>The failure case</strong> is one checkpoint with three results. Example 6 has
        the label 1, and a score of +1.67 without dropout. In run 1 dropout switches off every
        one of its inputs, so the score is 0.00 and the answer is wrong. In run 2 the score is
        +2.30. In run 3 it is -0.36, and the answer is wrong again.
      </p>
      <p>
        <strong>What shipped, on the same examples.</strong> In training mode: 7, 8, and 6 of 10.
        In evaluation mode: 9 of 10, every time. Over 1,000 runs in training mode the mean is
        6.95 right, with 3 in the lowest run and 10 in the highest, and 101 runs give the true 9.
      </p>
      <p>
        <strong>How it was checked.</strong> Every score in training mode is compared with one
        found another way, in which the inputs that stay are named beforehand. Then a seeded
        checkpoint with 32 weights and 2,000 validation examples, at a rate of one tenth, as in
        most fine-tunes of a transformer. In evaluation mode it gets 1,760 right, 88.0 percent,
        every time. Over 200 validations in training mode it gets 1,686 on average, 84.3
        percent, with 1,655 in the lowest run and 1,722 in the highest, and not one run reaches
        1,760. A second checkpoint that is 6 right answers worse scores higher in 74 of 200
        pairs of such validations: keeping the best checkpoint keeps the worse one more than one
        time in three. At a rate of one half the mean falls to 72.3 percent. And the division
        does what it is for: over 100,000 passes the mean score of the sixth example is +1.678,
        against +1.67 in evaluation mode, and without the division it is half of that.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the model, the examples, <code>dropout</code>,{' '}
        <code>forward</code>, <code>count_right</code>, what shipped, <code>validate</code>, and
        a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A dictionary as a model.</strong> <code>MODEL</code> holds the weights, the
          rate, and the mode under three keys.
        </li>
        <li>
          <strong>A flag.</strong> <code>model["training"]</code> is <code>True</code> or{' '}
          <code>False</code>, and <code>if model["training"]:</code> asks it.
        </li>
        <li>
          <strong>A function changes the dictionary it is handed.</strong>{' '}
          <code>model["training"] = False</code> inside <code>validate</code> changes the model
          of the caller: a dictionary is handed over, and not a copy of it.
        </li>
        <li>
          <strong>A generator with a seed.</strong> <code>random.Random(seed)</code> gives the
          same run of numbers for the same seed.
        </li>
        <li>
          <strong>A chance.</strong> <code>{'rng.random() < rate'}</code> is true with a chance
          of <code>rate</code>.
        </li>
        <li>
          <strong>A division that keeps the size.</strong> <code>value / (1 - rate)</code>: at a
          rate of one half, an input that stays counts double, so the sum is the same on
          average.
        </li>
        <li>
          <strong>zip.</strong>{' '}
          <code>for weight, value in zip(model["weights"], values)</code> walks the weights and
          the inputs side by side.
        </li>
        <li>
          <strong>A conditional expression.</strong>{' '}
          <code>{'1 if forward(model, inputs, rng) > 0 else 0'}</code> turns a score into an
          answer.
        </li>
        <li>
          <strong>None for nothing to hand over.</strong> In evaluation mode no random number is
          drawn, so <code>validate</code> passes <code>None</code> where the generator would go.
        </li>
        <li>
          <strong>assert with a message.</strong> Four facts about the result are checked before{' '}
          <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace one example</strong> through four validations: the sixth, with the label 1.</p>
      <table>
        <thead><tr><th>validation</th><th>inputs that stay</th><th>score</th><th>answer</th></tr></thead>
        <tbody>
          <tr><td>run 1, training mode</td><td>none</td><td>0.00</td><td>0, wrong</td></tr>
          <tr><td>run 2, training mode</td><td>the third, the fourth, and the fifth</td><td>+2.30</td><td>1, right</td></tr>
          <tr><td>run 3, training mode</td><td>the first, the second, the fourth, and the sixth</td><td>-0.36</td><td>0, wrong</td></tr>
          <tr><td>evaluation mode</td><td>all six, as they are</td><td>+1.67</td><td>1, right</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The mode lives in the model, and not in an
        argument of every function, because that is where a framework keeps it: one switch
        decides for every layer. <code>forward</code> draws no random number in evaluation mode,
        so a validation cannot change the numbers that the next training step gets.{' '}
        <code>dropout</code> divides while it trains, so that evaluation mode has nothing to
        undo. <code>validate_shipped</code> stays in the file, because it is what shipped. And{' '}
        <code>validate</code> leaves the model in evaluation mode, which is the second half of
        the same mistake: the practice variation puts the mode back.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> A model that behaves differently while it
        trains has a switch, and every evaluation starts by setting it. The limits: the switch
        does not turn off gradients. In PyTorch the two switches are <code>model.eval()</code>{' '}
        and <code>model.train()</code>, and <code>torch.no_grad()</code> is a third thing: it
        stops the bookkeeping for gradients, and leaves dropout on. Dropout is not the only
        layer with two modes: batch normalization updates its running averages in training
        mode, so a validation in training mode also changes the model. A score in evaluation
        mode is steady, and still only as good as the validation set. And some methods keep
        dropout on at prediction time on purpose, to see how much an answer varies: that is a
        choice, and not a forgotten switch.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <EvalModeViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The arithmetic of the file, run on its own model and examples at a reading pace: about
          thirty-one seconds in all. Each row is one of the ten examples, and each column is one
          validation of the same checkpoint. A square is one input of the last layer: white when
          it stays in training mode, where it counts double, and empty when dropout has switched
          it off. Beside the squares stands the score, in red when the answer is wrong. The
          first three columns are runs in training mode: different squares are empty each time,
          and the runs get 7, 8, and 6 of 10 right. Then the sixth example is marked: 0.00,
          +2.30, and -0.36. The last column is evaluation mode: every square is filled, the
          scores are the plain ones, and 9 of 10 are right in every run. Lines at the bottom
          give the results each way and the result of the practice variation. In motion, each
          row of a column drops into its place as it fades in, its squares and its score
          together, and so does each count; the band across the sixth example grows from its
          left, and every line at the bottom rises in. A red ring closes on each wrong answer
          as its row lands, and in evaluation mode a green ring closes on the sixth example.
          Then rings close on the squares and the score of the sixth example in each run in
          turn, red where it is wrong and white where it is right; red rings close on the
          three counts of training mode with the line that gives them, green rings on the
          count of evaluation mode with its line, and amber rings on what the practice changes
          and what that comes to. Step through with the buttons. The figure rests for two minutes before it plays again, and the motion
          setting in the site header can slow or stop it. The inputs that stay in each run are
          the ones that the Python generator names, and every score is compared with the Python
          run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Validate in the mode the model is in (what shipped)',
      preferWhen: 'Never during a fine-tune. It is right only for a model that is already in evaluation mode.',
      cost: 'One checkpoint, many results: 84.3 percent on average for a checkpoint that gets 88.0, and the worse of two checkpoints ahead in 74 of 200 comparisons.',
    },
    {
      name: 'Switch to evaluation mode for the validation, and back afterwards (this lesson and its practice)',
      preferWhen: 'Always, for any score that is compared, kept, or reported.',
      cost: 'Two switches to remember around every evaluation, and the second one has to happen after an error as well.',
    },
    {
      name: 'Keep dropout on, and average many passes (Monte Carlo dropout, as Gal and Ghahramani named it)',
      preferWhen: 'You want to know how much an answer varies from pass to pass, as a sign of how sure the model is.',
      cost: 'Many passes for one answer, and its numbers are not the scores that the exported model will get.',
    },
  ],
};

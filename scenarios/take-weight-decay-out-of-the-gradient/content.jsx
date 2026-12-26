import CodeBlock from '../../src/components/CodeBlock.jsx';
import DecoupledDecayViz from './visuals/DecoupledDecayViz.jsx';
import solutionSource from './python/src/decoupled_decay/solution.py?raw';
import starterSource from './python/src/decoupled_decay/starter.py?raw';
import answerSource from './python/src/decoupled_decay/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import settingsFixture from './python/fixtures/settings.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit fine-tunes with an optimizer that divides every step by the size of the recent
        gradients. The training script added the weight decay to the gradient, as an older recipe
        does. So the decay was divided by the size of the gradients too: a weight with large
        gradients was hardly pulled toward zero, and a weight with small gradients was pulled about
        eighteen times as hard. Nothing failed, and the setting said 0.1 for every weight.
      </p>
      <p>
        <strong>The action to practice:</strong> apply weight decay to the weight itself, beside the
        step for the gradient. The rule fits in three sentences:
      </p>
      <ul>
        <li>The gradient goes through the two averages of the optimizer alone, without the decay in it.</li>
        <li>The decay is taken from the weight directly: the learning rate times the decay times the weight, at every step.</li>
        <li>Then every weight loses the same share at every step, whatever its gradients are.</li>
      </ul>
      <p>
        <strong>Input.</strong> The settings of the optimizer, and two weights that start at 2.0.
        The gradient of each changes its sign at every step, so the loss pulls it nowhere in the long
        run. All of it is inline.
      </p>
      <table>
        <thead><tr><th>setting</th><th>value</th><th>what it is</th></tr></thead>
        <tbody>
          <tr><td>learning rate</td><td>0.01</td><td>the size of a step</td></tr>
          <tr><td>weight decay</td><td>0.1</td><td>with the learning rate, 0.1 percent of a weight at every step</td></tr>
          <tr><td>gradients of the busy weight</td><td>4.0</td><td>with a change of sign at every step</td></tr>
          <tr><td>gradients of the quiet weight</td><td>0.04</td><td>a hundred times smaller</td></tr>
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
        Change one behavior. In fine-tuning, a weight does not start at zero: it starts at the value
        that the long training before has given it, and that value is worth keeping. A decay toward
        zero pulls every weight away from it, by a tenth in a hundred steps. As the practice file is
        written, <code>pull</code> takes its share of the weight itself, whatever the anchor is.
        Change it so that it takes its share of the distance between the weight and its anchor, the
        value that the weight started from. The file below has the settings,{' '}
        <code>adaptive_step</code> from the worked example, <code>pull</code> as shipped, a{' '}
        <code>train</code> that uses it, and four checks at the bottom; as shipped it prints{' '}
        <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> The distance is the weight minus the anchor. It is negative for a
        weight that has fallen below its anchor, and then the pull is upward.
      </p>
      <p>
        <strong>Expected result.</strong> After a hundred steps the weight stands at 1.9840, where
        the decay toward zero leaves 1.7936.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One subtraction inside the brackets. A weight that stands at its anchor has a distance of
          zero, and is not pulled. A weight above its anchor is pulled down, and a weight below it
          has a negative distance, so that taking the pull away moves it up. With an anchor of zero
          the function is the decay of the worked example. After a hundred steps the weight stands
          at 1.9840: the first steps of the optimizer took it to 1.9824, and the decay has begun to
          pull it back toward 2.0. There are three mistakes to look for: the size of the distance
          without its sign, which pulls a low weight further down; a pull of nothing; and the
          starting value of this lesson written into the function, where the anchor that is handed
          in should be used. The decay now holds a fine-tuned weight near what it has learned
          before, where a decay toward zero works against it. Everything outside the marked region
          is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/decoupled_decay/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: the settings, two weights with gradients of two sizes, adaptive_step (the step of the optimizer from its two averages), step_plain (no decay), step_shipped (what shipped: the decay in the gradient), step_decoupled (the decay taken from the weight), train (a hundred steps for a gradient that changes its sign), and a demonstration that prints each weight after 1, 10, 50, and 100 steps all three ways and what the decay took. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/decoupled_decay/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the settings, adaptive_step, pull as shipped, a train that uses it, and four checks. Prints NOT OK until the decay pulls a weight toward its anchor and not toward zero.' },
    { path: 'python/src/decoupled_decay/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the first step of the optimizer, each weight after 1, 10, 50, and 100 steps all three ways, every weight against one found another way with the two averages worked out again from all the gradients so far, what the decay took, the limits of the rule, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/settings.json', role: 'fixture', language: 'json', source: settingsFixture,
      description: 'The settings and the two sizes of gradient exactly as solution.py defines them, with the size of the practice variation; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: as shipped, the
        decay takes more than ten times as much from the weight with small gradients; taken from the
        weight, it takes the same from both; and what it takes is the share at every step,
        compounded. Run your copy and compare its output with the expected output above; they must
        match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a weight with large gradients. As shipped, its decay of
        0.2 is added to gradients of 4.0 and divided with them, by about 4. After a hundred steps
        the decay has taken 0.0483 from it, where 0.1888 was meant.
      </p>
      <p>
        <strong>What shipped, on the same weights.</strong> The weight with large gradients ends at
        1.9341 and the weight with small gradients at 1.1200, where both would stand at 1.9824
        without decay: the decay took 0.0483 from one and 0.8624 from the other. With the decay
        taken from the weight, both end at 1.7936, and it took 0.1888 from each.
      </p>
      <p>
        <strong>How it was checked.</strong> Every weight is compared with one found another way:
        nothing is carried from step to step but the weight, and both averages are worked out again
        from all the gradients so far. The two agree for the lesson and for 300 seeded series of
        random gradients. Then seven sizes of gradient from 0.01 to 10: as shipped the decay takes
        from 0.8821 for the smallest down to 0.0195 for the largest, and taken from the weight it
        takes 0.1888 for every size. With signs thrown like a coin, in 200 seeded series, it is the
        same picture: 0.8785 and 0.0470 on average as shipped, and 0.1902 for both the other way.
        And under a gradient that never changes its sign, the decay that shipped pulls nothing down
        at all.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the settings, the two sizes of gradient, the step of the
        optimizer, three kinds of step, the training loop, and a demonstration. Here is its Python,
        construct by construct.
      </p>
      <ol>
        <li>
          <strong>Names in capitals.</strong> <code>LR</code>, <code>DECAY</code>, and the others
          are set once at the top and only read below.
        </li>
        <li>
          <strong>A dictionary that a function changes.</strong> <code>state</code> holds the two
          averages. <code>adaptive_step</code> writes into it, and the caller sees the new values
          at the next step.
        </li>
        <li>
          <strong>A power.</strong> <code>BETA1 ** step</code> is BETA1 multiplied by itself{' '}
          <code>step</code> times.
        </li>
        <li>
          <strong>A root.</strong> <code>math.sqrt(square)</code>, from the <code>math</code>{' '}
          module.
        </li>
        <li>
          <strong>Three functions of one shape.</strong> The three kinds of step take the same four
          values, so that <code>train</code> can be handed any of them.
        </li>
        <li>
          <strong>A function as a value.</strong> <code>train(START, size, STEPS, step_shipped)</code>{' '}
          hands the function over, and <code>take_step(...)</code> calls it.
        </li>
        <li>
          <strong>range with a start.</strong> <code>range(1, steps + 1)</code> counts the steps
          from one, as the correction of the averages needs.
        </li>
        <li>
          <strong>The rest of a division.</strong> <code>step % 2 == 0</code> is true for every
          second step, where the gradient gets the other sign.
        </li>
        <li>
          <strong>items.</strong> <code>for name, size in GRADIENTS.items()</code> gives each name
          with its value.
        </li>
        <li>
          <strong>A pair in a dictionary.</strong> <code>took[name] = (..., ...)</code> keeps two
          numbers under one name, and <code>took[name][0]</code> reads the first.
        </li>
      </ol>
      <p><strong>Trace the first step</strong> of the busy weight, all three ways.</p>
      <table>
        <thead><tr><th>way</th><th>what goes into the averages</th><th>step of the optimizer</th><th>decay beside it</th><th>weight after</th></tr></thead>
        <tbody>
          <tr><td>no decay</td><td>4.0</td><td>0.01</td><td>none</td><td>1.9900</td></tr>
          <tr><td>as shipped</td><td>4.0 + 0.1 x 2.0 = 4.2</td><td>0.01</td><td>none</td><td>1.9900</td></tr>
          <tr><td>decay taken from the weight</td><td>4.0</td><td>0.01</td><td>0.01 x 0.1 x 2.0 = 0.002</td><td>1.9880</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> At the first step the optimizer moves a weight by one
        learning rate whatever goes into it: 4.0 or 4.2 makes no difference, so the decay that
        shipped cannot be seen at all. That is the whole fault in one line. The run without decay is
        in the file because the first steps of the optimizer move the weights too, and what the
        decay took is the distance from that run and not from the start. The three kinds of step
        share one <code>adaptive_step</code>, so that they differ in the decay and in nothing else.
        And <code>step_shipped</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When an optimizer rescales the gradient, keep
        out of the gradient whatever is not one. The limits: the share is the learning rate times
        the decay, so a schedule that lowers the learning rate lowers the decay with it. A decay
        that was tuned in the old form does not mean the same in the new one, and has to be chosen
        again. Not every weight should be decayed at all, which is another lesson. And a decay
        toward zero pulls a fine-tuned weight away from what it learned before, which is the
        practice variation.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <DecoupledDecayViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run with their own settings at a reading pace: about
          thirty-one seconds in all. The chart shows the size of a weight over a hundred steps. A
          gray line is drawn first: without decay, both weights go to 1.9824 in the first steps and
          stay there. Then two red lines are drawn for what shipped: the weight with large gradients
          stays close to the gray line and ends at 1.9341, and the weight with small gradients falls
          in a straight line to 1.1200. Then one green line is drawn for the decay that is taken
          from the weight itself: both weights follow it to 1.7936. Lines at the bottom give what
          the decay took from each weight both ways, and the last step gives the result of the
          practice variation. Step through with the buttons. The figure rests for two minutes before
          it plays again, and the motion setting in the site header can slow or stop it. Every
          result comes from the same functions run in the browser and is compared with the Python
          run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The decay added to the gradient (what shipped)',
      preferWhen: 'The optimizer does not rescale the gradient, as plain gradient descent does not: there the two forms are the same thing.',
      cost: 'With an optimizer that divides by the size of the gradients, the decay is divided too: 0.0483 from one weight and 0.8624 from another here, for one setting.',
    },
    {
      name: 'The decay taken from the weight (this lesson)',
      preferWhen: 'The optimizer adapts its steps to the gradients, which is the usual case in fine-tuning.',
      cost: 'The decay is tied to the learning rate, a value that was tuned for the old form has to be chosen again, and the pull is toward zero.',
    },
    {
      name: 'No decay, and stop early',
      preferWhen: 'The run is short and starts from a good model, so that there is little time for the weights to drift.',
      cost: 'Nothing holds the weights back in a long run, and the moment to stop has to be found on data that is kept aside.',
    },
  ],
};

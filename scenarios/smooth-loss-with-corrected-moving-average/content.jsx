import CodeBlock from '../../src/components/CodeBlock.jsx';
import LossAverageViz from './visuals/LossAverageViz.jsx';
import solutionSource from './python/src/loss_average/solution.py?raw';
import starterSource from './python/src/loss_average/starter.py?raw';
import answerSource from './python/src/loss_average/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s training dashboard smooths the loss with a moving average, so that one noisy batch does
        not move the curve. The average started at 0. So the curve started near 0 as well, and climbed for
        dozens of steps while the loss was in fact falling. An engineer saw a loss that rises from the first
        step on, and halved the learning rate twice.
      </p>
      <p>
        <strong>The action to practice:</strong> smooth a series with a moving average that is right from
        the first step. The rule fits in three sentences:
      </p>
      <ul>
        <li>At every step, keep the share beta of the old average, and add the rest of the new loss.</li>
        <li>
          After each step, the weight left on the starting zero is beta raised to the step number. So divide the
          average by one minus that weight.
        </li>
        <li>A beta of 0 is no smoothing at all. A beta below 0, or of 1 or more, is refused.</li>
      </ul>
      <p>
        <strong>Input.</strong> The loss of the first twelve steps of a run, inline, and a beta of 0.9:
      </p>
      <pre className="expected-output"><code>2.31  2.28  2.35  2.19  2.24  2.10  2.15  2.02  2.07  1.96  1.99  1.90</code></pre>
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
        Change one behavior. A smoothed curve is also what a single loss can be judged against. Write{' '}
        <code>spikes</code>: given the losses and a curve, the steps whose loss is more than{' '}
        <code>factor</code> times the value of the curve at the step before. The file below has the two
        averages of the worked solution, a run of twelve losses in which a batch went badly at step 7, a{' '}
        <code>spikes</code> that finds nothing, and four checks at the bottom; as shipped it prints{' '}
        <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> For the loss at index <code>i</code>, the value of the curve before it stands
        at index <code>i - 1</code>, and its step number is <code>i + 1</code>. Start at index 1: the first
        loss has nothing before it.
      </p>
      <p>
        <strong>Expected result.</strong> Against the corrected curve and with a factor of 2, the only spike
        is step 7: a loss of 5.20 against an average of 2.23 before it. Against the curve that starts at 0,
        the same test also calls steps 2 to 6 spikes.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          <code>range(1, len(losses))</code> starts at the second loss. <code>curve[index - 1]</code> is the
          value of the curve one step earlier: the average of the losses before this one. Comparing with{' '}
          <code>curve[index]</code> would let the spike pull its own average up: 5.20 against 2.80 is no
          longer more than twice. Starting the range at 0 would be a quiet mistake: for the first loss,{' '}
          <code>curve[-1]</code> is the last value of the curve, and Python reads it without complaint. The
          fourth check catches that with a run that starts high. <code>index + 1</code> turns a place in the
          list into a step number. The last line of the output runs the same function against the curve that
          starts at 0, and gets six spikes: every early loss is far above a curve that is too low.
          Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/loss_average/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: twelve losses, smoothed_shipped (what shipped: a moving average that starts at 0), smoothed (the same average divided by the share that real losses have filled), steps_until_close (how long the curve from 0 stays too low), and a demonstration that prints both curves and the share step by step, how often the shipped curve rises, where both curves start and end, the step at which the curve from 0 is within 5% for two betas, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/loss_average/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s two averages, a run with one bad batch, a spikes that finds nothing, and four checks for it. Prints NOT OK until every loss is compared with the value of the curve at the step before.' },
    { path: 'python/src/loss_average/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every value of the corrected curve against a weighted mean written out in full, that the first value is the first loss, that a loss that does not change is its own average, that the shipped curve is the corrected one times the share that is filled, which betas are refused, that the counting loop refuses what would never end, and the practice variation with seven wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/losses.json', role: 'fixture', language: 'json',
      description: 'The losses and the beta exactly as the lesson files define them, with the tolerance and the two betas of the output and the run of the practice variation; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further runs of losses that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further run; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: after one step the corrected
        average is the first loss; a loss that does not change is its own average; and as shipped, the first
        value is a tenth of the first loss. Run your copy and compare its output with the expected output
        above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a beta that cannot work. With a beta of 1 the share that is
        filled stays 0, and the division would fail with an error that does not mention beta.{' '}
        <code>smoothed</code> raises a <code>ValueError</code> that does, before it looks at a loss. The
        counting function refuses the same betas, and a tolerance of 0 or less, because its loop would never
        end.
      </p>
      <p>
        <strong>What shipped, on the same losses.</strong> The curve rises at 11 of 11 steps, from 0.23 to
        1.49, while the loss falls from 2.31 to 1.90. Every value of it is below every loss of the run. The
        corrected curve goes from 2.31 to 2.08 and rises once, after the loss of 2.35.
      </p>
      <p>
        <strong>How it was checked.</strong> Every value equals a weighted mean written out in full, with no
        running value in it, for two thousand seeded random runs. The curve from 0 is too low by the share
        beta to the power of the step, whatever the losses are. In a simulated run of 600 steps the true
        loss is known, and falls at every step. As shipped the curve has its highest point at step 40, and
        with a beta of 0.99 at step 185. Over the first 50 steps it is 0.428 away from the true loss on
        average, and the corrected curve 0.057. Over all 600 steps the raw loss is 0.122 away, and the
        corrected curve 0.040: a third of that.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: twelve losses and a beta, the average that shipped, the corrected
        average, a function that counts how long the difference lasts, and a demonstration. Here is its
        Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A running value.</strong> <code>average</code> is set before the loop and replaced in
          every pass: <code>average = beta * average + (1 - beta) * loss</code>. Python works out the right
          side first, with the old value, and then gives the name to the result.
        </li>
        <li>
          <strong>A list built step by step.</strong> <code>curve = []</code>, then one{' '}
          <code>append</code> in every pass. The function returns a new list and leaves its input alone.
        </li>
        <li>
          <strong>enumerate from 1.</strong> <code>for step, loss in enumerate(losses, start=1)</code> hands
          out a number with every loss. It starts at 1 here, because the step number goes into the
          arithmetic.
        </li>
        <li>
          <strong>A power.</strong> <code>beta ** step</code> is beta to the power of the step: 0.9 after
          one step, 0.28 after twelve. That is the share of the average that the starting 0 still fills.
        </li>
        <li>
          <strong>Parentheses in a division.</strong> <code>average / (1 - beta ** step)</code> divides by
          the whole share. Without the parentheses Python would divide by 1 and then subtract.
        </li>
        <li>
          <strong>A chained comparison.</strong> <code>{'0 <= beta < 1'}</code> reads as it does on paper:
          both comparisons have to hold. <code>not</code> in front turns the answer around.
        </li>
        <li>
          <strong>raise before the work.</strong> The check stands at the top of the function, so that a
          wrong beta is named as what it is.
        </li>
        <li>
          <strong>A while loop that counts.</strong> <code>step = 1</code>, then{' '}
          <code>{'while beta ** step > tolerance'}</code> adds 1 as long as the condition holds. A while
          loop needs a reason to end. Here the power shrinks, because beta is below 1, and the function
          refuses every input for which it would not.
        </li>
        <li>
          <strong>Floats and a tolerance.</strong> The checks at the bottom say{' '}
          <code>{'abs(a - b) < 1e-12'}</code>, not <code>a == b</code>. On paper the first corrected value
          is the first loss. In floats, a loss of 2.51 comes back as 2.5100000000000002.
        </li>
        <li>
          <strong>Formats.</strong> In an f-string, <code>{'{filled:>8.0%}'}</code> prints a share as a
          percentage with no decimals, to the right in 8 places, and <code>{'{loss:>7.2f}'}</code> prints
          two decimals.
        </li>
      </ol>
      <p><strong>Trace the first three steps</strong>, with a beta of 0.9.</p>
      <table>
        <thead><tr><th>step</th><th>loss</th><th>0.9 of the old average, plus 0.1 of the loss</th><th>filled</th><th>corrected</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>2.31</td><td>0 + 0.231 = 0.231</td><td>1 - 0.9 = 0.100</td><td>0.231 / 0.100 = 2.31</td></tr>
          <tr><td>2</td><td>2.28</td><td>0.208 + 0.228 = 0.436</td><td>1 - 0.81 = 0.190</td><td>0.436 / 0.190 = 2.29</td></tr>
          <tr><td>3</td><td>2.35</td><td>0.392 + 0.235 = 0.627</td><td>1 - 0.729 = 0.271</td><td>0.627 / 0.271 = 2.31</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The average divides by the share that is filled, where it
        could also have started at the first loss, because then the first loss is one loss among the others.
        Started at the first loss, an average gives it a weight of 31% after twelve steps. Corrected, the
        weight is 4%. The step number is counted by <code>enumerate</code>, not kept in a variable of its
        own, so the two cannot drift apart. The refusals come before any work, with a message that names
        the argument. And <code>smoothed_shipped</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> A running value that starts from a number you made up
        is wrong by the weight which that number still has: correct for it, or say so. The Adam optimizer
        does exactly this with its two moving averages, which start at 0 too. With PyTorch&apos;s default
        second beta of 0.999, an average left uncorrected would be more than 5% too low until step 2,995.
        The limits: the correction fixes the start, and not the lag. In the simulated run, the corrected
        curve with a beta of 0.99 is further from the true loss than the raw loss is, 0.216 against 0.122,
        because it trails a loss that falls. A smoothed curve hides a real jump for a while, as it hides
        noise. The first value is one loss, noise and all. A plain mean of the last ten losses is as close
        as this curve, 0.040, and has to keep those ten. And two runs can be compared only when they were
        smoothed with the same beta.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <LossAverageViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own losses at a reading pace: about thirty-five seconds
          in all. The chart shows the loss of the twelve steps as dots, dropping in one by one. The amber
          curve is the average as shipped: it starts at 0 and climbs at every step, each point travelling out
          of the one before. The violet bars under the chart, growing with their shares on top, are the share
          of the average that real losses have filled, 10% after one step and 72% after twelve. The green
          curve is the amber one divided by that share: each of its points rises straight up out of the amber
          point it divides, so it starts at the first loss and stays with the losses. The panel on the right
          holds the numbers of one step at a time. Lines at the bottom say how the curves ran and how long the
          curve from 0 stays too low, while a dashed line across the bars marks the 95% share it would need,
          and the last step marks the loss of the practice variation, which shoots up far above the scale.
          Step through with the buttons. The figure rests
          for two minutes before it plays again, and the motion setting in the site header can slow or stop
          it. Every result comes from the same functions run in the browser and is compared with the Python
          run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Start the average at 0 and leave it (what shipped)',
      preferWhen: 'Only when nobody reads the first steps: with a beta of 0.9 the curve is within 1% from step 44 on.',
      cost: 'It invents a rise: at 11 of 11 steps here, and in the simulated run up to step 40, or to step 185 with a beta of 0.99, under a loss that falls throughout.',
    },
    {
      name: 'Divide by the share that is filled (this lesson)',
      preferWhen: 'The curve is read from the first step on, which is when a run is watched most closely.',
      cost: 'The step number has to be kept beside the average, and the first values rest on few losses: the first one is a single loss, noise and all.',
    },
    {
      name: 'Start the average at the first loss',
      preferWhen: 'The first value can be trusted, as an evaluation loss on a fixed set can.',
      cost: 'The first loss keeps a weight of 31% after twelve steps. With a first loss of 6.00 that curve is still at 3.30 then, and the corrected one at 2.24.',
    },
  ],
};

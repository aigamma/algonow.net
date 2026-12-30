import CodeBlock from '../../src/components/CodeBlock.jsx';
import EarlyStoppingViz from './visuals/EarlyStoppingViz.jsx';
import solutionSource from './python/src/early_stopping/solution.py?raw';
import starterSource from './python/src/early_stopping/starter.py?raw';
import answerSource from './python/src/early_stopping/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every number on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit fine-tunes its ticket router and measures the loss on a validation set after every epoch. The run
        that shipped trained for a fixed 10 epochs and deployed the last checkpoint. But the validation loss had
        reached its lowest value at epoch 5 and climbed from there: the model had started to memorise its training
        tickets. The deployed checkpoint was the worst one of the second half of the run.
      </p>
      <p>
        <strong>The action to practice:</strong> stop a fine-tuning run early and keep its best checkpoint. Track
        the best loss as you go.
      </p>
      <ul>
        <li>After every epoch, compare the validation loss with the best one so far. A lower loss is a new best: remember its epoch.</li>
        <li>Count the epochs in a row that did not set a new best. A new best sets the count back to zero.</li>
        <li>When the count reaches the patience, stop training, and keep the checkpoint of the best epoch, not the last one.</li>
      </ul>
      <p>
        <strong>Input.</strong> The validation loss after each of ten epochs, inline, and{' '}
        <code>PATIENCE = 2</code>.
      </p>
      <table>
        <thead><tr><th>epoch</th><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th><th>6</th><th>7</th><th>8</th><th>9</th><th>10</th></tr></thead>
        <tbody>
          <tr><td>loss</td><td>0.92</td><td>0.71</td><td>0.74</td><td>0.62</td><td>0.55</td><td>0.57</td><td>0.56</td><td>0.58</td><td>0.61</td><td>0.66</td></tr>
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
        Change one behavior. Late in a run the loss often keeps falling by a hair every epoch. Each of those
        epochs is a new best, so patience alone never stops the run. Write{' '}
        <code>early_stopping_min_delta</code>: an epoch counts as a new best only when it beats the best loss by at
        least <code>min_delta</code>. The file below is the worked solution with a version of that function that
        ignores <code>min_delta</code> and a check at the bottom; as shipped it prints <code>NOT OK</code> and
        stops.
      </p>
      <p>
        <strong>Hint.</strong> One comparison changes. The worked function asks whether the loss is below the best
        loss. Ask instead whether it is below the best loss minus <code>min_delta</code>. With a{' '}
        <code>min_delta</code> of 0 the function must behave exactly like the worked one, equal losses included.
      </p>
      <p>
        <strong>Expected result.</strong> On a plateau of eight losses that end 0.600, 0.595, 0.592, 0.590, 0.589,
        0.588, a patience of 2 with a <code>min_delta</code> of 0.01 runs 5 epochs and keeps epoch 3, with a loss
        of 0.600, where the worked function runs all 8.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          Only the comparison differs from the worked function. Notice what it costs: the run stops three epochs
          sooner, and the checkpoint it keeps has a loss of 0.600, although epoch 5 had reached 0.592. The best
          loss is only replaced by one that is better by enough, so a hair of improvement is given up along with
          the epochs. Small steps still add up, because each epoch is compared with the best that counted, not
          with the epoch before it. A version that also remembers the lowest loss it has seen, in a second pair of
          variables, would keep that hair. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/early_stopping/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: ten validation losses and a patience, early_stopping (the epoch to keep, its loss, and the number of epochs run), last_checkpoint (what shipped), and a demonstration that prints the losses, what a patience of 1, 2, and 3 runs and keeps, what shipped, the two rejected calls, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/early_stopping/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s losses and early_stopping, a plateau of eight losses, and an early_stopping_min_delta that ignores min_delta, with a check for it. Prints NOT OK until an improvement has to exceed min_delta.' },
    { path: 'python/src/early_stopping/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the stopping rule on the lesson losses against the same rule written as a list of record epochs, the epochs that are never read, the rejected inputs, and the practice variation, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/losses.json', role: 'fixture', language: 'json',
      description: 'The ten losses and the patience exactly as the lesson files define them, the three patiences of the table, and the plateau of the practice variation; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further runs that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further run; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: a patience of 2 keeps epoch 5 with
        a loss of 0.55 after running 7 epochs; that loss is the lowest of the whole list and lower than what
        shipped; and a patience of 1 keeps epoch 2. Run your copy and compare its output with the expected output
        above; they must match line for line.
      </p>
      <p>
        <strong>The failure cases.</strong> A patience below 1 raises a <code>ValueError</code>. So does a list
        in which no epoch can be the best: an empty one, or one whose losses are all not a number. The
        demonstration prints two rejected lines.
      </p>
      <p>
        <strong>What shipped, on the same losses.</strong> It kept epoch 10 with a loss of 0.66, a fifth more than
        the 0.55 of epoch 5, and it ran three epochs more than the rule needs. Every epoch after the fifth is
        worse than the fifth. Patience matters in both directions: with a patience of 1 the rule stops at the bump
        of epoch 3 and keeps 0.71, which is worse than what shipped.
      </p>
      <p>
        <strong>How it was checked.</strong> On three hundred seeded random loss curves, the result equals the
        same rule written another way, as a list of record epochs found by scanning ahead; 162 of those curves
        are stopped before their last epoch, and the function never reads a loss past the one it stops at. The
        epoch kept is always the first lowest loss among the epochs that were run. And more patience never runs
        fewer epochs and never keeps a worse loss: in 145 of 300 curves, a patience of 7 keeps a lower loss than a
        patience of 1.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: ten losses and a patience, the stopping rule, what shipped, and a
        demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>Infinity as a starting value.</strong> <code>float(&quot;inf&quot;)</code> is a number larger
          than any other, so the first real loss is always below it. No special case is needed for the first
          epoch.
        </li>
        <li>
          <strong>Numbering from 1.</strong> <code>enumerate(losses, start=1)</code> hands out each loss with its
          epoch number, counting from 1 the way epochs are named.
        </li>
        <li>
          <strong>Best so far.</strong> When a loss is lower than <code>best_loss</code>, both the loss and its
          epoch are remembered. The comparison is strictly lower, so an equal loss is not a new best.
        </li>
        <li>
          <strong>A counter that resets.</strong> <code>waited</code> goes up by one on every epoch that is not a
          new best, and back to 0 on every epoch that is. It counts epochs in a row, not in total.
        </li>
        <li>
          <strong>Leaving the loop.</strong> <code>break</code> ends the <code>for</code> loop at once. The losses
          after it are never looked at, which in a real run means those epochs are never trained.
        </li>
        <li>
          <strong>A variable that outlives the loop.</strong> <code>epochs_run</code> is set inside the loop and
          read after it, so it holds the number of the last epoch the loop reached.
        </li>
        <li>
          <strong>A dictionary as the result.</strong> Three values come back under three names, and the caller
          reads them as <code>result[&quot;keep&quot;]</code> and so on. Inside an f-string whose quotes are
          double, the keys are written with single quotes.
        </li>
        <li>
          <strong>The demonstration.</strong> A loop over <code>[1, 2, 3]</code> calls the same function with
          three patiences, and two dictionaries are compared with <code>==</code> in an <code>assert</code>.
        </li>
      </ol>
      <p><strong>Trace the walk</strong> with a patience of 2. Epochs 8, 9, and 10 are never reached:</p>
      <table>
        <thead><tr><th>epoch</th><th>loss</th><th>new best?</th><th>best so far</th><th>epochs without a new best</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>0.92</td><td>yes</td><td>epoch 1, 0.92</td><td>0</td></tr>
          <tr><td>2</td><td>0.71</td><td>yes</td><td>epoch 2, 0.71</td><td>0</td></tr>
          <tr><td>3</td><td>0.74</td><td>no</td><td>epoch 2, 0.71</td><td>1</td></tr>
          <tr><td>4</td><td>0.62</td><td>yes</td><td>epoch 4, 0.62</td><td>0</td></tr>
          <tr><td>5</td><td>0.55</td><td>yes</td><td>epoch 5, 0.55</td><td>0</td></tr>
          <tr><td>6</td><td>0.57</td><td>no</td><td>epoch 5, 0.55</td><td>1</td></tr>
          <tr><td>7</td><td>0.56</td><td>no</td><td>epoch 5, 0.55</td><td>2: stop</td></tr>
        </tbody>
      </table>
      <p>
        Epoch 7 is better than epoch 6, but it does not beat the best, so it still counts as an epoch without a
        new best.
      </p>
      <p>
        <strong>Why these decisions.</strong> Each epoch is compared with the best so far, not with the epoch
        before it, because a small recovery after a rise is not progress. The count is of epochs in a row, so one
        bad epoch between two good ones does not end the run. And the function returns the epoch to keep, because
        stopping at epoch 7 and deploying epoch 7 would throw away the reason for stopping.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Keep a best so far and a count of steps since it improved,
        and give up when the count reaches a limit. The same pattern ends a search that has stopped finding better
        answers, or a retry loop that has stopped making progress. Its limits here: the right patience depends on
        how noisy the loss is, and a curve that dips a second time is only found by waiting longer; the rule can
        only keep a checkpoint that was saved, so the best epoch has to be written to disk when it happens; and
        a validation loss that picked the checkpoint is no longer a fair estimate of how good that checkpoint is.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <EarlyStoppingViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own ten losses at a reading pace: a little under half a minute
          in all. The axes grow, and a pen draws the validation loss epoch by epoch, each point appearing as the
          line reaches it. An amber ring closes in on the last epoch, which is what shipped kept: 0.66. Then the walk
          begins again from epoch 1 with a patience of 2: a cursor goes from epoch to epoch. A green ring follows
          the best epoch so far, going from the old best to each new one, and at the right a row of two dots fills
          as epochs pass without a new best, each such epoch sending a token to its dot: one at epoch 3, back to
          none at epoch 4 (the dot drops out), then one at epoch 6 and two at epoch 7. There the cursor goes on to
          a dashed line that marks where training stops, and the three epochs after it stay faint because they
          are never run. A table then lists, row by row, what a patience of 1, 2, and 3 runs and keeps, with what
          shipped in amber. The last
          step states the practice variation. Step through with the buttons. The figure rests for two minutes
          before it plays again, and the motion setting in the site header can slow or stop it. Every number
          comes from the same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Run a fixed number of epochs and keep the last (what shipped)',
      preferWhen: 'There is no validation set to watch, or the run is so short that the loss is still falling when it ends. It needs no decisions during training.',
      cost: 'It keeps whatever the last epoch happens to be. Here that was a loss of 0.66 where epoch 5 had reached 0.55, after three epochs of training that only made the model worse.',
    },
    {
      name: 'Stop after a patience without a new best (this lesson)',
      preferWhen: 'Epochs are expensive and the validation loss is trustworthy. It saves the epochs after the turn and returns the best checkpoint it saw.',
      cost: 'The patience is a guess about noise. Too little stops at a bump: a patience of 1 keeps 0.71 here, worse than what shipped. And it never sees what later epochs would have done.',
    },
    {
      name: 'Run every epoch and keep the best',
      preferWhen: 'The loss curve is known to dip, rise, and dip again, or compute is cheap next to a better checkpoint. No patience has to be chosen.',
      cost: 'It pays for every epoch. Here it finds the same epoch 5 as a patience of 2, three epochs later.',
    },
  ],
};

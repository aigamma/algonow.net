import CodeBlock from '../../src/components/CodeBlock.jsx';
import ResumeViz from './visuals/ResumeViz.jsx';
import solutionSource from './python/src/resume_checkpoint/solution.py?raw';
import starterSource from './python/src/resume_checkpoint/starter.py?raw';
import answerSource from './python/src/resume_checkpoint/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s fine-tune lost its machine after step 10 of 20 and restarted from its last checkpoint. The
        checkpoint was read for its weights alone, so the loop counted from step 0 again. The learning-rate
        schedule warmed up a second time, the momentum was gone, and the first ten batches were trained on
        twice while the last ten were never seen. The run finished without an error, and ended 0.87 away from
        where an uninterrupted run ends.
      </p>
      <p>
        <strong>The action to practice:</strong> resume a run from a complete checkpoint. The rule fits in three
        sentences:
      </p>
      <ul>
        <li>A checkpoint holds everything the loop needs to go on: the weights, the state of the optimizer, and the step.</li>
        <li>The loop starts at the step it reads from the checkpoint, never at 0.</li>
        <li>The test is exact: a run that was stopped and resumed ends on the same numbers as a run that was left alone.</li>
      </ul>
      <p>
        <strong>Input.</strong> The settings of a run on one weight, inline: 20 steps, a learning rate that
        climbs for 4 steps to 0.24 and then falls in a straight line, a momentum of 0.7, a checkpoint after step
        10, and for each of the twenty batches how far its gradient is off.
      </p>
      <table>
        <thead><tr><th>steps</th><th>learning rate</th><th>what the loop does</th></tr></thead>
        <tbody>
          <tr><td>0 to 3</td><td>0.060, 0.120, 0.180, 0.240</td><td>the warmup</td></tr>
          <tr><td>4 to 9</td><td>0.240 down to 0.165</td><td>the first half of the decay</td></tr>
          <tr><td>10 to 19</td><td>0.150 down to 0.015</td><td>what was left when the machine was lost</td></tr>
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
        Change one behavior. Real training draws random numbers on every step: which examples go into a batch,
        which units are dropped. In the practice file the noise of a step comes from a random generator, and
        not from a list. A checkpoint that leaves the generator out resumes with one that starts again from the
        seed, so the second half of the run repeats the random numbers of the first. Write{' '}
        <code>load_with_rng</code> so that the generator goes on where it stopped. The file below has the loop,
        a checkpoint that already saves the state of the generator, a version of that function that ignores it,
        and a check at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> The checkpoint holds <code>rng.getstate()</code> under <code>&quot;rng&quot;</code>.
        That state is a tuple of three things: a version number, a tuple of 625 numbers, and one more value.
        JSON has no tuples, so after <code>json.loads</code> they are lists, and <code>setstate</code> refuses a
        list. Take the three parts out, make a generator with <code>random.Random()</code>, and call{' '}
        <code>rng.setstate((version, tuple(numbers), last))</code>.
      </p>
      <p>
        <strong>Expected result.</strong> The resumed run ends at 3.4812, the same number as the uninterrupted
        run, to the last digit. With a generator started again from the seed it ends at 2.6923.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          <code>version, numbers, last = saved[&quot;rng&quot;]</code> unpacks a list of three items into three
          names. <code>tuple(numbers)</code> turns the list back into the tuple that <code>setstate</code>{' '}
          insists on: handing it the list raises a <code>TypeError</code>. The generator is made with{' '}
          <code>random.Random()</code> and no seed, because its state is replaced on the next line. The
          checkpoint grows from under a hundred characters to 7,415, nearly all of them the 625 numbers, and that
          is the price of a run that can be repeated exactly. Everything outside the marked region is the
          practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/resume_checkpoint/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: the settings of a 20-step run on one weight, learning_rate (warmup, then a straight fall), train (runs from the stored step and changes the state in place), save and load (a checkpoint as text, refused when a name is missing), load_weights_only (what shipped), and a demonstration that prints where the three runs end, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/resume_checkpoint/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s settings and schedule, a loop that draws its noise from a random generator, a checkpoint that saves the state of the generator, and a load_with_rng that ignores it, with a check. Prints NOT OK until the generator goes on where it stopped.' },
    { path: 'python/src/resume_checkpoint/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the schedule, the loop against an independent one, the checkpoint\'s trip through text, the refusal of an incomplete checkpoint, a resume after every one of the twenty steps, and the practice variation, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/run.json', role: 'fixture', language: 'json',
      description: 'The settings of the run exactly as the lesson files define them, and the two ends of the practice variation; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further runs that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further run; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the run resumed from a complete
        checkpoint is in exactly the state of the uninterrupted run, the weight, the velocity, and the step;
        what shipped ends more than 0.5 away; and the text of the checkpoint holds the state exactly. Run your
        copy and compare its output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a checkpoint that lacks the step or the velocity, and{' '}
        <code>load</code> raises a <code>ValueError</code> that names what is missing. That check is what was
        absent: what shipped took the weight, filled in the rest with zeros, and ran to the end without a word.
      </p>
      <p>
        <strong>What shipped, on the same run.</strong> It ends at 2.1461 where the uninterrupted run ends at
        3.0199, with a loss of 0.7291 against 0.0004. Over the ten steps after the restart it used a learning
        rate that adds up to 2.2 times what was due. It never read the last ten batches. And of its missing
        pieces the step costs the most: without the velocity alone the end moves by 0.0078, and without the step
        alone by 0.8730.
      </p>
      <p>
        <strong>How it was checked.</strong> For a checkpoint after every one of the twenty steps, the resumed
        run ends in exactly the state of the uninterrupted one. On a hundred seeded random settings, with other
        lengths, schedules, and noise, the same holds, and the loop agrees with an independent one that keeps no
        dictionary of state. A checkpoint survives its trip through text with every digit, on three hundred
        random states. On those hundred random runs, a resume from the weights alone ended on another number
        every time, and farther from the target in 60.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the settings of a run, its learning-rate schedule, the loop, a checkpoint
        written and read, the reader that shipped, and a demonstration. Here is its Python, construct by
        construct.
      </p>
      <ol>
        <li>
          <strong>A dictionary of state.</strong> The weight, the velocity, and the step live in one dictionary.
          Everything that has to survive a restart is in one place.
        </li>
        <li>
          <strong>A function that changes its argument.</strong> <code>train</code> assigns to{' '}
          <code>state[&quot;w&quot;]</code>, and the caller&apos;s dictionary changes. It returns the weights of
          the steps it ran, and the state carries on from there.
        </li>
        <li>
          <strong>A range that starts in the middle.</strong> <code>range(state[&quot;step&quot;], until)</code>{' '}
          begins at the stored step. For a fresh run that is 0, and for a resumed one 10. The same loop serves
          both.
        </li>
        <li>
          <strong>An update with a subtraction.</strong> <code>state[&quot;w&quot;] -= ...</code> reads the value,
          subtracts, and stores it again.
        </li>
        <li>
          <strong>Two branches for a schedule.</strong> <code>learning_rate</code> returns from inside the{' '}
          <code>if</code> for the warmup, and falls through to the second <code>return</code> for the decay.
        </li>
        <li>
          <strong>A checkpoint as text.</strong> <code>json.dumps(state)</code> writes the dictionary as text, and{' '}
          <code>json.loads(text)</code> reads it back. A float comes back with every digit, and the step is
          still an integer.
        </li>
        <li>
          <strong>A tuple of required names.</strong> The loop over <code>(&quot;w&quot;, &quot;velocity&quot;, &quot;step&quot;)</code>{' '}
          checks each name with <code>not in</code>, and <code>raise ValueError(...)</code> says which one is
          missing.
        </li>
        <li>
          <strong>Comparing two dictionaries.</strong> <code>resumed == whole</code> is true only when every key
          has the same value. For floats, that tests exact numerical equality.
        </li>
        <li>
          <strong>Floats and the equals sign.</strong> Here <code>==</code> on floats is right. The two runs do
          the same operations in the same order, so they have to agree to the last digit, and anything less is
          a bug.
        </li>
      </ol>
      <p><strong>Trace the restart.</strong> After step 10 the weight is 1.7288 and the velocity 0.7139.</p>
      <table>
        <thead><tr><th>the next step</th><th>what shipped</th><th>a complete checkpoint</th></tr></thead>
        <tbody>
          <tr><td>its number</td><td>0</td><td>10</td></tr>
          <tr><td>its learning rate</td><td>0.060</td><td>0.150</td></tr>
          <tr><td>its batch</td><td>batch 0, for the second time</td><td>batch 10</td></tr>
          <tr><td>the velocity it starts from</td><td>0</td><td>0.7139</td></tr>
          <tr><td>where the run ends</td><td>2.1461</td><td>3.0199</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The step is in the state, and not in a variable of the loop,
        because the schedule and the data both depend on it. The checkpoint is text, so that it can be read,
        compared, and stored anywhere. The reader refuses what it cannot go on from, because a default of zero
        looks like a fresh start and runs without an error. And the test asks for the same numbers, not for
        close ones, because a resume that is almost right hides a piece of state that was left out.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Whatever a loop reads from one turn to the next belongs in
        the checkpoint: write the list down, and test it by stopping and going on. The same pattern resumes an
        export, a crawl, or an evaluation halfway through. Its limits here: this run has one weight, and a real
        optimizer keeps a state as large as the model, sometimes twice that. A real run also draws random
        numbers, which is the practice variation. Arithmetic on a graphics card is not always the same from run
        to run, so there the test has to allow a small difference, and a small difference is harder to tell
        from a missing piece. And a checkpoint has to be written whole: a file cut off by the crash that it is
        meant to survive is worse than none.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ResumeViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run with their own settings at a reading pace: a little under half a
          minute in all. The upper chart is the learning rate at each of the twenty steps, a climb and then a
          straight fall. The lower chart is the weight after each step, and its dotted line is the weight that
          fits the data. First the run that is never interrupted is drawn, in gray blue: it ends at 3.0199. A
          dashed red line then marks step 10, where the checkpoint is written and the machine is lost. From
          there the amber lines show what shipped: the learning rate climbs a second time, and the weight
          wanders off and ends at 2.1461. Last, the dashed green lines show the run resumed from a complete
          checkpoint: they lie exactly on the gray blue ones and end at 3.0199. The last step states the
          practice variation. Step through with the buttons. The figure rests for two minutes before it plays
          again, and the motion setting in the site header can slow or stop it. Every result comes from the same
          functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Read the weights and start the rest again (what shipped)',
      preferWhen: 'You mean to start a new run from old weights: a second fine-tune on other data, with a schedule of its own.',
      cost: 'As a way to go on with a run, it is another run. Here it ended 0.87 away, with learning rates that added up to 2.2 times what was due, on batches it had already seen.',
    },
    {
      name: 'A complete checkpoint, and an exact resume (this lesson)',
      preferWhen: 'A run can be interrupted, and its result has to be the one you would have had without the interruption.',
      cost: 'The checkpoint is larger, the optimizer state alone can double it, and every new piece of state in the loop has to be added to it. The test is what finds the piece you forgot.',
    },
    {
      name: 'Start the whole run over',
      preferWhen: 'The run is short, or the checkpoint cannot be trusted.',
      cost: 'All the steps before the crash are paid for twice, and a run that is longer than the time between interruptions never finishes.',
    },
  ],
};

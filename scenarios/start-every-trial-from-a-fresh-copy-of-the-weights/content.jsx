import CodeBlock from '../../src/components/CodeBlock.jsx';
import FreshTrialsViz from './visuals/FreshTrialsViz.jsx';
import solutionSource from './python/src/fresh_trials/solution.py?raw';
import starterSource from './python/src/fresh_trials/starter.py?raw';
import answerSource from './python/src/fresh_trials/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import trialsFixture from './python/fixtures/trials.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Before a long fine-tuning run, Orbit tries five learning rates for twenty steps each
        and keeps the one with the lowest validation loss. The sweep that shipped gave the
        pretrained weights a second name and trained under that name. A second name is not
        a copy: every trial changed the same list, so each one began where the last had
        stopped. The rate that was tried last looked best, 0.03, and the long run crawled.
      </p>
      <p>
        <strong>The action to practice:</strong> start every trial from a fresh copy of the
        weights. The rule fits in three sentences:
      </p>
      <ul>
        <li>Every trial trains its own copy of the same starting weights, so that the rate is the only thing that differs between trials.</li>
        <li>The starting weights come out of the sweep as they went in, and the sweep checks that itself.</li>
        <li>A sweep that is right gives the same pick in whatever order the rates are tried.</li>
      </ul>
      <p>
        <strong>Input.</strong> Five learning rates in the order they are tried, three
        pretrained weights, eight rows to train on and six to validate on, and the number
        of steps of a trial. All of it is inline.
      </p>
      <table>
        <thead><tr><th>rate</th><th>loss as shipped</th><th>loss from a fresh copy</th></tr></thead>
        <tbody>
          <tr><td>3.0, tried first</td><td>0.947</td><td>0.947</td></tr>
          <tr><td>0.3</td><td>0.480</td><td>0.331: the lowest</td></tr>
          <tr><td>0.03, tried last</td><td>0.477: the lowest</td><td>0.555</td></tr>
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
        Change one behavior. The next model has two layers, so its weights are a list of
        two lists. <code>fresh</code> is meant to give a trial its own copy of them. As
        shipped it copies the outer list only: the two inner lists are still the lists of
        the starting weights, and a trial that changes them changes the start. Change{' '}
        <code>fresh</code> so that nothing in its copy is shared with the starting weights.
        The file below has the weights, a stand-in for training that changes its list in
        place, <code>fresh</code> as shipped, and four checks at the bottom; as shipped it
        prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> after a trial on a fresh copy, the start is still [[0.5, -0.5], [1.0]]
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          A new outer list, and in it a new list for every layer. There are three mistakes
          to look for. Building new weights of the right shape is not a copy: a trial must
          begin with the numbers of the start. Handing back the start under another name is
          the bug of the worked example again. And copying the first layer alone leaves the
          last one shared. The standard library does this for any depth:{' '}
          <code>copy.deepcopy(start)</code> copies every list inside every list. Everything
          outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/fresh_trials/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: five rates, three pretrained weights, fourteen rows, predict, loss, train (which changes the list it is handed), sweep_as_shipped (a second name for the start), sweep (a copy for every trial, and a check on the start), and a demonstration that prints both sweeps side by side. Runs alone.' },
    { path: 'python/src/fresh_trials/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: weights of two layers as a list of two lists, a stand-in for training, fresh as shipped, and four checks. Prints NOT OK until a copy shares nothing with the start.' },
    { path: 'python/src/fresh_trials/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the loss, the training, and both sweeps against ones made another way, tries all 120 orders of the five rates, makes a trial change the start to see the check of the sweep stop it, and checks the practice variation with three wrong versions of it; it also pins the animation fixtures to the solution. The measurement on 200 seeded tasks is in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/trials.json', role: 'fixture', language: 'json', source: trialsFixture,
      description: 'The rates, the pretrained weights, the fourteen rows, and the steps of a trial exactly as the files define them, with the weights of the practice variation; the animation trains its trials on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that what
        shipped trained the list it was given; that the rule left the pretrained weights
        alone; the two picks; that the first trial is the same in both sweeps and the
        second is not; that only the rule gives the same pick in the other order; and that
        the rate that shipped is far worse from the start. Run your copy and compare its
        output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a table of losses that looks like a sweep.
        There is a number for every rate, the numbers fall, and one of them is the lowest.
        Nothing fails. But only the first number is the loss of its rate; every other one
        is the loss of all the trials before it as well.
      </p>
      <p>
        <strong>What shipped, on the same rows.</strong> As shipped the pick is 0.03, with a
        loss of 0.477. From a fresh copy that rate reaches 0.555, and the pick of the rule,
        0.3, reaches 0.331. Over all 120 orders of the five rates, what shipped picks every
        one of the rates at least 8 times, and the rule picks 0.3 every time.
      </p>
      <p>
        <strong>How it was checked.</strong> The loss, the training, and both sweeps are
        compared with ones made another way: the other training hands back new weights for
        every step and changes nothing. The measurement uses 200 seeded tasks, each with 30
        rows to train on and 30 to validate on, numbers of a different size from task to
        task, and the five rates in an order of its own. The tasks are made up. From a
        fresh copy every one of the five rates is the best for some task. As shipped the
        truly best rate was picked in 66 of the 200 tasks. With the same rates in the
        opposite order, what shipped kept its pick in 23 tasks, and the rule in all 200.
        Trained from the start, the rate that shipped picked reached a loss of 0.3577 in the
        mean, and the rate of the rule 0.2525; it was worse in 134 tasks. Only the first
        trial of a sweep that shipped is what it says: over the 800 later trials the
        reported loss was 0.31 away from the loss that the rate really reaches. The limits
        are measured too. The rule makes trials comparable, and not long: from a fresh
        copy, the rate that is best after 20 steps is the best after 100 steps in 86 of the
        200 tasks. And a copy made with <code>list</code> is enough only while the weights
        are one flat list, which is what the practice variation is about.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the rates, the pretrained weights, the rows,{' '}
        <code>predict</code>, <code>loss</code>, <code>train</code>,{' '}
        <code>sweep_as_shipped</code>, <code>sweep</code>, and a demonstration. Here is its
        Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A second name for a list.</strong> <code>weights = start</code> makes no
          new list. Both names now mean the same list, and a change under one shows under
          the other.
        </li>
        <li>
          <strong>list() for a copy.</strong> <code>weights = list(start)</code> makes a new
          list with the same numbers. The two are equal, and they are not the same list.
        </li>
        <li>
          <strong>A function that changes the list it is handed.</strong>{' '}
          <code>train</code> writes to <code>weights[place]</code> and returns nothing, so
          the caller sees the change in its own list.
        </li>
        <li>
          <strong>max and min to hold a number in range.</strong>{' '}
          <code>max(-30.0, min(30.0, score))</code>.
        </li>
        <li>
          <strong>A pair of a loss and a rate, and min.</strong> Pairs compare by their
          first part, so <code>min(results)</code> is the trial with the lowest loss, and{' '}
          <code>[1]</code> is its rate.
        </li>
        <li>
          <strong>A dictionary filled in a loop.</strong> <code>fresh[rate] = value</code>,
          so that the loss of any rate can be looked up.
        </li>
        <li>
          <strong>enumerate.</strong> The place and the rate together, to read two lists of
          results side by side.
        </li>
        <li>
          <strong>reversed.</strong> <code>list(reversed(RATES))</code> is a new list in the
          opposite order.
        </li>
        <li>
          <strong>assert inside a function.</strong> <code>sweep</code> keeps a copy of the
          start and compares at the end, so a trial that changes the start stops the sweep.
        </li>
        <li>
          <strong>assert with a message.</strong> Seven facts about the result are checked
          before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace the two sweeps</strong>, by the weights with which a trial begins.</p>
      <table>
        <thead><tr><th>trial</th><th>as shipped, it begins at</th><th>with the rule, it begins at</th></tr></thead>
        <tbody>
          <tr><td>3.0</td><td>[0.1, -0.2, 0.3]</td><td>[0.1, -0.2, 0.3]</td></tr>
          <tr><td>1.0</td><td>where 3.0 stopped: [2.35, 0.88, 4.39]</td><td>[0.1, -0.2, 0.3]</td></tr>
          <tr><td>0.03</td><td>where 0.1 stopped: [2.78, 1.79, 4.33]</td><td>[0.1, -0.2, 0.3]</td></tr>
          <tr><td>after the sweep</td><td>the start is [2.79, 1.79, 4.34]</td><td>the start is [0.1, -0.2, 0.3]</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> A copy for every trial, because a comparison
        is only fair when one thing differs. A check on the start inside the sweep, because
        this mistake makes no error by itself, and the next one will be found the same
        way. <code>train</code> changes its list in place and stays that way, because that
        is how real training code behaves: the fix belongs in the sweep, which owns the
        trials. And what shipped stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Whatever is handed to code that
        changes things in place is copied first, by whoever needs it again. The limits:{' '}
        <code>list()</code> copies one level, and nested weights need a copy of every
        level. A copy for every trial costs memory for every trial at once only if trials
        run at the same time; one after another, it costs nothing. Equal starting weights
        are not all that trials share: the order of the batches and every other source of
        chance must be the same too. And a short sweep answers for a short run.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <FreshTrialsViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. Both charts show validation loss, step by step. On the left
          is the sweep as it shipped: one line through five trials in a row. The first
          trial jumps up and down, and each later one begins where the one before it
          stopped, so the line barely moves and its lowest point is its last. On the right
          is the rule: five lines fan out from the same start, one for every rate. A dot is
          the loss that a sweep reports for a rate, and a ring marks its pick. Notes above
          the charts give the picks when the rates are tried in the opposite order. Under
          the charts, boxes show the lists of the practice variation: a copy made with
          list leads to the same inner lists, and the answer has its own. Lines at the
          bottom give both results and the practice variation. Step through with the
          buttons. The figure rests for two minutes before it plays again, and the motion
          setting in the site header can slow or stop it. Every result comes from the same
          functions in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'One list of weights for all trials (what shipped)',
      preferWhen: 'Never for a comparison. It is training in stages, and that is a different thing.',
      cost: 'On 200 seeded tasks the truly best rate was picked in 66, and the same rates in the opposite order gave the same pick in 23.',
    },
    {
      name: 'A fresh copy of the starting weights for every trial (this lesson)',
      preferWhen: 'Trials are compared: learning rates, batch sizes, seeds, or anything else that is swept.',
      cost: 'One copy of the weights for a trial, and the discipline to copy every level of them. It makes trials comparable, and not long: the best rate after 20 steps was the best after 100 in 86 of 200 tasks.',
    },
    {
      name: 'A new process for every trial, which loads the weights from the file',
      preferWhen: 'Trials can run side by side on several machines, or the training code keeps state that a copy of the weights does not reset.',
      cost: 'The time to start a process and load the weights for every trial, and the results must be gathered from files.',
    },
  ],
};

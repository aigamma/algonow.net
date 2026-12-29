import CodeBlock from '../../src/components/CodeBlock.jsx';
import HalvingViz from './visuals/HalvingViz.jsx';
import solutionSource from './python/src/rung_halving/solution.py?raw';
import starterSource from './python/src/rung_halving/starter.py?raw';
import answerSource from './python/src/rung_halving/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import lossesFixture from './python/fixtures/losses.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit searches the learning rate of a fine-tune over eight
        settings. A run to the end takes 8 epochs, and eight of them take
        64, so the search that shipped ran every setting for 1 epoch and
        let the one with the lowest loss run on alone: 15 epochs. The
        setting that leads after 1 epoch is the one with the fastest
        start, which is a large learning rate. Here it ended third: two
        settings that started more slowly passed it later. In the
        measurement below, the leader after 1 epoch was the setting with
        the lowest loss at the end in 31 of 1,000 searches.
      </p>
      <p>
        <strong>The action to practice:</strong> halve the field at each
        rung of a search. The rule fits in three sentences:
      </p>
      <ul>
        <li>A rung is an epoch at which every trial that is still running is ranked by its loss.</li>
        <li>At each rung the better half of the field goes on, and the rest stops.</li>
        <li>The rungs come after 1, 2, 4 and 8 epochs, so no rung costs more than the first.</li>
      </ul>
      <p>
        <strong>Input.</strong> Eight trials, each with the loss that it
        reports after each of 8 epochs. The table stands in for the
        training: a search reads only the losses that it pays for. All of
        it is inline.
      </p>
      <table>
        <thead><tr><th>trial</th><th>learning rate</th><th>loss after 1 epoch</th><th>loss after 8</th></tr></thead>
        <tbody>
          <tr><td>1 to 4</td><td>0.00001 to 0.0001</td><td>0.911 to 0.610, the four highest</td><td>0.654 to 0.393</td></tr>
          <tr><td>5 and 6</td><td>0.0002 and 0.0005</td><td>0.542 and 0.456</td><td>0.351 and 0.345, the two lowest</td></tr>
          <tr><td>7</td><td>0.001</td><td>0.448, the lowest</td><td>0.379, the third lowest</td></tr>
          <tr><td>8</td><td>0.002</td><td>0.472</td><td>0.446</td></tr>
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
        Change one behavior. A learning rate that is too high can make a
        loss that is not a number, which Python writes <code>nan</code>.
        Every comparison with <code>nan</code> is false, so a list with a{' '}
        <code>nan</code> in it has no sorted order. In the practice file
        trial 8 leads after 1 epoch and reports <code>nan</code> from then
        on. As shipped it keeps its place at the head of the field at
        every rung, and wins the search. Change <code>sort_value</code> so
        that a loss that is not a number is ranked behind every number.{' '}
        <code>math.isnan</code> tells whether a number is <code>nan</code>,
        and <code>math.inf</code> is greater than every number. The file
        below has three checks at the bottom; as shipped it prints{' '}
        <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> the winner is trial 6, with a loss of 0.345, for 20 epochs
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          <code>math.isnan(loss)</code> is the test to use: a loss that is
          not a number is not equal to anything, itself included, so{' '}
          <code>loss == NAN</code> is false for every loss. Ranked by{' '}
          <code>math.inf</code>, such a loss comes behind every number,
          also behind a very large one, which a stand-in like a million
          would not. Here trial 8 is last of four after 2 epochs and stops
          there, and trial 6 wins as in the worked example. On 1,000
          seeded searches in which trial 8 was made to lead after 1 epoch
          and to report no number after it, the answer ranked it last at
          the second rung every time, and it won none. What{' '}
          <code>sort</code> makes of a list with a <code>nan</code> in it
          depends on where the <code>nan</code> stood, so as shipped the
          result is an accident of the order of the table. Everything
          outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/rung_halving/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own table of eight trials. Runs alone.' },
    { path: 'python/src/rung_halving/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until sort_value ranks a loss that is not a number behind every number.' },
    { path: 'python/src/rung_halving/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function by hand and on tables made for one purpose each, holds the search of the rule against a second way to work it out, and checks the practice variation with ten wrong versions of it and five right ones written another way. The same functions on seeded searches over made-up learning curves are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/losses.json', role: 'fixture', language: 'json', source: lossesFixture,
      description: 'The table of the worked example and that of the practice variation, in which a loss that is not a number is written null; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        as shipped the winner is trial 7 for 15 epochs, and with the rule
        trial 6 for 20; that the epochs each search pays for are the
        epochs its trials ran, added up trial by trial; that on this
        table the winner of the rule ends lower than the one that
        shipped; that trial 5, the second best at the end, stopped after
        2 epochs; and that the input is as it was. Run your copy and
        compare its output with the expected output above; they must
        match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a search that looks careful.
        Every setting was tried, the winner was chosen by a measured
        loss, and the run of the winner went well. Only the loss was read
        after 1 epoch, when a large learning rate is ahead of the rate
        that ends lowest. Nothing in the search says so, since the trials
        that would have passed the winner were never run.
      </p>
      <p>
        <strong>What shipped, on the same input.</strong> The leader
        after 1 epoch is trial 7, by 0.008. It runs on alone for 15 epochs
        in all and ends at 0.379, third of the eight. The rule ranks 8
        trials after 1 epoch, 4 after 2, 2 after 4 and 1 at the end, pays
        8 + 4 + 4 + 4 = 20 epochs, and its winner, trial 6, ends at 0.345,
        the lowest loss of the eight. Running every trial to the end
        finds the same trial for 64 epochs.
      </p>
      <p>
        <strong>How it was checked.</strong> On 1,000 seeded searches of
        the same eight learning rates, each on learning curves of its
        own. The curves are made up: gradient descent on a bowl with
        steep and shallow directions, with a part of the loss that grows
        with the learning rate, read with a little noise. In it the
        leader after 1 epoch has a higher rate than the setting that ends
        lowest in 981 of the searches. The pick of the search that
        shipped ended 0.042 above the lowest loss on average, where that
        loss is 0.33, and was the best setting in 31 searches. The pick
        of the rule ended 0.009 above it and was the best in 342. A
        second way to work the rule out, which counts for every trial how
        many are ahead of it, agreed on every search.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the table, <code>ranked</code>,{' '}
        <code>first_epoch</code>, <code>halving</code>, <code>stops</code>,{' '}
        <code>told</code>, and a demonstration. Here is its Python,
        construct by construct.
      </p>
      <ol>
        <li>
          <strong><code>losses[trial][epoch - 1]</code></strong> reads a
          dictionary and then a list. A list counts from 0, so the loss
          after epoch 1 is entry 0.
        </li>
        <li>
          <strong><code>pairs.append((loss, trial))</code></strong> and{' '}
          <code>pairs.sort()</code>: a list of pairs is sorted by the
          first part of each pair, and by the second when two first parts
          are the same. So two trials with the same loss come out in the
          order of their numbers, and no key function is needed.
        </li>
        <li>
          <strong><code>for loss, trial in pairs</code></strong> takes
          each pair apart in the line of the loop.
        </li>
        <li>
          <strong><code>order[:1]</code></strong> is a slice: a list with
          the first entry in it. <code>order[0]</code> is that entry
          itself.
        </li>
        <li>
          <strong><code>if not 1 &lt;= first &lt;= last</code></strong>{' '}
          asks two things in one line, and <code>raise ValueError(...)</code>{' '}
          stops with a message.
        </li>
        <li>
          <strong><code>while True</code></strong> is a loop without an
          end of its own. Here it ends from inside, at the{' '}
          <code>return</code> of the last rung.
        </li>
        <li>
          <strong><code>field[:max(1, len(field) // 2)]</code></strong>{' '}
          keeps the better half. <code>//</code> divides and rounds down,
          and <code>max</code> keeps 1 trial at least.
        </li>
        <li>
          <strong><code>epoch = min(2 * epoch, last)</code></strong>{' '}
          doubles the epoch and stops it at the last one.
        </li>
        <li>
          <strong><code>return field[0], spent, rungs</code></strong>{' '}
          gives three values back, and{' '}
          <code>winner, cost, rungs = halving(LOSSES)</code> takes them
          apart.
        </li>
        <li>
          <strong><code>reached[trial] = epoch</code></strong> in a loop
          inside a loop writes the same name again at every rung, so the
          last rung of a trial is what stays.
        </li>
        <li>
          <strong><code>def halving(losses, first=1, last=EPOCHS)</code></strong>{' '}
          gives two arguments a value for when none is handed over.{' '}
          <code>halving(LOSSES, first=2)</code> sets one of them by name.
        </li>
        <li>
          <strong><code>{'{loss:>7.3f}'}</code></strong> inside an
          f-string writes a number with three places, padded to a width
          of 7.
        </li>
      </ol>
      <p><strong>Trace the rule rung by rung.</strong> The field is ranked, the better half goes on, and the epochs double.</p>
      <table>
        <thead><tr><th>rung after</th><th>the field, lowest loss first</th><th>goes on</th><th>epochs paid</th></tr></thead>
        <tbody>
          <tr><td>1 epoch</td><td>7, 6, 8, 5, 4, 3, 2, 1</td><td>7, 6, 8, 5</td><td>8 trials for 1 epoch: 8</td></tr>
          <tr><td>2 epochs</td><td>7, 6, 8, 5</td><td>7, 6</td><td>4 trials for 1 more: 4</td></tr>
          <tr><td>4 epochs</td><td>6, 7</td><td>6</td><td>2 trials for 2 more: 4</td></tr>
          <tr><td>8 epochs</td><td>6</td><td>the winner</td><td>1 trial for 4 more: 4</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> One look after 1 epoch
        decides everything at the moment when the curves say least. The
        rule looks again after 2 and after 4 epochs, each time at fewer
        trials, so the later looks cost little: a rung trains only its
        field, and only the epochs since the rung before. That needs a
        trial that can stop and go on from where it was, which is a
        complete checkpoint. The field halves while the epochs double,
        so no rung costs more than the first. And at a rung every trial
        has run the same number of epochs, so a long run is never ranked
        against a short one. The first rung is refused when it
        is not between 1 and the last epoch, since an epoch of 0 would
        read entry minus 1 of a list, which in Python is the last entry:
        the search would rank by the end, which it has not paid for.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Spend little on
        many, and more on the few that are ahead. The rule still stops a
        trial by an early loss, only less early. In the measurement it
        stopped the setting that ends lowest after 1 epoch in 100 of
        1,000 searches, after 2 epochs in 501 and after 4 in 57. With the
        first rung after 2 epochs, <code>halving(LOSSES, first=2)</code>,
        it paid 32 epochs, picked the best setting in 749 searches and
        ended 0.0015 above the lowest loss. Every trial to the end, for
        64 epochs, gave 769 and 0.0014: the noise of the evaluation costs
        that much by itself. The median stopping rule, in which trials
        run one after another and each stops when it is behind the median
        of those that finished, paid 37 epochs on average and ended 0.005
        above. Optuna's <code>SuccessiveHalvingPruner</code> places its
        rungs the same way: its <code>reduction_factor</code> is the 2 of
        this lesson and its <code>min_resource</code> the first rung. It
        decides trial by trial as they report, and does not wait for a
        whole field. The limits: the
        curves are made up, and in them a slow start often ends well,
        which is hard on this rule. A search over something that does not
        change the speed of learning would cross less. And a loss that
        is not a number breaks the ranking, which the practice variation
        mends.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <HalvingViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. Each trial has a line: its number and
          its loss after 1 epoch. In red, as shipped, the leader after 1
          epoch runs on alone, with a red box, and the others stop. Then
          every trial is run to the end: the losses after 2, 4 and 8
          epochs come in dim, and the leader ends third. Then the rule,
          in green: at each rung the better half goes on, the losses that
          a rung ranks by turn bright, and the winner gets a green box. A
          line gives what the rule pays, and one what a run of every
          trial to the end gives. Amber shows the practice variation, a
          trial whose loss is not a number. Three lines give the results.
          In motion, each line of a trial drops into its place as it fades
          in, and so does what each search tells of it; the losses after
          the later rungs drop in column by column, and the lines of text
          rise in. Rings close on the leader after 1 epoch; on where it
          ends and where the lowest trial ends; on the losses that each
          rung ranks by, as it comes; on what each rung pays; on the
          results side by side; and on what the practice changes.
          Step through with the buttons. The figure rests for two minutes
          before it plays again, and the motion setting in the site
          header can slow or stop it. Every result comes from the same
          functions in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The leader after 1 epoch (what shipped)',
      preferWhen: 'The settings differ in something that does not change how fast a model learns, so that the order after 1 epoch is the order at the end.',
      cost: 'On 1,000 seeded searches over the learning rate its pick was the setting with the lowest loss at the end in 31, and ended 0.042 above that loss on average, for 15 epochs.',
    },
    {
      name: 'Halving the field at each rung (this lesson)',
      preferWhen: 'There are many settings and a trial can stop and go on: its pick ended 0.009 above the lowest loss for 20 epochs, and with the first rung after 2 epochs 0.0015 above for 32, where every trial to the end cost 64.',
      cost: 'It still stops by an early loss: with the first rung after 1 epoch the setting that ends lowest was stopped in 658 of 1,000 searches, mostly at the second rung.',
    },
    {
      name: 'Three settings a power of ten apart, each to the end',
      preferWhen: 'The range is known and a setting cannot be stopped and started again: for 24 epochs its pick ended 0.008 above the lowest loss, as close as the rule with its first rung after 1 epoch.',
      cost: 'It never looks between its three settings, and with rates drawn at random three trials in full ended 0.020 above the lowest loss, where the rule ended 0.012 above.',
    },
  ],
};

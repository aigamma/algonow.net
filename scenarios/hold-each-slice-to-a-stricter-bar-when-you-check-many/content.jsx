import CodeBlock from '../../src/components/CodeBlock.jsx';
import StricterBarViz from './visuals/StricterBarViz.jsx';
import solutionSource from './python/src/stricter_bar/solution.py?raw';
import starterSource from './python/src/stricter_bar/starter.py?raw';
import answerSource from './python/src/stricter_bar/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit's release gate compares a new model with the old one on a
        test set that is cut into eight slices, one for each kind of
        support ticket. For every slice it asks how likely so many lost
        questions would be if nothing had changed, and it flags the slice
        when that chance is at most 5%. The team meant a flag by chance in
        one release of twenty. But eight checks are eight chances to be
        wrong. In the measurement below, 2,507 of 10,000 releases that
        changed nothing had a flagged slice. A gate that is wrong one time
        in four is soon ignored.
      </p>
      <p>
        <strong>The action to practice:</strong> hold each slice to a
        stricter bar when you check many slices. The rule fits in three
        sentences:
      </p>
      <ul>
        <li>The 5% is for all the checks of a release together.</li>
        <li>So each slice is held to 5% divided by the number of slices.</li>
        <li>A slice is flagged when the chance of so many losses is at most that bar.</li>
      </ul>
      <p>
        <strong>Input.</strong> Eight slices. For each, the questions on
        which the two models differ: how many only the old model got
        right (lost), and how many only the new one did (won). All of it
        is inline.
      </p>
      <table>
        <thead><tr><th>slice</th><th>lost</th><th>won</th><th>slice</th><th>lost</th><th>won</th></tr></thead>
        <tbody>
          <tr><td>billing</td><td>15</td><td>2</td><td>invoices</td><td>7</td><td>7</td></tr>
          <tr><td>returns</td><td>5</td><td>6</td><td>account</td><td>9</td><td>2</td></tr>
          <tr><td>login</td><td>12</td><td>2</td><td>refunds</td><td>4</td><td>8</td></tr>
          <tr><td>shipping</td><td>9</td><td>3</td><td>other</td><td>6</td><td>5</td></tr>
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
        Change one behavior. Once the slice with the smallest chance is
        flagged, it is settled, and seven slices are still open. So the
        next one can be held to 0.05 / 7, the one after it to 0.05 / 6,
        and so on. The first slice that is over its bar is not flagged,
        and neither is any slice after it. Change <code>in_turn</code> so
        that it flags the slices this way, from the smallest chance on.
        The file below has five checks at the bottom; as shipped it
        prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> flagged in turn: billing, login
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The loop takes the names from the smallest chance on.{' '}
          <code>len(values) - len(names)</code> is the number of slices
          that are still open, so every name that is flagged makes the
          next bar a little looser. <code>break</code> leaves the loop at
          the first slice that is over its bar, and nothing after it is
          flagged. The first bar is the bar of the worked example, so this
          never flags fewer slices than one bar for all, and login, which
          missed 0.00625 by a little, is under 0.05 / 7. In the
          measurement, with three slices that drop there are 30,000 real
          drops in 10,000 releases: one bar found 12,988 of them, and the
          slices in turn 13,570. A slice without a drop was flagged in 204
          and in 258 releases, both under the 500 that 5% allows, and of
          the releases that change nothing the same 289 had a flag.
          statsmodels documents this way under the name holm, as a
          step-down method. Everything outside the marked region is the
          practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/stricter_bar/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own eight slices. Runs alone.' },
    { path: 'python/src/stricter_bar/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until in_turn holds each slice to 0.05 divided by the number of slices still open.' },
    { path: 'python/src/stricter_bar/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function by hand, holds the chance of a slice against a count of every way its questions could have fallen and the flags against a second calculation in whole numbers, and checks the practice variation with five wrong versions of it and three right ones written another way. The same functions on seeded releases, with and without a real drop, are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/slices.json', role: 'fixture', language: 'json',
      description: 'The eight slices as the file defines them, with the 0.05 of the gate; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        billing, login and account are under 0.05 by themselves, and that
        only billing is under 0.05 divided by eight; that three losses in
        three changed questions have a chance of one in eight, and at
        least one loss in two of three in four; that no loss at all is
        never a surprise; that at least nine losses and at most three are
        all the ways there are, so the two chances add up to one; that a
        chance that is the bar is flagged; that no slice gives no flag;
        and that the input is as it was. Run your copy and compare its
        output with the expected output above; they must match line for
        line.
      </p>
      <p>
        <strong>The failure case</strong> is a gate in which every single
        check is right. Each slice is held to 5%, as the team asked. What
        nobody counted is the number of checks. Nothing stops and nothing
        is logged. A slice is flagged, somebody looks, finds nothing, and
        after a few of those the gate is waved through, also on the day a
        slice has really dropped.
      </p>
      <p>
        <strong>What shipped, on the same input.</strong> Held to 0.05
        each, 3 of the 8 slices are flagged: billing with a chance of
        0.0012, login with 0.0065 and account with 0.0327. Shipping, with
        0.0730, is not. Held to 0.05 / 8 = 0.00625 each, billing alone is
        flagged. Login misses that bar by 0.0002.
      </p>
      <p>
        <strong>How it was checked.</strong> In seeded releases of eight
        slices with 300 questions each, 10,000 releases a case. When
        nothing has changed the new model loses a question with a chance
        of 6 in 100 and wins one with the same chance; in a slice with a
        real drop it loses 12 in 100. The model and the questions are made
        up. Of the releases that change nothing, 2,507 had a flagged slice
        when each slice was held to 0.05, and 289 with the rule. With one
        slice that really drops, the check by itself found it in 7,634
        releases and also flagged a slice without a drop in 2,358. The
        rule found the drop in 4,359 and flagged a slice without one in
        266. A second calculation in whole numbers gives the same counts.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the bar and the eight slices,{' '}
        <code>chance</code>, <code>chances</code>, <code>flagged</code>,{' '}
        <code>each_alone</code>, <code>all_together</code>, and a
        demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong><code>math.comb(changed, losses)</code></strong> counts
          the ways to choose which of the changed questions are the lost
          ones. The loop adds these up for every number of losses from
          the one that was seen on.
        </li>
        <li>
          <strong><code>range(lost, changed + 1)</code></strong> has two
          ends and stops before the second, so the <code>+ 1</code> is
          what lets the last number in.
        </li>
        <li>
          <strong><code>ways / 2 ** changed</code></strong>.{' '}
          <code>**</code> is a power, and a slash between two whole
          numbers gives a number with a fraction.
        </li>
        <li>
          <strong><code>raise ValueError(...)</code></strong> after{' '}
          <code>if lost &lt; 0 or won &lt; 0</code> refuses a count that
          cannot be, with a message, before anything is worked out.
        </li>
        <li>
          <strong><code>for name, (lost, won) in slices.items()</code></strong>{' '}
          takes a pair inside a pair apart in the line of the loop: the
          name, and the two counts under it.
        </li>
        <li>
          <strong><code>values[name] = chance(lost, won)</code></strong>{' '}
          fills a dictionary in a loop, one name at a time.
        </li>
        <li>
          <strong><code>sorted(values, key=values.get)</code></strong>{' '}
          hands the <code>get</code> of the dictionary over as a value.
          The names come back in the order of their chances, and Python
          documents that names with equal chances keep their order.
        </li>
        <li>
          <strong><code>alpha=ALPHA</code></strong> in the line of a
          function is a default: the caller may leave it out.
        </li>
        <li>
          <strong><code>if not values</code></strong>. An empty
          dictionary counts as false, and this line keeps the division
          below it from dividing by zero.
        </li>
        <li>
          <strong><code>"flagged" if name in before else "-"</code></strong>{' '}
          chooses between two values in one line.{' '}
          <code>{'{lost:>4}'}</code> pads a number at its left, and{' '}
          <code>{'{values[name]:<8.4f}'}</code> prints four places.
        </li>
      </ol>
      <p><strong>Trace three slices.</strong> The ways are counted, added up, and divided by all the ways there are.</p>
      <table>
        <thead><tr><th>slice</th><th>lost, won</th><th>ways with at least so many losses</th><th>all ways</th><th>chance</th><th>at 0.05</th><th>at 0.00625</th></tr></thead>
        <tbody>
          <tr><td>billing</td><td>15, 2</td><td>136 + 17 + 1 = 154</td><td>131,072</td><td>0.0012</td><td>flagged</td><td>flagged</td></tr>
          <tr><td>login</td><td>12, 2</td><td>91 + 14 + 1 = 106</td><td>16,384</td><td>0.0065</td><td>flagged</td><td>no</td></tr>
          <tr><td>shipping</td><td>9, 3</td><td>220 + 66 + 12 + 1 = 299</td><td>4,096</td><td>0.0730</td><td>no</td><td>no</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> Eight bars of 0.00625 add up
        to 0.05. So whatever the slices have to do with each other, a
        release that changes nothing gets a flag in 5 of 100 cases at
        most. Eight checks that are each wrong 5 times in 100, and have
        nothing to do with each other, give a flag in 34 of 100; in the
        measurement it was 25, since a count of questions cannot land on
        0.05 exactly. Only the questions on
        which the two models differ are counted, since a question that
        both get right says nothing about which is better. The chance is
        counted in whole numbers and not taken from a curve, so it also
        holds for a slice in which a dozen questions changed. And the rule
        has a price that has to be said out loud: it finds a real drop
        less often. With 300 questions a slice it found the drop in 4,359
        of 10,000 releases, where the check by itself found it in 7,634.
        With 600 questions a slice the rule found it in 8,190. The rule
        does not see more. It makes a flag worth a look.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When many checks
        share one allowance for false alarms, each check gets a share of
        it. statsmodels documents three such ways as methods of its
        function multipletests: bonferroni, a one-step correction, which
        is this lesson; holm, a step-down method, which is the practice
        variation; and fdr_bh, by Benjamini and Hochberg. The limits: the
        number of slices has to be fixed before anybody looks, since
        every other way of cutting the test set that was tried is a check
        too. The rule says how unlikely a slice is, not how large its
        drop is. A flag that has to come again on a second half of the
        questions found the drop in 2,249 releases, fewer than the rule
        with the same questions. One check of the whole test set names no
        slice, and when the other seven slices gained a little it was
        under 0.05 in 10 of 10,000 releases, where the rule found the
        drop in 4,405. And the releases of the measurement are made up.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <StricterBarViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. Each slice has a line, from the smallest
          chance on: its name, its lost and won questions, the chance of
          so many losses, and a bar that is longer the smaller that
          chance is. At every mark of the scale the chance is ten times
          smaller. In red, as shipped, a line stands where a chance of
          0.05 reaches, and the three bars that reach it are flagged.
          Then the rule, in green: a second line stands farther out, where
          0.05 / 8 reaches, and only the bar of billing gets there. Amber
          shows the practice variation, with a tick on each line for the
          bar that the slice is held to in turn. Three lines give the
          results. In motion, the lines of the slices rise in one after
          another, the bars grow, the red line grows down and a red ring
          closes where each flagged bar crosses it, the green line slides
          out from the red one and a green ring closes on the bar of
          billing, the amber ticks drop into their places and a ring
          closes on the tick of account, and each text rises in as it
          comes. Step through with the buttons. The figure rests for two
          minutes before it plays again, and the motion setting in the
          site header can slow or stop it. Every result comes from the
          same functions in the browser and is compared with the Python
          run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Every slice held to 5% by itself (what shipped)',
      preferWhen: 'A flag only starts a look by a person, and a missed drop costs far more than a wasted look: it found a real drop in 7,634 of 10,000 releases.',
      cost: 'Of the releases that change nothing, 2,507 of 10,000 had a flagged slice, and with a real drop in one slice another slice was flagged as well in 2,358.',
    },
    {
      name: 'Every slice held to 5% divided by the number of slices (this lesson)',
      preferWhen: 'A flag blocks a release or wakes somebody up: of the releases that change nothing 289 of 10,000 had a flag, and taken in turn the slices give up nothing of that.',
      cost: 'With 300 questions a slice it found a real drop in 4,359 of 10,000 releases where the check by itself found 7,634; it took 600 questions a slice to find 8,190.',
    },
    {
      name: 'A rule for the share of the flags that are false (fdr_bh)',
      preferWhen: 'Several slices are expected to drop, and one false flag among true ones is acceptable: with three real drops it found 16,330 of 30,000, where the slices in turn found 13,570.',
      cost: 'It flagged a slice without a drop in 556 of 10,000 releases where the slices in turn did in 258: it bounds the share of the flags that are false, and not the chance that a release has a false flag.',
    },
  ],
};

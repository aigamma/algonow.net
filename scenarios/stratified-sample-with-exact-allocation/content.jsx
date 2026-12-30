import CodeBlock from '../../src/components/CodeBlock.jsx';
import SampleViz from './visuals/SampleViz.jsx';
import solutionSource from './python/src/stratified_sample/solution.py?raw';
import starterSource from './python/src/stratified_sample/starter.py?raw';
import answerSource from './python/src/stratified_sample/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every number on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit drew six of twenty support tickets at random for a regression set. The draw held five billing
        tickets, one account ticket, and no outage ticket at all, so the evaluation could say nothing about the
        class that pages people. Nothing was wrong with the random number generator: with three outage tickets in
        twenty, almost a third of all possible draws of six contain none.
      </p>
      <p>
        <strong>The action to practice:</strong> draw a stratified sample whose class counts add up exactly. The
        rule fits in three sentences:
      </p>
      <ul>
        <li>Group the records by class, and give each class its share of the sample in proportion to its size.</li>
        <li>A share is rarely a whole number, so take the whole part of each, and hand the units left over to the classes with the largest remainders.</li>
        <li>Then draw that many at random inside each class, with a seeded generator, so the same sample can be drawn again.</li>
      </ul>
      <p>
        <strong>Input.</strong> Twenty tickets, inline as pairs of an id and a label, and a sample size of 6.
      </p>
      <table>
        <thead><tr><th>class</th><th>tickets</th><th>ids</th></tr></thead>
        <tbody>
          <tr><td>billing</td><td>11</td><td>t01 t03 t04 t06 t08 t09 t11 t14 t16 t17 t20</td></tr>
          <tr><td>account</td><td>5</td><td>t02 t07 t12 t15 t19</td></tr>
          <tr><td>outage</td><td>3</td><td>t05 t13 t18</td></tr>
          <tr><td>security</td><td>1</td><td>t10</td></tr>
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
        Change one behavior. The proportional shares give the security class nothing: one ticket in twenty is a
        share of 0.30, and its remainder loses. A regression set with no example of a class cannot catch a
        regression in that class. Write <code>allocate_at_least_one</code>: every class gets one first, and the
        rest of the sample is shared by the same rule among what each class has left. The file below is the worked
        solution with a version of that function that still uses the old rule, and a check at the bottom; as
        shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Take one from every class, so each class has <code>size - 1</code> left and the
        sample has <code>total - len(sizes)</code> left to share. Build a dictionary of what is left, call{' '}
        <code>allocate</code> on it, and add one to each count. When nothing is left to share, every class simply
        gets one.
      </p>
      <p>
        <strong>Expected result.</strong> For a sample of 6 the counts are account 2, billing 2, outage 1, security
        1, and the sample drawn with seed 5 is t05 t09 t10 t12 t16 t19.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The answer reuses <code>allocate</code> on a smaller problem: after one ticket is set aside from every
          class, two tickets are shared among sixteen. Sharing by what each class has left, not by its full size,
          is what keeps the counts possible. The obvious shortcut, one each plus a proportional share of the full
          sizes, asks a class of one ticket for two when the sizes are 1 and 3 and the sample is 4; the practice
          file&apos;s check tries exactly that case. The guarantee costs the large class something: billing drops
          from 3 to 2, so the mix is no longer proportional. A sample smaller than the number of classes cannot
          hold one of each, and the answer raises a <code>ValueError</code> for it. Everything outside the marked
          region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/stratified_sample/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: twenty labeled tickets, group_by_label, allocate, stratified_sample, the plain draw that shipped, a helper that counts the labels in a sample, and a demonstration that prints each class\'s share, whole part, remainder, and count, the stratified sample and the plain draw with their mixes, how often a plain draw misses the outage class, the rejected call, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/stratified_sample/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution with an allocate_at_least_one that still uses the proportional rule, and a check for it. Prints NOT OK until every class gets at least one.' },
    { path: 'python/src/stratified_sample/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the allocation of the lesson for every sample size against the same rule over exact fractions, the tie rule, the two draws, the rejected inputs, and the practice variation, and pins the animation fixtures to the solution. The exhaustive and seeded property checks and the comparison with a plain draw are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/tickets.json', role: 'fixture', language: 'json',
      description: 'The twenty tickets, the sample size, the seed, and the three draws recorded from the Python run; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of tickets that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of tickets; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the shares add up to exactly 6 and
        six tickets are drawn; the stratified sample holds one outage ticket and the plain draw holds none; and
        drawing again with the same seed gives the same sample. Run your copy and compare its output with the
        expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case.</strong> A sample larger than the population, a negative sample size, and an
        empty population each raise a <code>ValueError</code> that names both numbers. The demonstration asks for
        21 of 20 and prints the rejected call.
      </p>
      <p>
        <strong>What shipped, on the same tickets.</strong> The plain draw with seed 5 holds five billing tickets,
        one account ticket, and neither of the two small classes. That is not bad luck worth blaming on the seed:
        of the 38,760 ways to choose six tickets from twenty, 12,376 contain no outage ticket, which is 31.9
        percent, and the single security ticket is missing from 70 percent. The stratified sample holds exactly
        one outage ticket for every seed from 0 to 999, and each class&apos;s count is within one of its exact
        share.
      </p>
      <p>
        <strong>How it was checked.</strong> The allocation is compared with the same rule written over exact
        fractions for every sample size on these tickets, and for every combination of up to three classes of up
        to six tickets: more than three thousand cases. In all of them the counts add up to the sample size and no
        class is asked for more than it has. The sample is checked on three hundred seeded random sets of tickets:
        the right number from each class, no ticket twice, and the same result for the same seed.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the tickets and two constants, a function that groups, one that shares the
        sample out, one that draws, the plain draw that shipped, a helper that counts labels, and a demonstration.
        Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list of pairs.</strong> Each ticket is a tuple of an id and a label.{' '}
          <code>for ticket_id, label in tickets</code> unpacks each pair into two names.
        </li>
        <li>
          <strong>Grouping with setdefault.</strong> <code>groups.setdefault(label, [])</code> returns the list
          stored under the label, and stores an empty one first if there is none yet;{' '}
          <code>.append(ticket_id)</code> then adds to it. The result maps each label to its ids.
        </li>
        <li>
          <strong>divmod.</strong> <code>divmod(size * total, population)</code> returns two whole numbers at once:
          how many times the population fits, and what is left over. For account that is{' '}
          <code>divmod(30, 20)</code>, which is 1 and 10. Working in whole numbers avoids a share such as 3.3 being
          stored a hair off.
        </li>
        <li>
          <strong>Two results into two dictionaries.</strong>{' '}
          <code>counts[label], remainders[label] = divmod(...)</code> assigns the pair to two dictionary entries in
          one statement.
        </li>
        <li>
          <strong>A sort key that is a tuple.</strong>{' '}
          <code>sorted(sizes, key=lambda label: (-remainders[label], label))</code> orders the labels by remainder,
          largest first because of the minus sign, and by name when two remainders are equal. That second part
          makes the result the same on every run.
        </li>
        <li>
          <strong>A slice of the order.</strong> <code>by_remainder[:left]</code> is the first <code>left</code>{' '}
          labels, and each gets one more. When nothing is left over the slice is empty and the loop does nothing.
        </li>
        <li>
          <strong>A generator of its own.</strong> <code>random.Random(seed)</code> creates a random number
          generator that belongs to this call. The same seed always produces the same sequence, and nothing else
          in the program can disturb it. <code>rng.sample(ids, count)</code> picks that many different items.
        </li>
        <li>
          <strong>Extending a list.</strong> <code>sample += ...</code> appends every item of the list on the
          right. The classes are visited in sorted order, so the draws happen in the same order every time.
        </li>
        <li>
          <strong>The demonstration.</strong> <code>dict(tickets)</code> turns the list of pairs into a lookup
          from id to label. <code>math.comb(17, 6)</code> counts the ways to choose 6 of 17, and{' '}
          <code>{'{chance:.1%}'}</code> prints a fraction as a percentage with one decimal.
        </li>
      </ol>
      <p><strong>Trace the allocation.</strong> One row per class; the sample size is 6 and the population 20:</p>
      <table>
        <thead><tr><th>class</th><th>size x 6</th><th>divmod by 20</th><th>whole</th><th>left over</th><th>extra unit</th><th>drawn</th></tr></thead>
        <tbody>
          <tr><td>account</td><td>30</td><td>1, 10</td><td>1</td><td>10</td><td>second</td><td>2</td></tr>
          <tr><td>billing</td><td>66</td><td>3, 6</td><td>3</td><td>6</td><td>no</td><td>3</td></tr>
          <tr><td>outage</td><td>18</td><td>0, 18</td><td>0</td><td>18</td><td>first</td><td>1</td></tr>
          <tr><td>security</td><td>6</td><td>0, 6</td><td>0</td><td>6</td><td>no</td><td>0</td></tr>
        </tbody>
      </table>
      <p>
        The whole parts add to 4, so 2 units are left. Sorted by remainder the order is outage, account, billing,
        security; billing comes before security because their remainders are equal and b sorts before s. The
        first two get a unit each, and the counts add to 6.
      </p>
      <p>
        <strong>Why these decisions.</strong> The shares are computed in whole numbers so that the counts add up
        exactly and never depend on how a decimal was rounded. Ties are broken by name so that two runs on the same
        data agree. The generator is created from the seed inside the function, not shared, so a sample can be
        drawn again months later and compared. The sample is returned sorted because the order of a draw carries
        no meaning and a sorted list is easy to compare.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Share a whole number out in proportion and make the parts add
        up: the same rule splits a labeling budget across annotators, requests across model replicas, or tokens
        across retrieved documents. Its limits here: the labels have to be known before sampling, which is not true
        of unlabeled traffic; a class with a share below one can get nothing unless you add a minimum, as the
        practice variation does; a sample that mirrors the population has few examples of a rare class, so a
        regression there is still measured on one ticket; and when the rare class is the point, a sample that
        deliberately takes more of it, with the weights recorded, is the better design.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <SampleViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own twenty tickets at a reading pace: a little under half a
          minute in all. On the left the tickets drop into four rows, one per class, so that each row reaches its
          length. First the plain draw that shipped outlines its tickets in amber, one after another: five in the
          billing row, one in the account row, none in the other two. Then the table on the right is written in,
          one class at a time: each class&apos;s share, its whole part, and what is left over. The two left-over
          units drop down to outage and then to account, which turn amber as they land, and the counts slide in.
          Then the stratified sample is drawn one class at a time, and the tickets it takes turn green one after
          another, the green growing out of the middle of each box. The lines underneath
          compare what the two draws hold, and the last step adds the practice variation. Step through with the
          buttons. The figure rests for two minutes before it plays again, and the motion setting in the site
          header can slow or stop it. The allocation comes from the same functions run in the browser; the draws
          themselves were recorded from the Python run, and the figure checks them against its own allocation.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'A plain random draw (what shipped)',
      preferWhen: 'The sample is large compared with the rarest class, or nothing is known about the records that could be used to group them.',
      cost: 'Small classes come and go with the seed. Here six of twenty missed the outage class in 31.9 percent of all possible draws, and the one that shipped was among them.',
    },
    {
      name: 'A proportional stratified sample (this lesson)',
      preferWhen: 'The labels are known, the sample should look like the population, and results have to be comparable from one draw to the next.',
      cost: 'It needs the labels first. A class with a share below one can still get nothing, and a class that gets one example is measured on one example.',
    },
    {
      name: 'An equal number from every class',
      preferWhen: 'The rare classes are the reason for the evaluation, and each needs enough examples to say something on its own.',
      cost: 'The sample no longer looks like the traffic, so an overall score needs each class weighted back to its real share, and common classes get fewer examples than they could have had.',
    },
  ],
};

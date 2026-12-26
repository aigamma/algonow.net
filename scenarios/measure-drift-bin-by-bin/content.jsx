import CodeBlock from '../../src/components/CodeBlock.jsx';
import BinDriftViz from './visuals/BinDriftViz.jsx';
import solutionSource from './python/src/bin_drift/solution.py?raw';
import starterSource from './python/src/bin_drift/starter.py?raw';
import answerSource from './python/src/bin_drift/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import lengthsFixture from './python/fixtures/lengths.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit watches the length of the prompts that reach its model, because the model was
        trained on prompts of a certain length. What shipped compares the mean length of a day of
        live prompts with the mean in the training data, and alerts when the two are more than
        10% apart. Then the traffic changed: many short questions and many long ones, where the
        training data has mostly prompts of a middle length. The mean stayed where it was, and
        the alert stayed silent.
      </p>
      <p>
        <strong>The action to practice:</strong> compare the two sets bin by bin. The rule fits
        in three sentences:
      </p>
      <ul>
        <li>Put both sets into the same bins, and take the share of each set in each bin.</li>
        <li>Each bin adds the difference of its two shares times the logarithm of their ratio. The sum is the population stability index: 0 for equal shares, and larger the further they are apart.</li>
        <li>An empty bin counts as a small floor, and never as nothing: a bin that has emptied is a large change.</li>
      </ul>
      <p>
        <strong>Input.</strong> The lengths of 2,000 training prompts and of the 200 live prompts
        of one day. Each set is a dictionary from a length in tokens, rounded to ten, to the
        number of prompts of that length. The file also holds the edges of five bins and the two
        limits. All of it is inline.
      </p>
      <table>
        <thead><tr><th>set</th><th>prompts</th><th>the lengths with the most prompts</th></tr></thead>
        <tbody>
          <tr><td>training</td><td>2,000</td><td>220 tokens (450 prompts), 170 and 260 tokens (350 each)</td></tr>
          <tr><td>live</td><td>200</td><td>30 tokens (45 prompts), 400 tokens (40), 70 tokens (25)</td></tr>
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
        Change one behavior. The same index works for a feature that has names in place of
        numbers, such as the language of a prompt: each name is a bin. But then the bins
        themselves can change. In the practice file <code>shares_by_name</code> gives the names
        and the two lists of shares. As the file is written, it takes the names from the training
        data only, so a language that the training data does not have is not counted at all.
        Change it so that a name from either set is a bin, with a share of 0 where a set does not
        have it, and so that the names stand in the order of the alphabet. The file below has
        the counts of two sets, <code>parts</code> and <code>psi</code> from the worked example,{' '}
        <code>shares_by_name</code> as shipped, and three checks at the bottom; as shipped it
        prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>set(expected) | set(actual)</code> holds the names of both,
        each one once, and <code>counts.get(name, 0)</code> is 0 for a name that is not there.
      </p>
      <p>
        <strong>Expected result.</strong> The language ja, which only the live data has, adds
        0.747, and the index is 0.771 where it was 0.025.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One line changes the names, and two lookups become <code>get</code> with a default.
          There are three mistakes to look for. Taking the names from the live data only turns
          the mistake around: a language that has vanished is then not counted. Leaving the names
          in the order of the counts makes two reports of the same data look different. And
          putting the floor into the shares gives lists that no longer add up to one; the floor
          belongs in <code>parts</code>, where the logarithm is taken. As shipped the index of
          this day is 0.025, far under the limit, although 15% of the prompts are in a language
          that the model was not trained on. Everything outside the marked region is the practice
          file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/bin_drift/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: the prompt lengths of the training data and of one live day as counts, mean and means_apart (what shipped: the two means), shares (the share of a set in each bin), parts and psi (the population stability index), names and verdict for the output, and a demonstration. Runs alone.' },
    { path: 'python/src/bin_drift/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the languages of two sets of prompts, parts and psi, shares_by_name as shipped, and three checks. Prints NOT OK until a name from either set is a bin.' },
    { path: 'python/src/bin_drift/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the shares against ones made by counting the edges that a length has reached, and the index against the sum of two relative entropies, what shipped, the floor for an empty bin, the changes that the index sees and the mean does not, and the other way round, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/lengths.json', role: 'fixture', language: 'json', source: lengthsFixture,
      description: 'The counts of the two sets, the edges, the limits, and the floor exactly as solution.py defines them, and the counts of the practice file; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the two means are
        less than a tenth of the limit apart, so what shipped sees nothing; the shares of the
        training data
        are 10, 30, 40, 15, and 5 percent, and those of the live day 35, 15, 10, 10, and 30; the
        index is 0 for equal shares, and the same both ways round; and an empty bin counts, and
        it counts a lot. Run your copy and compare its output with the expected output above;
        they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a change of shape under a mean that stays put. Of
        the live prompts, 35% are under 100 tokens and 30% are 400 tokens and up, where the
        training data has 10% and 5%. The two means are 220.4 and 222.5 tokens.
      </p>
      <p>
        <strong>What shipped, on the same data.</strong> The means are 1.0% apart, and there is
        no alert at 10%. The index is 1.301, an alert at 0.25.
      </p>
      <p>
        <strong>How it was checked.</strong> The shares are compared with ones made by counting
        the edges that a length has reached, and the index with the sum of two relative
        entropies. Then seeded lengths: 5,000 training prompts, a bell around 220 tokens, and
        1,000 days of 200 live prompts for each of three kinds of day. On days like the training
        data the index is not 0: it is 0.023 on average and at most 0.151, so the limit of 0.25
        never fires, and a limit of 0.1 fires on 6 days. With 2,000 prompts a day the average is
        0.004. On days with two groups, short prompts and long ones with the same mean, what
        shipped alerts on 18 days of 1,000, and the index on 995. On days with every prompt 30
        tokens longer it is the other way round: what shipped alerts on 913 days, and the index
        on 9. The largest gap between the two cumulative distributions, the statistic of
        Kolmogorov and Smirnov, with a limit that unchanged data passes about one time in
        twenty, alerts on 1,000 and on 969 of those days, and on 47 days of 1,000 that are like
        the training data. And twenty prompts are too few to act on: two
        sets of twenty from the same data are over 0.25 in 737 trials of 1,000.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the counts, the mean and what shipped, <code>shares</code>,{' '}
        <code>parts</code> and <code>psi</code>, two small functions for the output, and a
        demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A dictionary of counts.</strong> <code>{'{60: 80, 90: 120}'}</code> says that
          80 prompts have 60 tokens and 120 have 90. <code>counts.items()</code> gives the pairs,
          and <code>counts.values()</code> the counts.
        </li>
        <li>
          <strong>A mean with weights.</strong> <code>total += length * count</code> adds every
          length as often as it occurs, and the sum of the counts divides it.
        </li>
        <li>
          <strong>abs.</strong> The distance between the two means, whichever one is larger.
        </li>
        <li>
          <strong>A list times a number.</strong> <code>[0] * (len(edges) + 1)</code> is a zero
          for each bin: four edges make five bins.
        </li>
        <li>
          <strong>bisect for the bin.</strong> <code>bisect.bisect_right(edges, length)</code> is
          the number of edges that a length has reached, and that is the number of its bin. A
          length on an edge belongs to the bin that starts there.
        </li>
        <li>
          <strong>zip over two lists.</strong> <code>for before, now in zip(expected, actual)</code>{' '}
          walks the two lists of shares in step.
        </li>
        <li>
          <strong>max as a floor.</strong> <code>max(now, FLOOR)</code> is the share, and the
          floor where the share is below it.
        </li>
        <li>
          <strong>The logarithm of a ratio.</strong> <code>math.log(now / before)</code> is above
          0 where the share grew and below 0 where it shrank. The difference has the same sign,
          so their product is never below 0.
        </li>
        <li>
          <strong>A list beside itself.</strong> <code>zip(edges, edges[1:])</code> pairs each
          edge with the next one: 100 with 200, 200 with 300.
        </li>
        <li>
          <strong>A percent format.</strong> <code>{'f"{share:.0%}"'}</code> multiplies by 100
          and adds the sign, and <code>.1%</code> keeps one decimal.
        </li>
        <li>
          <strong>A value chosen in one line.</strong>{' '}
          <code>{'"alert" if value > limit else "no alert"'}</code>.
        </li>
        <li>
          <strong>assert with a message.</strong> Six facts about the result are checked before{' '}
          <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace three bins</strong> from the shares to the part.</p>
      <table>
        <thead><tr><th>bin</th><th>training</th><th>live</th><th>difference</th><th>ratio</th><th>logarithm</th><th>part</th></tr></thead>
        <tbody>
          <tr><td>under 100</td><td>0.10</td><td>0.35</td><td>0.25</td><td>3.5</td><td>1.253</td><td>0.313</td></tr>
          <tr><td>200 to 299</td><td>0.40</td><td>0.10</td><td>-0.30</td><td>0.25</td><td>-1.386</td><td>0.416</td></tr>
          <tr><td>300 to 399</td><td>0.15</td><td>0.10</td><td>-0.05</td><td>0.667</td><td>-0.405</td><td>0.020</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> Shares, and not counts, so that 2,000 prompts can
        be compared with 200. The same edges for both sets, or the bins do not match. The
        product of the difference and the logarithm does not care which set is called the
        expected one, so the index is the same both ways round. An emptied bin has to count, and
        the floor decides how much: a lower floor makes it count more. Counts keep the input
        small: ten lengths stand for 2,000 prompts. And the two means stay in the file, because
        they are what shipped, and because the mean sees one change that the index misses.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Compare the whole distribution, and not one
        number that sums it up. The limits: the index is not 0 for unchanged data. It wanders
        with the number of values, so a limit has to lie above what unchanged days give at your
        volume, and 0.25 is a rule of thumb and not a law. A change inside one bin is invisible.
        A small move of the whole feature stays under the limit: with every prompt 30 tokens
        longer the index of this data is 0.174, and the means are 13.6% apart. So keep the mean
        beside the index. The edges are a choice, and they decide what can be seen. The index
        looks at one feature at a time. And it says that the data changed, and not whether the
        model got worse: that needs an evaluation on new labeled examples.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <BinDriftViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own counts at a reading pace: about
          thirty-one seconds in all. At the top is an axis of tokens with the two means on it.
          They lie side by side, at 220.4 and 222.5 tokens, and what shipped gives no alert.
          Below, the same axis is cut into five bins, and each bin has two bars: the share of
          the training prompts, and the share of the live prompts. The training bars form a
          hill. The live bars are high at both ends and low in the middle. Under each bin a
          green bar shows what the bin adds to the index: most at the two ends and in the
          middle, where the shares differ most. Lines at the bottom give both results and the
          result of the practice variation. Step through with the buttons. The figure rests for
          two minutes before it plays again, and the motion setting in the site header can slow
          or stop it. Every result comes from the same functions run in the browser and is
          compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The two means (what shipped)',
      preferWhen: 'The feature moves as a whole, and one number with no bins to choose is enough.',
      cost: 'It is blind to a change of shape: on days with two groups and the same mean it alerted on 18 days of 1,000, where the index alerted on 995.',
    },
    {
      name: 'The index over bins (this lesson)',
      preferWhen: 'The shape can change: new groups, an emptied bin, or a name that the training data does not have.',
      cost: 'Edges and a limit to choose, and enough values: it is 0.023 on average for unchanged days of 200 prompts. A small move of everything stays under the limit, on 991 days of 1,000.',
    },
    {
      name: 'The largest gap between the cumulative distributions (Kolmogorov and Smirnov)',
      preferWhen: 'No bins should be chosen, and both kinds of change have to be seen: it alerted on 1,000 and on 969 days of 1,000.',
      cost: 'It also alerted on 47 unchanged days of 1,000, it needs the values themselves and not counts in bins, and it has no meaning for a feature with names.',
    },
  ],
};

import CodeBlock from '../../src/components/CodeBlock.jsx';
import SliceAccuracyViz from './visuals/SliceAccuracyViz.jsx';
import solutionSource from './python/src/slice_accuracy/solution.py?raw';
import starterSource from './python/src/slice_accuracy/starter.py?raw';
import answerSource from './python/src/slice_accuracy/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every number on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit compared two prompts for its ticket router by the overall accuracy of each, and shipped prompt B,
        which scored 15 points higher. But the two prompts had been run on different samples of tickets. Prompt
        A&apos;s sample was mostly outage tickets, which are hard. Prompt B&apos;s was mostly billing tickets,
        which are easy. Inside each kind of ticket, prompt A is the better one, and the prompt that shipped made
        the router worse.
      </p>
      <p>
        <strong>The action to practice:</strong> compare two prompts slice by slice, and on the same mix of
        tickets. The rule fits in three sentences:
      </p>
      <ul>
        <li>Split the results by slice, and compute the accuracy of each prompt inside each slice.</li>
        <li>Choose one mix: the share of each slice in the tickets that matter.</li>
        <li>For each prompt, add up its slice accuracies weighted by those shares. Now both numbers describe the same mix of tickets.</li>
      </ul>
      <p>
        <strong>Input.</strong> Four rows of counts, inline, and the mix of real traffic, 60 percent billing and 40
        percent outage.
      </p>
      <table>
        <thead><tr><th>prompt</th><th>slice</th><th>tickets right</th><th>tickets run</th></tr></thead>
        <tbody>
          <tr><td>A</td><td>billing</td><td>9</td><td>10</td></tr>
          <tr><td>A</td><td>outage</td><td>12</td><td>30</td></tr>
          <tr><td>B</td><td>billing</td><td>24</td><td>30</td></tr>
          <tr><td>B</td><td>outage</td><td>3</td><td>10</td></tr>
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
        Change one behavior. The worked example was handed a mix: the share of each slice in real traffic. When
        nobody knows that mix, a fair choice is the mix of all the tickets that were run, by both prompts together.
        Write <code>pooled_mix</code>: it returns the share of each slice among all the tickets in the results.
        The file below is the worked solution with a version of that function that returns the given mix and a
        check at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Add up the tickets of each slice in a dictionary, with{' '}
        <code>counts[part] = counts.get(part, 0) + count</code>, and keep one grand total beside it. Then build a
        second dictionary that holds each count divided by the grand total. The shares add up to 1, so{' '}
        <code>on_mix</code> accepts the result as it is.
      </p>
      <p>
        <strong>Expected result.</strong> The pooled mix is half billing and half outage, 40 tickets of each, and
        on it prompt A scores 65.0% and prompt B 55.0%.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          <code>counts.get(part, 0)</code> returns the count so far, or 0 the first time a slice is seen, so one
          line both starts and continues the sum. The function ignores which prompt a row belongs to and how many
          tickets were right: a mix is only about which tickets were run. The result is a dictionary of the same
          shape as the given mix, so it can be passed straight to <code>on_mix</code>. On it prompt A is again
          ahead by 10.0 points. That is no accident: a prompt that is ahead by the same amount in every slice is
          ahead by that amount on every mix. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/slice_accuracy/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: four rows of counts and a mix, overall (what shipped), by_slice (the accuracy of a prompt in each slice), on_mix (its accuracy on a given mix of slices), and a demonstration that prints the rows, the overall comparison, the slices, the comparison on the common mix, the two rejected calls, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/slice_accuracy/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s rows, mix, by_slice, and on_mix with a pooled_mix that returns the given mix and a check for it. Prints NOT OK until the mix is computed from all the tickets in the results.' },
    { path: 'python/src/slice_accuracy/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every accuracy of the lesson against the same number recounted ticket by ticket in exact fractions, the rejected inputs, and the practice variation, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/results.json', role: 'fixture', language: 'json',
      description: 'The four rows and the mix exactly as the lesson files define them; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of results for two prompts that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of results; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: overall, prompt B is higher; in
        every slice, prompt A is higher; and on the common mix prompt A scores 70 percent and prompt B 60. Run your
        copy and compare its output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure cases.</strong> A mix whose shares do not add up to 1 raises a{' '}
        <code>ValueError</code>, because the result would not be an accuracy. So does a mix that names a slice the
        prompt was never run on, because there is nothing to weight. The demonstration prints both as rejected
        lines.
      </p>
      <p>
        <strong>What shipped, on the same rows.</strong> It compared 52.5 percent with 67.5 percent and concluded
        that prompt B was 15 points better. Slice by slice it is 10 points worse, on billing and on outage tickets
        alike. The totals differ because the samples do: prompt A was run on 25 percent billing tickets and prompt
        B on 75 percent, and billing tickets are 50 points easier than outage tickets for either prompt. The
        overall accuracy is exactly the accuracy on each prompt&apos;s own mix, so the two totals were never about
        the same tickets.
      </p>
      <p>
        <strong>How it was checked.</strong> On three hundred seeded random tables of results, every accuracy
        equals the same number recounted ticket by ticket in exact fractions. On three hundred more, the overall
        accuracy always equals the accuracy on the prompt&apos;s own mix. Whenever one prompt is ahead in every
        slice, it is ahead on every mix that was tried. And in a seeded experiment where prompt A is better in
        both of two slices 300 times, run on samples with different mixes, the totals name prompt B the winner
        71 times.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: four rows and a mix, the overall accuracy that shipped, the accuracy by
        slice, the accuracy on a mix, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>Rows unpacked in the for line.</strong> Each row is a tuple of four values, and{' '}
          <code>for name, part, hits, count in results</code> gives each one a name.
        </li>
        <li>
          <strong>Two running sums.</strong> <code>overall</code> adds up the tickets right and the tickets run
          for one prompt, and divides once at the end. A guard runs first, because a prompt with no rows would
          divide by zero.
        </li>
        <li>
          <strong>A dictionary of two-item lists.</strong>{' '}
          <code>counts.setdefault(part, [0, 0])</code> returns the pair of counters stored under a slice, storing
          a fresh pair first if there is none. <code>seen[0]</code> and <code>seen[1]</code> then grow in place,
          so two rows for the same slice are added up.
        </li>
        <li>
          <strong>Unpacking a value in the for line.</strong>{' '}
          <code>for part, (right, total) in counts.items()</code> takes the key and both items of the list apart
          at once.
        </li>
        <li>
          <strong>A weighted sum over a dictionary.</strong> <code>mix.items()</code> hands out a slice with its
          share, and <code>accuracy += share * rates[part]</code> adds that slice&apos;s part of the result.
        </li>
        <li>
          <strong>Comparing floats with a tolerance.</strong> Shares such as 0.6 and 0.4 need not add up to
          exactly 1 in floating point, so the check allows a difference of one billionth.
        </li>
        <li>
          <strong>Is a key there?</strong> <code>part not in rates</code> asks whether a dictionary has a key,
          before the code reads it.
        </li>
        <li>
          <strong>Percent formatting.</strong> In an f-string, <code>:.1%</code> multiplies by 100 and adds the
          percent sign, with one decimal, and <code>:&gt;10.1%</code> also right-aligns it in ten characters.
        </li>
      </ol>
      <p><strong>Trace the three comparisons.</strong></p>
      <table>
        <thead><tr><th></th><th>prompt A</th><th>prompt B</th><th>ahead</th></tr></thead>
        <tbody>
          <tr><td>billing</td><td>9 of 10: 90.0%</td><td>24 of 30: 80.0%</td><td>A by 10.0</td></tr>
          <tr><td>outage</td><td>12 of 30: 40.0%</td><td>3 of 10: 30.0%</td><td>A by 10.0</td></tr>
          <tr><td>everything at once</td><td>21 of 40: 52.5%</td><td>27 of 40: 67.5%</td><td>B by 15.0</td></tr>
          <tr><td>on 60% billing, 40% outage</td><td>0.6 x 90 + 0.4 x 40 = 70.0%</td><td>0.6 x 80 + 0.4 x 30 = 60.0%</td><td>A by 10.0</td></tr>
        </tbody>
      </table>
      <p>
        The third row is the only one in which the two columns describe different mixes of tickets: 25 percent billing for
        prompt A and 75 percent for prompt B.
      </p>
      <p>
        <strong>Why these decisions.</strong> The slice accuracies are computed first because each depends only on
        the tickets sampled in that slice. The mix is passed in, not taken from
        either run, so that the caller has to say which tickets the answer is about. And a slice missing from a
        run raises an error and is not treated as zero, because an unmeasured slice is unknown, not bad.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Before comparing two totals, ask whether they are totals of
        the same things; if not, compare inside the groups and recombine with one set of weights. The same
        pattern compares two models across languages, or two servers across request types. Its limits here: the
        slices have to be known and recorded with each ticket; a slice with ten tickets gives a rough accuracy,
        and the weighted sum inherits that roughness; a prompt that wins one slice and loses another has no
        single answer, since the winner then depends on the mix; and the cleanest fix is upstream, running both
        prompts on the same tickets.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <SliceAccuracyViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own four rows at a reading pace: a little under half a minute
          in all. Three small bar charts stand side by side, each with a bar for prompt A and one for prompt B,
          and each bar grows up with its value riding the top. The first is everything at once, the comparison
          that shipped: 52.5 percent against 67.5, prompt B ahead. The second is slice by slice: on billing
          tickets and on outage tickets, the bar of prompt A is the taller one. Then two strips sweep out
          underneath, showing which kinds of ticket each prompt was run on: a quarter billing for prompt A, three
          quarters for prompt B. The third chart puts both prompts on one mix: each slice bar, cut to the share of
          its slice in the mix, flies over and stacks into the bar, and prompt A is ahead, 70 percent to 60. A
          green measure then carries the top of each bar of prompt A over to prompt B: the same ten points in each
          slice and on the mix. The last step states the practice variation, while a ring closes on both strips,
          the tickets the pooled mix comes from. Step
          through with the buttons. The figure rests for two minutes before it plays again, and the motion setting
          in the site header can slow or stop it. Every number comes from the same functions run in the browser
          and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Compare the overall accuracy (what shipped)',
      preferWhen: 'Both prompts were run on the very same tickets. Then the mixes are equal by construction, and the totals use the same weights for the slices.',
      cost: 'On different samples the totals compare the samples as much as the prompts. Here they put prompt B 15 points ahead while it is 10 points behind in every slice.',
    },
    {
      name: 'Slice by slice, then on one mix (this lesson)',
      preferWhen: 'The runs used different samples, or the tickets that matter are mixed differently from the test set. Both numbers then describe the same mix of tickets.',
      cost: 'Every ticket needs a recorded slice, a small slice gives a rough number that the sum inherits, and someone has to choose the mix.',
    },
    {
      name: 'Run both prompts on the same tickets',
      preferWhen: 'The evaluation can be repeated. Pairing removes the problem at its source, and every difference can then be traced to single tickets.',
      cost: 'It costs a second run, and old results on other samples cannot be reused. It also says nothing about traffic whose mix differs from the test set.',
    },
  ],
};

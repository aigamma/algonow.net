import CodeBlock from '../../src/components/CodeBlock.jsx';
import PlannedLooksViz from './visuals/PlannedLooksViz.jsx';
import solutionSource from './python/src/planned_looks/solution.py?raw';
import starterSource from './python/src/planned_looks/starter.py?raw';
import answerSource from './python/src/planned_looks/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import looksFixture from './python/fixtures/looks.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit compares a new prompt with the one in use, on tickets that are graded
        as they come in. The team looked at the result after every fifty tickets, and
        stopped at the first look at which the two prompts were further apart than
        1.96, the bound for one look. That was the third look, and the new prompt
        shipped. After 500 tickets nothing was left of the difference. In the
        measurement below, two equally good prompts were told apart this way in 366
        of 2,000 evaluations with ten looks, where one look calls a difference in
        93.
      </p>
      <p>
        <strong>The action to practice:</strong> plan the looks before the first
        look. The rule fits in three sentences:
      </p>
      <ul>
        <li>Decide before the first look how many looks there will be.</li>
        <li>Share the one chance of a false alarm among them, which gives every look a higher bound.</li>
        <li>When no look is beyond its bound, the evaluation runs to its end, and no prompt is called better.</li>
      </ul>
      <p>
        <strong>Input.</strong> Ten looks at one evaluation: the tickets so far, how
        many of them only prompt A got right, and how many only prompt B got right.
        All of it is inline.
      </p>
      <table>
        <thead><tr><th>look</th><th>tickets</th><th>only A right</th><th>only B right</th><th>apart</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>50</td><td>4</td><td>8</td><td>1.15</td></tr>
          <tr><td>2</td><td>100</td><td>7</td><td>16</td><td>1.88</td></tr>
          <tr><td>3</td><td>150</td><td>10</td><td>22</td><td>2.12</td></tr>
          <tr><td>10</td><td>500</td><td>46</td><td>50</td><td>0.41</td></tr>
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
        Change one behavior. The looks need not share the chance of a false alarm in
        equal parts. An early look has few tickets, so little is lost by giving it a
        small share, and the last look can have the largest. As the practice file
        is written, <code>bounds</code> gives every look the same share, and no look
        of its evaluation is beyond its bound. Change <code>bounds</code> so that the
        share of a look is in proportion to its number: of ten looks the first gets
        1 part in 55 and the last 10 parts. The file below has another evaluation,{' '}
        <code>bounds</code> as shipped, and four checks at the bottom; as shipped it
        prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> look 10, after 500 tickets, is at 2.76: beyond its bound
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The numbers from 1 to <code>count</code> add up to{' '}
          <code>count * (count + 1) / 2</code>, which is 55 for ten looks. So{' '}
          <code>alarm * number / parts</code> gives the first look one part and the
          last look ten, and all the shares together are the whole chance.{' '}
          <code>range(1, count + 1)</code> counts from 1 to <code>count</code>. The
          bounds go down from 3.32 to 2.61, where equal shares give 2.81 at every
          look. In the measurement these shares found a difference of 5 points in
          525 of 2,000 evaluations where equal shares found it in 444, and they
          stopped 41 evaluations of equal prompts. Everything outside the marked
          region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/planned_looks/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own ten looks. Runs alone.' },
    { path: 'python/src/planned_looks/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until the share of a look grows with its number.' },
    { path: 'python/src/planned_looks/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the ten looks of the lesson and on small inputs made for one purpose each, and checks the practice variation with five wrong versions of it. The same functions on 2,000 seeded evaluations are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/looks.json', role: 'fixture', language: 'json', source: looksFixture,
      description: 'The ten looks of the worked example and the ten of the practice variation as the files define them; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the
        bound for one look and for ten; that as shipped the third look ends the
        evaluation, at 2.12 and for prompt B; that with the rule no look is beyond
        the bound; how far apart the prompts are at the last look; that no ticket
        apart gives a distance of nothing, and that the distance changes its sign
        with the prompts; that no looks stop nothing, and a bound of nothing stops
        at the first look; that more looks give a higher bound; and what{' '}
        <code>abs</code> and the last item of a list give. Run your copy and
        compare its output with the expected output above; they must match line for
        line.
      </p>
      <p>
        <strong>The failure case</strong> is a look that is counted as the only one.
        Each look alone keeps its promise: of two equal prompts, one look in twenty
        is beyond 1.96. Ten looks are ten tries at it, and the evaluation ends at
        the first try that succeeds. So the one in twenty becomes nearly one in
        five.
      </p>
      <p>
        <strong>What shipped, on the same looks.</strong> Look 3, at 2.12, ended the
        evaluation, and prompt B shipped after 150 tickets. With the rule the bound
        is 2.81, no look is beyond it, and after 500 tickets the prompts are 0.41
        apart.
      </p>
      <p>
        <strong>How it was checked.</strong> The measurement is 2,000 seeded
        evaluations of 500 tickets, and all of it is made up. With two equally good
        prompts, stopping at the first look beyond 1.96 called a winner in 93
        evaluations with one look, in 148 with two, in 282 with five, in 366 with
        ten, and in 468 with twenty. With the shared bound it was 49 with ten looks:
        under the 5 percent that was planned, because the looks are of the same
        tickets and their false alarms overlap. The rule has a price. With prompt B
        better by 5 points, one look at the end found it in 862 evaluations and the
        shared bound in 444. And it has a gain. With prompt B better by 10 points
        the shared bound stopped 1,706 evaluations, and the 2,000 used 299.5
        tickets on average, where one look at the end uses 500 every time.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the looks, <code>apart</code>,{' '}
        <code>bound_for</code>, <code>first_beyond</code>, <code>better</code>,{' '}
        <code>told</code>, and a demonstration. Here is its Python, construct by
        construct.
      </p>
      <ol>
        <li>
          <strong>A triple taken apart beside a counted place.</strong>{' '}
          <code>for number, (tickets, only_a, only_b) in enumerate(looks, start=1)</code>{' '}
          gives the number of a look, counted from 1, and its three parts.
        </li>
        <li>
          <strong><code>statistics.NormalDist().inv_cdf(p)</code>.</strong> The
          standard library knows the bell curve. <code>inv_cdf(p)</code> is the
          value that a number of that curve stays under with the chance{' '}
          <code>p</code>: 1.96 for 0.975, which leaves 0.025 on each side.
        </li>
        <li>
          <strong><code>abs</code>.</strong> The distance without its sign: a look
          at which prompt A is far ahead ends the evaluation as well.
        </li>
        <li>
          <strong><code>return</code> inside a loop, and <code>None</code>.</strong>{' '}
          The function ends at the first look that fits. When the loop ends
          without one, <code>None</code> comes back, and the caller asks{' '}
          <code>is None</code>.
        </li>
        <li>
          <strong>Three values as one result.</strong>{' '}
          <code>return number, tickets, distance</code> hands back a tuple,{' '}
          <code>number, tickets, distance = found</code> takes it apart, and{' '}
          <code>stopped[:2]</code> is a slice of it.
        </li>
        <li>
          <strong><code>LOOKS[-1]</code></strong> is the last item of a list.
        </li>
        <li>
          <strong><code>.2f</code> in an f-string, and assert with a message.</strong>
        </li>
      </ol>
      <p><strong>Trace the looks</strong> against both bounds.</p>
      <table>
        <thead><tr><th>look</th><th>apart</th><th>as shipped, bound 1.96</th><th>with the rule, bound 2.81</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>1.15</td><td>goes on</td><td>goes on</td></tr>
          <tr><td>2</td><td>1.88</td><td>goes on</td><td>goes on</td></tr>
          <tr><td>3</td><td>2.12</td><td>ends: prompt B ships</td><td>goes on</td></tr>
          <tr><td>4 to 9</td><td>1.72 down to 0.54</td><td>never taken</td><td>go on</td></tr>
          <tr><td>10</td><td>0.41</td><td>never taken</td><td>ends: no prompt is called better</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The distance counts only the tickets
        that one prompt got right and the other did not, because the others say
        nothing about which is better. The chance is shared by dividing it by the
        number of looks: that holds whatever the looks have in common, and it is
        simple enough to do before the first look. And the number of looks is an
        argument of <code>bound_for</code>, so it has to be written down before the
        evaluation starts.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> A chance of a false alarm is
        spent once, however often you look. The limits: the higher bound finds less.
        With prompt B better by 5 points it found the difference about half as
        often as one look at the end. Equal shares also spend less than they have: 49 of
        2,000 where 100 were allowed. One bound for all ten looks that came out
        near 100 in the measurement is 2.555, a number of the kind that is known as
        a Pocock bound, after Stuart Pocock, who proposed in 1977 that a clinical trial
        use one threshold at every look; such bounds come from tables or from a
        simulation, and not from a formula in the standard library. The rule cannot be applied
        afterwards: a team that has looked already has spent its chance. And{' '}
        <code>apart</code> takes the bell curve for coin tosses, which is rough
        while few tickets are apart.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <PlannedLooksViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. A red line stands at 1.96, the bound for one look.
          Three squares come in, one for each look, as high as the prompts are apart,
          and the third is above the red line: as shipped the evaluation ends there,
          and the square turns red. Then a green line appears at 2.81, the bound
          that ten looks share. The seven other squares come in, and none reaches
          it; the last one, after 500 tickets, is at 0.41. Amber marks show the
          bounds of the practice variation, which go down from look to look. Three
          lines give the results, and a last line the practice variation. In
          motion, each square glides on from the look before it, so the third
          rises past the red line, and each amber mark moves from the shared bound
          to its own. Step through with the buttons. The figure rests for two
          minutes before it plays again, and the motion setting in the site header
          can slow or stop it. Every result comes from the same functions in the
          browser and is
          compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Stop at the first look beyond the bound for one look (what shipped)',
      preferWhen: 'Never for a decision: the bound 1.96 is right for one look, and for no more.',
      cost: 'Two equally good prompts were told apart in 366 of 2,000 evaluations with ten looks, and when prompt B was 5 points better, prompt A shipped in 27.',
    },
    {
      name: 'Plan the looks and share the chance (this lesson)',
      preferWhen: 'Tickets are slow or costly to grade, and a large difference should end the evaluation early: 299.5 tickets on average for a difference of 10 points, where the plan was 500.',
      cost: 'A higher bound at every look: a difference of 5 points was found in 444 of 2,000 evaluations where one look at the end found it in 862.',
    },
    {
      name: 'One look at the end',
      preferWhen: 'The tickets are graded anyway, and the difference that matters is small: the whole chance goes to the look with the most tickets.',
      cost: 'Nothing ends early: 500 tickets every time, also when the difference is plain after 150.',
    },
  ],
};

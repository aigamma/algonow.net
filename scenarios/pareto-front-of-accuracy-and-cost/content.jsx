import CodeBlock from '../../src/components/CodeBlock.jsx';
import ParetoFrontViz from './visuals/ParetoFrontViz.jsx';
import solutionSource from './python/src/pareto_front/solution.py?raw';
import starterSource from './python/src/pareto_front/starter.py?raw';
import answerSource from './python/src/pareto_front/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit evaluated eight configurations of its support assistant. Each has an accuracy on the
        evaluation set and a cost for a thousand requests. The report that shipped listed them by
        accuracy, and the team took the first one: 0.4 points above the next, at more than three times
        its cost. Two of the eight were worse than another one on both counts, and the report did not
        show it.
      </p>
      <p>
        <strong>The action to practice:</strong> keep the configurations that no other one beats, and
        choose among those. The rule fits in three sentences:
      </p>
      <ul>
        <li>One configuration beats another when it is at least as accurate and costs at most as much, and is better on one of the two.</li>
        <li>The front is the configurations that no other one beats.</li>
        <li>The choice is the cheapest configuration on the front that is accurate enough.</li>
      </ul>
      <p>
        <strong>Input.</strong> Eight configurations, inline, with the accuracy in percent and the cost
        in dollars for a thousand requests. The assistant needs an accuracy of 85.
      </p>
      <table>
        <thead><tr><th>configuration</th><th>small</th><th>small-rag</th><th>small-rag-8k</th><th>medium</th><th>medium-rag</th><th>medium-rag-8k</th><th>large</th><th>large-rag</th></tr></thead>
        <tbody>
          <tr><td>accuracy</td><td>71.0</td><td>78.5</td><td>79.0</td><td>80.5</td><td>86.0</td><td>85.5</td><td>84.0</td><td>86.4</td></tr>
          <tr><td>cost</td><td>0.40</td><td>0.55</td><td>0.90</td><td>1.60</td><td>1.90</td><td>2.60</td><td>5.20</td><td>6.10</td></tr>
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
        Change one behavior. A third count joins accuracy and cost: the seconds that a reply takes.
        Change <code>beats</code>: one configuration beats another when it is at least as accurate,
        costs at most as much, and takes at most as long, and is better on one of the three. The other
        functions call <code>beats</code>, so the front follows. The file below has the eight
        configurations with their seconds, <code>beats</code> as the worked solution has it,{' '}
        <code>beaten_by</code> and <code>front</code>, and three checks at the bottom; as shipped it
        prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Add the seconds to both lines of the function. In the first line a
        configuration is no worse when its seconds are less than or equal to the other one&apos;s. In
        the second it is better when they are less.
      </p>
      <p>
        <strong>Expected result.</strong> Seven of the eight configurations are on the front, large
        among them.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          Each line gets one more comparison. The first line asks for no worse on all three, so its
          parts are joined with <code>and</code>. The second asks for better on any one, so its parts
          are joined with <code>or</code>. With the seconds counted, large is back on the front: it
          takes 0.8 seconds, and every configuration that is as accurate takes longer. medium-rag-8k
          stays off it, because medium-rag is better on all three. A third count often puts more
          configurations on the front, since there are more ways to be best at something. Leaving the
          seconds out of either line is the mistake to look for: out of the first, a slower
          configuration still beats large; out of the second, a twin that is only faster beats nothing.
          Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/pareto_front/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: eight configurations with their accuracy and cost, best_shipped (what shipped: the most accurate one), beats (no worse on both counts and better on one), beaten_by (the cheapest configuration that beats one), front (the configurations that nothing beats, cheapest first), cheapest_reaching (the cheapest one on the front that is accurate enough), and a demonstration that prints which configurations are on the front and what beats the others, the two choices, and what lies between them. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/pareto_front/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the eight configurations with the seconds of a reply, the worked solution\'s beats, beaten_by, and front, and three checks. Prints NOT OK until beats counts the seconds as a third thing to be better or worse on.' },
    { path: 'python/src/pareto_front/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks how pairs of numbers compare, beats for every way two configurations can stand to each other, what shipped, the configuration named for each beaten one, the front against one found another way (by sorting once and walking the costs upward), twins and equal values, any order of the list, the choice for thirteen targets, and the practice variation with six wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/configs.json', role: 'fixture', language: 'json',
      description: 'The target and the eight configurations exactly as the lesson files define them, with the seconds of the practice variation; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of configurations that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of configurations; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: six of the eight
        configurations are on the front; both choices, what shipped and the rule&apos;s, are on it; and
        the rule&apos;s choice reaches the target and costs less. Run your copy and compare its output
        with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a configuration that looks like a middle way and is none.
        large, at 84.0 and 5.20, is less accurate than medium-rag and costs almost three times as much.
        In a list by accuracy it stands fourth of eight, and nothing says so.
      </p>
      <p>
        <strong>What shipped, on the same configurations.</strong> large-rag, 86.4 at 6.10. It is on the
        front, so nothing beats it. But the assistant needs 85.0, and medium-rag reaches 86.0 at 1.90:
        0.4 points less for 4.20 less a thousand requests, which is 4,200 dollars on a million requests.
      </p>
      <p>
        <strong>How it was checked.</strong> For three thousand seeded random sets of configurations,
        with twins and equal values among them, the front equals one found another way, by sorting once
        and walking the costs upward, and every beaten configuration is beaten by one that is on the
        front. Then 200 simulated evaluations of 24 configurations each, whose accuracy rises with the
        cost and levels off, with noise. 2,535 of the 4,800 configurations are beaten on both counts.
        The dearest configuration of an evaluation is beaten in 160 of the 200. The most accurate one
        costs 5.41 on average, and the cheapest one that reaches 85 costs 2.14.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the target, eight configurations, what shipped, a test for one
        pair, a search for what beats a configuration, the front, the choice, and a demonstration. Here
        is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list of dictionaries.</strong> Each configuration is a dictionary with a name, an
          accuracy, and a cost.
        </li>
        <li>
          <strong>and, or.</strong> <code>no_worse</code> joins two comparisons with <code>and</code>:
          both must hold. <code>better</code> joins two with <code>or</code>: one is enough.
        </li>
        <li>
          <strong>A function that answers yes or no.</strong> <code>beats(one, other)</code> returns{' '}
          <code>True</code> or <code>False</code>, and an <code>if</code> can use it as it stands.
        </li>
        <li>
          <strong>None for nothing yet.</strong> <code>winner</code> starts as <code>None</code>, and{' '}
          <code>winner is None</code> asks whether anything was found.
        </li>
        <li>
          <strong>continue.</strong> <code>if not beats(other, config): continue</code> skips to the
          next configuration.
        </li>
        <li>
          <strong>Pairs compare from the left.</strong>{' '}
          <code>(other[&quot;cost&quot;], -other[&quot;accuracy&quot;]) &lt; (...)</code> is true for the
          lower cost, and for the higher accuracy when the costs are equal. The minus sign turns
          highest first into lowest first.
        </li>
        <li>
          <strong>A loop inside a loop.</strong> <code>front</code> calls <code>beaten_by</code> for
          every configuration, and <code>beaten_by</code> walks all of them again.
        </li>
        <li>
          <strong>sorted with a key.</strong>{' '}
          <code>key=lambda config: (config[&quot;cost&quot;], config[&quot;name&quot;])</code> puts the
          front in order of cost, and of name for equal costs.
        </li>
        <li>
          <strong>return inside a loop.</strong> <code>cheapest_reaching</code> returns the first
          configuration that is accurate enough, and the loop ends there.
        </li>
        <li>
          <strong>None as an answer.</strong> When the loop finds none, the function returns{' '}
          <code>None</code>, and the caller has to ask before it uses the result.
        </li>
      </ol>
      <p><strong>Trace three pairs</strong> through <code>beats</code>.</p>
      <table>
        <thead><tr><th>one</th><th>other</th><th>no worse on both</th><th>better on one</th><th>beats</th></tr></thead>
        <tbody>
          <tr><td>medium-rag, 86.0 at 1.90</td><td>large, 84.0 at 5.20</td><td>yes</td><td>yes</td><td>yes</td></tr>
          <tr><td>large-rag, 86.4 at 6.10</td><td>medium-rag, 86.0 at 1.90</td><td>no: it costs more</td><td>yes</td><td>no</td></tr>
          <tr><td>medium-rag, 86.0 at 1.90</td><td>large-rag, 86.4 at 6.10</td><td>no: it is less accurate</td><td>yes</td><td>no</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> Two configurations that are equal on both counts do not beat each
        other, so twins either both stay or both go. What beats a configuration is named from the front, the
        cheapest and then the most accurate, so that the reason given for dropping it is the best one
        there is. The choice walks the front from the cheap end, since on the front more money always
        buys more accuracy. And <code>best_shipped</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> With two things to care about, first drop what
        is worse on both, then choose by what you need. The limits: an accuracy from an evaluation set
        has an interval around it, and two configurations 0.4 points apart may be the same. The front
        answers for the counts it is given: a third one, such as the seconds a reply takes, can put a
        beaten configuration back, which is the practice variation. Every pair is compared, so a
        thousand configurations are a million comparisons. And the front does not choose: it only says
        what not to choose.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ParetoFrontViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own configurations at a reading pace: about
          thirty-one seconds in all. Every configuration is a point that rises from the cost axis to its
          accuracy, the cheapest first: the further right, the more it costs, and the higher, the more
          accurate it is. A line sweeps down from the top until it meets the highest point, far to the
          right, and an amber ring closes in on it: what shipped. Two points then turn red, and a line
          grows from each to the point that beats it on both counts. A green line of steps joins the
          other six, the front, from the cheapest to the most accurate. A dotted line runs across at the
          accuracy that the assistant needs, a dot walks the front from the cheapest point, and a green
          ring closes in on the first point of the front above the line. Lines at the bottom name both
          choices and what lies between them, and the last step gives the result of the practice
          variation. Step through
          with the buttons. The figure rests for two minutes before it plays again, and the motion
          setting in the site header can slow or stop it. Every result comes from the same functions run
          in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The most accurate configuration (what shipped)',
      preferWhen: 'Cost does not matter at the volume in question, or accuracy is the product.',
      cost: 'The last tenths of a point are the dearest ones: 6.10 against 1.90 here for 0.4 points, and 5.41 against 2.14 on average in the simulated evaluations.',
    },
    {
      name: 'The cheapest configuration on the front that is accurate enough (this lesson)',
      preferWhen: 'There is a level of accuracy that the product needs, and money or time beyond it is better spent elsewhere.',
      cost: 'Someone has to name that level, and a configuration just under it is passed over though the difference may be noise.',
    },
    {
      name: 'One score: accuracy for a dollar',
      preferWhen: 'Never as the only rule. It is a fair tie-break between two configurations that are both accurate enough.',
      cost: 'A ratio rewards being cheap more than being right: here it picks small, at 71.0, and in 174 of 200 simulated evaluations it picks the cheapest configuration, 23.4 points under the best on average.',
    },
  ],
};

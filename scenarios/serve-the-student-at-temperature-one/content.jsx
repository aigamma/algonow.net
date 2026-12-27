import CodeBlock from '../../src/components/CodeBlock.jsx';
import ServingTemperatureViz from './visuals/ServingTemperatureViz.jsx';
import solutionSource from './python/src/serving_temperature/solution.py?raw';
import starterSource from './python/src/serving_temperature/starter.py?raw';
import answerSource from './python/src/serving_temperature/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import scoresFixture from './python/fixtures/scores.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit distilled a small model that sorts support tickets from a large one. The small
        one, the student, answers alone when it is at least 0.90 sure of its label, and asks
        the large one otherwise. During distillation the scores are divided by a temperature
        of 4 before the softmax, which flattens the shares so that the student can learn
        from a softened teacher. The serving code used the same function, temperature and
        all. The labels were the same as before, so accuracy showed nothing. But no ticket
        was ever 0.90 sure, every ticket went to the large model, and the bill did not fall.
      </p>
      <p>
        <strong>The action to practice:</strong> serve the student at a temperature of one.
        The rule fits in three sentences:
      </p>
      <ul>
        <li>The temperature belongs to training: at serving, the scores of the student go through a plain softmax, at a temperature of one.</li>
        <li>So the softmax takes its temperature as an argument that is one unless the training code says otherwise.</li>
        <li>The share of tickets that pass the threshold is watched, because the labels do not change when the temperature is wrong.</li>
      </ul>
      <p>
        <strong>Input.</strong> The scores of the student for six tickets, one score for each
        of three labels, the temperature of the distillation, and the threshold. All of it
        is inline.
      </p>
      <table>
        <thead><tr><th>ticket</th><th>scores</th><th>sure as shipped, at 4</th><th>sure with the rule, at 1</th><th>answered alone</th></tr></thead>
        <tbody>
          <tr><td>t1</td><td>3.6, -2.0, -1.6</td><td>0.66</td><td>0.99</td><td>only with the rule</td></tr>
          <tr><td>t4</td><td>-4.0, 1.1, 2.9</td><td>0.55</td><td>0.86</td><td>no</td></tr>
          <tr><td>t6</td><td>-2.2, 1.0, 1.2</td><td>0.42</td><td>0.54</td><td>no</td></tr>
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
        Change one behavior. The temperature got into the serving code as a second argument:
        a call like <code>softmax(scores, 4.0)</code> reads like any other call, and nothing
        in it says what the 4.0 is. Change <code>softmax</code> so that the temperature can
        only be handed over by its name. A call without the name has to be refused, and the
        training code has to name it too. The file below has <code>softmax</code> as
        shipped, the training code that calls it, and four checks at the bottom; as shipped
        it takes the temperature either way, prints <code>NOT OK</code>, and stops.
      </p>
      <p>
        <strong>Expected result.</strong> a temperature without its name is refused
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          A star in the list of parameters ends the ones that can be handed over by their
          place: everything after it needs its name. Python then refuses{' '}
          <code>softmax(scores, 4.0)</code> with a <code>TypeError</code> before the function
          runs. There are three mistakes to look for. Giving the parameter another name
          breaks every call that names the temperature. Leaving out the default makes a
          plain call impossible, and a plain softmax is the one that serving needs. And the
          training code has to change too, because it handed the temperature over by its
          place. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/serving_temperature/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: the scores of six tickets, softmax with a temperature that is one unless a caller says otherwise, as_shipped and by_the_rule, answer, and a demonstration that prints how sure the student is of every ticket both ways. Runs alone.' },
    { path: 'python/src/serving_temperature/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: softmax as shipped, the training code that calls it, and four checks. Prints NOT OK until the temperature can only be handed over by its name.' },
    { path: 'python/src/serving_temperature/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks that the six tickets are tickets of the seeded student, checks the softmax against one made another way on 300 seeded sets of scores, checks that no temperature changes a label, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The measurement on a seeded student and 2,000 tickets is in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/scores.json', role: 'fixture', language: 'json', source: scoresFixture,
      description: 'The temperature of the distillation, the threshold, the labels, and the scores of the six tickets exactly as the files define them; the animation computes its shares from this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that the
        shares add up to one; that a plain softmax has a temperature of one; that as shipped
        no ticket reaches the threshold; that with the rule three tickets are answered
        alone; that the temperature never changes the label; and that large scores do not
        overflow. Run your copy and compare its output with the expected output above; they
        must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a student that is right as often as before and
        never sure. Nothing fails: every label is the one that a plain softmax gives. Only
        the share of tickets that pass the threshold shows it, and that share is zero.
      </p>
      <p>
        <strong>What shipped, on the same tickets.</strong> As shipped, 0 of 6 tickets are
        answered alone, and the highest confidence is 0.66. With the rule, 3 of 6, with the
        same six labels.
      </p>
      <p>
        <strong>How it was checked.</strong> The softmax is compared with one made another
        way on 300 seeded sets of scores. The six tickets are tickets of a seeded student,
        with their scores to one decimal: a made-up world in which a student with twelve
        weights is distilled from a teacher at a temperature of 4 and then served on 2,000
        tickets. At every serving temperature its labels are the same, and 81.5 percent of
        them are right. Served at 4, the surest of the 2,000 tickets is 0.863 sure, so none
        is answered alone, and the student says 54.7 percent where it is right 81.5 percent
        of the time. Served at 1, 930 tickets are answered alone, 97.4 percent of them
        right, and the student says 82.2 percent. A second seed shows the same. The limits
        are measured too. A temperature of 2 at serving is wrong by less: 270 tickets are
        answered alone. A threshold moved down to 0.54 on the softened shares gets 930
        tickets back, 856 of them the same ones, with 96.1 percent right. And the rule fits
        a student that was trained to give the shares of its teacher: served with a plain
        softmax, this one gives them to five decimals. A student that is too sure or not
        sure enough for another reason needs a temperature that is fitted on labeled
        tickets.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the temperature of the distillation, the threshold, the
        labels, the scores, <code>softmax</code>, <code>as_shipped</code>,{' '}
        <code>by_the_rule</code>, <code>answer</code>, <code>said</code>, and a
        demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A dictionary of lists, and items in a loop.</strong>{' '}
          <code>for ticket, scores in SCORES.items()</code> gives each name with its list.
        </li>
        <li>
          <strong>A parameter with a default.</strong>{' '}
          <code>def softmax(scores, temperature=1.0)</code>. A call can leave the
          temperature out, hand it over by its place, or hand it over by its name.
        </li>
        <li>
          <strong>max before exp.</strong> The largest score is taken off every score
          first, so that <code>math.exp</code> never gets a large number. The shares are the
          same.
        </li>
        <li>
          <strong>Two loops that build two lists.</strong> First the weights, then each
          weight as a share of their sum.
        </li>
        <li>
          <strong>index of max.</strong> <code>shares.index(max(shares))</code> is the place
          of the largest share.
        </li>
        <li>
          <strong>Three values from one function.</strong>{' '}
          <code>label, sure, alone = answer(...)</code> takes them apart in one line.
        </li>
        <li>
          <strong>A comparison as a value.</strong> <code>shares[best] &gt;= least</code> is
          True or False, and is returned as it is.
        </li>
        <li>
          <strong>True counts as one.</strong> <code>alone_shipped += alone</code> adds one
          for True and nothing for False.
        </li>
        <li>
          <strong>A width in a format.</strong> <code>{'{ticket:<6}'}</code> pads a name to
          six places.
        </li>
        <li>
          <strong>assert with a message.</strong> Six facts about the result are checked
          before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace the softmax</strong> of ticket t1, at a temperature of 1 and of 4.</p>
      <table>
        <thead><tr><th>label</th><th>score</th><th>less the largest</th><th>at 1: e to that power</th><th>share</th><th>at 4: divided by 4, then e</th><th>share</th></tr></thead>
        <tbody>
          <tr><td>billing</td><td>3.6</td><td>0.0</td><td>1.000</td><td>0.99</td><td>1.000</td><td>0.66</td></tr>
          <tr><td>access</td><td>-2.0</td><td>-5.6</td><td>0.004</td><td>0.00</td><td>0.247</td><td>0.16</td></tr>
          <tr><td>bug</td><td>-1.6</td><td>-5.2</td><td>0.006</td><td>0.01</td><td>0.273</td><td>0.18</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> A default of one, because a plain softmax is
        what every caller needs but the training code. The largest score taken off first,
        because e to the power of a large score overflows, and the shares do not change.
        The threshold stays where it was set, because it was set on shares that mean what
        they say. And what shipped stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> A knob that is needed in one place
        gets a default that is right everywhere else. The limits: a plain softmax gives
        honest shares only for a student that learned honest ones. The rule says nothing
        about where the threshold should be. And for a model that writes text, a
        temperature at serving is a choice of its own, about how varied the text should be.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ServingTemperatureViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. A bar is a share of the softmax. The left picture shows one
          ticket, label by label: with a plain softmax one label has nearly all of it, and
          at the temperature of training, 4, the shares move toward one another. The right
          picture shows six tickets, each with its label and two bars for how sure the
          student is of it, and a line at the threshold of 0.90. As shipped, in red, no bar
          reaches the line, so every ticket is marked asks. With the rule, in green, three
          bars pass it and are marked alone. Two lines below say why the labels are the
          same, and how far a label has to lead to pass the threshold at each temperature.
          Lines at the bottom give both results and the result of the practice variation.
          Step through with the buttons. The figure rests for two minutes before it plays
          again, and the motion setting in the site header can slow or stop it. Every result
          comes from the same functions in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The softmax of the training code, temperature and all (what shipped)',
      preferWhen: 'Never at serving: the labels are right, and nothing downstream can trust how sure the student says it is.',
      cost: 'Served at 4, the surest of 2,000 seeded tickets was 0.863 sure, so not one was answered alone.',
    },
    {
      name: 'A plain softmax at serving (this lesson)',
      preferWhen: 'The student was trained to give the shares of its teacher, and something downstream reads how sure it is.',
      cost: 'Nothing at serving. It takes a softmax whose temperature only the training code sets, and a count of the tickets that pass the threshold.',
    },
    {
      name: 'Keep the temperature, and move the threshold',
      preferWhen: 'One threshold is all that reads the shares, and the serving code cannot be changed.',
      cost: 'With the threshold at 0.54, 930 tickets were answered alone again, 96.1 percent of them right where the rule had 97.4. And the shares no longer mean what they say: 54.7 percent where 81.5 were right.',
    },
  ],
};

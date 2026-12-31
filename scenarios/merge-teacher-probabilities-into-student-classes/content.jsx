import CodeBlock from '../../src/components/CodeBlock.jsx';
import LabelMergeViz from './visuals/LabelMergeViz.jsx';
import solutionSource from './python/src/label_merge/solution.py?raw';
import starterSource from './python/src/label_merge/starter.py?raw';
import answerSource from './python/src/label_merge/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s teacher sorts a support ticket into nine fine intents. The student that will run on the
        phone has three classes: billing, access, and bug. To distill, the teacher&apos;s nine probabilities
        have to become three. What shipped took, for each student class, the largest probability among its
        intents, and scaled the three numbers to add up to one. A class whose weight is spread over several
        intents came out too small, and for some tickets the student was taught the wrong class.
      </p>
      <p>
        <strong>The action to practice:</strong> add up the teacher&apos;s probabilities. The rule fits in
        three sentences:
      </p>
      <ul>
        <li>Write down the student class of every teacher label.</li>
        <li>For each student class, add up the teacher&apos;s probabilities for the labels that belong to it.</li>
        <li>Refuse a label that has no class, and probabilities that do not add up to one, so that the student never gets a label that only looks complete.</li>
      </ul>
      <p>
        <strong>Input.</strong> The class of each of nine intents, and the teacher&apos;s probabilities for four
        tickets, inline. Refund, invoice, and dispute are billing. Password, sso, and locked are access. Crash,
        slow, and data loss are bug.
      </p>
      <table>
        <thead><tr><th>ticket</th><th>refund</th><th>invoice</th><th>dispute</th><th>password</th><th>sso</th><th>locked</th><th>crash</th><th>slow</th><th>data loss</th></tr></thead>
        <tbody>
          <tr><td>charged twice, and the invoice is wrong</td><td>0.22</td><td>0.20</td><td>0.18</td><td>0.30</td><td>0.02</td><td>0.01</td><td>0.04</td><td>0.02</td><td>0.01</td></tr>
          <tr><td>cannot sign in after the reset</td><td>0.01</td><td>0.01</td><td>0.00</td><td>0.62</td><td>0.08</td><td>0.25</td><td>0.02</td><td>0.01</td><td>0.00</td></tr>
          <tr><td>the app freezes and then loses my draft</td><td>0.02</td><td>0.01</td><td>0.01</td><td>0.28</td><td>0.02</td><td>0.02</td><td>0.24</td><td>0.20</td><td>0.20</td></tr>
          <tr><td>refund for the outage last week</td><td>0.50</td><td>0.03</td><td>0.02</td><td>0.02</td><td>0.01</td><td>0.01</td><td>0.20</td><td>0.18</td><td>0.03</td></tr>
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
        Change one behavior. The worked example merges probabilities. Many teachers hand over logits, the
        numbers before the softmax, and adding logits up is not the same as adding probabilities up. Write{' '}
        <code>merge_logits</code>: it returns one logit for each student class, such that the softmax of the
        merged logits is exactly what <code>merge</code> gives for the softmax of the teacher&apos;s logits. The
        file below has the class map and the <code>merge</code> of the worked solution, the teacher&apos;s
        logits for one ticket, a softmax, a version of the new function that adds the logits up, and a check
        at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> A probability is the exponential of a logit, divided by a total that is the same
        for every class. So add up <code>math.exp(logit)</code> for the intents of a class, as{' '}
        <code>merge</code> adds up probabilities, and take <code>math.log</code> of each sum at the end.
      </p>
      <p>
        <strong>Expected result.</strong> For the ticket in the file: billing 0.60, access 0.33, and bug 0.07,
        the same as from the probabilities. Adding the logits up gives billing 0.99.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The first loop is the loop of <code>merge</code>, with one change: what is added up is the
          exponential of the logit. The second loop takes the logarithm of each sum, which brings the result
          back to the scale of logits. Why the logits themselves cannot be added: a sum of logits is the
          logarithm of a product, so adding them up multiplies the probabilities of the three intents, and a
          class with three moderate intents beats everything, here with 0.99. And the logarithm of the mean
          would be wrong as well, as soon as the classes differ in size: six equally likely intents have twice the
          weight of three of them. For very large logits the exponential overflows; then take the largest
          logit of a class out first, and add it back after the logarithm. Everything outside the marked
          region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/label_merge/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: the student class of each of nine teacher intents, the teacher\'s probabilities for four tickets, merge (the sum over the intents of each class, with two refusals), merge_by_max (what shipped), top (the class with the largest probability), show, and a demonstration that prints both results for each ticket, how many tickets get the wrong class, the largest gap, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/label_merge/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s class map and merge, the teacher\'s logits for one ticket, a softmax, a merge_logits that adds the logits up, and a check for it. Prints NOT OK until the merged logits give the merged probabilities.' },
    { path: 'python/src/label_merge/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every merged probability against an independent sum that goes through the student classes one at a time, that merging in two stages is merging once, the two refusals, what shipped, and the practice variation with two wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/tickets.json', role: 'fixture', language: 'json',
      description: 'The class map, the four tickets, and the logits of the practice exactly as the lesson files define them, and the count from two thousand random teacher outputs drawn with a seeded generator; the animation runs on this copy, and a test pins it to the files and draws the outputs again.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of tickets that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of tickets; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: for the first ticket, billing
        adds up to 0.60 and is the top class; the three merged probabilities still add up to one; and what
        shipped gives the wrong class for exactly two of the four tickets. Run your copy and compare its output
        with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure cases</strong> are a teacher label that has no student class, and probabilities
        that do not add up to one. <code>merge</code> raises a <code>ValueError</code> for each. The first
        happens when the teacher gets a new intent, and skipping that label would leave its weight out of the
        student&apos;s label. The second happens when only the top few of the teacher&apos;s probabilities were
        kept: three of them that add up to 0.72 would become a label that adds up to 0.72.
      </p>
      <p>
        <strong>What shipped, on the same tickets.</strong> The wrong class for two of four, and a probability
        that is off by up to 20.7 points. Where the class is right it can still carry the wrong weight: 0.69
        for billing where the teacher says 0.55. What shipped also adds up to one, which is why nobody
        noticed. It is right when every class has a single intent, and can go wrong when the weight of a class is
        spread over several.
      </p>
      <p>
        <strong>How it was checked.</strong> On three hundred seeded random teacher outputs and random
        students of one to five classes, every merged probability equals an independent sum that goes through
        the classes one at a time, and the total stays one. Merging in two stages gives what merging once
        gives. On two thousand random teacher outputs, what shipped changes the top class for 360 of them,
        18%. Flat outputs are changed more often than peaked ones, 457 against 185. And when one class has
        five intents and two classes have one each, the class with five gets 16 points less than the teacher
        gives it, on average.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: a map from intents to classes, four tickets, the function that adds up,
        the function that shipped, two small helpers, and a demonstration. Here is its Python, construct by
        construct.
      </p>
      <ol>
        <li>
          <strong>A dictionary that maps one name to another.</strong> <code>CLASS_OF</code> answers one
          question: which student class does this intent belong to? <code>class_of[label]</code> looks it up.
        </li>
        <li>
          <strong>Names paired with numbers.</strong> <code>dict(zip(CLASS_OF, values))</code> walks through the
          keys of the map and a list of nine numbers side by side, and makes a dictionary from intent to
          probability.
        </li>
        <li>
          <strong>A running sum.</strong> <code>merged.get(coarse, 0.0) + share</code> reads the sum so far,
          or 0.0 the first time a class is seen, and adds to it.
        </li>
        <li>
          <strong>Asking whether a key is there.</strong> <code>label not in class_of</code> is true for a
          label the map does not have, and the <code>raise</code> under it names that label.
        </li>
        <li>
          <strong>Comparing numbers with fractions.</strong> 0.22 plus 0.20 plus 0.18 is not exactly 0.6 in a
          computer. <code>math.isclose</code> asks whether two numbers are equal up to such a rounding, and{' '}
          <code>abs_tol</code> says how far apart they may be.
        </li>
        <li>
          <strong>The key with the largest value.</strong> <code>max(shares, key=shares.get)</code> goes
          through the keys and compares them by what <code>shares.get</code> returns for each: their values.
        </li>
        <li>
          <strong>Changing values in a loop over keys.</strong> In <code>merge_by_max</code>, the loop{' '}
          <code>for coarse in best</code> gives every value a new number. That is allowed, because no key is
          added or taken away.
        </li>
        <li>
          <strong>Parts of a line.</strong> <code>show</code> collects pieces of text in a list and glues them
          with <code>&quot;, &quot;.join(parts)</code>.
        </li>
      </ol>
      <p><strong>Trace the first ticket</strong> through both functions.</p>
      <table>
        <thead><tr><th>class</th><th>the teacher&apos;s intents</th><th>added up</th><th>largest</th><th>largest, scaled</th></tr></thead>
        <tbody>
          <tr><td>billing</td><td>0.22, 0.20, 0.18</td><td>0.60</td><td>0.22</td><td>0.39</td></tr>
          <tr><td>access</td><td>0.30, 0.02, 0.01</td><td>0.33</td><td>0.30</td><td>0.54</td></tr>
          <tr><td>bug</td><td>0.04, 0.02, 0.01</td><td>0.07</td><td>0.04</td><td>0.07</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> A sum, because the chance that a ticket is about billing is the
        chance that it is a refund, or an invoice, or a dispute, and for labels that exclude each other those
        chances add. The map is data and not code, so a new intent is one more line, and an intent that
        nobody mapped is an error and not a silent loss. The total is checked before anything is merged,
        because a sum keeps whatever total it is given. And <code>merge_by_max</code> stays in the file,
        because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When categories are made coarser, add. The same holds
        for the buckets of a histogram, for the slices of an evaluation, and for the probabilities of several
        spellings of one answer. The limits: the sum is right when the teacher&apos;s labels exclude each
        other, as the outputs of a softmax do. When a teacher scores every label by itself, the numbers need not add up to one. The function <code>merge</code> refuses them if the total is off. Every intent has to belong to exactly one
        class; an intent that belongs half to one and half to another needs weights, which this map cannot
        hold. The student&apos;s classes have to be made of the teacher&apos;s intents, and when they cut
        across them, no map exists. And the merged label is only as good as the teacher&apos;s probabilities.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <LabelMergeViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own tickets at a reading pace: about thirty-five seconds
          in all. Nine bars grow at the top, one after another: the teacher&apos;s probabilities for the first
          ticket, in three groups of three, one group for each class of the student. First an amber outline
          closes in on the largest bar of each group, and three amber bars grow under them to show what shipped
          made of those: access comes out on top, and a ring marks it. Then the bars of billing are added up, a
          green ring closing on each in turn, and the sum drops in under the group in green, with a green bar
          for the student above the amber one. Access and bug follow. Two lines then drop in to state the class
          the student is taught and the class it was taught as shipped, while rings mark the two answers and
          the largest piece of each class. The four tickets rise into a table that shows both results for each,
          with the two wrong classes marked in red. The last two steps give the count from two thousand random
          teacher outputs and state the practice variation, rings marking the parts they name. Step through with
          the buttons. The figure rests for two minutes before it plays again, and the motion setting in the
          site header can slow or stop it. Every result comes from the same functions run in the browser and
          is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The largest intent of each class, scaled to add up to one (what shipped)',
      preferWhen: 'Every student class has exactly one teacher label. Then it is the same as adding up.',
      cost: 'A class whose weight is spread comes out too small. Here that is the wrong class for 2 of 4 tickets, and for 18% of two thousand random teacher outputs.',
    },
    {
      name: 'Add up the probabilities of each class (this lesson)',
      preferWhen: 'The teacher\'s labels exclude each other, and every one of them belongs to exactly one class of the student.',
      cost: 'It needs a complete map, and it stops at a teacher label that nobody has mapped, until someone decides where that label belongs.',
    },
    {
      name: 'Ask the teacher again, with the student\'s classes as its labels',
      preferWhen: 'The student\'s classes cut across the teacher\'s intents, so that no map exists, or the teacher is a prompted model whose labels you can change.',
      cost: 'A second pass of the teacher over all the data, and two sets of labels for the same tickets that do not always agree.',
    },
  ],
};

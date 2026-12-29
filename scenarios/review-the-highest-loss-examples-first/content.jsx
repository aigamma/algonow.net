import CodeBlock from '../../src/components/CodeBlock.jsx';
import LossReviewViz from './visuals/LossReviewViz.jsx';
import solutionSource from './python/src/loss_review/solution.py?raw';
import starterSource from './python/src/loss_review/starter.py?raw';
import answerSource from './python/src/loss_review/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import examplesFixture from './python/fixtures/examples.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit is about to fine-tune a model on messages that contractors have labeled as bug,
        billing, or account. Some labels are wrong, and there is time to review only a few
        examples before the run. What shipped reviewed the first rows of the file. It found one
        wrong label, and the run went ahead with the others still in the set.
      </p>
      <p>
        <strong>The action to practice:</strong> review the examples with the highest loss first.
        The rule fits in three sentences:
      </p>
      <ul>
        <li>Ask a model that has not trained on these examples how probable it finds each label.</li>
        <li>The loss of an example is minus the logarithm of that probability: low where the model agrees with the label, and high where it is sure of another class.</li>
        <li>Review from the highest loss down, as far as the time reaches. The loss says where to look, and a person decides.</li>
      </ul>
      <p>
        <strong>Input.</strong> Twelve examples, each with its label and the probability that the
        last checkpoint gives each of the three classes, and time to review four. The file also
        holds the numbers of the three examples whose label a full review later found to be wrong.
        They are used only to count what each review finds. All of it is inline.
      </p>
      <table>
        <thead><tr><th>example</th><th>label</th><th>the checkpoint gives</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>bug</td><td>bug 0.86, billing 0.08, account 0.06</td></tr>
          <tr><td>2</td><td>billing</td><td>bug 0.91, billing 0.05, account 0.04</td></tr>
          <tr><td>5</td><td>account</td><td>bug 0.55, billing 0.15, account 0.30</td></tr>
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
        Change one behavior. The review list tells a reviewer where to look, but not what the
        model would have said. In the practice file the list has one more column for that. As the
        file is written, <code>suggested</code> gives a question mark for every example. Change
        it so that it returns the class that the model gives the highest probability, and that
        probability. Of several classes with the highest probability, it returns the first one in
        the dictionary. The file below has the examples, <code>loss</code>,{' '}
        <code>ranked</code>, <code>suggested</code> as shipped, and three checks at the bottom; as
        shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>max</code> takes a key, like <code>sort</code>. With a
        dictionary as its first argument, <code>max</code> goes through the names of the classes.
      </p>
      <p>
        <strong>Expected result.</strong> For example 7 the model says account, at 0.88, and for
        example 5 it says bug, at only 0.55.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          Two lines: <code>max</code> with a key finds the name, and the dictionary gives its
          probability. There are three mistakes to look for. <code>max(probabilities)</code>{' '}
          without a key compares the names, and returns the last one in the alphabet.{' '}
          <code>min</code> in place of <code>max</code> returns the class that the model finds
          least probable. And a loop that takes over on <code>{'>='}</code> returns the last of
          two equal classes, where <code>max</code> returns the first. The number beside the name
          matters to the reviewer: account at 0.88 is a strong hint that the label is wrong, and
          bug at 0.55 is a doubt. Everything outside the marked region is the practice file
          unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/loss_review/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: twelve labeled examples with the probabilities of a checkpoint, loss (minus the logarithm of the probability of the label), ranked (the highest loss first), first_in_file (what shipped: the first rows), highest_loss (the examples to review), found and told for the output, and a demonstration. Runs alone.' },
    { path: 'python/src/loss_review/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the examples, loss, ranked, suggested as shipped, and three checks. Prints NOT OK until the review list shows the class that the model gives the highest probability.' },
    { path: 'python/src/loss_review/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every loss against one made another way, with a logarithm in base two, and every ranking against two stable sorts, what shipped, what the same time finds by loss, that a high loss is not a verdict, that the order of the file does not change what the loss finds, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/examples.json', role: 'fixture', language: 'json', source: examplesFixture,
      description: 'The twelve examples, the numbers of the wrong labels, and the time to review exactly as solution.py defines them; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the four examples
        with the highest loss are 7, 2, 10, and 5; the first rows hold one wrong label and the
        highest losses hold all three; the label of example 5 is right, although its loss is the
        fourth highest; and the loss is 0 for a label that the model is sure of, and above 20 for
        a label that it gives a probability of 0. Run your copy and compare its output with the
        expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a wrong label that is not in the first rows. Example
        7 is labeled bug, and the checkpoint gives account 0.88. Example 10 is labeled account,
        and the checkpoint gives billing 0.80. A review of the first four rows sees neither.
      </p>
      <p>
        <strong>What shipped, on the same examples.</strong> The first four rows hold 1 of the 3
        wrong labels, and the four highest losses hold 3 of 3. In the order of the file, the last
        wrong label is found with the tenth review.
      </p>
      <p>
        <strong>How it was checked.</strong> Every loss is compared with one made another way,
        with a logarithm in base two, and every ranking with two stable sorts. Then a seeded set
        of 1,000 labeled points, three classes around three centers, with 48 labels flipped to
        another class. The model that scores an example has not seen it: the class centers for
        one half of the set come from the other half. With time to review 50, the order of the
        file finds 2 of the 48 wrong labels, and the highest loss finds 37. The first 25 places
        of the list are all wrong labels, and a review of 100 finds 41. The model prefers another
        class than the label for 155 examples; taken in the order of the file and not by loss,
        the first 50 of those hold 16 wrong labels. For 41 of the 48 wrong labels the model names
        the true class. Three wrong labels are ones that the model agrees with, and they stand at
        the places 148, 212, and 303. A model that knows the set by heart is no use: one nearest
        neighbor, with each example as its own neighbor, gives every label the same loss, and
        the list is the order of the file again. A second annotator, who also gets about one
        label in twenty wrong, disagrees with the file on 90 examples, and those hold all 48
        wrong labels, at the price of 1,000 more labels.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the examples, <code>loss</code>, <code>ranked</code>, the
        two ways to choose what is reviewed, two small functions for the output, and a
        demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A pair with a dictionary in it.</strong> Each example is a tuple: its label,
          and a dictionary from the name of a class to the probability that the checkpoint gives
          it.
        </li>
        <li>
          <strong>A set, and the word in.</strong> <code>{'WRONG = {2, 7, 10}'}</code> is a set,
          and <code>number in WRONG</code> asks whether a number is in it.
        </li>
        <li>
          <strong>math.log, with a floor.</strong> <code>import math</code> brings in the natural
          logarithm. <code>math.log(0)</code> raises a <code>ValueError</code>, so{' '}
          <code>max(probabilities[label], FLOOR)</code> never hands it less than the floor. A
          probability of exactly 1 gives <code>-0.0</code>, which equals 0.
        </li>
        <li>
          <strong>A lookup that fails on purpose.</strong> <code>probabilities[label]</code>{' '}
          raises a <code>KeyError</code> for a label that is not a class. That is an error of
          another kind, and it is not ranked.
        </li>
        <li>
          <strong>enumerate from one, with a pair in the for line.</strong>{' '}
          <code>for number, (label, probabilities) in enumerate(examples, start=1)</code> numbers
          the examples from 1 and takes each one apart.
        </li>
        <li>
          <strong>A sort key of two parts.</strong>{' '}
          <code>scored.sort(key=lambda pair: (-pair[0], pair[1]))</code> sorts by the loss, and
          the minus sign puts the highest first. Of equal losses the lower number comes first.
        </li>
        <li>
          <strong>A slice for the first few.</strong> <code>ranked(examples)[:budget]</code> is
          the top of the list, and a slice does not fail when the list is shorter.
        </li>
        <li>
          <strong>range as a list.</strong>{' '}
          <code>list(range(1, min(budget, len(examples)) + 1))</code> is the numbers from 1 up
          to the budget, and no more numbers than there are examples.
        </li>
        <li>
          <strong>join needs strings.</strong> <code>str(number)</code> turns each number into
          text, and <code>{'" ".join(words)'}</code> puts a space between them.
        </li>
        <li>
          <strong>A value chosen in one line.</strong>{' '}
          <code>{'note = "..." if number in WRONG else ""'}</code> picks one of two strings.
        </li>
        <li>
          <strong>print with two values.</strong> <code>print</code> writes them with a space
          between, which keeps a long line of code short.
        </li>
        <li>
          <strong>assert with a message.</strong> Four facts about the result are checked before{' '}
          <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace four examples</strong> from the label to the place in the list.</p>
      <table>
        <thead><tr><th>example</th><th>label</th><th>the checkpoint gives it</th><th>loss</th><th>place</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>bug</td><td>0.86</td><td>0.151</td><td>10</td></tr>
          <tr><td>2</td><td>billing</td><td>0.05</td><td>2.996</td><td>2</td></tr>
          <tr><td>5</td><td>account</td><td>0.30</td><td>1.204</td><td>4</td></tr>
          <tr><td>7</td><td>bug</td><td>0.03</td><td>3.507</td><td>1</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The loss is a number that a training run computes
        for every example anyway, so the list costs nothing new. For the order alone, one minus
        the probability would do as well: any score that falls as the probability rises gives
        the same list. The checkpoint must not have trained on these examples, because a model
        can learn a wrong label along with the right ones, and then it finds that label
        probable. The floor
        keeps the logarithm defined. Of equal losses the earlier example comes first, so the list
        is the same on every run. The set of wrong labels is known only afterwards: no function
        reads it to rank, and it serves only to count. And <code>first_in_file</code> stays in
        the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Spend a short review where a model that
        has not seen the data is most surprised by it. The limits: a high loss is a place to
        look, and not a verdict. Example 5 has the fourth highest loss and a right label: the
        model is unsure there. A wrong label that the model agrees with has a low loss, and no
        ranking by loss finds it. That holds for every mistake that annotators make the same way
        each time, because the model learns it. The top of the list also says nothing about how
        many labels are wrong in all: for that number, review a random sample. And a class that
        is hard for the model has higher losses throughout, so the list can lean toward it.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <LossReviewViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own examples at a reading pace: about
          thirty-one seconds in all. The twelve examples are listed twice. A row has the number
          of an example, its label, the probability that the model gives the label, and a bar for
          its loss. On the left the examples stand in the order of the file. A red line marks the
          first four, which were reviewed as shipped, and one of them, example 2, has a wrong
          label. On the right the same examples are sorted by loss, highest first. A green line
          marks the first four: examples 7, 2, and 10, which have a wrong label, and example 5,
          whose label is right. Lines at the bottom give both results and the result of the
          practice variation. In motion, each row fades and rises in after the one before it, the
          bars of the losses grow, the lines beside the reviewed rows grow down, rings close on
          the loss of the first example, on the highest loss, and on each wrong label that a
          review finds, and every text rises in. Step through with the buttons. The figure rests
          for two minutes before it plays again, and the motion setting in the site header can
          slow or stop it. Every result comes from the same functions run in the browser and is
          compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The first rows, or a random sample (what shipped)',
      preferWhen: 'The question is how many labels are wrong in all: a random sample answers that, and the top of a ranking does not.',
      cost: 'It finds wrong labels only as often as they occur: 2 of 48 in a review of 50 in the measurement, where the highest loss found 37.',
    },
    {
      name: 'The highest loss first (this lesson)',
      preferWhen: 'The time to review is short, and there is a model that has not trained on these examples.',
      cost: 'It is blind to a wrong label that the model agrees with, 3 of 48 in the measurement, and 13 of the 50 reviews went to labels that were right.',
    },
    {
      name: 'A second annotator for every example',
      preferWhen: 'No model can be trusted yet, or the mistakes are of a kind that a model would learn.',
      cost: 'Every example is labeled twice: in the measurement 1,000 more labels for 90 disagreements, which held all 48 wrong labels.',
    },
  ],
};

import CodeBlock from '../../src/components/CodeBlock.jsx';
import ClassWeightsViz from './visuals/ClassWeightsViz.jsx';
import solutionSource from './python/src/class_weights/solution.py?raw';
import starterSource from './python/src/class_weights/starter.py?raw';
import answerSource from './python/src/class_weights/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import ticketsFixture from './python/fixtures/tickets.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit fine-tunes a classifier that says whether a support ticket needs a person. One
        ticket in ten does. The run kept the checkpoint with the lowest evaluation loss, and that
        checkpoint flags nothing: it gives every ticket a chance near one in ten, which is a low
        loss on the eighteen tickets that need nobody and a high loss on only two. It was 90
        percent accurate and useless.
      </p>
      <p>
        <strong>The action to practice:</strong> weight the loss by the frequency of each class.
        The rule fits in three sentences:
      </p>
      <ul>
        <li>The weight of a class is the number of examples, divided by the number of classes times the count of that class, so that every class weighs the same in total.</li>
        <li>The loss is the weighted mean: the loss of each example times the weight of its class, over the sum of those weights.</li>
        <li>The weights change what the model is asked for, so its chance is no longer a rate, and a checkpoint is judged by what it finds and not by its accuracy.</li>
      </ul>
      <p>
        <strong>Input.</strong> Twenty tickets with their labels, and the chance of{' '}
        <em>needs a person</em> that each of two checkpoints gives to each ticket. All of it is
        inline.
      </p>
      <table>
        <thead><tr><th>checkpoint</th><th>the 18 that need nobody</th><th>the 2 that need a person</th></tr></thead>
        <tbody>
          <tr><td>step 300</td><td>a chance of 0.05 to 0.15</td><td>0.15 and 0.20</td></tr>
          <tr><td>step 500</td><td>0.10 or 0.20 for fifteen, and 0.55 for three</td><td>0.60 and 0.55</td></tr>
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
        Change one behavior. Full weights find both tickets and raise three false alarms, and the
        team wants a dial between no weights and full weights. The usual one is a power: each
        weight of the worked example is raised to a power between 0 and 1. A power of 1 leaves
        the weights as they are, a power of 0 makes every weight 1, and a power of one half takes
        the square root. As the practice file is written, <code>class_weights</code> does not look
        at the power. Change it so that the weight of a class is the weight of the worked
        example, raised to the power. The file below has the tickets, the functions of the worked
        example, <code>class_weights</code> as shipped, and four checks at the bottom; as shipped
        it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Two stars raise a number to a power, and the brackets decide what
        is raised: <code>(a / b) ** power</code>.
      </p>
      <p>
        <strong>Expected result.</strong> With a power of one half the weights are 0.75 and 2.24,
        one chance for every ticket does best at 0.25, and step 500 is still kept.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One pair of brackets and two stars. The brackets matter: without them the power would
          raise only the lower part of the fraction. There are three mistakes to look for: the
          square root written into the function, where it should follow the power; a straight
          line between no weights and full weights, which is not the square root at one half; and
          the number of classes taken to be two. The power is a dial. At 0 it is the plain loss,
          at 1 the full weights, and at one half the best single chance is 0.25, where the rate is
          0.10 and the full weights say 0.50. In the measurement below, the square roots find 77
          of the 189 tickets with 141 false alarms, between the plain fit, with 18 and 4, and the
          full weights, with 152 and 884. Everything outside the marked region is the practice
          file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/class_weights/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: twenty tickets with the chance that each of two checkpoints gives them, cross_entropy (the loss of one ticket), class_weights (the weight of each class), loss_shipped (what shipped: the plain mean), loss_weighted (the weighted mean), best_constant (the one chance that does best for every ticket), flags (what a checkpoint does at the threshold), and a demonstration that prints both losses of each checkpoint and the one that each loss keeps. Runs alone.' },
    { path: 'python/src/class_weights/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the tickets, the functions of the worked example, class_weights as shipped with a power that it does not look at, and four checks. Prints NOT OK until the weight of a class is raised to the power.' },
    { path: 'python/src/class_weights/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the loss of one ticket, the weights for two and three classes, both mean losses against losses found another way class by class, the best single chance against a search, what each checkpoint flags, the limits of the weights, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/tickets.json', role: 'fixture', language: 'json', source: ticketsFixture,
      description: 'The twenty tickets and the threshold exactly as solution.py defines them, with the three powers of the practice variation; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the plain loss
        keeps step 300 and the weighted loss keeps step 500; the two classes weigh the same in
        total; with a weight of 1 for both classes the weighted mean is the plain mean; and under
        the weights, the one chance that does best for every ticket is one half. Run your copy and
        compare its output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a checkpoint that learned the rate and nothing else.
        Step 300 gives no ticket more than 0.20, so it flags none: 18 of 20 decisions are right,
        and both tickets that matter are missed. Its plain loss is 0.271, lower than the 0.325 of
        step 500, which finds both.
      </p>
      <p>
        <strong>What shipped, on the same tickets.</strong> By the plain loss, and by accuracy,
        90.0 against 85.0 percent, step 300 is ahead. By the weighted loss, 0.930 against 0.427,
        step 500 is.
      </p>
      <p>
        <strong>How it was checked.</strong> Every loss is compared with one found another way,
        class by class, and the best single chance with a search over 999 values, on seeded sets
        of labels and chances. Then a small classifier is fitted to 4,000 seeded tickets, 190 of which need a
        person, and tested on 4,000 others, with 189. Fitted to the plain loss, it flags 22
        tickets and finds 18 of the 189, 9.5 percent, at 95.6 percent accuracy. Its mean chance is
        0.046, which is the rate. Fitted to the full weights, it finds 152, 80.4 percent, and
        raises 884 false alarms, on 23.2 percent of the tickets that need nobody. Its accuracy is
        77.0 percent, and its mean chance is 0.330, seven times the rate: among the 645 tickets
        to which it gives a chance of 0.4 to 0.6, 28 need a person, 4.3 percent. With the square
        roots of the weights it finds 77 and raises 141 false alarms. And the plain fit with its
        threshold moved from 0.5 down to the rate decides like the full weights for 3,999 of the
        4,000 tickets.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: twenty tickets, the loss of one ticket, the weights, the two
        mean losses, the best single chance, the flags, and a demonstration. Here is its Python,
        construct by construct.
      </p>
      <ol>
        <li>
          <strong>import math.</strong> <code>math.log(chance)</code> is the natural logarithm,
          and the minus in front makes the loss a positive number.
        </li>
        <li>
          <strong>Rows of four.</strong> <code>for ticket, label, early, late in TICKETS</code>{' '}
          takes each row apart into four names.
        </li>
        <li>
          <strong>Counting with get.</strong> <code>counts[label] = counts.get(label, 0) + 1</code>{' '}
          counts each label, starting from 0 the first time it is seen.
        </li>
        <li>
          <strong>One dictionary from another.</strong> <code>for label in counts</code> goes over
          the labels that were counted, and gives each its weight.
        </li>
        <li>
          <strong>zip.</strong> <code>for label, chance in zip(labels, chances)</code> walks two
          lists side by side.
        </li>
        <li>
          <strong>Two sums and a division.</strong> One sum adds the weighted losses, the other
          adds the weights, and the weighted mean is the first over the second.
        </li>
        <li>
          <strong>Three results.</strong> <code>return found + false_alarms, found, false_alarms</code>{' '}
          gives three numbers, and <code>flags(...)[1]</code> picks the second.
        </li>
        <li>
          <strong>sum on a list.</strong> <code>sum(labels)</code> counts the ones, because the
          labels are 0 and 1.
        </li>
        <li>
          <strong>min with a key.</strong> <code>min(plain, key=plain.get)</code> gives the name
          whose value is lowest: the checkpoint that the loss keeps.
        </li>
        <li>
          <strong>Formats.</strong> <code>{':.3f'}</code> writes three decimals, and{' '}
          <code>{':.1%'}</code> writes a share as a percentage.
        </li>
      </ol>
      <p><strong>Trace the two checkpoints</strong> through both losses.</p>
      <table>
        <thead><tr><th>checkpoint</th><th>loss of the 18</th><th>loss of the 2</th><th>plain mean</th><th>weighted mean</th><th>finds</th></tr></thead>
        <tbody>
          <tr><td>step 300</td><td>1.906</td><td>3.507</td><td>0.271</td><td>0.930</td><td>0 of 2</td></tr>
          <tr><td>step 500</td><td>5.389</td><td>1.109</td><td>0.325</td><td>0.427</td><td>2 of 2</td></tr>
        </tbody>
      </table>
      <p>
        The plain mean adds the two sums and divides by 20. The weighted mean multiplies the first
        by 0.556 and the second by 5 before it adds them, and divides by the sum of the weights,
        which is 20 as well.
      </p>
      <p>
        <strong>Why these decisions.</strong> The loss is the instruction that training follows,
        and the number that picks the checkpoint. Added up plainly, it says: be right about the
        many. The weight is the inverse of the frequency, so that each class weighs the same in
        total: it is the formula that scikit-learn calls balanced, and the weighted mean divides
        by the sum of the weights, as the cross entropy of PyTorch does when it is given class
        weights. The weights are counted once, on the labels of the training set, and not on each
        batch, since a batch without a rare example would have no weight for it.{' '}
        <code>best_constant</code> shows what a loss asks for without training anything. And{' '}
        <code>loss_shipped</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When a class is rare and matters, say so in
        the loss, and judge by what is found. The limits: a model trained with weights gives a
        chance that is no longer a rate. It says one half where four tickets in a hundred need a
        person, so the chance must not be shown as a probability. The weights buy what is found
        with false alarms, and whether that is a good trade is a question of what each costs; a
        power is the dial. A plain fit with a lower threshold decides almost alike and keeps its
        chances honest, so weights are for the model that never learns the rare class, and for the
        checkpoint that is chosen by loss. One example of a class gets a very large weight, and
        its noise with it. And accuracy is the wrong number here: report what is found, and what
        is flagged falsely.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ClassWeightsViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own twenty tickets at a reading pace: about
          thirty-one seconds in all. The tickets stand side by side, and the two that need a
          person are marked. A dot for each ticket shows the chance that the checkpoint of step
          300 gives it, all of them low. Then the dots of step 500 appear, with a line at one
          half: five dots are on or above it, both tickets that need a person and three others.
          Below, the loss of each checkpoint is a bar of two parts, what the eighteen tickets add
          and what the two add. Added up plainly, step 300 has the shorter bar and is kept. Then
          the weights are written, the bars are drawn again with them, and the part of the two
          tickets is now the larger one: step 500 has the shorter bar and is kept. Lines at the
          bottom sum up each way, and the last step gives the result of the practice variation.
          In motion, each dot of step 500 glides from its chance at step 300, and each bar grows
          from its start, the part of the eighteen first. Step through with the buttons. The
          figure rests for two minutes before it plays again, and the motion setting in the site
          header can slow or stop it. Every result comes from the same functions run in the
          browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The plain mean of the losses (what shipped)',
      preferWhen: 'The classes are about the same size, or the chance itself is the product and has to be a true rate.',
      cost: 'A rare class hardly counts: fitted to it, the classifier found 9.5 percent of the tickets that need a person, at 95.6 percent accuracy.',
    },
    {
      name: 'Weights by the inverse of the class frequency (this lesson)',
      preferWhen: 'A rare class matters, and the model is judged at a fixed threshold or its checkpoint is chosen by loss.',
      cost: 'False alarms, 884 where the plain fit raised 4, and a chance that is no longer a rate: one half meant 4.3 percent.',
    },
    {
      name: 'The plain loss, and a threshold at the rate',
      preferWhen: 'The model already ranks the tickets well and only the decision is wrong: it decided like the full weights for 3,999 of 4,000 tickets, and its chances stay honest.',
      cost: 'It does not help a model that never learned the rare class, the threshold has to be chosen on other tickets than it is reported on, and a loss that picks the checkpoint still prefers the one that finds nothing.',
    },
  ],
};

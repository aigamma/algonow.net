import CodeBlock from '../../src/components/CodeBlock.jsx';
import SoftTargetViz from './visuals/SoftTargetViz.jsx';
import solutionSource from './python/src/soft_target/solution.py?raw';
import starterSource from './python/src/soft_target/starter.py?raw';
import answerSource from './python/src/soft_target/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import targetsFixture from './python/fixtures/targets.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit fine-tuned the classifier that routes support tickets to four
        queues, and let the run go on for as long as the training loss fell.
        The model came out far surer than it was right, and a rule that
        trusts a sure answer sent tickets to the wrong queue. As shipped,
        the target of a ticket is all on its label. Against that target the
        loss falls for as long as the model grows surer, so training has no
        place to stop. In the measurement below, a small classifier trained
        this way was 81.1% sure on average and right for 65.7% of the
        tickets.
      </p>
      <p>
        <strong>The action to practice:</strong> soften the training target.
        The rule fits in three sentences:
      </p>
      <ul>
        <li>A soft share of the target, here 0.1, is spread evenly over all the classes, and the label gets the rest.</li>
        <li>With four classes that is 0.925 for the label and 0.025 for each other class.</li>
        <li>Against that target the loss is lowest when the model says exactly that, so training comes to rest there.</li>
      </ul>
      <p>
        <strong>Input.</strong> One ticket of the class billing among four
        classes, a soft share of 0.1, five shares for a table of losses, and
        four numbers of training steps. All of it is inline.
      </p>
      <table>
        <thead><tr><th>class</th><th>target as shipped</th><th>target, softened</th></tr></thead>
        <tbody>
          <tr><td>billing, the label</td><td>1.000</td><td>0.925</td></tr>
          <tr><td>each other class</td><td>0.000</td><td>0.025</td></tr>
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
        Change one behavior. The classes are not equally common: of 1,000
        training tickets 700 are billing tickets, and 30 belong to the class
        other. As shipped, <code>target</code> spreads the soft share
        evenly, so every ticket gives 0.025 to the class other, and on
        average the targets say 5.2% for a class that is 3.0% of the
        tickets. Change <code>target</code> so that the soft share is
        spread by the share of each class among the tickets. The label
        still gets all the rest. The file below has the four counts and
        four checks at the bottom; as shipped it prints <code>NOT OK</code>{' '}
        and stops.
      </p>
      <p>
        <strong>Expected result.</strong> other is 3.0% of the tickets, and the targets give it 3.0% on average
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The loop turns each count into its share of the tickets and
          gives the class that share of the soft part. The label then gets
          the rest on top, with <code>+=</code>, so that a target still
          adds up to one. <code>sum(counts)</code> is worked out once,
          before the loop, and tickets of no class are refused, since
          nothing can be divided by none. Averaged over all tickets, these
          targets say for each class exactly its share. In the measurement
          the classes come at 70, 20, 7 and 3 in 100 tickets. With the even
          spread the model said 5.4% on average for the rarest class, which
          was 2.9% of the tickets it had not seen; with the answer it said
          3.5%. The price: the model is surer, 84.6% where it is right for
          80.8%, since a ticket of the common class now has a target of
          0.970. Everything outside the marked region is the practice file
          unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/soft_target/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own ticket, soft share and numbers of steps. Runs alone.' },
    { path: 'python/src/soft_target/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until target spreads the soft share by the share of each class.' },
    { path: 'python/src/soft_target/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function by hand and on small inputs made for one purpose each, holds the training of one ticket against a second calculation, and checks the practice variation with five wrong versions of it. The same targets in the training of a small classifier on seeded tickets are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/targets.json', role: 'fixture', language: 'json', source: targetsFixture,
      description: 'The classes, the soft share, the shares and the numbers of steps as the file defines them, the gaps at which the animation draws the loss, and the tickets of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        the softened loss is lowest at the target, 0.925; that a target adds
        up to one; that what a model says adds up to one; that scores of a
        thousand are no trouble; that saying the target costs least; and
        that softened, training comes to rest at the target, while as
        shipped the model is still short of certain. Run your copy and
        compare its output with the expected output above; they must match
        line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a training loss that looks like
        progress. The loss fell at every step, and a falling loss is what a
        run is watched for. Nothing fails. For a while the model gets more
        answers right, and after that it only grows surer of the same
        answers: against a target of one and nothing, the loss can always
        fall a little more by saying the same thing more loudly.
      </p>
      <p>
        <strong>What shipped, on the same ticket.</strong> As shipped the
        loss is 0.0780 when the model is 92.5% sure and 0.0010 at 99.9%,
        and after 3,000 steps the model is 99.95% sure. Softened, the loss
        is 0.3488 at 92.5% and 0.6014 at 99.9%, and the model is 92.50%
        sure after 300 steps and after 3,000.
      </p>
      <p>
        <strong>How it was checked.</strong> The measurement trains a small
        classifier, with a score for each of four classes, on 40 seeded
        tickets and asks it about 600 that it has not seen, 24 times over.
        The tickets are made up, and no model can tell their classes apart
        every time. With targets that are all on the label the model was
        81.1% sure on average and right for 65.7%: 15.4 points too sure.
        With four times as many steps it was 18.9 points too sure, and its
        loss on the unseen tickets rose from 1.047 to 1.304. With a soft
        share of 0.1 it was 70.2% sure and right for 66.0%: 4.2 points too
        sure, and 4.4 with four times as many steps.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the classes and the numbers of the
        lesson, <code>softmax</code>, <code>target</code>, <code>loss</code>,{' '}
        <code>saying</code>, <code>trained</code>, and a demonstration.
        Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong><code>[soft / classes] * classes</code>.</strong> A list
          times a number repeats its items: here the same small share for
          every class.
        </li>
        <li>
          <strong><code>wanted[label] += 1 - soft</code></strong> raises
          one item in place. The label gets the rest on top of its even
          share.
        </li>
        <li>
          <strong><code>if not 0 &lt;= label &lt; classes</code>.</strong>{' '}
          A chained comparison. It is needed: a place of -1 is the last
          item of a list in Python, so a label below zero would not stop
          the file on its own.
        </li>
        <li>
          <strong><code>zip(said, wanted, strict=True)</code></strong>{' '}
          walks two lists side by side. With <code>strict</code> it refuses
          lists of unequal length, where plain <code>zip</code> stops at
          the shorter one.
        </li>
        <li>
          <strong><code>total -= want * math.log(share)</code></strong>{' '}
          adds up the loss. <code>math.log</code> refuses zero, which is
          why a class that is not wanted is passed over.
        </li>
        <li>
          <strong><code>math.exp(score - top)</code>.</strong> The largest
          score is taken off before anything is raised:{' '}
          <code>math.exp(1000)</code> stops with an error, and the same
          number taken off every score changes no share.
        </li>
        <li>
          <strong><code>for place, want in enumerate(wanted)</code></strong>{' '}
          gives the place and the item together.
        </li>
        <li>
          <strong><code>for _ in range(steps)</code></strong> is a loop
          that only counts.
        </li>
        <li>
          <strong><code>def target(label, classes, soft=0.0)</code></strong>{' '}
          has an argument with a default. Without a soft share the target
          is all on the label, as shipped.
        </li>
        <li>
          <strong><code>{'{sure:<19.1%}'}</code> and <code>{'{old:>15.2%}'}</code></strong>{' '}
          in an f-string write a share as a percentage, with one place at
          the left of 19 or with two at the right of 15.
        </li>
      </ol>
      <p><strong>Trace one step of training</strong> from scores of zero, softened, with a step of 0.5.</p>
      <table>
        <thead><tr><th>class</th><th>the model says</th><th>wanted</th><th>says less wanted</th><th>its score after the step</th></tr></thead>
        <tbody>
          <tr><td>billing</td><td>0.250</td><td>0.925</td><td>-0.675</td><td>0.3375</td></tr>
          <tr><td>each other class</td><td>0.250</td><td>0.025</td><td>0.225</td><td>-0.1125</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The soft share goes to all
        the classes, the label among them, so the label gets 0.925 and not
        0.9. PyTorch documents the <code>label_smoothing</code> option of
        its cross entropy loss the same way: the targets become a mixture
        of the label and an even spread. A step of training moves each
        score by what the model says less what is wanted. Against a target
        that is all on the label that is never nothing while the model is
        short of certain, so every step makes it surer: ten times as many
        steps add about 2.3 to the gap between the scores. Against the
        softened target the step is nothing when the model says the
        target, and the scores come to rest at a gap of 3.61. So never
        wait for the loss as shipped to stop falling: it has no lowest
        point. And a label that is none of the classes stops the file,
        since it would silently raise the wrong item.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Softening the target
        is known as label smoothing. The soft share is a number with a
        meaning: with 0.1 and four classes the model is trained to be
        92.5% sure and no more. The limits: it does not make the model
        right more often. Too large a share makes it less sure than it is
        right: 3.2 points with 0.2. A pull of the weights towards zero did
        as well when its size was right, and its right size moved with the
        units of the points, as the comparison below says. Ten tickets
        held out to stop the run early left 3.4 points and cost a point of
        being right, since only 30 tickets were trained on. A softened
        loss is no number to report: the loss on unseen tickets here is
        told against targets without a soft share. And the classifier is
        small and its tickets are made up.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <SoftTargetViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. The loss of one billing ticket is drawn
          against how far the score of its label stands above the others,
          with how sure the model is under the axis. In red, as shipped,
          the loss falls all the way, and a mark slides down it as training
          goes on: 54.81% sure after 3 steps, 99.95% after 3,000. In green,
          softened, the loss has a lowest point at 92.5%, and the mark
          comes to rest there. A table under the axes keeps how sure the
          model is after each number of steps. Amber shows the practice
          variation. Three lines give the results. Step through with the
          buttons. The figure rests for two minutes before it plays again,
          and the motion setting in the site header can slow or stop it.
          Every result comes from the same functions in the browser and is
          compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Targets that are all on the label (what shipped)',
      preferWhen: 'The run is short or stopped on held-out data, and nothing downstream trusts how sure the model is.',
      cost: 'The model was 15.4 points surer than it was right, and 18.9 with four times as many steps: a longer run only made it surer.',
    },
    {
      name: 'A soft share of the target for all the classes (this lesson)',
      preferWhen: 'How sure the model is will be used, and the run is long. Its size has a meaning that stays: 4.2 points too sure, and 3.5 and 4.4 with the same points written in other units.',
      cost: 'It was right no more often: 66.0% against 65.7%. Too large a share makes the model less sure than it is right: 3.2 points with 0.2.',
    },
    {
      name: 'A pull of the weights towards zero, known as weight decay',
      preferWhen: 'Its size can be searched on held-out data: at 0.03 the model was 4.4 points too sure and right for 67.0%, with the lowest loss on unseen tickets.',
      cost: 'The right size moves with the data: the same 0.03 left the model 10.3 points too sure with every number doubled, and 5.1 points less sure than right with every number halved. A pull of 0.01 left 10.0 points.',
    },
  ],
};

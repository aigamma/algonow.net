import CodeBlock from '../../src/components/CodeBlock.jsx';
import SoftLabelsViz from './visuals/SoftLabelsViz.jsx';
import solutionSource from './python/src/logprob_labels/solution.py?raw';
import starterSource from './python/src/logprob_labels/starter.py?raw';
import answerSource from './python/src/logprob_labels/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit distills a model that sorts support tickets into three labels: billing, access,
        and bug. The teacher answers with one word. With the answer, the API hands over the
        most likely tokens at that place, each with its log probability: how sure the teacher
        was, which is what a student learns the most from. What shipped counted a token only
        when it was exactly a label. But a label comes in several forms, with a space in front
        or with a capital, and most of its probability sat on forms that were not counted.
        Four of five labels came out as certain, and an answer that began with I and Sorry
        became a certain billing.
      </p>
      <p>
        <strong>The action to practice:</strong> turn the top log probabilities into soft
        labels. The rule fits in three sentences:
      </p>
      <ul>
        <li>A log probability becomes a probability with <code>exp</code>, and the forms of one label are added up: with a space in front or without, with a capital or without.</li>
        <li>The sums are divided by their total, so that the labels add up to one.</li>
        <li>When the labels hold less than nine tenths of what is seen, the teacher did not answer with a label, and the answer is set aside.</li>
      </ul>
      <p>
        <strong>Input.</strong> Six answers, and for each the five most likely tokens where
        the answer begins, with their log probabilities. All of it is inline. This is the
        answer to ticket t2:
      </p>
      <table>
        <thead><tr><th>token</th><th>log probability</th><th>probability</th><th>counts for</th><th>as shipped</th></tr></thead>
        <tbody>
          <tr><td><code>' access'</code></td><td>-0.916</td><td>0.40</td><td>access</td><td>not counted</td></tr>
          <tr><td><code>' billing'</code></td><td>-1.386</td><td>0.25</td><td>billing</td><td>not counted</td></tr>
          <tr><td><code>'Billing'</code></td><td>-1.609</td><td>0.20</td><td>billing</td><td>not counted</td></tr>
          <tr><td><code>'billing'</code></td><td>-2.526</td><td>0.08</td><td>billing</td><td>counted</td></tr>
          <tr><td><code>' bug'</code></td><td>-2.996</td><td>0.05</td><td>bug</td><td>not counted</td></tr>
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
        Change one behavior. Another teacher cuts a label in two: <code>' bill'</code> and{' '}
        <code>'ing'</code>. Only the first piece stands where the answer begins, so no token
        is a whole label. Change <code>label_of</code> so that a token also counts for a label
        when the label begins with it. A token that begins two labels counts for neither, and
        so does a token with nothing in it. The file below has four labels, one answer, the
        functions of the worked example, <code>label_of</code> as shipped, and five checks at
        the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> <code>' bill'</code> counts for billing, and{' '}
        <code>' acc'</code> for no label.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          <code>startswith</code> asks whether a label begins with the token, and{' '}
          <code>found</code> remembers the first label that does: a second one ends the
          search with <code>None</code>. There are four mistakes to look for. Taking the first
          label that begins with the token gives <code>' acc'</code> to access, though it
          begins account as well. An empty text begins every text, so a token with nothing in
          it has to be refused by itself. Asking for a token that is shorter than the label
          loses the whole label. And letting the token begin with the label counts{' '}
          <code>' billings'</code> for billing. Labels of which one begins another are better
          not chosen: the shorter one can never be counted. Everything outside the marked
          region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/logprob_labels/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: six answers with their five most likely tokens, label_of, as_shipped (what shipped), held (the sums of the forms and what is seen), soft_label (the rule), top_label, and a demonstration that prints both tables. Runs alone.' },
    { path: 'python/src/logprob_labels/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: four labels, one answer of a teacher that cuts a label in two, label_of as shipped, and five checks. Prints NOT OK until label_of counts the beginning of one label, and of one only.' },
    { path: 'python/src/logprob_labels/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the soft label against one made another way on the six answers and on 1,500 seeded ones, checks the least share at its edge, answers with fewer tokens and with a log probability of -9999, and the practice variation with four wrong versions of it, and pins the animation fixtures to the solution. The measurement on 5,000 answers of a made-up teacher is in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/answers.json', role: 'fixture', language: 'json',
      description: 'The labels, the least share, the six answers, and the answer of the practice variation exactly as the files define them; the animation makes its labels from this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that the
        labels add up to one; that with its forms added up, bug is the label of t6, where as
        shipped it was access; that no token of t4 is exactly a label; that t5 is no answer
        and is set aside; and that only what shipped is ever certain. Run your copy and
        compare its output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a certainty that the teacher never had. One form
        of a label holds 0.08 of the probability, nothing else is counted, and 0.08 divided
        by 0.08 is one.
      </p>
      <p>
        <strong>What shipped, on the same answers.</strong> As shipped, 5 labels, 4 of them
        certain, and 1 answer without a label. With the rule, 5 labels, 0 of them certain,
        and 1 answer set aside.
      </p>
      <p>
        <strong>How it was checked.</strong> The soft label is compared with one made another
        way, on the six answers and on 1,500 seeded ones. The measurement uses a made-up
        teacher with 5,000 answers, whose opinion about each ticket is known: a probability
        for each label, spread over four forms of it. In 193 answers it does not answer with
        a label. The shares are made up. With the 5 most likely tokens, what shipped has no
        label for 392 answers, names the wrong first label for 600, and calls 3,649 answers
        certain. The rule sets aside all 193 answers that are no label, and 1 that is one. It
        names the wrong first label for 98 of 4,807, and its labels lie 0.118 from the
        teacher's opinion in the mean, where the right label given as certain lies 0.458
        away. The limits are measured too. Only what is among the top tokens can be added up:
        with 10 tokens the rule is wrong for 17 answers, and with 20 for none. And the least
        share has to be a share of what is seen: taken of the whole probability, it would set
        aside 3,170 answers that are a label.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the answers, <code>label_of</code>,{' '}
        <code>as_shipped</code>, <code>held</code>, <code>soft_label</code>,{' '}
        <code>top_label</code>, and a demonstration. Here is its Python, construct by
        construct.
      </p>
      <ol>
        <li>
          <strong>A dictionary of lists of pairs.</strong> <code>for token, logprob in top</code>{' '}
          takes each pair apart in the line of the loop.
        </li>
        <li>
          <strong>math.exp.</strong> It turns a log probability back into a probability:
          -0.916 into 0.40. For a very low number it gives 0.0, and no error.
        </li>
        <li>
          <strong>strip and lower.</strong> <code>' Billing'</code> becomes{' '}
          <code>'billing'</code>. <code>in</code> looks for the exact text, so the forms have
          to be made alike first.
        </li>
        <li>
          <strong>A zero for every label, and then +=.</strong> The dictionary gets its keys
          before the loop, so that a label without any token still has a probability of 0.
        </li>
        <li>
          <strong>Two values from one function.</strong> <code>sums, seen = held(top, labels)</code>.
        </li>
        <li>
          <strong>sum over the values of a dictionary.</strong> <code>sum(sums.values())</code>{' '}
          is what the labels hold together.
        </li>
        <li>
          <strong>A guard before a division.</strong> Without any token nothing is seen, and
          without any label there is nothing to scale.
        </li>
        <li>
          <strong>None beside a number.</strong> An answer that is set aside returns{' '}
          <code>None</code> for its probabilities, and still its share, so that the reason can
          be printed.
        </li>
        <li>
          <strong>The largest value, found in a loop.</strong> With <code>&gt;</code> and not{' '}
          <code>&gt;=</code>, the first of two equal labels stays.
        </li>
        <li>
          <strong>A width in a format, and assert with a message.</strong>{' '}
          <code>{'{value:>9.2f}'}</code> puts a number at the right of nine places, with two
          decimals.
        </li>
      </ol>
      <p><strong>Trace the answer to t2</strong> both ways.</p>
      <table>
        <thead><tr><th>step</th><th>as shipped</th><th>with the rule</th></tr></thead>
        <tbody>
          <tr><td>tokens that count</td><td><code>'billing'</code> alone</td><td>all five</td></tr>
          <tr><td>billing</td><td>0.08</td><td>0.25 + 0.20 + 0.08 = 0.53</td></tr>
          <tr><td>access</td><td>0</td><td>0.40</td></tr>
          <tr><td>bug</td><td>0</td><td>0.05</td></tr>
          <tr><td>the total</td><td>0.08</td><td>0.98, which is all that is seen</td></tr>
          <tr><td>scaled to one</td><td>billing 1.00</td><td>billing 0.54, access 0.41, bug 0.05</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The forms are added up before anything is
        scaled, because scaling what one form holds turns 0.08 into a certainty. The least
        share is taken of what is seen, and not of the whole probability, because five tokens
        rarely hold everything. An answer that is no label gets <code>None</code> and not an
        even split, because a student would learn a label from a refusal. The first of equal
        labels is kept, so that the same answer gives the same label in every run. And what
        shipped stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Before two probabilities are compared,
        everything that means the same is added up. The limits: only the top tokens are seen.
        The API of one large provider hands over at most twenty for a position, sometimes
        fewer than were asked for, and gives -9999.0 as the log probability of a token that is
        very unlikely. A label that is longer than one token shows only its beginning, which
        is the practice variation. And these numbers are the teacher's own doubt: they do not
        say how often the teacher is right.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <SoftLabelsViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. At the left stand the five most likely tokens of the answer
          to ticket t2, each in quotes, so that a space in front can be seen, with its log
          probability and a bar for its probability. A red box marks the one token that is
          exactly a label, and at the right the labels as shipped appear in red: billing
          1.00. Then each token gets the label that it counts for, and the bars of the rule
          are built in green from one piece for each form, and scaled to one: billing 0.54,
          access 0.41, bug 0.05. A table under the tokens lists all six answers both ways.
          Lines at the bottom give both results and the practice variation. In motion, the
          tokens fade and rise into their rows one after another, and a white ring closes
          around -0.916, the log probability of the first; their bars grow with an ease as
          their probabilities rise in, and a white ring closes around 0.40; the red box closes
          in around billing, the one token that is exactly a label, and a white ring around
          its 0.08; the labels as shipped rise in as their bars grow with an ease, and a red
          ring closes around 1.00; the label that each token counts for rises in, one after
          another, and green rings close around billing in the three rows of its forms; the
          labels of the rule rise in as their pieces grow with an ease, a green ring closes
          around 0.53, the sum of billing, the sums are scaled to one with an ease, a green
          ring closes around 0.54, and a white ring around access, what the most likely token
          alone said; the answers rise into the table one after another, a red ring closing
          around each certain probability as shipped and around none once its row stands, and
          then white rings close around set aside and 0.18; the results rise in, a red ring
          closes around 4 of them certain, a green ring around 0 of them certain, and a white
          ring around 1 set aside; and in the practice variation its two lines rise in, an
          amber ring closes around bill with a space in front, which counts for billing, and a
          red ring around acc with a space in front, which counts for neither. Step through
          with the buttons. The figure rests for two minutes before it plays again, and the
          motion setting in the site header can slow or stop it. Every result comes from the
          same functions in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Count only a token that is exactly a label (what shipped)',
      preferWhen: 'The teacher is made to answer in one form only: a single letter, with nothing in front.',
      cost: 'With several forms of a label: no label for 392 of 5,000 answers, the wrong first label for 600, and 3,649 answers that look certain.',
    },
    {
      name: 'Add up the forms, and scale to one (this lesson)',
      preferWhen: 'The teacher answers with a word, and the API hands over the most likely tokens.',
      cost: 'Only what is among the top tokens is counted: with five of them the first label is wrong for 98 of 4,807 answers, and with ten for 17.',
    },
    {
      name: 'The most likely token, as a hard label',
      preferWhen: 'No log probabilities are to be had, or the student is trained on hard labels anyway.',
      cost: 'The doubt is lost, and a label that is spread over more forms loses to one that is not: wrong for 230 of 4,807 answers, 213 of them where two labels were close.',
    },
  ],
};

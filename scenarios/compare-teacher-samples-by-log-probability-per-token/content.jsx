import CodeBlock from '../../src/components/CodeBlock.jsx';
import PerTokenViz from './visuals/PerTokenViz.jsx';
import solutionSource from './python/src/per_token/solution.py?raw';
import starterSource from './python/src/per_token/starter.py?raw';
import answerSource from './python/src/per_token/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import samplesFixture from './python/fixtures/samples.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit distills a model that writes replies to support tickets. For each
        ticket the teacher writes three samples, and the pipeline keeps one of
        them as the target for the student: the one that the teacher itself found
        most likely. The job that shipped compared the samples by their total log
        probability. A log probability is never above 0, so every token more
        lowers the total. A short sample nearly always won, and the student
        learned to write "Thanks." and "Sorry." In the measurement below, on 2,000
        tickets with four samples each, the shortest sample of the ticket was
        kept 1,679 times.
      </p>
      <p>
        <strong>The action to practice:</strong> compare teacher samples by their
        log probability per token. The rule fits in three sentences:
      </p>
      <ul>
        <li>The total log probability of a text falls with every token, so totals of texts of different lengths cannot be compared.</li>
        <li>Per token, which is the total divided by the number of tokens, a text is not punished for its length.</li>
        <li>A sample with no tokens is never kept.</li>
      </ul>
      <p>
        <strong>Input.</strong> Three tickets with three samples each. A sample is
        a text and the log probability of each of its tokens, as the teacher's
        API returned them; the numbers are made up. All of it is inline. The
        samples of the first ticket:
      </p>
      <table>
        <thead><tr><th>sample</th><th>tokens</th><th>total</th><th>per token</th></tr></thead>
        <tbody>
          <tr><td>Thanks.</td><td>2</td><td>-0.90</td><td>-0.45</td></tr>
          <tr><td>Your refund was sent on Monday.</td><td>7</td><td>-1.40</td><td>-0.20</td></tr>
          <tr><td>It can take a while, so please wait and see.</td><td>12</td><td>-8.40</td><td>-0.70</td></tr>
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
        Change one behavior. Per token, a text of two tokens can still win:
        "Done." has two tokens that the teacher found very likely, and it beats a
        whole answer. A mean of two numbers is also far more a matter of luck
        than a mean of twenty. Change <code>long_enough</code> so that samples
        with fewer than a least number of tokens are left out of the choice. When
        no sample of a ticket is long enough, all of them stay in the choice, and
        the list that the function is given is not changed. The file below has
        three tickets, <code>long_enough</code> as shipped, and five checks at
        the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> ticket 1 keeps a sample of 6 tokens, -0.25 a token: Your order was shipped today.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          A new list takes the samples that have at least so many tokens, in
          their order. <code>if not enough</code> is true for an empty list:
          then the samples come back as they were, so that a ticket always gets
          a target. The list of the ticket is never changed, since other code
          reads it too. In the measurement, with samples under 5 tokens left out,
          an answer was kept in 1,579 of the 1,870 tickets that have one, against
          1,273 per token alone. The cost: a ramble was kept 80 times against 17,
          and in 23 tickets every answer was among the samples that were left
          out. Everything outside the marked region is the practice file
          unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/per_token/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own three tickets. Runs alone.' },
    { path: 'python/src/per_token/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until samples that are too short are left out of the choice.' },
    { path: 'python/src/per_token/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the nine samples of the lesson and on small inputs made for one purpose each, and checks the practice variation with six wrong versions of it. The same functions on 2,000 seeded tickets are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/samples.json', role: 'fixture', language: 'json', source: samplesFixture,
      description: 'The samples of the three tickets as the file defines them, and the tickets and the least number of tokens of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        the total falls from the shortest sample of ticket 1 to the longest; that
        as shipped "Thanks." and "Sorry." are kept; that with the rule the answer
        of ticket 1 is kept, with -0.20 a token and a total of -1.40; that for
        ticket 3 both ways keep the same sample; how often the shortest sample is
        kept; that a sample with no tokens wins as shipped and is never kept with
        the rule; and what <code>max</code> and <code>min</code> do with a key.
        Run your copy and compare its output with the expected output above; they
        must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a sum that is compared across
        lengths. Each sample has a total, and the highest total wins, which looks
        fair. But a total is a sum of numbers under 0: twelve good tokens cost
        more than two poor ones. An empty reply is the extreme: its total is 0,
        the highest there is, and as shipped it wins every time.
      </p>
      <p>
        <strong>What shipped, on the same tickets.</strong> By the total, ticket 1
        keeps "Thanks." with -0.90, where the answer of 7 tokens has -1.40; ticket
        2 keeps "Sorry." Per token the answer of ticket 1 has -0.20 and
        "Thanks." has -0.45. For ticket 3 both ways keep the answer of 7 tokens:
        its short rival, "It may be.", is unlikely by either count.
      </p>
      <p>
        <strong>How it was checked.</strong> The measurement is 2,000 seeded
        tickets with four samples each: answers of 4 to 30 tokens, stubs of 2 to
        6 tokens whose tokens are as likely as those of an answer, and rambles of
        15 to 40 tokens whose tokens are less likely. All of it is made up. By
        the total, the shortest sample of the ticket was kept 1,679 times, and an
        answer in 891 of the 1,870 tickets that have one; a pick had 7.4 tokens
        where a sample has 17.5. Per token an answer was kept in 1,273 of them.
        The limits were measured too. Samples of six tokens or fewer are 25.9
        percent of all samples and 44.3 percent of the picks per token: a mean of
        few numbers is more a matter of luck. And when the tokens of a stub are
        more likely than those of an answer, per token keeps an answer in only
        1,013 tickets, where the total keeps 837.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the tickets, <code>total</code>,{' '}
        <code>per_token</code>, <code>tokens</code>, <code>kept</code>,{' '}
        <code>shortest_kept</code>, two small functions for the lines, and a
        demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A tuple taken apart.</strong>{' '}
          <code>text, logprobs = sample</code> gives the two parts of a sample
          their names in one line.
        </li>
        <li>
          <strong><code>sum</code> and <code>len</code>.</strong> The total is the
          sum of the list, and the number of tokens is its length. The sum of an
          empty list is 0.
        </li>
        <li>
          <strong><code>if not logprobs</code> and <code>-math.inf</code>.</strong>{' '}
          An empty list counts as false. Minus infinity is under every number,
          so a sample with that score is never the highest.
        </li>
        <li>
          <strong><code>max(samples, key=score)</code>.</strong> The item for
          which the function gives the highest number. Of items that are level,
          the first.
        </li>
        <li>
          <strong>A function passed by its name.</strong>{' '}
          <code>kept(TICKETS, total)</code> and{' '}
          <code>kept(TICKETS, per_token)</code> hand over a function, without
          brackets: one loop serves both ways of comparing.
        </li>
        <li>
          <strong><code>min</code> with a key, <code>zip</code> with{' '}
          <code>strict=True</code>,</strong> and <code>enumerate</code> with{' '}
          <code>start=1</code>.
        </li>
        <li>
          <strong><code>:&gt;6.2f</code> in an f-string,</strong> for a number at
          the right end of six places with two decimals, and{' '}
          <code>math.exp</code>.
        </li>
      </ol>
      <p><strong>Trace the three tickets</strong> through both ways.</p>
      <table>
        <thead><tr><th>ticket</th><th>kept by the total</th><th>kept per token</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>Thanks. (2 tokens, -0.90)</td><td>Your refund was sent on Monday. (7 tokens, -0.20 a token)</td></tr>
          <tr><td>2</td><td>Sorry. (2 tokens, -1.10)</td><td>Use the link on the sign in page. (9 tokens, -0.22 a token)</td></tr>
          <tr><td>3</td><td>Yes, from ten to four. (7 tokens, -1.05)</td><td>Yes, from ten to four. (7 tokens, -0.15 a token)</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The way of comparing is a function
        that is handed to <code>kept</code>, so what shipped and the rule run
        through the same loop and differ in one word. The empty sample is settled
        in <code>per_token</code> itself and not by the caller, so no caller can
        forget it. And the file counts how often the shortest sample is kept,
        because that count is the symptom a team would see first.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> A sum over a list is
        compared between lists of different lengths only after it is divided by
        the length. The log probability per token is the mean over the tokens,
        and <code>math.exp</code> of it is the probability of a typical token.
        The limits: per token takes away the pull of length and nothing else. A
        short, bland text can be very likely per token, and the practice
        variation guards against that. What the teacher finds likely is also not
        the same as what is right, so teams compare samples by other signals as
        well, such as which sample the others agree with. And the count of
        tokens is the length of the list that the API returned, whatever its
        tokenizer made of the text.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <PerTokenViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. Nine samples come in, three for each ticket,
          each with a column for every token: the higher the column, the less
          likely the teacher found the token. Then the total of each sample
          appears, and the word kept in red at the highest total of each ticket:
          twice that is a text of two tokens. Then the log probability per token
          appears, and the word kept in green at the highest of each ticket: the
          whole answers. A line says what a number per token means. In the
          practice variation the samples that are too short for the choice have
          their number of tokens in amber. Three lines give the results. In motion,
          each sample drops into its row as its columns grow up from their ticks,
          a red line runs along the ticks of a sample before its total drops in,
          a ring closes on the highest total, and then on the highest number per
          token, of each ticket as its word kept drops in, each number per token
          slides in from the left, rings mark the minus 0.20 and the answer it
          speaks of, and amber rings close one after another on the four samples
          under five tokens. Step through with the buttons. The figure rests for two minutes before it
          plays again, and the motion setting in the site header can slow or stop
          it. Every result comes from the same functions in the browser and is
          compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Compare by the total log probability (what shipped)',
      preferWhen: 'The texts have the same number of tokens, as when labels of one token are scored. Never for texts of different lengths.',
      cost: 'On 2,000 seeded tickets the shortest sample was kept 1,679 times, and an answer in 891 of the 1,870 tickets that have one. With eight samples a ticket it was 547 of 1,990.',
    },
    {
      name: 'Log probability per token (this lesson)',
      preferWhen: 'Samples of different lengths are compared by how likely the teacher found them.',
      cost: 'An answer was kept in 1,273 of 1,870 tickets, and short samples still won more than their share: a mean of few tokens is more a matter of luck, and bland text is likely per token.',
    },
    {
      name: 'A length penalty: the total divided by the number of tokens raised to a power',
      preferWhen: 'The pull toward short or long texts is to be tuned. A power of 0 is the total and 1 is per token; the Transformers library divides the score of a finished beam this way, by its length raised to length_penalty.',
      cost: 'One more number to tune on held-out tickets: on the seeded tickets a power of 1.5 kept an answer in 1,651 tickets, and at 2.0 a ramble was kept 300 times.',
    },
  ],
};

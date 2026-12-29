import CodeBlock from '../../src/components/CodeBlock.jsx';
import OldAndNewViz from './visuals/OldAndNewViz.jsx';
import solutionSource from './python/src/old_and_new/solution.py?raw';
import starterSource from './python/src/old_and_new/starter.py?raw';
import answerSource from './python/src/old_and_new/practice_answer.py?raw';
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
        Orbit routes tickets with a small model of words: billing or shipping.
        It was trained on the tickets of the product that Orbit has had for
        years. Then a new product, Go, was launched, and the model was trained
        further on a week of Go tickets alone. In those tickets a return is
        called a refund parcel, so the word refund stands in complaints about
        shipping. The model learned that, and unlearned that refund means
        billing: old customers who asked for a refund were sent to shipping. In
        the measurement below, the model lost 995 of 20,000 old tickets that
        way.
      </p>
      <p>
        <strong>The action to practice:</strong> mix old examples into the new
        fine-tuning set. The rule fits in three sentences:
      </p>
      <ul>
        <li>After every two new examples comes one old example.</li>
        <li>The old examples are taken in turn.</li>
        <li>The model is tested on the old tickets too, before and after.</li>
      </ul>
      <p>
        <strong>Input.</strong> Six old tickets and six new ones, each a text
        and a 1 for billing or a 0 for shipping. All of it is inline. One word
        changes sides:
      </p>
      <table>
        <thead><tr><th>tickets</th><th>with the word refund</th><th>what they are about</th></tr></thead>
        <tbody>
          <tr><td>6 old</td><td>refund my order, refund please</td><td>billing</td></tr>
          <tr><td>6 new</td><td>go refund parcel is late, and three more</td><td>shipping</td></tr>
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
        Change one behavior. In the worked example every round mixes in the same
        old tickets: the first three. With six old tickets that is half of them.
        With twelve it is a quarter, and the nine others are never seen again.
        Change <code>mixed</code> so that it takes a <code>start</code>: the
        number of old tickets that earlier rounds have taken. With a start of 3
        the fourth, the fifth and the sixth old ticket are mixed in, and after
        the last old ticket comes the first again. <code>tuned</code>, which is
        given, then makes a new mix for every round. The file below has twelve
        old tickets, <code>mixed</code> as shipped, and four checks at the
        bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> after 20 rounds the model reads 12 of 12 old tickets and 6 of 6 new ones
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One more term in the place: <code>start</code> is added before{' '}
          <code>% len(old)</code>, so the count goes on where the last round
          stopped and wraps around at the end of the list. As the starter
          ships, the model misreads one of the twelve old tickets, one that is
          never mixed in. In the measurement, five rounds as shipped mix in the
          same 50 of 200 old tickets, and in turn every one of the 200. With the
          old tickets in the order in which they came, that reads 71 more of
          20,000 old test tickets. What the first tickets are is luck: sorted by
          kind, they are all about billing. Everything outside the marked
          region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/old_and_new/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own six old and six new tickets. Runs alone.' },
    { path: 'python/src/old_and_new/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until each round takes up the old tickets where the last one stopped.' },
    { path: 'python/src/old_and_new/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the twelve tickets of the lesson and on small inputs made for one purpose each, and checks the practice variation with four wrong versions of it. The same functions on 100 seeded worlds of tickets are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/tickets.json', role: 'fixture', language: 'json', source: ticketsFixture,
      description: 'The old and the new tickets as the file defines them, and those of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        training left the first model as it was, since two more models are
        trained from it; that the first model reads its own six tickets; that
        after the new tickets alone it misreads the two old tickets with the
        word refund; that it reads all six new ones; that the model of the mix
        reads all twelve; that <code>mixed</code> takes the old examples in
        turn; and that the weight of refund went from over 0 to under 0.
        Run your copy and compare its output with the expected output above;
        they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a model that is tested on the new
        tickets only. Every number that the team looked at went up: two of six
        new tickets before, six of six after. What went down was on tickets
        that nobody ran. Training on new examples alone moves every weight
        toward the new examples, and a word that they use the other way round
        goes with them.
      </p>
      <p>
        <strong>What shipped, on the same tickets.</strong> The first model
        gives refund a weight of +1.48. After the new tickets alone it is
        -0.68, and refund my order and refund please are read as shipping. With
        one old ticket after every two new ones the weight is +0.13, and all
        twelve tickets are read rightly, for nine examples a round where there
        were six.
      </p>
      <p>
        <strong>How it was checked.</strong> The measurement is 100 seeded
        worlds, each with 200 old tickets and 100 new ones to train on, and 200
        of each to test on. The tickets are made up: the word refund stands in
        22 percent of the old tickets about billing and in 81 percent of the
        new ones about shipping. The first model read all 20,000 old test
        tickets. After the new tickets alone it read 19,005. All 995 that it
        lost are among the 1,114 that are about billing with no other word for
        it than refund, and 119 of those were still read. With one old ticket
        after every two new ones, 796 of the 1,114 were read, for 150 examples
        a round where there were 100. With one after every new ticket it was
        1,027, for 200 examples. With one after every ten it was 272. Nearly
        all new test tickets were read each way.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the tickets, <code>score</code>,{' '}
        <code>trained</code>, <code>misread</code>, <code>mixed</code>, a small
        function for the table, and a demonstration. Here is its Python,
        construct by construct.
      </p>
      <ol>
        <li>
          <strong><code>("refund my order", 1)</code>.</strong> A pair of a text
          and a label, and <code>for text, label in examples</code> takes each
          pair apart.
        </li>
        <li>
          <strong><code>weights.get(word, 0.0)</code>.</strong> A dictionary
          with a fallback: a word that the model has never seen weighs nothing.
          The weight that every ticket has is kept under the empty word.
        </li>
        <li>
          <strong><code>weights = dict(weights)</code></strong> makes a copy, so
          training leaves the weights that it was given as they were.
        </li>
        <li>
          <strong><code>[""] + text.split()</code>.</strong> A new list with
          one item in front: the empty word, and then the words of the ticket.
        </li>
        <li>
          <strong><code>1 / (1 + math.exp(-score(weights, text)))</code></strong>{' '}
          turns a score into a probability from 0 to 1. The label less that
          probability is how far the model was off.
        </li>
        <li>
          <strong><code>enumerate(new, start=1)</code>, <code>%</code> and{' '}
          <code>//</code>.</strong> Counting from 1, the remainder says whether
          this is every second place, and the whole quotient says which old
          example is next.
        </li>
        <li>
          <strong><code>(score(weights, text) &gt; 0) != (label == 1)</code>.</strong>{' '}
          Two truth values that differ: the model says one thing and the label
          another.
        </li>
        <li>
          <strong><code>:&gt;+18.2f</code></strong> in an f-string writes the
          sign of a number that is over 0 too.
        </li>
      </ol>
      <p><strong>Trace the three models</strong> through the twelve tickets.</p>
      <table>
        <thead><tr><th>model</th><th>old right</th><th>new right</th><th>weight of refund</th><th>examples a round</th></tr></thead>
        <tbody>
          <tr><td>trained on the old tickets</td><td>6 of 6</td><td>2 of 6</td><td>+1.48</td><td>6</td></tr>
          <tr><td>then on the new alone</td><td>4 of 6</td><td>6 of 6</td><td>-0.68</td><td>6</td></tr>
          <tr><td>then on the mix</td><td>6 of 6</td><td>6 of 6</td><td>+0.13</td><td>9</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The old tickets are spread
        through the round and not kept in one block, so that the result does
        not hang on which kind came last. The order does matter: in the
        measurement the same 50 old tickets kept 676 of the 1,114 tickets as a
        block at the start of each round, 796 mixed in, and 873 as a block at
        the end. What a model sees last weighs most. The mix also makes the
        model find what tells the two products apart, and here that is the word
        go, which takes a weight under 0. And the old tickets are read again
        after training, since that is the only place where the loss shows.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When a model is trained
        further on new examples, examples of what it must keep go into the same
        set. The loss has a name, catastrophic forgetting (McCloskey and
        Cohen described it in 1989, as catastrophic interference), and so has the
        remedy: replay, or rehearsal, which Robins described in 1995. The limits: how many is a dial and not a
        rule. In the measurement one old ticket after every two new ones kept
        796 of 1,114 tickets, and one after every new ticket 1,027, for more
        examples a round. Even a model that was trained from nothing on all old
        and new tickets read 1,019 of them. The old examples have to be at
        hand, and they have to be good ones for what is to be kept. This model
        has one weight for a word, so what it forgets can be read off one
        number; a large model forgets in ways that only a test on old examples
        shows. And the mix here is in a fixed order, with the old examples from
        the first, which is the practice variation.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <OldAndNewViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. Twelve tickets come in rows, six old and six
          new. Each of three models has a column with a line down its middle,
          and the score that it gives a ticket is a bar from that line: to the
          right the ticket is read as billing, to the left as shipping. The
          first model was trained on the old tickets, and the word wrong stands
          beside four new tickets. The second, in red, was trained on the new
          tickets alone, and the word wrong moves to two old tickets. Small
          boxes show the examples of one round, and for the rule every third
          box is an old ticket. The third model, in green, reads all twelve.
          Amber shows the practice variation. Three lines give the results.
          In motion, each part comes into its place as it is counted, and rings
          close on what each step points at, in the colour of what it shows.
          Step through with the buttons. The figure rests for two minutes
          before it plays again, and the motion setting in the site header can
          slow or stop it. Every result comes from the same functions in the
          browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Train on the new examples alone (what shipped)',
      preferWhen: 'The old job is gone for good, or the new examples cannot speak against the old ones because they share no words with them. Never when the model still has to do the old job.',
      cost: 'On the seeded worlds the model lost 995 of 20,000 old test tickets, and of the 1,114 that hang on the word that changed sides it still read 119.',
    },
    {
      name: 'Mix old examples into the new set (this lesson)',
      preferWhen: 'The old examples are at hand and the model has to keep what it knew.',
      cost: 'More examples a round, and it keeps as much as is mixed in: 796 of the 1,114 with one old ticket after every two new ones, for 150 examples where there were 100, and 1,027 with one after every new ticket, for 200.',
    },
    {
      name: 'A lower learning rate on the new examples alone',
      preferWhen: 'The old examples may not be kept, and a little of the new is enough.',
      cost: 'At a tenth of the rate the model kept the old tickets and read 17,893 of 20,000 new test tickets, where the other ways read nearly all of them.',
    },
  ],
};

import CodeBlock from '../../src/components/CodeBlock.jsx';
import MaskedMeanViz from './visuals/MaskedMeanViz.jsx';
import solutionSource from './python/src/masked_mean/solution.py?raw';
import starterSource from './python/src/masked_mean/starter.py?raw';
import answerSource from './python/src/masked_mean/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import batchFixture from './python/fixtures/batch.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit's search keeps one vector for each help page: the mean of
        the vectors that the embedding model writes for the tokens of the
        page. To embed many pages at once they are sent as a batch, and a
        batch is a table: every row is filled up with pads to the length
        of the longest text. The model writes a vector at every position,
        also at a pad. The code that shipped took the mean of each whole
        row. So a short page that shared a batch with a long one was
        mostly pads, and its vector was mostly the vector of a pad. A
        query is embedded alone, without pads, and it no longer found the
        short page. In the measurement below 77 of 300 queries found
        their page as shipped, and 210 with the rule.
      </p>
      <p>
        <strong>The action to practice:</strong> average only the real
        tokens of a padded batch. The rule fits in three sentences:
      </p>
      <ul>
        <li>With a batch comes a mask: a 1 for each real token and a 0 for each pad.</li>
        <li>The vector of a text is the sum of the vectors where the mask is 1, divided by the number of ones.</li>
        <li>A row without a real token has no mean: it is refused, and not given a vector of zeros.</li>
      </ul>
      <p>
        <strong>Input.</strong> One batch of three texts as the model
        gives it back, with the mask of each row, and a query that was
        embedded alone. The vectors have two numbers each, so that every
        mean can be checked by hand. All of it is inline.
      </p>
      <table>
        <thead><tr><th>text</th><th>real tokens</th><th>places in its row</th><th>pads</th></tr></thead>
        <tbody>
          <tr><td>reset a password</td><td>2</td><td>6</td><td>4</td></tr>
          <tr><td>billing and plans</td><td>6</td><td>6</td><td>0</td></tr>
          <tr><td>export your data</td><td>3</td><td>6</td><td>3</td></tr>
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
        Change one behavior. An index often keeps its vectors with a
        length of one. Then the plain sum of products, the dot product,
        is the cosine, and nothing has to be divided when a query comes
        in. Without that step a long vector wins: in the file below the
        vector of billing and plans is twice as long as the others, and
        its dot product with the query is the largest, though reset a
        password points the same way as the query. As shipped,{' '}
        <code>unit</code> gives the vector back as it is. Change it so
        that it gives a new vector with the same direction and a length
        of one, and stops with a <code>ValueError</code> for a vector of
        zeros, which has no direction. The file has three checks at the
        bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> the closest text by dot product: reset a password
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The length of a vector is the square root of the sum of its
          squares: 3 and 4 have a length of 5, and become 0.6 and 0.8.
          The answer builds a new list with <code>append</code>, so the
          vector that was handed in stays as it was. A vector of zeros
          would be divided by zero, and the answer stops before that with
          an error that says why. With the three vectors of the file the
          dot products are 17, 30 and 8 as kept, and 1.00, 0.86 and 0.47
          with a length of one: the cosines. On the seeded index the dot
          product of the vectors as the rule makes them found 118 of 300
          pages, since a long vector wins. With a length of one it found
          210, and for every one of the 300 queries the closest page by
          dot product was the closest page by cosine. The documentation
          of Transformers shows the two steps together for an embedding
          model: the mean over the tokens that are no pads, and then a
          normalization to a length of one. Everything outside the marked
          region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/masked_mean/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own batch of three texts and its query. Runs alone.' },
    { path: 'python/src/masked_mean/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until unit gives a new vector with a length of one.' },
    { path: 'python/src/masked_mean/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function by hand and on rows made for one purpose each, among them a row with one real token, a row with none, a pad in the middle and a mask of another length, holds the mean of the real tokens against the mean of the same text alone whatever stands at the pads, and checks the practice variation with eleven wrong versions of it and four right ones written another way. The same functions on a seeded index of 300 pages are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/batch.json', role: 'fixture', language: 'json', source: batchFixture,
      description: 'The vector of a pad, the three texts with their rows and masks as the file defines them, the query, and the vectors of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        as shipped the query finds billing and plans, and with the rule
        reset a password; that with the rule the first page is 4.0 and
        1.0, which is the vector it has alone and the vector of the
        query; that as shipped the batch changes that vector; that a row
        without pads has the same vector both ways; that the two cosines
        are 0.86 and 1.00; and that the input is as it was. Run your copy
        and compare its output with the expected output above; they must
        match line for line.
      </p>
      <p>
        <strong>The failure case</strong> has no error in it. The mean of
        a whole row is a valid vector. It has the right number of
        numbers, it is stored, and the search answers every query. The
        answers are wrong for the short pages, and which pages those are
        changes with the batch: the same page gets another vector when
        it shares a batch with a longer text.
      </p>
      <p>
        <strong>What shipped, on the same input.</strong> As shipped the
        first page is 0.00 and 1.67: two parts its own mean and four
        parts the vector of a pad. The query has the same two tokens. It
        finds billing and plans, with a cosine of 0.86, and the right
        page has 0.24. With the rule the page is 4.00 and 1.00, the
        vector of the query, and is found with 1.00.
      </p>
      <p>
        <strong>How it was checked.</strong> On a seeded index of 300
        pages with 3 to 45 tokens, embedded in batches of 16 in the order
        they came: 12,540 places, of which 8,359 hold a pad, two in
        three. A query about each page is embedded alone. The index is
        made up. With the mean of the whole row 77 of 300 queries found
        their page as the closest one: none of the 86 pages with 3, 4 or
        5 tokens, and all 31 pages of 45 tokens. The vector of a page of
        3 tokens pointed the way of a pad, with a cosine of 0.99. With
        the rule 210 queries found their page, and every one of the 300
        vectors was the vector of its page embedded alone. Another seed
        gave 80 and 205.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the vector of a pad, the batch and
        the query, <code>mean_of_row</code>, <code>mean_of_real</code>,{' '}
        <code>cosine</code>, <code>closest</code>, <code>shown</code>,
        and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong><code>[0.0] * len(vectors[0])</code></strong> makes a
          list of zeros, one for each number of a vector.
        </li>
        <li>
          <strong><code>for place in range(len(total))</code></strong>{' '}
          walks the places of a list by their number, and{' '}
          <code>total[place] += vector[place]</code> adds to the place
          where it stands.
        </li>
        <li>
          <strong><code>total[place] /= len(vectors)</code></strong>{' '}
          divides a place of a list where it stands.
        </li>
        <li>
          <strong><code>for vector, keep in zip(vectors, mask, strict=True)</code></strong>{' '}
          walks two lists together. With <code>strict=True</code> it
          stops with an error when one of them is shorter.
        </li>
        <li>
          <strong><code>if keep:</code></strong> asks a number directly:
          a 1 counts as true and a 0 as false.
        </li>
        <li>
          <strong><code>if real == 0: raise ValueError(...)</code></strong>{' '}
          refuses a row without a real token, before it is divided by
          zero.
        </li>
        <li>
          <strong><code>math.sqrt(first * second)</code></strong> is the
          square root, from the <code>math</code> module.
        </li>
        <li>
          <strong><code>for name in vectors</code></strong> walks the
          names of a dictionary, and <code>vectors[name]</code> is the
          vector that is kept under a name.
        </li>
        <li>
          <strong><code>best, score = name, found</code></strong> sets
          two names in one line, and <code>return best, score</code>{' '}
          gives both back.
        </li>
        <li>
          <strong><code>", ".join(parts)</code></strong> puts the texts
          of a list into one text, with a comma and a space between
          them.
        </li>
        <li>
          <strong><code>BATCH[0][1][:2]</code></strong> reads from left
          to right: the first text, its row, and the first two vectors
          of that row.
        </li>
      </ol>
      <p><strong>Trace the first text both ways.</strong> Its row has 2 real tokens and 4 pads.</p>
      <table>
        <thead><tr><th></th><th>the first numbers</th><th>the second numbers</th><th>divided by</th><th>vector</th></tr></thead>
        <tbody>
          <tr><td>as shipped</td><td>5 + 3 - 2 - 2 - 2 - 2 = 0</td><td>1 + 1 + 2 + 2 + 2 + 2 = 10</td><td>6</td><td>0.00, 1.67</td></tr>
          <tr><td>with the rule</td><td>5 + 3 = 8</td><td>1 + 1 = 2</td><td>2</td><td>4.00, 1.00</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The sum is taken where the
        mask is 1, and it is divided by the number of ones and not by the
        length of the row: both halves are needed, since a sum without
        the pads over the whole length is still too short. The mask
        comes with the batch, so the rule never has to guess from a
        vector whether it stands at a pad. A row without a real token is
        refused: a vector of zeros has no direction, and an empty page
        should be heard of. And <code>strict=True</code> stops a mask of
        another length than its row, which means that the batch was put
        together wrongly.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When rows are
        filled up to one length, carry the mask along and count only
        where it is 1. The limits. Sorting the pages by length before
        they are batched leaves few pads, and it nearly repaired what
        shipped: 203 of 300 pages were found, against 210. But 85 pages
        still had a wrong vector. One page to a call is right too, with
        the same 210, and takes 300 calls of the model and not 19. If a
        model wrote zeros at a pad, the mean of the whole row would only
        be shorter, with the same direction: the cosine would not show
        the fault, and the dot product would. Libraries do this step for
        you: in Sentence Transformers it is the <code>Pooling</code>{' '}
        module, whose default mode is the mean, and the documentation of
        Transformers writes it out for an embedding model as the token
        vectors times the mask, summed, over the sum of the mask.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <MaskedMeanViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. Each text has a line: its name and the
          vectors that the model writes for its tokens. Then the pads
          fill every row up to the six places of the longest text, dim,
          each with the vector that the model writes at a pad. In red,
          as shipped, the mean of each whole row, with a red box where
          it is not the mean of the real tokens. Then the mask comes
          under every vector, a 1 or a 0, and in green the rule: the
          mean where the mask is 1, with a green box. Then the query,
          which is embedded alone, and its closest text both ways. Amber
          shows the practice variation, the dot product of vectors with
          a length of one. In motion, every vector drops into its place
          as the batch is filled, a line is drawn out under the vectors
          that a mean takes before the mean drops in (red under the whole
          row, green under the real tokens), a ring closes on the pads of
          each row once the mask is said, and the query rings the mean
          that each way finds. Step through with the buttons. The figure
          rests for two minutes before it plays again, and the motion
          setting in the site header can slow or stop it. Every result
          comes from the same functions in the browser and is compared
          with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The mean of the whole row (what shipped)',
      preferWhen: 'Every text is embedded alone, or all the texts of a batch have one length: then no row has a pad, and the two means are the same.',
      cost: 'On the seeded index 77 of 300 queries found their page, and none of the 86 pages with 3 to 5 tokens. The vector of a page changed with the batch it shared.',
    },
    {
      name: 'The mean where the mask is 1 (this lesson)',
      preferWhen: 'Texts of different lengths share a batch: 210 of 300 queries found their page, and every vector was that of its page embedded alone, in 19 calls of the model and not 300.',
      cost: 'The mask has to travel with the batch to the place where the mean is taken, and a row without a real token is refused and has to be handled.',
    },
    {
      name: 'Sort by length before batching, and keep the plain mean',
      preferWhen: 'The code that takes the mean cannot be changed: sorted batches had 407 pads in 4,588 places and found 203 pages, and on another seed 205, as many as the rule there.',
      cost: '85 of 300 pages still had a wrong vector, and which ones depended on the lengths of their neighbors. A page that is embedded later, in another batch, gets another vector.',
    },
  ],
};

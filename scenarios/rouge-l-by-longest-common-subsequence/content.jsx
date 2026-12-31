import CodeBlock from '../../src/components/CodeBlock.jsx';
import RougeLViz from './visuals/RougeLViz.jsx';
import solutionSource from './python/src/rouge_l/solution.py?raw';
import starterSource from './python/src/rouge_l/starter.py?raw';
import answerSource from './python/src/rouge_l/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit compares the summaries a model writes with reference summaries written by people. The dashboard
        used word overlap: the share of words the two texts have in common. A new model scored higher on it,
        and its summaries read worse. It had the right words in the wrong order, and word overlap cannot see
        order.
      </p>
      <p>
        <strong>The action to practice:</strong> score a summary with ROUGE-L, from its longest common
        subsequence with the reference: the most words the two have in common in the same order. Here is the rule.
      </p>
      <ul>
        <li>Fill a table in which each entry is that number for the first words of the summary and the first words of the reference.</li>
        <li>Where the two words are the same, an entry is the one up and to the left plus 1; where they are not, it is the larger of the one above and the one to the left.</li>
        <li>Turn the last entry into precision and recall, and those into one score.</li>
      </ul>
      <p>
        <strong>Input.</strong> One reference and four candidate summaries, inline.
      </p>
      <table>
        <thead><tr><th>name</th><th>text</th></tr></thead>
        <tbody>
          <tr><td>reference</td><td>The customer asked for a refund of the second charge.</td></tr>
          <tr><td>close</td><td>The customer asked for a refund of a duplicate charge.</td></tr>
          <tr><td>jumbled</td><td>Charge refund second: customer the asked of a for the.</td></tr>
          <tr><td>short</td><td>Customer asked for a refund.</td></tr>
          <tr><td>swapped</td><td>The customer asked for a charge of the second refund.</td></tr>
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
        Change one behavior. A score of 0.40 does not say which words were found in order. The table knows.
        Write <code>lcs_words</code>: it walks back through the table from its last entry and returns the
        longest common subsequence itself, as a list of words. The file below has the texts,{' '}
        <code>words</code>, and <code>lcs_table</code> of the worked solution, a version of the new function
        that finds no words, and two checks at the bottom; as shipped it prints <code>NOT OK</code> and
        stops.
      </p>
      <p>
        <strong>Hint.</strong> Start at the last row and the last column. When the two words there are the
        same, that word belongs to the subsequence: put it in the list, and go one row up and one column
        left. When they are not, go up if the entry above is at least as large as the entry to the left, and
        go left otherwise. Stop at the first row or the first column. The words come out last to first, so
        reverse the list at the end.
      </p>
      <p>
        <strong>Expected result.</strong> For the jumbled summary the words are customer, asked, of, the.
        Where two subsequences have the same length, your walk may name the other one: the checks accept any
        list that has the right length and stands in that order in both texts.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The walk starts at the last entry, where the count for the whole of both texts stands. If the two
          words there are the same, that word is part of the subsequence, and the walk goes up and to the
          left, to the entry that the count was built on. If they are not, the count came from the entry
          above or from the one to the left, and the walk goes to the larger of the two;{' '}
          <code>&gt;=</code> settles a tie by going up. <code>i -= 1</code> is short for{' '}
          <code>i = i - 1</code>. The <code>while</code> loop ends at the first row or the first column,
          where nothing is left to match. The words are found last to first, so{' '}
          <code>found.reverse()</code> turns the list round where it is. A version that forgets this passes
          the first check and fails the second. The walk visits at most as many entries as there are rows
          and columns together, 15 here, where the loops fill 100 entries besides the row and column of zeros. Everything outside the marked region is
          the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/rouge_l/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: a reference and four candidate summaries, words, lcs_table (the table of longest common subsequences), f1, rouge_l, overlap (what shipped), and a demonstration that prints both scores for every candidate, the two scores of the jumbled summary, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/rouge_l/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s texts, words, and lcs_table, an lcs_words that finds no words, and two checks for it. Prints NOT OK until the walk back through the table names the words that matched.' },
    { path: 'python/src/rouge_l/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the last entry of the table against a search that tries every subsequence, every entry of one table against the words before it, that every row is a list of its own, both scores for the four candidates, the empty texts, and the practice variation with three wrong versions and two right ones, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/texts.json', role: 'fixture', language: 'json',
      description: 'The reference and the four candidates exactly as the lesson files define them; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of texts that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of texts; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the jumbled summary has a word
        overlap of exactly 1; the reference scores 1 against itself; the longest common subsequence of a, b,
        c and a, c is 2; and the jumbled summary scores below the close one. Run your copy and compare its
        output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a text with no words: an empty answer, or nothing but
        punctuation. <code>f1</code> returns 0.0 before it divides, so an empty summary scores 0 and nothing
        stops with a division by zero.
      </p>
      <p>
        <strong>What shipped, on the same texts.</strong> Word overlap gives the jumbled summary and the
        swapped one 1.00, above the close and correct summary at 0.80. ROUGE-L gives the jumbled one 0.40,
        and puts it last. The words of the reference in a thousand random orders all score 1.00 on word
        overlap. On ROUGE-L they average 0.47, between 0.30 and 0.80, and 850 of them score below 0.60.
      </p>
      <p>
        <strong>How it was checked.</strong> The last entry of the table equals a search that tries every
        subsequence of the shorter list, for the texts of the lesson and for four hundred seeded random
        pairs, and it equals a recursion with a memory for two hundred longer pairs. Every entry of the
        jumbled table was checked in the same way, against the words before it. On five hundred random
        pairs ROUGE-L is never above word overlap, and it reaches 1 only for the same words in the same
        order.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: a reference, four candidates, the words of a text, the table, a score
        from a count, ROUGE-L, the overlap that shipped, and a demonstration. Here is its Python, construct
        by construct.
      </p>
      <ol>
        <li>
          <strong>A table is a list of lists.</strong> <code>table[i][j]</code> is row <code>i</code>, and
          then entry <code>j</code> of that row.
        </li>
        <li>
          <strong>One row at a time.</strong> The rows are made in a loop, each with{' '}
          <code>[0] * (len(second) + 1)</code>, which is a new list every time.{' '}
          <code>[[0] * n] * m</code> looks like a shortcut, and makes one row under <code>m</code> names:
          change an entry of one, and it changes in all.
        </li>
        <li>
          <strong>A loop that does not use its counter.</strong> <code>for _ in range(...)</code> runs that
          many times, and <code>_</code> says that the number is not needed.
        </li>
        <li>
          <strong>Two loops, one inside the other.</strong> For every row, the inner loop goes through all
          the columns. The table is filled row by row, from left to right, so the three neighbors that an
          entry needs are there before it.
        </li>
        <li>
          <strong>One less.</strong> Row <code>i</code> belongs to the word <code>first[i - 1]</code>,
          because row 0 stands for no words at all. That is why both loops start at 1.
        </li>
        <li>
          <strong>The last of the last.</strong> <code>table[-1][-1]</code> is the last entry of the last
          row: the count for the whole of both texts.
        </li>
        <li>
          <strong>A helper that two functions share.</strong> <code>f1</code> takes a count of matches and
          two lengths. <code>rouge_l</code> and <code>overlap</code> differ only in how they count the
          matches.
        </li>
        <li>
          <strong>A copy to take words out of.</strong> <code>left = list(theirs)</code> is a copy, and{' '}
          <code>left.remove(word)</code> takes one occurrence out of it, so that a word counts as often as
          both texts have it. Without the copy, the reference itself would shrink.
        </li>
        <li>
          <strong>Trimming a word.</strong> <code>piece.strip(&quot;.,:;!?&quot;)</code> takes those
          characters off both ends, and leaves what is inside the word alone.
        </li>
        <li>
          <strong>Formats.</strong> <code>:&gt;8.2f</code> prints two decimals, at the right of eight places.
        </li>
      </ol>
      <p>
        <strong>Trace the first two rows</strong> of the table for the jumbled summary. Its first two words
        are charge and refund.
      </p>
      <table>
        <thead><tr><th>row</th><th>the</th><th>customer</th><th>asked</th><th>for</th><th>a</th><th>refund</th><th>of</th><th>the</th><th>second</th><th>charge</th></tr></thead>
        <tbody>
          <tr><td>charge</td><td>0</td><td>0</td><td>0</td><td>0</td><td>0</td><td>0</td><td>0</td><td>0</td><td>0</td><td>1</td></tr>
          <tr><td>refund</td><td>0</td><td>0</td><td>0</td><td>0</td><td>0</td><td>1</td><td>1</td><td>1</td><td>1</td><td>1</td></tr>
        </tbody>
      </table>
      <p>
        In the row of charge, only the last column has the same word: the entry up and to the left is 0, so
        this one is 1. In the row of refund, the column of refund has the same word, which gives 1, and
        every entry to its right takes the larger of the one above and the one to the left, which is 1. The
        last row ends in 4.
      </p>
      <p>
        <strong>Why these decisions.</strong> A table, and not a search through every subsequence: ten words
        have 1,024 of them and forty have more than a trillion, where the loops fill 100 entries or 1,600, besides the row and column of zeros.
        One score from precision and recall, and not recall alone, which gives full marks to a summary that includes
        every reference word in order, however much else it copies. <code>words</code> does little on purpose: lower case, and no
        punctuation at the ends, so that the word before a full stop is the same word. And{' '}
        <code>overlap</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Fill a table in which every entry answers a smaller
        question, in an order that has the smaller answers ready. The same shape gives the edit distance
        between two texts. The limits: ROUGE-L sees order and not meaning, and the swapped summary scores
        0.80. It rewards the words of the reference, so a correct summary in other words scores low, and
        one reference is one way of saying it. Libraries differ in how they split words, in stemming, and in
        how they weigh recall against precision, so two tools give two numbers: compare scores from one tool
        only. The table has as many entries as rows times columns, which is fine for summaries and heavy for
        whole documents. And the score of one summary says little: compare models on many, with an interval
        around the difference.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <RougeLViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own texts at a reading pace: about thirty-five seconds in
          all. The words of the reference stand across the top of a table, and the words of the jumbled
          summary down its side. First the word overlap that shipped is counted beside the table: 10 of 10
          words. Then the table fills, entry by entry, with a white box on the entry being filled: slowly for
          the first two rows, where each number comes from the neighbor it follows from, and quickly for the
          rest. An entry with a green outline is one where the two words are the same. The last entry turns
          green: it is the number of words that the two texts have in common in the same order, and that
          number goes to the panel, where the score follows from it. A list of all four summaries rises into
          place with both scores. The last step walks back from the last entry for the practice variation,
          the white box going from entry to entry, and fills the entries where it takes a word.
          Step through with the buttons. The figure rests for two minutes before it plays again, and the
          motion setting in the site header can slow or stop it. Every result comes from the same functions
          run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Word overlap, wherever the words stand (what shipped)',
      preferWhen: 'The order does not matter for the task, as in a list of keywords or of tags.',
      cost: 'It cannot tell a sentence from its words in a heap. The jumbled summary scores 1.00, and so does every one of a thousand shuffles of the reference.',
    },
    {
      name: 'ROUGE-L, from the longest common subsequence (this lesson)',
      preferWhen: 'The text should follow a reference in its wording and in its order, as a summary that is checked against one written by a person.',
      cost: 'It sees order and not meaning. The summary with two nouns swapped scores 0.80, the same as the close one, and a correct summary in other words scores low.',
    },
    {
      name: 'A judge that reads for meaning: a person, or a model with a rubric',
      preferWhen: 'A summary can be right in many wordings, or a wrong one must not pass because it sounds like the reference.',
      cost: 'Every verdict costs a reading or a model call, and the judge has to be checked for agreement and for bias before its scores can be trusted.',
    },
  ],
};

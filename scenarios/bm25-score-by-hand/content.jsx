import CodeBlock from '../../src/components/CodeBlock.jsx';
import Bm25Viz from './visuals/Bm25Viz.jsx';
import solutionSource from './python/src/bm25_scoring/solution.py?raw';
import starterSource from './python/src/bm25_scoring/starter.py?raw';
import answerSource from './python/src/bm25_scoring/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every number on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s keyword retriever ranked runbook chunks by how many times the query&apos;s words appear in them.
        An engineer asked how to rotate an API key, and the first result was a long overview of the key page that
        never mentions rotating. It says &quot;api&quot; and &quot;key&quot; four times each, and counting rewarded
        every one. The short paragraph with the answer came second.
      </p>
      <p>
        <strong>The action to practice:</strong> score keyword matches with BM25, written by hand. BM25 keeps the
        count and corrects it three ways:
      </p>
      <ul>
        <li>A word found in few chunks weighs more than a word found in most of them.</li>
        <li>Each repeat of a word adds less than the one before, up to a ceiling.</li>
        <li>A chunk longer than average has its mentions discounted, so length alone earns nothing.</li>
      </ul>
      <p>
        A chunk&apos;s score is the sum, over the query&apos;s words, of the word&apos;s weight times its corrected
        count.
      </p>
      <p>
        <strong>Input.</strong> Five chunks, inline as a dictionary from a name to a line of text, and the query{' '}
        <code>rotate api key</code>.
      </p>
      <table>
        <thead><tr><th>chunk</th><th>its text</th><th>words</th></tr></thead>
        <tbody>
          <tr><td>rotate-key</td><td>rotate an api key from the settings page</td><td>8</td></tr>
          <tr><td>key-overview</td><td>the api key page lists every api key the billing api uses with each key owner and the key limits for the api</td><td>23</td></tr>
          <tr><td>webhooks</td><td>rotate webhook secrets every ninety days</td><td>6</td></tr>
          <tr><td>api-reference</td><td>the api reference describes every endpoint</td><td>6</td></tr>
          <tr><td>invoices</td><td>invoices are sent on the first day of each month</td><td>10</td></tr>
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
        Change one behavior. A ranking that cannot be explained is hard to debug: when a chunk ranks first, the
        useful question is which query word earned it the score. Make <code>bm25</code> return two values, the total
        and a dictionary with each query word&apos;s part of it. The file below is the worked solution with a check
        for the new behavior at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Start an empty dictionary named <code>parts</code> before the loop. Inside the loop,
        compute the word&apos;s part into a variable, add it to the word&apos;s entry in <code>parts</code>, and add
        it to <code>score</code>. Finish with <code>return score, parts</code>.
      </p>
      <p>
        <strong>Expected result.</strong> For rotate-key the parts are rotate 0.973, api 0.599, and key 0.973, total
        2.545. For key-overview they are rotate 0.000, api 0.759, and key 1.232, total 1.991. The file prints a row
        of parts for three chunks, two lines that compare the top two, the rejected call, and <code>OK</code>.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The total did not change, and now it can be read. key-overview earns 1.991 for saying api and key four
          times each and nothing for rotate, the word it never says. rotate-key earns 1.572 for one mention of each
          of those two words and 0.973 more for rotate, and that last part is what puts it ahead: without it, 1.572
          would lose to 1.991.{' '}
          <code>parts.get(word, 0.0)</code> reads the word&apos;s entry so far, or 0.0 when there is none yet, so a
          query that repeats a word adds both mentions to one entry and the parts still sum to the total. On this
          query no word repeats, so the plainer <code>parts[word] = part</code> prints the same output, and the
          tests run that version too. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/bm25_scoring/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: the five chunks and the query, tokenize, word_weights, bm25, raw_count, rank, and a demonstration that prints each query word\'s weight, a row per chunk with its raw count and its BM25 score, the two rankings, the rejected call, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/bm25_scoring/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution with a check that bm25 also returns each query word\'s part of the score. Prints NOT OK until it does.' },
    { path: 'python/src/bm25_scoring/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every weight, score, and ranking on the lesson chunks against an independent implementation written from the formula, the rejected inputs, and the practice variation, and pins the animation fixtures to the solution. The seeded property checks and the comparison with what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/chunks.json', role: 'fixture', language: 'json',
      description: 'The query, the two constants, and the five chunks exactly as the lesson files define them; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of runbook chunks, each with its own query, that the animation scores after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of chunks; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the raw count puts key-overview
        first; BM25 puts rotate-key first; rotate weighs more than api; and the chunk with none of the query&apos;s
        words scores exactly 0.0. Run your copy and compare its output with the expected output above; they must
        match line for line.
      </p>
      <p>
        <strong>The failure case.</strong> An average length of zero means there are no chunks to compare against,
        and the length factor would divide by it. <code>bm25</code> raises a <code>ValueError</code> first, and the
        demonstration prints the rejected call. A query word with no entry in <code>weights</code> raises{' '}
        <code>KeyError</code>, which is the right outcome: weights computed for another query should fail loudly,
        not score the word as zero.
      </p>
      <p>
        <strong>What shipped, on the same chunks.</strong> The raw counts are 3, 8, 1, 1, and 0, so key-overview
        wins with 8 although it never says rotate. BM25 scores it 1.991 against 2.545 for rotate-key, a margin of
        0.555. Four mentions of key in the long chunk earn 1.232, only 1.27 times the 0.973 that one mention earned
        in the short one. The tests check every score to twelve decimal places against a second implementation
        written from the formula, on these chunks and on two hundred seeded random corpora.
      </p>
      <p>
        <strong>Which correction did the work.</strong> Each one was switched off in turn. With <code>b=0</code>, no
        length discount, key-overview is back on top, 2.394 against 2.290. With a very large <code>k1</code>, no
        saturation, it is on top again, 3.010 against 2.806. With every weight set to 1.0, rotate-key still wins,
        so the word weights do not decide first place here; they decide third, where one mention of rotate, 1.064,
        beats one mention of the more common api, 0.655. On this input the first-place result needs saturation and
        the length discount together.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the chunks and the query, a tokenizer, a function that weighs the query&apos;s
        words, the scoring function, what shipped, a ranking helper, and a demonstration. Here is its Python,
        construct by construct.
      </p>
      <ol>
        <li>
          <strong>Two imports.</strong> <code>import math</code> makes <code>math.log</code> available.{' '}
          <code>from collections import Counter</code> brings in one name from a standard-library module. Both ship
          with Python, so there is nothing to install.
        </li>
        <li>
          <strong>A dictionary as the corpus.</strong> <code>CHUNKS</code> maps each chunk&apos;s name to its text.{' '}
          <code>CHUNKS.values()</code> walks the texts, <code>CHUNKS.items()</code> walks name and text together,
          and <code>len(CHUNKS)</code> is the number of chunks.
        </li>
        <li>
          <strong>Chained string methods.</strong> <code>text.lower().split()</code> reads left to right:{' '}
          <code>lower()</code> returns a lowercase copy, and <code>split()</code> with no argument cuts it at every
          run of whitespace and returns a list of words.
        </li>
        <li>
          <strong>A weight from a count.</strong> For each query word, the inner loop counts the chunks whose word
          list contains it: <code>word in tokenize(text)</code> is a membership test on a list. With{' '}
          <code>n</code> chunks out of <code>N</code>, the weight is{' '}
          <code>math.log((N - n + 0.5) / (n + 0.5) + 1)</code>, the natural logarithm. rotate is in 2 of 5 chunks:
          3.5 / 2.5 + 1 = 2.4, and its logarithm is 0.875. api is in 3 of 5: 2.5 / 3.5 + 1 = 1.714, which gives
          0.539. The <code>+ 1</code> keeps the weight above zero even for a word in every chunk.
        </li>
        <li>
          <strong>Default arguments.</strong> <code>k1=1.2, b=0.75</code> in the <code>def</code> line give those
          parameters a value when the caller leaves them out, so <code>bm25(text, query_words, weights, average_length)</code>{' '}
          works, and so does naming one to change it, as in <code>b=0</code>. Parameters with defaults come last.
        </li>
        <li>
          <strong>A guard, then a Counter.</strong> The function first rejects an average length that is not above
          zero. <code>Counter(words)</code> then counts every word in one call. It behaves like a dictionary with
          one difference that matters here: <code>counts[word]</code> is 0 for a word it never saw, where a plain
          dictionary would raise <code>KeyError</code>.
        </li>
        <li>
          <strong>The two corrections.</strong> <code>length_factor</code> is 1.0 for a chunk of average length,
          below 1 for a shorter one, and above 1 for a longer one. <code>saturated</code> turns a count into a
          number that rises with it and levels off: 0 when the word is absent, 1.0 for one mention in an average
          chunk, and never as much as <code>k1 + 1</code>, which is 2.2. At average length, 1, 2, 4, and 8 mentions
          give 1.000, 1.375, 1.692, and 1.913. The length factor sits in the denominator, so a long chunk needs
          more mentions to reach the same value.
        </li>
        <li>
          <strong>Ranking with a key function.</strong>{' '}
          <code>sorted(scores, key=lambda name: scores[name], reverse=True)</code> iterates the dictionary, which
          yields its names. <code>key</code> takes a function that is called on each name to get the value to sort
          by. <code>lambda name: scores[name]</code> is that function, written in place without a name.{' '}
          <code>reverse=True</code> puts the highest score first. <code>sorted</code> returns a new list, and names
          with equal scores stay in the order they were given.
        </li>
        <li>
          <strong>The demonstration.</strong> One loop over <code>CHUNKS.items()</code> fills two dictionaries,{' '}
          <code>counts</code> and <code>scores</code>, and prints a row. <code>{'{name:<14}'}</code> left aligns the
          name in fourteen columns, and <code>{'{scores[name]:>8.3f}'}</code> right aligns a number in eight
          columns with three decimals; the header line uses the same widths, so the columns line up.{' '}
          <code>by_bm25[:3]</code> is a slice, the first three names, and <code>&apos;, &apos;.join(...)</code>{' '}
          glues them into one string.
        </li>
      </ol>
      <p><strong>Trace the two chunks that compete.</strong> One row per query word; the part is the weight times the saturated value:</p>
      <table>
        <thead><tr><th>chunk</th><th>word</th><th>mentions</th><th>length factor</th><th>saturated</th><th>weight</th><th>part</th></tr></thead>
        <tbody>
          <tr><td>rotate-key, 8 words</td><td>rotate</td><td>1</td><td>0.816</td><td>1.112</td><td>0.875</td><td>0.973</td></tr>
          <tr><td></td><td>api</td><td>1</td><td>0.816</td><td>1.112</td><td>0.539</td><td>0.599</td></tr>
          <tr><td></td><td>key</td><td>1</td><td>0.816</td><td>1.112</td><td>0.875</td><td>0.973</td></tr>
          <tr><td>key-overview, 23 words</td><td>rotate</td><td>0</td><td>1.877</td><td>0.000</td><td>0.875</td><td>0.000</td></tr>
          <tr><td></td><td>api</td><td>4</td><td>1.877</td><td>1.407</td><td>0.539</td><td>0.759</td></tr>
          <tr><td></td><td>key</td><td>4</td><td>1.877</td><td>1.407</td><td>0.875</td><td>1.232</td></tr>
        </tbody>
      </table>
      <p>
        rotate-key adds to 0.973 + 0.599 + 0.973 = 2.545, and key-overview to 0 + 0.759 + 1.232 = 1.991. The short
        chunk&apos;s single mentions are worth a little more than 1, because it is shorter than the 10.6-word
        average. The long chunk&apos;s four mentions are worth 1.407, not 4.
      </p>
      <p>
        <strong>Why these decisions.</strong> The weights come from the chunks themselves, so nobody maintains a
        list of unimportant words: a word that is everywhere weighs little by construction. The two constants are
        defaults, not hard-coded numbers, so an experiment can change one by name and the usual call stays short.
        1.2 and 0.75 are the values Elasticsearch documents for its default BM25 similarity. The tokenizer is
        deliberately plain, lowercase words split on whitespace, so every number on this page can be checked by
        hand.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> A score built as a sum of per-word parts, each a weight times
        a count that levels off: the same shape ranks keyword matches in search engines and in the keyword half of
        hybrid retrieval, and the parts make any result explainable. Its limits here: it matches exact words only, so
        &quot;rotating&quot; and &quot;keys&quot; would not match without stemming, and a paraphrase with no words in common scores zero;
        this file rescans every chunk for every query word, where a real system reads the counts from an inverted
        index built once; with five chunks the weights are coarse; and libraries differ in small details such as
        how the weight is smoothed, so compare rankings across tools, not raw scores.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <Bm25Viz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own five chunks at a reading pace: a little over half a minute
          in all. Each chunk is a row that drops in, its cells dropping into the strip one per word, with the
          query&apos;s words in color. First the raw counts that shipped drop in one row at a time, and a red box
          closes in on the long overview as their winner. Then each query word gets its weight from the number of
          chunks that hold it: a box closes in on its chip, markers slide in beside the rows that hold it, and the
          weight drops in. The two chunks that compete are scored one word at a time, each word&apos;s part growing
          as a segment of the bar, its value fading in, and the total dropping in at the end; then an outline
          closes in on the same word in both bars. The other chunks follow, a green box closes in on the BM25
          winner, and the two rankings rise in with the practice variation&apos;s two return values, while rings
          close on the winner&apos;s segments, the parts it returns. Step through with the buttons. The figure rests for two
          minutes before it plays again, and the motion setting in the site header can slow or stop it. Every count
          and score comes from the same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Count the query\'s words (what shipped)',
      preferWhen: 'The chunks are all about the same length and the query is one rare identifier, or the count is only a filter that asks whether any query word appears before a better ranker runs.',
      cost: 'It rewards length and repetition. Here 8 against 3 put the overview first although it never says rotate, and the answer came second.',
    },
    {
      name: 'BM25 (this lesson)',
      preferWhen: 'Exact words matter: identifiers, error codes, product names, configuration keys. It needs no model, runs on counts an index already holds, and every score can be explained word by word.',
      cost: 'It knows nothing about meaning, so without stemming or synonyms, only exact words the paraphrase keeps can earn it a score. It has two constants to tune, and the weights depend on the corpus, so scores shift as documents are added and are not comparable across queries.',
    },
    {
      name: 'Embedding similarity, alone or fused with BM25',
      preferWhen: 'Queries paraphrase the documents, or cross languages and vocabularies. Fusing the two rankings is the usual choice when both exact identifiers and meaning matter.',
      cost: 'An embedding model at index time and at query time, a vector index to operate, weaker matching on rare exact tokens such as a key name, and a score that cannot be explained word by word.',
    },
  ],
};

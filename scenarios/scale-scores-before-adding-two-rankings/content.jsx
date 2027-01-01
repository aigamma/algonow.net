import CodeBlock from '../../src/components/CodeBlock.jsx';
import ScoreFusionViz from './visuals/ScoreFusionViz.jsx';
import solutionSource from './python/src/score_fusion/solution.py?raw';
import starterSource from './python/src/score_fusion/starter.py?raw';
import answerSource from './python/src/score_fusion/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s help search ranks chunks by the sum of a keyword score and a vector similarity. The
        keyword score has no upper end and runs past ten. The similarity stays between zero and one. So
        the sum that shipped was the keyword order: the similarity could move a chunk by less than one
        point, and a chunk that only the vector search had found stood at the bottom.
      </p>
      <p>
        <strong>The action to practice:</strong> bring two scores to one scale before you add them. The
        rule fits in three sentences:
      </p>
      <ul>
        <li>Each list is scaled by itself: its lowest score becomes 0, and its highest 1.</li>
        <li>Then the two are added, each with its weight.</li>
        <li>A chunk that a list does not have gets 0 from that list.</li>
      </ul>
      <p>
        <strong>Input.</strong> The two scores of seven chunks for one question, inline. Chunks c2 and c6
        answer the question. Three chunks go to the model, and each list has a weight of 0.5.
      </p>
      <table>
        <thead><tr><th>chunk</th><th>c1</th><th>c2</th><th>c3</th><th>c4</th><th>c5</th><th>c6</th><th>c7</th></tr></thead>
        <tbody>
          <tr><td>keyword score</td><td>14.2</td><td>11.8</td><td>9.5</td><td>7.1</td><td>3.0</td><td></td><td></td></tr>
          <tr><td>vector similarity</td><td>0.42</td><td>0.79</td><td>0.40</td><td></td><td></td><td>0.83</td><td>0.71</td></tr>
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
        Change one behavior. A third signal joins the two scores: how lately a chunk was updated. Write{' '}
        <code>fused_all</code>: like <code>fused</code>, for any number of lists, each with a weight of
        its own. Every list is brought to the scale from 0 to 1 by itself, a chunk that a list does not
        have gets 0 from it, and a number of weights that differs from the number of lists is an error.
        The file below has the two lists of the worked solution and a third one, the worked functions,
        a <code>fused_all</code> that adds the first two lists only, and four checks at the bottom; as
        shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Start every chunk of every list at <code>0.0</code>. Then walk the lists
        and the weights together with <code>zip</code>, and add <code>weight * score</code> for every
        chunk of the scaled list. <code>zip(lists, weights, strict=True)</code> raises{' '}
        <code>ValueError</code> by itself when the two are not equally long.
      </p>
      <p>
        <strong>Expected result.</strong> With the three lists and the weights 0.4, 0.4, and 0.2, the
        first three chunks are c2, c6, and c1.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The first loop gives every chunk of every list a sum of zero, so that a chunk which only the
          last list has is not forgotten. The second loop walks the lists and their weights as pairs.{' '}
          <code>scaled(scores)</code> is called inside it, once for each list, which is what makes a
          list written in percent count as much as one written from 0 to 1. With two lists and a weight
          of 0.5 each, the function gives what <code>fused</code> gives. And <code>strict=True</code>{' '}
          turns three lists with two weights into an error; without it, <code>zip</code> stops at the
          shorter one and the third list is dropped without a word. Everything outside the marked region
          is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/score_fusion/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: the keyword scores and the vector similarities of seven chunks, weighted_sum (the sum of two lists with a weight, and 0 for a chunk a list lacks), fused_shipped (what shipped: the sum of the scores as they come), scaled (a list on the scale from 0 to 1), fused (the sum of the two scaled lists), ranked, and a demonstration that prints both sums for every chunk, the first three chunks of each, how many of the answering chunks they hold, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/score_fusion/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the two lists of the worked solution and a third one, the worked functions, a fused_all that adds the first two lists only, and four checks for it. Prints NOT OK until any number of lists is added, each on one scale and with its own weight.' },
    { path: 'python/src/score_fusion/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks get with a default and the set of both lists\' names, every sum and every scaled list against one worked out in exact fractions, that what shipped is the keyword order for every weight from 0.2 to 0.9, lists of one chunk, of equal scores, and of none, that the scale of a list does not matter to the rule, and the practice variation with six wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/scores.json', role: 'fixture', language: 'json',
      description: 'The question, the two lists of scores, the weight, and the answering chunks exactly as the lesson files define them, with the third list and the weights of the practice variation; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further searches that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further search; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: as shipped, the first
        three chunks are the first three of the keyword list; with the rule both answering chunks are
        among the first three, and as shipped they are not; and each scaled list runs from 0 to 1. Run
        your copy and compare its output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a chunk that only one search finds. c6 is the best chunk of
        the vector list, and one of the two that answer the question. As shipped its sum is 0.415, below
        the 1.5 of the last chunk of the keyword list. It is sixth of seven.
      </p>
      <p>
        <strong>What shipped, on the same scores.</strong> The first three are c1, c2, and c3, exactly
        the keyword order, and one of the two answering chunks is among them. No weight between 0.2 and
        0.9 changes those three.
      </p>
      <p>
        <strong>How it was checked.</strong> For two thousand seeded random pairs of lists, every sum
        equals one worked out another way, in exact fractions. Then 600 simulated queries with three
        answering chunks each. Half are in the words of the documents, where the keyword search is sure
        and the vector search guesses; half are in other words, where it is the other way round. Counted
        are the answering chunks among the first five. The keyword search alone finds 961 of 1,800, and
        the vector search alone 1,142. The sum that shipped finds 1,004: 2,775 of its 3,000 first-five
        chunks are the keyword search&apos;s own first five, and not one is a chunk that only the vector
        search found. The sum with the rule finds 1,483.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: two settings, a question, two lists of scores, the sum, what
        shipped, the scale, the rule, three small helpers, and a demonstration. Here is its Python,
        construct by construct.
      </p>
      <ol>
        <li>
          <strong>A dictionary of scores.</strong> <code>KEYWORD</code> and <code>VECTOR</code> map the
          name of a chunk to its score. A chunk that a search did not find is not in its dictionary.
        </li>
        <li>
          <strong>get with a default.</strong> <code>keyword.get(name, 0.0)</code> is the score of a
          chunk, and <code>0.0</code> when the dictionary does not have it. Square brackets would raise{' '}
          <code>KeyError</code>.
        </li>
        <li>
          <strong>A set of names.</strong> <code>set(keyword) | set(vector)</code> is the names of
          either list, each once. <code>sorted(...)</code> puts them in order.
        </li>
        <li>
          <strong>min and max of the values.</strong> <code>min(scores.values())</code> is the lowest
          score of a list, and <code>max(...)</code> the highest.
        </li>
        <li>
          <strong>The scale.</strong> <code>(score - low) / (high - low)</code> is the place of a score
          between the lowest and the highest: 0 for the lowest, 1 for the highest.
        </li>
        <li>
          <strong>A guard before a division.</strong> When <code>high == low</code> the division would
          be by zero, so those scores all become <code>1.0</code>.
        </li>
        <li>
          <strong>One function inside another.</strong> <code>fused</code> is{' '}
          <code>weighted_sum(scaled(keyword), scaled(vector), weight)</code>: the same sum, with other
          things handed to it.
        </li>
        <li>
          <strong>Sorting by score, then name.</strong>{' '}
          <code>key=lambda item: (-item[1], item[0])</code> sorts the pairs of a dictionary by falling
          score, and by name when two scores are equal.
        </li>
        <li>
          <strong>A slice.</strong> <code>ranked(new)[:TOP]</code> is the first three names.
        </li>
        <li>
          <strong>Widths in an f-string.</strong> <code>{'{old[name]:>12.3f}'}</code> prints a number
          with three decimals, to the right in twelve places, so the columns line up.
        </li>
      </ol>
      <p><strong>Trace three chunks</strong> through both sums.</p>
      <table>
        <thead><tr><th>chunk</th><th>as shipped</th><th>scaled keyword</th><th>scaled vector</th><th>with the rule</th></tr></thead>
        <tbody>
          <tr><td>c1</td><td>0.5 × 14.2 + 0.5 × 0.42 = 7.310</td><td>(14.2 - 3.0) / 11.2 = 1.00</td><td>(0.42 - 0.40) / 0.43 = 0.05</td><td>0.52</td></tr>
          <tr><td>c2</td><td>0.5 × 11.8 + 0.5 × 0.79 = 6.295</td><td>(11.8 - 3.0) / 11.2 = 0.79</td><td>(0.79 - 0.40) / 0.43 = 0.91</td><td>0.85</td></tr>
          <tr><td>c6</td><td>0.5 × 0 + 0.5 × 0.83 = 0.415</td><td>not in the list: 0</td><td>(0.83 - 0.40) / 0.43 = 1.00</td><td>0.50</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> Each list is scaled by itself, because the two scores
        mean different things and only the place inside a list can be compared. The sum is one function
        for both versions, so that the whole difference between them is what is handed to it. A missing
        chunk gets 0 and not an error: most chunks are in one list only. And{' '}
        <code>fused_shipped</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Numbers are added only on one scale. The limits:
        the lowest chunk of a list gets 0, the same as a chunk the list does not have, although it was
        found. The scale depends on the list: when its lowest chunk leaves, scores in between can change, while the
        highest stays at one. One chunk far above the others presses the rest together near 0. And a small weight on
        the scores as they come can hide the problem, but only until the scores change: a longer
        question has larger keyword scores, and the weight no longer fits.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ScoreFusionViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own scores at a reading pace: about thirty-five
          seconds in all. Every chunk drops into a row with its two scores, and white rings mark c1,
          c2, and c3, the chunks both searches scored. On the left, the sum as shipped grows as a bar
          in two parts: the part of the keyword score, and the part of the similarity, which is a
          sliver at its end. The first three by that sum drop in, marked in amber: c1, c2, and c3;
          rings then mark c2, an answer among them, and c6, the answer left sixth. On the right, each
          list is brought to the scale from 0 to 1 first, with rings on the two ends of each scale,
          the two parts grow to like size, and the first three drop in, marked in green: c2, c1, and
          c6. A white dot grows beside each of the two chunks that answer the question. Lines at the
          bottom rise in to name both sets of three, and the last step gives the result of the
          practice variation. Step through with the buttons. The figure rests for two minutes before
          it plays again, and the motion setting in the site header can slow or stop it. Every result
          comes from the same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Add the scores as they come (what shipped)',
      preferWhen: 'Both scores are on one scale already: two similarities from the same model, for one.',
      cost: 'The score with the larger numbers decides alone: 1,004 of 1,800 answering chunks in the simulated queries, where the keyword search by itself finds 961. A weight of 0.02 hides it and finds 1,453, until every keyword score doubles and it finds 1,289.',
    },
    {
      name: 'Scale each list from 0 to 1, then add (this lesson)',
      preferWhen: 'The size of a score carries information: a chunk far ahead in its list should count for more than one barely ahead.',
      cost: 'The lowest chunk of a list counts as if it were missing, and one chunk far above the rest presses the others together.',
    },
    {
      name: 'Add 1 / (60 + rank) for each appearance (reciprocal rank fusion)',
      preferWhen: 'The scores cannot be trusted or compared at all: only the order of each list is used.',
      cost: 'A place says nothing of how far ahead a chunk is: in the simulated queries, where one of the two lists is always guessing, it finds 944 of 1,800.',
    },
  ],
};

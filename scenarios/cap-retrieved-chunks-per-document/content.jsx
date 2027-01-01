import CodeBlock from '../../src/components/CodeBlock.jsx';
import DocumentCapViz from './visuals/DocumentCapViz.jsx';
import solutionSource from './python/src/document_cap/solution.py?raw';
import starterSource from './python/src/document_cap/starter.py?raw';
import answerSource from './python/src/document_cap/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s assistant answers from retrieved chunks, and its context has room for five. The
        retriever that shipped took the five best scores. One long handbook uses the words of nearly
        every question, so four of the five chunks came from it, and a chunk that held half of the
        answer stayed outside. The assistant answered from one document where the answer lay in two.
      </p>
      <p>
        <strong>The action to practice:</strong> cap the chunks that one document may put in the
        context. The rule fits in three sentences:
      </p>
      <ul>
        <li>Walk the chunks from the best score down.</li>
        <li>Pass over a chunk when its document already has its share: here two.</li>
        <li>Stop when the context is full.</li>
      </ul>
      <p>
        <strong>Input.</strong> Twelve scored chunks from four documents, inline, from the best score
        down. Seven are from the handbook. The two chunks that answer the question stand fourth and
        seventh.
      </p>
      <table>
        <thead><tr><th>document</th><th>chunks</th><th>scores</th><th>answers</th></tr></thead>
        <tbody>
          <tr><td>handbook</td><td>7</td><td>0.82, 0.80, 0.79, 0.76, 0.74, 0.71, 0.61</td><td></td></tr>
          <tr><td>refund-policy</td><td>2</td><td>0.77, 0.64</td><td>the one at 0.77</td></tr>
          <tr><td>billing-faq</td><td>2</td><td>0.73, 0.58</td><td>the one at 0.73</td></tr>
          <tr><td>release-notes</td><td>1</td><td>0.66</td><td></td></tr>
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
        Change one behavior. With a cap of one chunk for a document, the four documents of the worked
        example fill four of the five places in the context, and one place stays empty. Change{' '}
        <code>top_capped</code> so that places which the cap leaves free are filled with the best of
        the chunks that were passed over. The file below has the twelve chunks, <code>by_score</code>,
        the worked function under the name <code>top_capped_shipped</code>, <code>top_capped</code>{' '}
        as shipped, and three checks at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Keep the chunks that are passed over in a second list, in the order in
        which they come. After the loop, add as many of them as there are places left, and put the
        result in order of score again.
      </p>
      <p>
        <strong>Expected result.</strong> With a cap of 1 the last open place goes to handbook#13. Once the five
        chunks are sorted it ranks second. With a cap of 2 nothing changes.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The loop no longer stops or skips: every chunk goes into one of two lists. A chunk is chosen
          while there is room and its document is under the cap, and otherwise it is kept as passed
          over. The walk is in order of score, so the passed list is in order of score too, and its
          first entries are the best ones. After the loop, <code>free</code> is the number of places
          left, and a slice takes that many. With no place left the slice is empty, so a cap that
          fills the context changes nothing. The last line sorts once more, so that the chunk that
          was filled in stands where its score puts it. There are three mistakes to look for: adding
          everything that was passed over, filling in from the wrong end of the list, and a cap that
          lets one chunk too many in, which a cap of 1 does not show and a cap of 2 does. Everything
          outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/document_cap/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: twelve scored chunks from four documents, by_score (the best score first, equal scores by id), top_shipped (what shipped: the k best scores), top_capped (the k best scores among which no document has more than its cap), count, answering, cell, and a demonstration that prints the two contexts side by side with the chunks that answer, and how many chunks of the handbook and how many answering chunks each holds. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/document_cap/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the twelve chunks, by_score, the worked function as top_capped_shipped, top_capped as shipped, and three checks. Prints NOT OK until places that the cap leaves free are filled with the best chunks that were passed over.' },
    { path: 'python/src/document_cap/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the order of equal scores, what shipped for several sizes of the context, the capped list for caps from below zero to above the largest document, every capped list against one found another way (the best chunks of every document first, then the best of that pool), the two contexts of the lesson, and the practice variation with four wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/chunks.json', role: 'fixture', language: 'json',
      description: 'The size of the context, the cap, the answering chunks, and the twelve scored chunks exactly as solution.py defines them; the animation runs on this copy and a test pins it to the file.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of twelve scored chunks that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of chunks; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: as shipped, four of the
        five chunks are from the handbook and one of the two answering chunks is in the context; with
        the rule, two are from the handbook and both answering chunks are there; and both contexts
        are full. Run your copy and compare its output with the expected output above; they must match
        line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a crowd from one document. The handbook&apos;s third and
        fourth chunks score 0.79 and 0.76 and are no part of the answer. The chunk of the billing
        questions that is part of it scores 0.73, and stands seventh.
      </p>
      <p>
        <strong>What shipped, on the same chunks.</strong> Four of five places for the handbook, two
        documents in the context, and one of the two answering chunks.
      </p>
      <p>
        <strong>How it was checked.</strong> Every capped list is compared with one found another way:
        the best chunks of every document are taken first, and then the best of that pool. They agree
        for every size of context and every cap on the twelve chunks, and for 4,000 seeded random
        lists with equal scores and crowded documents. Then 500 simulated queries, each with one long
        document of ten chunks that matches its words, and five short documents. In 362 of them the
        answer is spread over two short documents. There the context holds 45 percent of the
        answering chunks as shipped and 68 percent with a cap of two, and the whole answer in 72
        queries against 163. In the other 138 the answer is a procedure of three chunks in the long
        document. There the context holds 80 percent of its chunks as shipped and 43 percent with the
        cap, and never the whole procedure. In all, 657 of 1,138 answering chunks are found as shipped
        and 671 with the cap: the cap changes which questions get the chunks they need.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the size of the context, the cap, the chunks that answer, twelve
        scored chunks, the order, what shipped, the rule, three small helpers, and a demonstration.
        Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list of dictionaries.</strong> Each chunk has an id, the document it comes from,
          and a score.
        </li>
        <li>
          <strong>sorted with a key of a pair.</strong>{' '}
          <code>(-chunk[&quot;score&quot;], chunk[&quot;id&quot;])</code> puts the best score first,
          since the minus sign turns highest into lowest, and orders equal scores by id.
        </li>
        <li>
          <strong>A slice.</strong> <code>[:k]</code> is the first k of a list, or all of it when
          there are fewer.
        </li>
        <li>
          <strong>A dictionary of counts.</strong> <code>taken.get(document, 0)</code> is the count
          for a document, and 0 for one that has not been seen.
        </li>
        <li>
          <strong>continue.</strong> A chunk whose document has its share is passed over, and the loop
          goes on with the next chunk.
        </li>
        <li>
          <strong>break.</strong> When the context is full the loop ends, and nothing below is looked
          at.
        </li>
        <li>
          <strong>At least, not exactly.</strong> The test is <code>&gt;= cap</code>, so that a cap
          below zero lets nothing in and does not switch the rule off.
        </li>
        <li>
          <strong>One value or another.</strong>{' '}
          <code>&quot;answers&quot; if chunk[&quot;id&quot;] in answers else &quot;&quot;</code> picks
          one of two texts on one line.
        </li>
        <li>
          <strong>zip.</strong> <code>for one, other in zip(old, new)</code> walks two lists side by
          side, for the two columns of the output.
        </li>
        <li>
          <strong>rstrip.</strong> It takes the spaces off the end of a printed line.
        </li>
      </ol>
      <p><strong>Trace the walk</strong> of the rule, with a cap of 2 and room for 5.</p>
      <table>
        <thead><tr><th>chunk</th><th>score</th><th>its document already has</th><th>what happens</th></tr></thead>
        <tbody>
          <tr><td>handbook#12</td><td>0.82</td><td>0</td><td>in the context: 1 of 5</td></tr>
          <tr><td>handbook#13</td><td>0.80</td><td>1</td><td>in the context: 2 of 5</td></tr>
          <tr><td>handbook#07</td><td>0.79</td><td>2</td><td>passed over</td></tr>
          <tr><td>refund-policy#2</td><td>0.77</td><td>0</td><td>in the context: 3 of 5</td></tr>
          <tr><td>handbook#14</td><td>0.76</td><td>2</td><td>passed over</td></tr>
          <tr><td>handbook#03</td><td>0.74</td><td>2</td><td>passed over</td></tr>
          <tr><td>billing-faq#4</td><td>0.73</td><td>0</td><td>in the context: 4 of 5</td></tr>
          <tr><td>handbook#21</td><td>0.71</td><td>2</td><td>passed over</td></tr>
          <tr><td>release-notes#5</td><td>0.66</td><td>0</td><td>in the context: 5 of 5, and the walk stops</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The walk is in order of score, so the cap never puts a
        weaker chunk of a document before a stronger one. The count is kept for the document and not
        for the chunk. The walk stops when the context is full, so the chunks below are not touched.
        The cap is a number in the call and not a constant in the loop, because the right cap depends
        on the size of the context. And <code>top_shipped</code> stays in the file, because it is what
        shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When one source crowds a list that is cut by
        score, count by source while walking down. The limits: the cap trades score for spread, and
        here chunks at 0.79 and 0.76 stay outside for chunks at 0.73 and 0.66. It is the wrong rule
        when the answer is a procedure in one document. With few documents it leaves places empty,
        which is the practice variation. What counts as a document decides everything: one id for a
        whole handbook is capped as one, and one id for each chapter is not. And a cap does not notice
        two documents that say the same.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <DocumentCapViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own twelve chunks at a reading pace: about
          thirty-one seconds in all. The chunks stand in a list from the best score down, each with a
          bar in the color of its document that grows to its score, so the handbook&apos;s color fills
          most of the top. The two chunks that answer are marked, at places four and seven. In the
          column of what shipped, the five best grow into the context one after another. Then a
          cursor walks down the list in the rule&apos;s own column: a chunk grows into the context,
          or the words passed over slide in, in red, when its document already has two. The walk
          stops at the ninth chunk, when five are in. A tally by document, at the bottom right, gains
          a red segment for each chunk taken as shipped and a green one for each taken with the rule,
          and the cap is drawn down over it: no green bar passes it. For the price, a mark goes from
          each chunk that leaves the context down to the chunk that takes its place. Lines at the
          bottom give the counts both ways and the price in score, and in the last step the chunks
          that a cap of 1 chooses get marks that slide in, the result of the practice variation.
          Step through with the buttons. The figure rests
          for two minutes before it plays again, and the motion setting in the site header can slow or
          stop it. Every result comes from the same functions run in the browser and is compared with
          the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The best scores, whatever their source (what shipped)',
      preferWhen: 'The answer is usually a passage or a procedure in one document, and no single document matches every question.',
      cost: 'One long document can take most of the context: 4 of 5 places here, and 73 percent of all places in the simulated queries, where a spread answer had 45 percent of its chunks in the context.',
    },
    {
      name: 'A cap for each document (this lesson)',
      preferWhen: 'Answers draw on several documents, and one long or wordy document crowds the list.',
      cost: 'An answer that is a procedure in one document is cut: with a cap of two, a procedure of three chunks is never whole, and its share in the context fell from 80 to 43 percent in the simulated queries.',
    },
    {
      name: 'Maximal marginal relevance',
      preferWhen: 'The crowding comes from chunks that say nearly the same, in one document or in several: each candidate is scored against what is already chosen.',
      cost: 'It needs the vectors of the chunks, a comparison with every chosen chunk, and one more weight to set. Two chunks of one document that say different things can still fill the context.',
    },
  ],
};

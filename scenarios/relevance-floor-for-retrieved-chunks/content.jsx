import CodeBlock from '../../src/components/CodeBlock.jsx';
import RelevanceFloorViz from './visuals/RelevanceFloorViz.jsx';
import solutionSource from './python/src/relevance_floor/solution.py?raw';
import starterSource from './python/src/relevance_floor/starter.py?raw';
import answerSource from './python/src/relevance_floor/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s help assistant looks up the three chunks of the help center that are most similar to a
        question, and hands them to the model. Most similar is not similar. For a question that the help
        center does not cover, the three best chunks are returned all the same, and the model writes an
        answer from them. A customer who asked whether Orbit takes bitcoin was told how to update a card.
      </p>
      <p>
        <strong>The action to practice:</strong> return only the chunks that are similar enough. The rule
        fits in three sentences:
      </p>
      <ul>
        <li>Rank the chunks by similarity, and walk down from the best one.</li>
        <li>Stop at the first chunk that is below the floor, or when there are k.</li>
        <li>When no chunk reaches the floor, return none, and the question goes to a person.</li>
      </ul>
      <p>
        <strong>Input.</strong> Four questions, each with the similarity of the same six chunks, inline, as a
        retriever returned them. At most 3 chunks go to the model, and the floor is 0.35.
      </p>
      <table>
        <thead><tr><th>question</th><th>its three best scores</th><th>chunks at 0.35 or above</th></tr></thead>
        <tbody>
          <tr><td>q1, how do I reset my password?</td><td>0.82, 0.58, 0.21</td><td>2</td></tr>
          <tr><td>q2, can I pay in bitcoin?</td><td>0.31, 0.24, 0.19</td><td>0</td></tr>
          <tr><td>q3, when will my refund arrive?</td><td>0.77, 0.35, 0.33</td><td>2</td></tr>
          <tr><td>q4, how do I change my plan and keep my data?</td><td>0.71, 0.68, 0.44</td><td>4</td></tr>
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
        Change one behavior. A chunk can be above the floor and still be far behind the best one: for the
        first question the best chunk scores 0.82 and the second 0.58. Write <code>top_k_close</code>: like{' '}
        <code>top_k</code>, and a chunk also has to reach <code>ratio</code> times the score of the best
        chunk. The file below has the questions, <code>ranked</code>, and <code>top_k</code> of the worked
        solution, a <code>top_k_close</code> that does not look at the ratio, and four checks at the bottom;
        as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> The chunks come in order, so the best one that was kept is{' '}
        <code>kept[0]</code>, and its score is <code>kept[0][1]</code>. Stop at the first chunk whose score
        is below <code>ratio</code> times that. Ask <code>if kept and ...</code>, so that an empty list is
        never looked into.
      </p>
      <p>
        <strong>Expected result.</strong> With a ratio of 0.8, the first question keeps c1 alone, and the
        fourth keeps c5 and c6.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          It is the loop of <code>top_k</code> with one more reason to stop. <code>kept[0]</code> is the
          first chunk that was kept, which is the best one, and <code>kept[0][1]</code> is its score: index
          0 for the pair, and index 1 for the second thing in it. <code>kept and ...</code> asks first
          whether the list has anything in it. For the best chunk itself the list is still empty, and
          Python then does not look at the rest of the line, so nothing is asked of an empty list. The
          floor still holds: q2 gets no chunk, because the first test ends the loop before the second is
          reached. And every chunk is measured against the best one, not against the chunk before it,
          which the third check tells apart. Everything outside the marked region is the practice file
          unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/relevance_floor/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: four questions with the similarity of six chunks each, ranked (the highest score first), top_k_shipped (what shipped: the k most similar chunks, whatever they score), top_k (at most k chunks that reach the floor, maybe none), and a demonstration that prints both selections for every question, the chunks handed to the model, how many of them are below the floor, the questions that go to a person, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/relevance_floor/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s questions, ranked, and top_k, a top_k_close that does not look at the ratio, and four checks for it. Prints NOT OK until a chunk also has to reach the ratio times the best score.' },
    { path: 'python/src/relevance_floor/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the ranking and its order for equal scores, that what shipped returns k chunks however low they score, every selection against one that filters first and sorts afterwards, the edge of the floor, that the result is the start of what shipped, the empty result, and the practice variation with five wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/questions.json', role: 'fixture', language: 'json',
      description: 'The questions and their scores exactly as the lesson files define them, with k, the floor, and the ratio of the practice variation; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of questions that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further input; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the question about bitcoin
        gets no chunk; a chunk that scores exactly the floor is kept; and a question never gets more than
        k chunks. Run your copy and compare its output with the expected output above; they must match
        line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a question that no chunk reaches the floor for.{' '}
        <code>top_k</code> returns an empty list, which is a result and not an error: the caller sees that
        there is no source, and sends the question to a person.
      </p>
      <p>
        <strong>What shipped, on the same questions.</strong> Twelve chunks go to the model, and five of
        them are below the floor. The question about bitcoin gets three chunks that score 0.31, 0.24, and
        0.19.
      </p>
      <p>
        <strong>How it was checked.</strong> Every selection equals one written another way, which filters
        first and sorts afterwards, for three thousand seeded random sets of scores with many ties. Then a
        simulated index of 200 chunks and 5,000 questions, of which it is known that 1,505 are not covered.
        As shipped, every one of those gets three chunks of noise. A floor trades that mistake against
        another one:
      </p>
      <table>
        <thead><tr><th>floor</th><th>questions not covered that get context all the same, of 1,505</th><th>covered questions that go to a person, of 3,495</th></tr></thead>
        <tbody>
          <tr><td>none, as shipped</td><td>1,505</td><td>0</td></tr>
          <tr><td>0.35</td><td>1,196</td><td>3</td></tr>
          <tr><td>0.40</td><td>233</td><td>40</td></tr>
          <tr><td>0.45</td><td>13</td><td>104</td></tr>
          <tr><td>0.50</td><td>3</td><td>232</td></tr>
          <tr><td>0.55</td><td>0</td><td>455</td></tr>
        </tbody>
      </table>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: two settings and four questions, a function that ranks, the selection
        that shipped, the selection with a floor, a small formatter, and a demonstration. Here is its
        Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>Pairs from a dictionary.</strong> <code>scores.items()</code> gives every chunk with its
          score, as a pair.
        </li>
        <li>
          <strong>sorted with a key.</strong> The key is a small function that says what to sort by.{' '}
          <code>lambda item: (-item[1], item[0])</code> is such a function, written in place: for a pair,
          it gives the score with a minus sign, and the name.
        </li>
        <li>
          <strong>Tuples compare from the left.</strong> First by the first thing in them, and by the
          second only when the first are equal. The minus sign puts the highest score first, and chunks
          with the same score come in the order of their names, so the result is the same on every run.
        </li>
        <li>
          <strong>A slice.</strong> <code>ranked(scores)[:k]</code> is the first k of the list, or all of
          it when it is shorter. That line is all that shipped.
        </li>
        <li>
          <strong>A loop that stops.</strong> <code>break</code> leaves the loop at the first chunk that
          is below the floor, or once k chunks are kept. Once a score falls below the floor, all later scores are
          below it too.
        </li>
        <li>
          <strong>Two reasons joined by or.</strong> Either one is enough to stop. The count is tested
          with <code>{'>='}</code>, so that a k of 0, or below it, returns no chunk.
        </li>
        <li>
          <strong>A pair goes in as a tuple.</strong> <code>kept.append((chunk, score))</code> has two
          pairs of parentheses: the outer ones call <code>append</code>, and the inner ones make the pair.
        </li>
        <li>
          <strong>An empty list is a result.</strong> <code>if hits:</code> is false for an empty list
          and true for any other. No chunk is a value that the caller has to handle, not an error.
        </li>
        <li>
          <strong>Several names in one line.</strong>{' '}
          <code>handed_over, with_floor, below, unanswered = 0, 0, 0, 0</code> starts four counters at
          once.
        </li>
        <li>
          <strong>Two decimals.</strong> <code>{'{score:.2f}'}</code> prints 0.5 as 0.50, so that the
          columns line up.
        </li>
      </ol>
      <p><strong>Trace q3</strong>, the question about a refund, down its ranking with the floor at 0.35.</p>
      <table>
        <thead><tr><th>chunk</th><th>score</th><th>the test</th><th>what happens</th></tr></thead>
        <tbody>
          <tr><td>c3</td><td>0.77</td><td>not below the floor, and 0 kept so far</td><td>kept</td></tr>
          <tr><td>c4</td><td>0.35</td><td>exactly the floor, which is not below it</td><td>kept</td></tr>
          <tr><td>c5</td><td>0.33</td><td>below the floor</td><td>the loop stops</td></tr>
          <tr><td>c6, c1, c2</td><td>0.14, 0.10, 0.06</td><td></td><td>never looked at</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The floor is a second test, and not a smaller k: k says how
        much context the model gets, and the floor says whether a chunk is context at all. A chunk at the
        floor is kept, because a rule has to say what happens at its edge, and here the edge is in. No
        chunk is returned as an empty list and not raised as an error, because it is an ordinary outcome
        that the caller has to plan for. Equal scores are put in the order of their names, so that the
        same question always gets the same chunks. And <code>top_k_shipped</code> stays in the file,
        because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> The best of a list is always something: ask as well
        whether it is good enough. The limits: a floor is a number for one index and one way of scoring.
        The best of 200 chunks of noise tends to score higher than the best of six: in the simulated index it
        averages 0.37, and reaches 0.35 for 79.3% of the questions. So the floor of this page stops only
        one in five of the questions that the index does not cover, and has to be measured again, with
        questions of both kinds, for every index and every new embedding model. A floor trades one mistake
        for another, as the table shows. And a chunk can be about a question without holding its answer:
        the floor decides what the model may read, not whether the answer is right.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <RelevanceFloorViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own questions at a reading pace: about thirty-four
          seconds in all. Each question has a panel with its six chunks as bars, the most similar first,
          and each bar grows until it is as long as the score. An amber outline is drawn along the three
          chunks that shipped, down the ranking. The dotted line is the floor of 0.35, raised from a score
          of 0 to its place. A chunk that shipped from below the floor turns red, and a chunk that the
          floor keeps turns green, the color spreading along the bar. For q2, the question about bitcoin,
          all three outlined bars are red and none is green: nothing goes to the model. Under each panel
          the two results are written out. In the last step a pink line moves from the best score down to
          0.8 of it, and a small pink bar marks the chunks that the practice variation cuts for stopping
          short of that line. Step through with the buttons. The figure rests for two
          minutes before it plays again, and the motion setting in the site header can slow or stop it.
          Every result comes from the same functions run in the browser and is compared with the Python
          run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The k most similar chunks, whatever they score (what shipped)',
      preferWhen: 'Every question is known to be covered, as in a search box over one manual, where some result is always wanted.',
      cost: 'A question that the documents do not cover gets k chunks of noise, and an answer written from them: all 1,505 such questions in the simulated index.',
    },
    {
      name: 'A floor under the score (this lesson)',
      preferWhen: 'Some questions have no answer in the documents, and a wrong answer costs more than no answer.',
      cost: 'The floor has to be measured for the index and the scorer, and it turns some good questions away: 104 of 3,495 at the floor that stops all but 13 of the others.',
    },
    {
      name: 'A cut relative to the best chunk only',
      preferWhen: 'Scores cannot be compared from one question to the next, as raw keyword scores cannot: then only their ratio inside one question means something.',
      cost: 'The best chunk always passes, so it cannot say no: all 1,505 questions that the simulated index does not cover still get context.',
    },
  ],
};

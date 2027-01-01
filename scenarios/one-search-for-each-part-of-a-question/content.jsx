import CodeBlock from '../../src/components/CodeBlock.jsx';
import QuestionPartsViz from './visuals/QuestionPartsViz.jsx';
import solutionSource from './python/src/question_parts/solution.py?raw';
import starterSource from './python/src/question_parts/starter.py?raw';
import answerSource from './python/src/question_parts/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit's handbook assistant finds the three chunks that match a question best and hands
        them to a model. Staff ask questions with two parts: how long is the refund window for
        annual plans, and who approves an exception? The search took the question as one text.
        Its first part has nine words and its second has four, so the chunks about refunds
        filled the room, and the chunk that says who approves was fourth. The model answered
        the first part, and made up the second.
      </p>
      <p>
        <strong>The action to practice:</strong> one search for each part of a question. The
        rule fits in three sentences:
      </p>
      <ul>
        <li>A question is searched one part at a time, each part alone.</li>
        <li>The results take turns: the best chunk of the first part, the best of the second, and so on, until the room is full.</li>
        <li>A chunk that is already taken is passed over, and its list gives the next one.</li>
      </ul>
      <p>
        <strong>Input.</strong> One question, its two parts, eight chunks, and room for three.
        All of it is inline. The parts are given: cutting a question into its parts is another
        job, done by a model or by a rule.
      </p>
      <table>
        <thead><tr><th>chunk</th><th>the whole question</th><th>part 1 alone</th><th>part 2 alone</th></tr></thead>
        <tbody>
          <tr><td>refunds-1</td><td>0.519</td><td>0.647</td><td>0</td></tr>
          <tr><td>refunds-2</td><td>0.445</td><td>0.555</td><td>0</td></tr>
          <tr><td>exceptions-2</td><td>0.404</td><td>0.252</td><td>0.378</td></tr>
          <tr><td>exceptions-1, which says who approves</td><td>0.356</td><td>0.111</td><td>0.500</td></tr>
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
        Change one behavior. The handbook says nothing about the second part of the question
        in the practice file, and the search still finds three chunks for it: the ones that
        share a word or two. They take turns like any others, and one of them goes to the
        model. Change <code>above</code> so that it keeps only the pairs whose match is at
        least the floor, in their order. The file below has the question, the chunks, the
        functions of the worked example, <code>above</code> as shipped, and four checks at the
        bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> taken in turns: refunds-1, refunds-2
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          A new list, and <code>append</code> for each pair that reaches the floor. There are
          three mistakes to look for. With <code>&gt;</code> in place of <code>&gt;=</code>,
          a match that is exactly the floor is lost. A <code>break</code> at the first weak
          match is right only while the list is sorted. And removing from the list that was
          handed over changes it for the caller, and skips the pair after each one that is
          removed. The floor of 0.35 fits these eight chunks. On the seeded handbook of the
          measurement a floor of 0.2 keeps every chunk of another topic out and loses no
          answer, and a floor of 0.4 loses the answers of 422 questions in 1,000: a floor has
          to be measured for the search and the texts that it is used with. Everything outside
          the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/question_parts/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: one question in two parts, eight chunks, words and match (a search by shared words), search, as_shipped (one search for the whole question), take_turns, by_parts (the rule), and a demonstration that prints both results. Runs alone.' },
    { path: 'python/src/question_parts/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: a question whose second part the handbook does not answer, the same search and turns, above as shipped, and four checks. Prints NOT OK until above keeps only the matches that reach the floor.' },
    { path: 'python/src/question_parts/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the match against one made from two lists of counts, and the turns against turns made another way on 400 seeded lists, checks the edges of the turns (no room, no lists, a name twice), and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The measurement on a seeded handbook of 170 chunks is in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/question.json', role: 'fixture', language: 'json',
      description: 'The question, its parts, the chunks, the room, and the question of the practice variation exactly as the files define them; the animation searches this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that a match
        is from 0 to 1; that one search finds refunds-1, refunds-2, and exceptions-2; that
        the parts take turns and find refunds-1, exceptions-1, and refunds-2; that one part
        can be answered as shipped, and two with the rule; that a taken name is passed over;
        and that a list that is used up gives its turns away. Run your copy and compare its
        output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is an answer to half of a question. Nothing is
        missing from the handbook, and the search returns three good matches. They are all
        about the part with more words.
      </p>
      <p>
        <strong>What shipped, on the same question.</strong> As shipped, 1 of 2 parts can be
        answered from the 3 chunks. With the rule, 2 of 2.
      </p>
      <p>
        <strong>How it was checked.</strong> The match is compared with one made from two
        lists of counts, and the turns with turns made another way. The measurement really
        searches a seeded handbook: 170 chunks about 40 topics, 3 to 6 for each topic, and
        1,000 questions in two parts, each part about another topic, the first part with more
        words. The numbers of that handbook are made up. With room for 4, one search for the
        whole question has the answer of both parts for 347 questions, and the answer of the
        shorter part is missing for 653. One search for each part, with turns, answers both
        parts for 982. The 4 best matches of both lists together answer both for 512, because
        a part with more words has the higher matches. The limits are measured too. Of 300
        questions in three parts, turns answer every part for 208 with room for 4, and for
        292 with room for 6. A part that the handbook does not answer still takes its turns:
        592 chunks of other topics in 300 questions. And where every topic has a single
        chunk, one search answers both parts for all of 500 questions: the parts matter
        where a topic has several chunks that crowd the room.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the question and the chunks, <code>words</code> and{' '}
        <code>match</code>, <code>search</code>, <code>as_shipped</code>,{' '}
        <code>take_turns</code>, <code>by_parts</code>, and a demonstration. Here is its
        Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A set of words.</strong> <code>set()</code>, <code>add</code>, and before
          that <code>lower</code>, <code>split</code>, and <code>strip</code> with the marks
          to take off.
        </li>
        <li>
          <strong>The words that two sets share.</strong> <code>asked &amp; there</code> is a
          new set, and <code>len</code> counts it.
        </li>
        <li>
          <strong>math.sqrt, behind a guard.</strong> A text without words would divide by
          zero, so it is answered with 0.0 first.
        </li>
        <li>
          <strong>sort with a key function.</strong> <code>best_first</code> returns a pair:
          the match with a minus sign, so the best comes first, and then the name, so equal
          matches come in one order every time.
        </li>
        <li>
          <strong>A slice.</strong> <code>found[:k]</code> is the first k of a list, or all
          of it when it is shorter.
        </li>
        <li>
          <strong>A list of places.</strong> <code>[0] * len(lists)</code> holds how far each
          list has been read.
        </li>
        <li>
          <strong>A while loop inside a for loop inside a while loop.</strong> The inner one
          passes over names that are already taken, the middle one gives each list its turn,
          and the outer one goes round until the room is full.
        </li>
        <li>
          <strong>A flag that ends a loop.</strong> <code>moved</code> stays false in a round
          in which no list had a name left, and then the outer loop stops.
        </li>
        <li>
          <strong>enumerate with start, and join.</strong> The parts are numbered from 1, and
          the names are printed as one line.
        </li>
        <li>
          <strong>assert with a message.</strong> Six facts about the result are checked
          before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace the turns</strong> for the two lists of the question, with room for three.</p>
      <table>
        <thead><tr><th>turn</th><th>list</th><th>its next name</th><th>taken so far</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>part 1</td><td>refunds-1</td><td>refunds-1</td></tr>
          <tr><td>2</td><td>part 2</td><td>exceptions-1</td><td>refunds-1, exceptions-1</td></tr>
          <tr><td>3</td><td>part 1</td><td>refunds-2</td><td>refunds-1, exceptions-1, refunds-2: the room is full</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> Each part alone, because every word of another
        part dilutes a match: the chunk about the refund window shares seven words with the
        question either way, of 14 words when the question is whole and of 9 when its first
        part is alone. Turns, and not the best matches of all lists together, because the
        matches of two searches are not on one scale: a part with more words has the higher
        ones. A taken chunk is passed over, so that the room is not spent twice on one chunk
        and its list keeps its turn. Each part searches for as many chunks as there is room,
        so that one part can fill the room when another finds nothing. And what shipped stays
        in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When one request holds several needs,
        each need is served by itself, and they share the room in turns. The limits: the
        question has to be cut into its parts first, and a wrong cut searches for the wrong
        things. Every part costs a search. More parts need more room. And a part that the
        handbook does not answer still takes its turns, which is the practice variation.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <QuestionPartsViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. Each of the eight chunks has a row, and a dot marks the two
          chunks that answer a part. The first column of bars shows how well each chunk
          matches the whole question; the three best turn red, and a red box marks the chunk
          that says who approves, in fourth place and left out. Then two more columns show
          how well each chunk matches each part alone. The turns are taken one by one and
          turn green, each with its number: the best of part 1, the best of part 2, and the
          next of part 1. Lines at the bottom give both results and the result of the
          practice variation, with a line for the floor. In motion, the rows rise in one
          after another, the bars grow, and each number of a chunk taken rises in as it
          comes; rings close on the part with more words, on the dot of the chunk left out,
          and on the best match of each part, the box closes in, and the floor grows down
          each column. Step through with the buttons. The figure rests for two minutes
          before it plays again, and the motion setting in the site header can slow or stop
          it. Every result comes from the same search in the browser and is compared with
          the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'One search for the whole question (what shipped)',
      preferWhen: 'The question has one part, or every topic has a single chunk: then one search answered both parts for all of 500 questions.',
      cost: 'Where a topic has several chunks, the part with more words crowds the room: both parts were answered for 347 of 1,000 questions.',
    },
    {
      name: 'One search for each part, and turns (this lesson)',
      preferWhen: 'A question holds two or three needs, and the room is small.',
      cost: 'A search for each part, and a cut that has to be right. A part that nothing answers still takes its turns: 592 chunks of other topics in 300 questions, until a floor keeps them out.',
    },
    {
      name: 'The best matches of all the lists together',
      preferWhen: 'Only when the matches of different searches can be compared with each other.',
      cost: 'Here they cannot: a part with more words has the higher matches, and both parts were answered for 512 of 1,000 questions, where turns answered 982.',
    },
  ],
};

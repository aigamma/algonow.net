import CodeBlock from '../../src/components/CodeBlock.jsx';
import ReadingOrderViz from './visuals/ReadingOrderViz.jsx';
import solutionSource from './python/src/reading_order/solution.py?raw';
import starterSource from './python/src/reading_order/starter.py?raw';
import answerSource from './python/src/reading_order/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit's support assistant answers from chunks of the help pages. For the question how
        do I move my data to another workspace, it found the right chunks of the guide and put
        them into the prompt best first. The best chunk was the last step of the guide, so the
        answer began with it: delete the data of the old workspace. Some users did that first.
      </p>
      <p>
        <strong>The action to practice:</strong> choose chunks by score, and show them in
        reading order. The rule fits in three sentences:
      </p>
      <ul>
        <li>The score decides which chunks go into the prompt.</li>
        <li>The chosen chunks of one document stand in the order in which they stand in that document.</li>
        <li>The document of the best chunk comes first, and the other documents follow in the order of their best chunks.</li>
      </ul>
      <p>
        <strong>Input.</strong> Seven chunks, each with its document, its place in the
        document, its score for the question, and what it says; four go into the prompt. All
        of it is inline.
      </p>
      <table>
        <thead><tr><th>the three chosen steps of the guide</th><th>first</th><th>second</th><th>third</th></tr></thead>
        <tbody>
          <tr><td>as shipped, best first</td><td>step 4: delete the data</td><td>step 1: export the data</td><td>step 3: import the file</td></tr>
          <tr><td>by the rule, in reading order</td><td>step 1: export the data</td><td>step 3: import the file</td><td>step 4: delete the data</td></tr>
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
        Change one behavior. The chosen chunks of the guide are places 1, 3, and 4. Place 2
        was not chosen, and nothing in the prompt says so: the steps read as if nothing came
        between the first and the third. As the practice file is written,{' '}
        <code>with_gaps</code> gives the texts of the listing one after another. Change{' '}
        <code>with_gaps</code> so that it puts <code>GAP</code> between two chunks of the same
        document when a place between them is missing. The file below has the four chosen
        chunks in reading order, the text of the gap, <code>with_gaps</code> as shipped, and
        three checks at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Keep the document and the place of the chunk before in a name
        of its own. After place 1 comes place 2: a later place leaves a gap.
      </p>
      <p>
        <strong>Expected result.</strong> 1 gap is marked, between places 1 and 3 of the guide.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One name remembers the chunk before, and one test compares with it. There are three
          mistakes to look for. Adding the gap after the later chunk puts it one line too low.
          Marking a gap between any two chunks of a document marks places 3 and 4, which follow
          each other. And comparing the places without the document marks a gap where another
          document begins. On 1,000 seeded questions with four chunks shown, the answer marks
          580 gaps in 484 questions; as the practice file ships, none is marked. Only what lies
          between two shown chunks is marked: a document that begins at place 2 gets no line
          in front. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/reading_order/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: a question, seven chunks with their document, place, score, and text, by_score (what shipped: the best chunks, best first), in_reading_order (the same chunks, document by document and place by place), places, and a demonstration. Runs alone.' },
    { path: 'python/src/reading_order/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the four chosen chunks in reading order, the text of a gap, with_gaps as shipped, and three checks. Prints NOT OK until a gap is marked between two chunks of one document with a place missing between them.' },
    { path: 'python/src/reading_order/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks what shipped for every number of chunks, every listing in reading order against one made with a group for each document, the order of the documents, that only the order changes, the limits of the rule, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The measurement of what shipped on seeded questions is in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/chunks.json', role: 'fixture', language: 'json',
      description: 'The question, the chunks, and the number of chunks shown exactly as solution.py defines them, and the listing and the gap text of the practice file; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the rule
        shows the same chunks, and only their order changes; as shipped the steps of the guide
        are read in the order 4, 1, 3; by the rule in the order 1, 3, 4; the document of the
        best chunk still comes first; and a listing in reading order stays as it is. Run your
        copy and compare its output with the expected output above; they must match line for
        line.
      </p>
      <p>
        <strong>The failure case</strong> is a ranking that is used as an order of reading. A
        score says how well a chunk fits the question, and nothing about what comes before it.
      </p>
      <p>
        <strong>What shipped, on the same chunks.</strong> As shipped the last step of the
        guide stands first, and a chunk of the questions page stands between two steps. By the
        rule the same four chunks are shown with the steps in the order 1, 3, 4.
      </p>
      <p>
        <strong>How it was checked.</strong> Every listing is compared with one made another
        way, with a group for each document. The measurement is a seeded world of 1,000
        questions over 6 documents of 8 chunks, in which the answer is a run of three to six
        steps in one document. Its scores are made up, and no model reads the prompts: what a
        model does with steps that are out of order is not measured. With 4 chunks shown, as
        shipped at least one pair of steps stands the wrong way round in 866 of 1,000
        questions, 1,913 pairs in all; in 291 the listing begins with the last of the chosen
        steps, and in 386 a chunk of another document stands between two steps. By the rule no
        pair is out of order, and the same four chunks are shown in every question. The more
        chunks are shown, the more often they are out of order as shipped: 368, 663, 866, 962,
        and 980 of 1,000 questions for 2, 3, 4, 6, and 8 chunks. The rule has a price, which
        is measured too: the best chunk stands first in 365 questions, and last in 81. And a
        step that was not chosen stays missing: in 423 questions the first document is shown
        with a step missing between two of its steps.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the question, the chunks, <code>by_score</code>,{' '}
        <code>in_reading_order</code>, <code>places</code>, and a demonstration. Here is its
        Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list of tuples.</strong> Each chunk is four values in round brackets:{' '}
          <code>chunk[0]</code> is its document, <code>chunk[1]</code> its place, and{' '}
          <code>chunk[2]</code> its score.
        </li>
        <li>
          <strong>sorted with a key.</strong>{' '}
          <code>sorted(chunks, key=lambda chunk: -chunk[2])</code> orders by the score, and
          the minus sign puts the highest first.
        </li>
        <li>
          <strong>A slice.</strong> <code>[:k]</code> takes the first <code>k</code> of the
          sorted list.
        </li>
        <li>
          <strong>enumerate.</strong> It gives the place in the list along with each chunk.
        </li>
        <li>
          <strong>A dictionary that remembers the first place.</strong>{' '}
          <code>if document not in first</code> stores a place only the first time a document
          is seen, which is the place of its best chunk.
        </li>
        <li>
          <strong>A pair as a sort key.</strong>{' '}
          <code>(first[chunk[0]], chunk[1])</code> orders by the place of the document, and
          inside a document by the place of the chunk. Pairs are compared by their first
          items, and by their second items only when the first are equal.
        </li>
        <li>
          <strong>sorted gives a new list.</strong> The list of the chosen chunks is not
          changed, so both listings can be printed.
        </li>
        <li>
          <strong>Four names in the line of a loop.</strong>{' '}
          <code>for document, place, score, text in listing</code> takes a chunk apart.
        </li>
        <li>
          <strong>assert with a message.</strong> Five facts about the result are checked
          before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace the four chosen chunks</strong> through the rule. The guide first appears at place 0 of the list, and the questions page at place 2.</p>
      <table>
        <thead><tr><th>chunk</th><th>score</th><th>as shipped</th><th>the key of the rule</th><th>by the rule</th></tr></thead>
        <tbody>
          <tr><td>guide, place 4</td><td>0.88</td><td>first</td><td>(0, 4)</td><td>third</td></tr>
          <tr><td>guide, place 1</td><td>0.84</td><td>second</td><td>(0, 1)</td><td>first</td></tr>
          <tr><td>faq, place 2</td><td>0.80</td><td>third</td><td>(2, 2)</td><td>fourth</td></tr>
          <tr><td>guide, place 3</td><td>0.79</td><td>fourth</td><td>(0, 3)</td><td>second</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The score still decides what is shown: the rule
        changes no choice, only the order. The order inside a document is the order of the
        document, because steps, conditions, and exceptions depend on what stands before them.
        The document of the best chunk comes first, so that the page that fits best still
        opens the prompt. The key is a pair, so one call of <code>sorted</code> does both
        orders. And <code>by_score</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Decide what to show with one order, and
        how to show it with another. The limits: the best chunk is no longer first, which
        matters where the first lines of a prompt carry most of the weight. A step that was
        not chosen stays missing, and nothing says so; that is the practice variation. And the
        rule needs the place of each chunk in its document, which the index has to keep.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ReadingOrderViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own chunks at a reading pace: about
          thirty-one seconds in all. The seven chunks come in at the top, as they stand in
          their pages, and the three with the lowest scores turn grey. The four that are
          chosen fill the listing at the left, best first, and the place 4 of the guide turns
          red, because it stands before earlier steps. Then the same four chunks move, one
          after another, to the listing at the right, where they stand in reading order, with
          the places of the guide in green. Lines at the bottom give both results, and in the
          practice variation an amber line of its own stands where a place is missing. In motion,
          the chunks of the pages rise into their lines one after another and a white ring closes
          around the question; the words of the choice rise in and white rings close around the four
          chosen scores, best first; the listing as shipped rises in row by row, and rings close
          around the places of the guide in the order they are read, red around 4 and white around 1
          and 3; each chunk moves into reading order with an ease, green rings close around the
          places 1, 3, and 4 of the guide, and then a white ring around the faq, which follows; the
          two lines of the results rise in, with a red ring around the order 4, 1, 3 and a green
          ring around 1, 3, 4; and in the practice variation the amber line of the gap rises in as
          the chunks after it move down, the practice line rises in, an amber ring closes around the
          gap, and white rings close around the places 1 and 3 on either side of it. Step through
          with the buttons. The figure rests for two minutes before it plays again, and the motion
          setting in the site header can slow or stop it. Every result comes from the same
          functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Best first, by score (what shipped)',
      preferWhen: 'Every chunk stands for itself and comes from another page: single facts, or questions with their answers.',
      cost: 'The steps of one page come out of order: with 4 chunks shown, in 866 of 1,000 seeded questions.',
    },
    {
      name: 'Chosen by score, shown in reading order (this lesson)',
      preferWhen: 'Several chunks of one document are shown and their order carries meaning: steps, conditions, a rule and its exceptions.',
      cost: 'The best chunk is no longer first: in the measurement it stood first in 365 of 1,000 questions. And a step that was not chosen stays missing.',
    },
    {
      name: 'The whole stretch of the document, from the first chosen chunk to the last',
      preferWhen: 'The steps must be complete, and there is room for them in the prompt.',
      cost: 'More text, of chunks that scored too low to be chosen: in 423 of 1,000 questions chunks had to be added, 646 in all.',
    },
  ],
};

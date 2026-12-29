import CodeBlock from '../../src/components/CodeBlock.jsx';
import ContextBudgetViz from './visuals/ContextBudgetViz.jsx';
import solutionSource from './python/src/context_budget/solution.py?raw';
import starterSource from './python/src/context_budget/starter.py?raw';
import answerSource from './python/src/context_budget/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import partsFixture from './python/fixtures/parts.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s assistant builds its prompt from the instructions, the retrieved chunks in
        the order of their rank, and the question at the end. The prompt has room for 60 tokens.
        What shipped joined all of it and cut the prompt to the limit. The cut went through the
        middle of the fourth chunk, and it took the question with it: the model was handed three
        and a bit chunks and no question.
      </p>
      <p>
        <strong>The action to practice:</strong> fill the context budget with whole chunks. The
        rule fits in three sentences:
      </p>
      <ul>
        <li>First set aside the room of what must be there whole: the instructions and the question.</li>
        <li>Go through the chunks in the order of their rank, and add a chunk only if all of it fits into the room that is left.</li>
        <li>Stop at the first chunk that does not fit, so that no chunk is in the prompt while a better one is left out.</li>
      </ul>
      <p>
        <strong>Input.</strong> The instructions, five chunks in the order of their rank, and a
        question. A token is a word here. All of it is inline.
      </p>
      <table>
        <thead><tr><th>part</th><th>tokens</th><th>it begins</th></tr></thead>
        <tbody>
          <tr><td>instructions</td><td>8</td><td>Answer the question from the notes</td></tr>
          <tr><td>chunk 1</td><td>17</td><td>A refund is paid to the card</td></tr>
          <tr><td>chunk 2</td><td>22</td><td>To ask for a refund, open the billing page</td></tr>
          <tr><td>chunk 3</td><td>9</td><td>Refunds are not possible for gift cards</td></tr>
          <tr><td>chunk 4</td><td>14</td><td>A yearly plan can be refunded in part</td></tr>
          <tr><td>chunk 5</td><td>5</td><td>Support can approve refunds too.</td></tr>
          <tr><td>question</td><td>7</td><td>How do I get my money back?</td></tr>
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
        Change one behavior. The worked example stops at the first chunk that does not fit. After
        two chunks there is room for 6 more tokens. The third chunk has 9, so the packing stops
        there, and the fifth chunk, which has 5 tokens, is never tried. Change{' '}
        <code>pack</code> so that a chunk that does not fit is skipped, and the chunks after it
        are still tried, in the order of their rank. The file below has the parts, the pack of
        the worked example under the name <code>pack_in_order</code>, <code>pack</code> as
        shipped, and three checks at the bottom; as shipped it prints <code>NOT OK</code> and
        stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>break</code> leaves a loop, and <code>continue</code> goes
        on with the next item.
      </p>
      <p>
        <strong>Expected result.</strong> The chunks 1, 2, and 5 are kept, and the prompt has 59
        of its 60 tokens, where it had 54.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One word changes: <code>continue</code> in the place of <code>break</code>. There are
          three mistakes to look for. Sorting the chunks by size packs the most chunks, and can
          leave the best one out. Taking the size of a chunk off the room before the test
          charges the room for a chunk that is skipped. And <code>{'>='}</code> in the test
          leaves out a chunk that fills the room exactly. The price of skipping is the order:
          the prompt can hold a chunk while a better one is left out, here chunk 5 without
          chunk 3. In the measurement below it keeps the chunk with the answer in 1,850 of 2,000
          prompts, where the worked example keeps it in 1,827, and it leaves 21 tokens of room
          unused on average, and not 40. Everything outside the marked region is the practice
          file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/context_budget/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: the instructions, five chunks, a question, size, prompt_shipped (what shipped: everything is joined and cut at the limit), left_of (what a cut leaves of each part), pack (whole chunks in rank order, up to the first that does not fit), build (the room of the instructions and of the question first, then the chunks), and a demonstration. Runs alone.' },
    { path: 'python/src/context_budget/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the parts, the pack of the worked example as pack_in_order, pack as shipped, and three checks. Prints NOT OK until a chunk that does not fit is skipped and the next ones are tried.' },
    { path: 'python/src/context_budget/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks what the cut as shipped leaves of each part for every limit, every packing against one made another way, from the running totals of the sizes, that every line of a prompt by the rule is a whole part, the error for a limit that is too low, and the practice variation, against a packing made by a recursion, with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/parts.json', role: 'fixture', language: 'json', source: partsFixture,
      description: 'The limit, the instructions, the five chunks, and the question exactly as solution.py defines them; the animation runs on this copy and a test pins it to the file.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: as shipped the
        question is gone and the fourth chunk is cut in the middle; by the rule two chunks are
        whole and the prompt ends with the question; the prompt by the rule is not longer than
        the limit; and with room for everything, nothing is left out. Run your copy and compare
        its output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a cut that does not know what it cuts. The parts
        have 82 tokens, and the room is 60. The cut falls after the fourth word of chunk 4, and
        chunk 5 and the question lie behind it.
      </p>
      <p>
        <strong>What shipped, on the same parts.</strong> As shipped: 60 tokens, with 4 of the 14
        tokens of chunk 4 and none of the question. By the rule: 54 tokens, with chunks 1 and 2
        whole and the question whole.
      </p>
      <p>
        <strong>How it was checked.</strong> Every packing is compared with one made another
        way, from the running totals of the sizes. Then 2,000 seeded queries with instructions
        of 40 tokens, a question of 8 to 30, and 8 chunks of 20 to 120 tokens, of which one
        holds the answer, for a room of 400 tokens. As shipped the question is whole in 8 of the
        2,000 prompts, and a chunk is cut in the middle in 1,958. By the rule the question is
        whole every time and no chunk is cut, and 1,827 prompts hold the whole chunk with the
        answer, with 4.46 chunks and 40.3 unused tokens on average. Packing the smallest chunks
        first holds more chunks, 5.42 on average, and the chunk with the answer in only 1,332
        prompts: it leaves the best chunk out in 643.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the limit, the parts, <code>size</code>, what shipped,{' '}
        <code>left_of</code>, <code>pack</code>, <code>build</code>, and a demonstration. Here
        is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>split and len.</strong> <code>len(text.split())</code> counts the words of a
          text.
        </li>
        <li>
          <strong>+= on a list.</strong> <code>words += chunk.split()</code> adds the items of
          another list to the list itself.
        </li>
        <li>
          <strong>join.</strong> <code>{'" ".join(words)'}</code> makes one text of a list of
          words, and <code>{'"\\n".join(parts)'}</code> puts each part on a line of its own.
        </li>
        <li>
          <strong>A slice cuts blindly.</strong> <code>words[:limit]</code> keeps the first{' '}
          <code>limit</code> words, whatever part they belong to. That is the mistake that
          shipped.
        </li>
        <li>
          <strong>A running total.</strong> <code>left</code> starts as the room, and{' '}
          <code>left -= size(chunk)</code> takes off each chunk that is kept.
        </li>
        <li>
          <strong>break.</strong> <code>break</code> leaves the loop at the first chunk that
          does not fit.
        </li>
        <li>
          <strong>min and max to clamp.</strong>{' '}
          <code>max(0, min(one, limit - used))</code> is the piece of a part that lies before
          the cut: never more than the part, and never less than zero.
        </li>
        <li>
          <strong>A list plus a list, and two results.</strong>{' '}
          <code>[instructions] + kept + [question]</code> builds the prompt in its order, and{' '}
          <code>build</code> returns the prompt and the chunks that it holds.
        </li>
        <li>
          <strong>raise.</strong> A limit that cannot hold the instructions and the question
          raises a <code>ValueError</code> that names both numbers.
        </li>
        <li>
          <strong>assert with a message.</strong> Four facts about the result are checked before{' '}
          <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace the packing.</strong> The chunks have room for 60 - 8 - 7 = 45 tokens.</p>
      <table>
        <thead><tr><th>chunk</th><th>tokens</th><th>room left before</th><th>fits</th><th>room left after</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>17</td><td>45</td><td>yes</td><td>28</td></tr>
          <tr><td>2</td><td>22</td><td>28</td><td>yes</td><td>6</td></tr>
          <tr><td>3</td><td>9</td><td>6</td><td>no: the packing stops</td><td>6</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The room of the instructions and of the question
        comes off first, because a prompt without its question is worth nothing. A chunk is in
        the prompt whole or not at all, because half a chunk can say the opposite of the whole
        one. The packing stops at the first chunk that does not fit, so that what the model
        reads is exactly the best chunks, in their order. <code>build</code> raises an error
        when the fixed parts alone do not fit, because to cut them is the mistake that shipped.
        And <code>prompt_shipped</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Spend a budget first on what must be
        there, and then on the rest in the order of its worth. The limits: stopping at the first
        chunk that does not fit can leave room unused, here 6 tokens, in which chunk 5 would
        fit. That is the practice variation. A token is a word here: count with the tokenizer of
        the model, which finds more tokens than words. The window of a model has to hold the
        answer as well, so take the room of the answer off the limit before you call{' '}
        <code>build</code>. A chunk that is larger than the whole room can never be in the
        prompt: it has to be split earlier, when the documents are cut into chunks. And the rank
        decides everything: a chunk with the answer that is ranked low is left out, whole.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ContextBudgetViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own parts at a reading pace: about thirty
          seconds in all. A bar is a part of the prompt, as wide as its tokens, and a line
          stands after the sixtieth token. The first row has all the parts in their order: the
          instructions, the five chunks, and the question. The second row is the prompt as
          shipped. Everything up to the line stays, and what lies past it turns into an outline:
          most of chunk 4, all of chunk 5, and the question. The third row is the rule. The
          instructions and the question get their room first, the question at the end of the
          room. Then chunk 1 and chunk 2 are added whole, and the three chunks that are left out
          stand past the line as outlines. The gap before the question is the room that is not
          used. The last row is the practice variation, in which chunk 5 fills that gap. In
          motion, the bars past the line draw back to it as the cut is made, the question glides
          to the end of the room, and each chunk grows into its place as it is packed. Step
          through with the buttons. The figure rests for two minutes before it plays again, and
          the motion setting in the site header can slow or stop it. Every result comes from the
          same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Join everything, and cut at the limit (what shipped)',
      preferWhen: 'Never. It is right only when everything fits.',
      cost: 'The cut does not know what it cuts: the question was whole in 8 of 2,000 prompts in the measurement, and a chunk was cut in the middle in 1,958.',
    },
    {
      name: 'Set the fixed parts aside, and add whole chunks in the order of their rank (this lesson)',
      preferWhen: 'The prompt has a hard limit, and the question and the instructions must never be touched.',
      cost: 'Room is left unused when a chunk does not fit: 40.3 tokens on average in the measurement, where 1,827 of 2,000 prompts held the chunk with the answer.',
    },
    {
      name: 'Pack the smallest chunks first, to fit the most',
      preferWhen: 'Never for ranked chunks. It is right only when every chunk is worth the same.',
      cost: 'The best chunk is left out in 643 of 2,000 queries, and the chunk with the answer is in only 1,332 prompts.',
    },
  ],
};

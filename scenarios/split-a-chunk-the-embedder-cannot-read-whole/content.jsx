import CodeBlock from '../../src/components/CodeBlock.jsx';
import EmbedLimitViz from './visuals/EmbedLimitViz.jsx';
import solutionSource from './python/src/embed_limit/solution.py?raw';
import starterSource from './python/src/embed_limit/starter.py?raw';
import answerSource from './python/src/embed_limit/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import chunksFixture from './python/fixtures/chunks.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit embeds every chunk of its help pages for search. An embedding model reads a
        fixed number of tokens and no more. A chunk that is longer was not refused: the
        embedder made a vector of the first part and reported nothing about the rest. Three
        of the seven chunks here are longer than the 20 words that the stand-in embedder
        of this lesson reads. So 55 of 165 words were in no vector, and three of five
        questions found another chunk.
      </p>
      <p>
        <strong>The action to practice:</strong> measure every chunk against the limit of
        the embedder, and split what does not fit. The rule fits in three sentences:
      </p>
      <ul>
        <li>A chunk is measured against the limit of the embedder before it is embedded.</li>
        <li>A chunk that is longer is split into pieces of whole sentences that fit, and each piece gets a vector of its own, under the name of its chunk.</li>
        <li>A sentence that fits no piece is refused with an error, and never cut in silence.</li>
      </ul>
      <p>
        <strong>Input.</strong> Seven chunks, five questions with the chunk that answers
        each, a limit of 20 words, and a set of words that say nothing about a subject.
        The embedder is a stand-in inside the file: it knows words, and no meanings. All
        of it is inline.
      </p>
      <table>
        <thead><tr><th>a sentence of the chunk refunds</th><th>words</th><th>as shipped</th><th>with the rule</th></tr></thead>
        <tbody>
          <tr><td>A refund is sent to the card that paid and takes five business days to arrive.</td><td>16</td><td>read</td><td>piece 1</td></tr>
          <tr><td>If that card was closed, the bank forwards the money to the new account.</td><td>14</td><td>4 words read</td><td>piece 2</td></tr>
          <tr><td>A transfer by wire can be requested from billing within thirty days.</td><td>12</td><td>never read</td><td>piece 3</td></tr>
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
        Change one behavior. <code>pieces</code> refuses a sentence that is itself longer
        than the limit, and help pages do have such sentences. Change <code>pieces</code>{' '}
        so that a sentence that is too long is cut into parts of nearly equal length: as
        few parts as fit the limit, and no part more than one word longer than another.
        The parts stand as pieces of their own, and all other sentences are packed as
        before. The file below has a text with a sentence of 45 words,{' '}
        <code>pieces</code> as shipped, and four checks at the bottom; as shipped it
        prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> a sentence of 45 words and a limit of 20: pieces of 15, 15, 15 words
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The loop counts down the parts that are still to come, and each part takes its
          share of what is left, rounded up: 45 words for 3 parts give 15, then 30 for 2,
          then 15 for 1. There are three mistakes to look for. A cut every 20 words gives
          20, 20, and 5, and a piece of 5 words is a poor vector. One size for all parts,
          from two divisions that are rounded up, is right for 45 words and leaves a part
          of one word for 43 words and a limit of 7. And what was packed before the long
          sentence must be put away first, or its words come out after the long
          sentence. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/embed_limit/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own chunks and questions and a stand-in embedder that reads 20 words. Runs alone.' },
    { path: 'python/src/embed_limit/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until a sentence that is too long is cut into parts of nearly equal length.' },
    { path: 'python/src/embed_limit/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the chunks of the lesson, and checks the practice variation with five wrong versions of it and two right ones. The same functions on seeded input, and the measurement on 300 seeded chunks, are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/chunks.json', role: 'fixture', language: 'json', source: chunksFixture,
      description: 'The chunks, the questions, the limit, and the stop words as the files define them; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: how many
        questions each way answers; that as shipped the question about a closed card
        finds the chunk cards; that 55 words were dropped; that with the rule every piece
        fits and no word is left out; and that a chunk that fits stays whole. Run your
        copy and compare its output with the expected output above; they must match line
        for line.
      </p>
      <p>
        <strong>The failure case</strong> is silent. Nothing is refused and nothing is
        logged. Every chunk has a vector, and the vector has the right length. It is only
        that the vector of a long chunk knows the beginning of the chunk and nothing
        after it. A question about the rest then finds whatever chunk shares its general
        words.
      </p>
      <p>
        <strong>What shipped, on the same chunks.</strong> As shipped: 7 vectors, 55 of 165
        words in no vector, and the right chunk for 2 of 5 questions. With the rule: 13
        vectors, every word in a vector, and the right chunk for 5 of 5.
      </p>
      <p>
        <strong>How it was checked.</strong> The embedder, the match, the pieces, and the
        search are compared with ones made another way, on seeded input. The measurement
        uses 300 seeded
        chunks and 1,500 seeded questions. Chunks, questions, and embedder are made up,
        and the seven chunks on this page were written so that three questions ask about
        what the embedder never read. On the seeded chunks 219 of 300 were longer than
        the limit, and half of all words, 5,339 of 10,781, were past it. As shipped, 936
        of 1,500 questions found their chunk; of the 410 that asked about a sentence the
        embedder never read, 113 did. With the rule 1,076 found their chunk, and 287 of
        those 410. The rule has a price: 820 vectors where there were 300, and it loses
        questions as well as gaining them. In all, 261 questions gained their chunk and
        121 lost it to a piece of another one; of the 807 about a sentence that was
        read, 71 lost it and 25 gained it. Two other ways were measured too. A cut every 20 words, the first
        that comes to mind, found 623, fewer than no cut at all: it left 69 last pieces of
        fewer than 5 words, and in this stand-in such a piece matches almost any
        question. And one vector for each chunk, from an embedder that reads everything,
        found 1,231, more than the pieces did, though on the seven chunks of this page
        it finds 4 of 5: a vector for all 42 words of refunds matches the question about
        the closed card less well than the short chunk cards does. So the rule is for an
        embedder whose limit is given. Where a model with a longer limit can be had,
        measure that first.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the limit, the stop words, the chunks, the
        questions, <code>words_of</code>, <code>embed</code>, <code>match</code>,{' '}
        <code>as_shipped</code>, <code>pieces</code>, <code>by_the_rule</code>,{' '}
        <code>search</code>, <code>never_read</code>, and a demonstration. Here is its
        Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A slice that stops at the limit.</strong> <code>words[:LIMIT]</code>{' '}
          gives the first 20 words, or all of them when there are fewer. It raises no
          error either way, and that is exactly what the embedder does.
        </li>
        <li>
          <strong>A set built in a loop.</strong> <code>vector.add(word)</code> for every
          word that is <code>not in STOP</code>.
        </li>
        <li>
          <strong>The words two sets share.</strong> <code>asked &amp; vector</code> is
          the set of words that are in both, and <code>len</code> counts them.
        </li>
        <li>
          <strong>replace twice, then split.</strong> Periods and commas become spaces,
          and <code>split()</code> cuts at any run of spaces.
        </li>
        <li>
          <strong>split with a separator.</strong> <code>text.split(". ")</code> cuts a
          text into its sentences.
        </li>
        <li>
          <strong>A list that is put away and started again.</strong>{' '}
          <code>parts.append(piece)</code>, then <code>piece = []</code>, when the next
          sentence would not fit.
        </li>
        <li>
          <strong>raise ValueError.</strong> A sentence that fits no piece stops the job
          with a message that names both numbers.
        </li>
        <li>
          <strong>A pair as the best so far.</strong> <code>best = (score, name)</code>{' '}
          is replaced when a vector matches better.
        </li>
        <li>
          <strong>max with zero.</strong> <code>max(0, count - LIMIT)</code>, so that a
          short chunk adds nothing to the words that were dropped.
        </li>
        <li>
          <strong>assert with a message.</strong> Six facts about the result are checked
          before <code>OK</code> is printed, two of them inside a loop.
        </li>
      </ol>
      <p><strong>Trace the question</strong> about a closed card: where does the money go if my card was closed.</p>
      <table>
        <thead><tr><th>vector</th><th>words it shares with the question</th><th>match</th></tr></thead>
        <tbody>
          <tr><td>refunds, as shipped: the first 20 words</td><td>card</td><td>0.17</td></tr>
          <tr><td>cards</td><td>card, closed</td><td>0.45, found as shipped</td></tr>
          <tr><td>refunds, second piece</td><td>card, closed, money</td><td>0.57, found with the rule</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> Whole sentences and not a count of words,
        because a cut by count ends with whatever is left, and a piece of a few words is
        a poor vector. A piece keeps the name of its chunk, so that an answer can still
        cite the chunk. A sentence that fits no piece is refused, because a loud error is
        the thing the embedder did not give. The stand-in knows words only, so that what
        is in a vector can be read. And what shipped stays in the file, because it is
        what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Know the limit of whatever reads
        your text, and measure before you hand the text over. The limits: the rule costs
        vectors, 13 for 7 chunks here. A piece no longer has the rest of its chunk around
        it, and in the measurement 121 questions that were answered before lost their
        chunk.
        The limit of a real embedder is counted in tokens and not in words, so measure
        with its tokenizer, and leave room for anything that is put in front of a chunk.
        And libraries differ in what they do with a long input. Sentence Transformers
        cuts it to <code>max_seq_length</code> tokens without an error. The Voyage API
        cuts it by default, and raises an error only when <code>truncation</code> is set
        to false.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <EmbedLimitViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. The chunk refunds stands as three lines, one for each
          sentence. The embedder reads 20 words, which turn bright one after another, and
          the 22 words after them turn red: they are in no vector. Then a question comes,
          and a bar marks each of its words. Only one marked word is bright, and a short
          chunk that shares two words with the question is found. Then the rule splits
          the chunk into three pieces, and every word is bright. The same question now
          matches the second piece best. A table gives the chunk that each way finds for
          all five questions, and two rows of bars show the practice variation. In
          motion, a bar grows under each word as the embedder reads it, the bars under
          the words of the question grow, in green again for the piece that matches, the
          bar of each piece grows down, and every text rises in. Step through with the
          buttons. The figure rests for two minutes before it plays again, and the motion
          setting in the site header can slow or stop it. Every result comes from the
          same functions in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'One vector for each chunk, however long it is (what shipped)',
      preferWhen: 'Every chunk was measured and fits, or what stands past the limit is text that nobody asks about.',
      cost: 'On the seeded chunks half of all words were in no vector, and 297 of 410 questions about them found another chunk.',
    },
    {
      name: 'Pieces of whole sentences that fit, each with a vector of its own (this lesson)',
      preferWhen: 'The limit of the embedder is given, and some chunks are longer than it.',
      cost: '820 vectors for 300 chunks, and questions lost as well as gained: 261 gained their chunk, and 121 lost it to a piece of another one.',
    },
    {
      name: 'An embedder that reads the whole chunk',
      preferWhen: 'A model with a longer limit can be had at a price you accept: in the measurement it found 1,231 where the pieces found 1,076.',
      cost: 'A price for every token it reads, and one vector for everything a long chunk says: on the seven chunks of this page it still sends the question about the closed card to the chunk cards. And the limit is still there, only further out, so the measuring stays.',
    },
  ],
};

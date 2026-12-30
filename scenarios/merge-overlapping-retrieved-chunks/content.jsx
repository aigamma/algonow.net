import CodeBlock from '../../src/components/CodeBlock.jsx';
import ChunkMergeViz from './visuals/ChunkMergeViz.jsx';
import solutionSource from './python/src/chunk_merge/solution.py?raw';
import starterSource from './python/src/chunk_merge/starter.py?raw';
import answerSource from './python/src/chunk_merge/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every number on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit cuts its documents into windows of 8 words that overlap by 4, so a short phrase can survive a boundary. A query often retrieves neighbouring windows of the same document. What shipped pasted every
        retrieved window into the prompt in full. The words that two windows share were sent twice, and with a
        limited budget a later hit had to be dropped to make room for the repetition.
      </p>
      <p>
        <strong>The action to practice:</strong> merge retrieved chunks that overlap before building the prompt.
        Here is the rule.
      </p>
      <ul>
        <li>Treat every hit as a span of word positions in its document, and sort the spans by document and start.</li>
        <li>Walk the sorted spans. A span in the same document that starts at or before the end of the one being built joins it; any other span starts a new one.</li>
        <li>Cut the text of each merged span from the document once, and give it the best score of the hits it holds.</li>
      </ul>
      <p>
        <strong>Input.</strong> Two short documents and five hits for one query, inline. A hit names its document,
        its first word, the word after its last, and its score.
      </p>
      <table>
        <thead><tr><th>document</th><th>words</th><th>score</th><th>text of the window</th></tr></thead>
        <tbody>
          <tr><td>faq</td><td>0 to 8</td><td>0.84</td><td>To reset your password open the account page</td></tr>
          <tr><td>faq</td><td>4 to 12</td><td>0.79</td><td>open the account page and choose security. Enter</td></tr>
          <tr><td>faq</td><td>28 to 36</td><td>0.72</td><td>characters. If no code arrives wait one minute</td></tr>
          <tr><td>faq</td><td>8 to 16</td><td>0.66</td><td>and choose security. Enter the code we send</td></tr>
          <tr><td>guide</td><td>0 to 8</td><td>0.58</td><td>Two factor codes are sent by text message</td></tr>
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
        Change one behavior. Sometimes two retrieved spans of a document do not touch, but only a word or two lies
        between them. Pasted separately they read as two fragments with a hole. Write{' '}
        <code>merge_spans_bridging</code>: it also merges two spans of one document when at most{' '}
        <code>max_gap</code> words lie between them, so the words in the gap become part of the passage. The file
        below is the worked solution with a version of that function that bridges nothing and a check at the
        bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> One comparison changes. The worked function merges when the next span starts at or
        before the end of the span being built. Let it merge when the next span starts at or before that end plus{' '}
        <code>max_gap</code>. With a <code>max_gap</code> of 0 the function must behave exactly like the worked
        one.
      </p>
      <p>
        <strong>Expected result.</strong> With one more hit, faq 18 to 26, and a <code>max_gap</code> of 2, the
        three faq spans become one passage from 0 to 36, where the worked function leaves three.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          Only the comparison differs from the worked function. The spans from 0 to 16, 18 to 26, and 28 to 36 lie
          two words apart, so each one extends the span before it, and the result is one passage of 36 words where
          there were three of 32 in all. The price is the 4 words that lay in the two gaps. That is usually a good
          trade for two words, because the passage now reads as the document does; it stops being one as{' '}
          <code>max_gap</code> grows, since a wide enough gap pulls in text nobody retrieved. Everything outside
          the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/chunk_merge/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: two documents and five hits, merge_spans (hits that overlap or touch become one span with their best score), passage (the text of a span), count_words (words in all and distinct word positions), and a demonstration that prints the hits, what shipped, the merged passages, the word counts, what fits the budget, the rejected call, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/chunk_merge/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s data and functions with a merge_spans_bridging that bridges nothing and a check for it. Prints NOT OK until spans that lie at most max_gap words apart are merged as well.' },
    { path: 'python/src/chunk_merge/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the merged spans of the lesson against an independent merge that marks every word position, the text of the passages, the word counts, the rejected input, and the practice variation, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/hits.json', role: 'fixture', language: 'json',
      description: 'The two documents, the five hits, and the budget exactly as the lesson files define them, and the extra hit and gap of the practice variation; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of documents and hits that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of hits; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: what shipped sends 40 words of
        which 32 are different, and the merged passages hold 32; the first merged span is faq 0 to 16 with a score
        of 0.84; and what shipped cannot fit all its hits in the budget while the merged passages can. Run your
        copy and compare its output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case.</strong> A span whose start is not before its end holds no words and raises a{' '}
        <code>ValueError</code> that names both numbers. No hits at all is not an error: the result is an empty
        list.
      </p>
      <p>
        <strong>What shipped, on the same hits.</strong> It sends 40 words, and words 4 to 11 of the faq,{' '}
        <code>open the account page and choose security. Enter</code>, are among them twice. With room for 32 words it fits
        four of its five windows and drops the fifth, the only hit from the second document. The merged passages
        hold the same 32 distinct word positions, every retrieved window can still be read in them, and they fit.
      </p>
      <p>
        <strong>How it was checked.</strong> On three hundred seeded random sets of hits, the merged spans equal
        those of an independent merge that marks every word a hit covers and reads off the runs. They cover
        exactly the words the hits cover, never overlap or touch, and send no word twice, where pasting the hits
        sends 12,073 words for 10,116 different ones. Merging again, or in another order, changes nothing. And the
        repetition grows with the overlap: windows of 8 words over the first 24 words of the faq send 24, 40, and
        72 words when they start every 8, 4, and 2 words.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: two documents, five hits and a budget, the merge, two helpers for text and
        printing, a word counter, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>Tuples sort by their items.</strong> <code>sorted(hits)</code> compares the first item of each
          tuple, the document, and when those are equal the second, the start. No key is needed, and the hits
          keep their own order because <code>sorted</code> returns a new list.
        </li>
        <li>
          <strong>The last item of a list.</strong> <code>merged[-1]</code> is the span being built. A negative
          index counts from the end.
        </li>
        <li>
          <strong>A condition with three parts.</strong> <code>merged and ... and ...</code> is checked from left
          to right and stops at the first part that is false, so <code>merged[-1]</code> is never read from an
          empty list.
        </li>
        <li>
          <strong>Replacing a tuple.</strong> A tuple cannot be changed, so the span being built is replaced by a
          new tuple with the same start, the larger end, and the larger score. <code>max</code> picks both.
        </li>
        <li>
          <strong>Overlap or touch.</strong> <code>start &lt;= merged[-1][2]</code> is true when the next span
          begins inside the current one or exactly at its end. One word of space between them is enough to keep
          them apart.
        </li>
        <li>
          <strong>Words, sliced, joined.</strong> <code>docs[doc].split()</code> turns a text into a list of
          words, <code>[start:end]</code> takes the span, and <code>&quot; &quot;.join(...)</code> makes text of it
          again.
        </li>
        <li>
          <strong>A set of positions.</strong> <code>positions.add((doc, index))</code> puts a pair into a set,
          which keeps one copy however often it is added. The size of the set is the number of distinct word positions.
        </li>
        <li>
          <strong>Two values out.</strong> <code>count_words</code> returns both counts, and the caller unpacks
          them with <code>sent, different = ...</code>.
        </li>
      </ol>
      <p><strong>Trace the merge.</strong> The hits in sorted order, and the span being built after each one:</p>
      <table>
        <thead><tr><th>hit</th><th>starts at or before the end of the span being built?</th><th>spans so far</th></tr></thead>
        <tbody>
          <tr><td>faq 0 to 8, 0.84</td><td>there is no span yet</td><td>faq 0 to 8, 0.84</td></tr>
          <tr><td>faq 4 to 12, 0.79</td><td>yes: 4 is before 8</td><td>faq 0 to 12, 0.84</td></tr>
          <tr><td>faq 8 to 16, 0.66</td><td>yes: 8 is before 12</td><td>faq 0 to 16, 0.84</td></tr>
          <tr><td>faq 28 to 36, 0.72</td><td>no: 28 is after 16</td><td>faq 0 to 16; faq 28 to 36, 0.72</td></tr>
          <tr><td>guide 0 to 8, 0.58</td><td>no: another document</td><td>faq 0 to 16; faq 28 to 36; guide 0 to 8, 0.58</td></tr>
        </tbody>
      </table>
      <p>
        Sorted by score, the three spans are faq 0 to 16 with 0.84, faq 28 to 36 with 0.72, and guide 0 to 8 with
        0.58: 16, 8, and 8 words.
      </p>
      <p>
        <strong>Why these decisions.</strong> The spans are sorted first because then one pass is enough: a span
        can only extend the one just before it. Spans that touch are merged because together they read as one
        continuous passage. The merged span takes the best score of its hits, so it keeps the place in the prompt
        that its strongest window earned. And the text is cut from the document, not glued together from the
        windows, which is what makes repetition impossible.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Sort intervals by start and extend the last one while they
        overlap: the same pass merges busy time slots, byte ranges to download, or highlighted regions of a text.
        Its limits here: positions are whole words split on spaces, where a real prompt budget counts tokens; a
        merged span can be long, and one long passage may deserve less room than its best window suggests; a span
        past the end of a document is silently cut short; and the practice variation shows the next step, joining
        spans that almost touch.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ChunkMergeViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own five hits at a reading pace: a little under half a minute
          in all. Each document is a strip of small cells, one per word, with the word positions marked every
          four. The retrieved windows are drawn across their words above the strips, with their scores, best
          first; three of them sit over the first sixteen words of the faq, staggered because they overlap. When
          what shipped pastes them, each of the eight words that lie under two bars falls out of the window that
          sends it again into its cell, in red: those words are sent twice. Beside the second document, the
          prompt that shipped is laid out window by window, 40 words with the repeats in red. Then the merge: the
          windows of each span fall into the row below the strips in the order of their starts, and one green
          bar reaches out over each in turn, the first one sixteen words long with the score 0.84; the red cells
          shrink away, and the merged prompt is laid out, 32 words. The budget then slides out to 32 words and
          strikes out the window of what shipped that does not fit, and the practice adds one hit and bridges the
          gaps into one passage from 0 to 36. Lines of text under the strips give the word counts of both
          prompts, what fits the budget, and the practice variation. Step through with the buttons. The figure
          rests for two minutes before it plays again, and the motion setting in the site header can slow or stop
          it. Every number comes from the same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Paste every retrieved window (what shipped)',
      preferWhen: 'The windows do not overlap, or each hit has to stay a separate, citable unit with its own score. Nothing has to be computed.',
      cost: 'Overlapping neighbours repeat their shared words. Here 8 of 40 words were sent twice, and with room for 32 a hit from another document was dropped to make space for them.',
    },
    {
      name: 'Merge spans that overlap or touch (this lesson)',
      preferWhen: 'Windows overlap and the prompt has a budget. Every retrieved word is sent once, and neighbours read as one continuous passage.',
      cost: 'It needs the position of every chunk in its document, and a merged passage is longer than any window, so the budget is spent in bigger pieces.',
    },
    {
      name: 'Keep only the best window of each neighbourhood',
      preferWhen: 'The budget is very tight and one window per place in a document is enough. It is simpler still, and never grows a passage.',
      cost: 'The words that only the dropped neighbours held are lost. Here it would keep words 0 to 8 and lose 8 to 16, although both were retrieved.',
    },
  ],
};

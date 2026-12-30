import CodeBlock from '../../src/components/CodeBlock.jsx';
import StreamStopViz from './visuals/StreamStopViz.jsx';
import solutionSource from './python/src/stream_stop/solution.py?raw';
import starterSource from './python/src/stream_stop/starter.py?raw';
import answerSource from './python/src/stream_stop/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit streams the assistant&apos;s reply to the customer while the model is still generating it. A stop
        sequence marks where the reply has to end: here, a line break followed by <code>User:</code>, the start of
        a next turn that the model makes up when it runs on. What shipped looked for the stop sequence inside each
        chunk on its own. In production the sequence arrived split across two chunks, nothing matched, and the
        customer was shown a conversation the model had invented.
      </p>
      <p>
        <strong>The action to practice:</strong> stop a streamed reply at a stop sequence, however the stream is
        cut. Here is the rule.
      </p>
      <ul>
        <li>Add each chunk to a buffer, and look for the stop sequence in the buffer, not in the chunk.</li>
        <li>If it is not there, send on everything except the end of the buffer that could be the start of the stop sequence, and keep that end for the next chunk.</li>
        <li>If it is there, send what comes before it and end the stream. When the reply ends on its own, send whatever is still held.</li>
      </ul>
      <p>
        <strong>Input.</strong> One reply in the six chunks the gateway delivered, inline, and the stop sequence.
        In the listings, <code>\n</code> is a line break.
      </p>
      <table>
        <thead><tr><th>chunk</th><th>text</th></tr></thead>
        <tbody>
          <tr><td>1</td><td><code>&apos;Restart&apos;</code></td></tr>
          <tr><td>2</td><td><code>&apos; the router&apos;</code></td></tr>
          <tr><td>3</td><td><code>&apos;.\nUs&apos;</code></td></tr>
          <tr><td>4</td><td><code>&apos;er: thanks&apos;</code></td></tr>
          <tr><td>5</td><td><code>&apos;\nAssistant: You&apos;</code></td></tr>
          <tr><td>6</td><td><code>&apos; are welcome.&apos;</code></td></tr>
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
        Change one behavior. A model can run on in more than one way: it can invent the customer&apos;s next turn,
        or start a second turn of its own. Write <code>stream_until_any_stop</code>: it takes a list of stop
        sequences and ends the reply at whichever comes first, never showing a part of any of them. The file below
        is the worked solution with a version of that function that only watches for the first stop sequence in
        the list and a check at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Two things change. Where the worked function looks for one stop sequence, loop over
        the list and keep the earliest position found. Where it asks <code>held_back</code> how much to keep, loop
        over the list and keep the largest answer. Everything else is the worked function.
      </p>
      <p>
        <strong>Expected result.</strong> With the stop sequences <code>&apos;\nUser:&apos;</code> and{' '}
        <code>&apos;\nAssistant:&apos;</code>, a second reply ends at <code>&apos;Step one.&apos;</code> although
        its stop sequence arrives split across two chunks.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          <code>earliest</code> starts at -1, the value <code>find</code> uses for not found, and the first match
          replaces it. After that, only an earlier match replaces it. The earliest stop sequence in the text wins, wherever it stands in the
          list. <code>max</code> keeps the largest number of characters any stop sequence needs held. Both loops
          matter: a version that finds every stop sequence but holds back for only one of them sends on the first
          half of the other, and then never sees it whole. The check in the practice file catches exactly that.
          Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/stream_stop/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: six chunks and a stop sequence, held_back (how much of the end could start the stop sequence), stream_until_stop (a generator that sends on what is safe), stream_chunk_by_chunk (what shipped), and a demonstration that prints what each way sends, two edge cases, the rejected call, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/stream_stop/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s data and functions with a stream_until_any_stop that only watches for the first stop sequence and a check for it. Prints NOT OK until the function stops at whichever of several stop sequences comes first.' },
    { path: 'python/src/stream_stop/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks both ways of streaming on the lesson chunks against a plain cut of the whole text, the held text, the chunks that are never read, the rejected input, and the practice variation, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/stream.json', role: 'fixture', language: 'json',
      description: 'The six chunks and the stop sequence exactly as the lesson files define them, and the second reply of the practice variation; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further replies that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further reply; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the pieces sent on add up to{' '}
        <code>&apos;Restart the router.&apos;</code>; what shipped sent the stop sequence itself; and a reply that
        only looks like it is starting a stop sequence loses nothing. Run your copy and compare its output with the
        expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case.</strong> An empty stop sequence raises a <code>ValueError</code>, because every
        position would match it. One thing to know: a generator runs nothing until it is asked for its first
        piece, so the error appears when the stream is read, not when the function is called. The demonstration
        reads it with <code>list</code> and prints the rejected line.
      </p>
      <p>
        <strong>What shipped, on the same chunks.</strong> It sent all six chunks on: 60 characters where 19 were
        meant, the extra 41 being a customer turn and an assistant turn that the model made up. It also read all
        six chunks, where the worked stream stops reading at the fourth. One cut is enough to break it: of the 59
        places where this reply can be cut in two, exactly the 5 that fall inside the stop sequence make it fail.
        Cut at one position in five at random, it fails for 207 of 300 seeded replies, and when the gateway sends
        one character at a time it can never match.
      </p>
      <p>
        <strong>How it was checked.</strong> On three hundred seeded random streams over a three-letter alphabet,
        where text that looks like the start of a stop sequence is common, the pieces sent on always add up to
        the whole text cut at the stop sequence. On three hundred more, what has been sent is at every moment the
        start of the final reply, so nothing ever has to be taken back, and never more than the length of the stop
        sequence minus one character is waiting. And no chunk is read after the one that completes the stop
        sequence.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: six chunks and a stop sequence, a function that measures how much to hold, the
        stream itself, what shipped, a helper that prints pieces, and a demonstration. Here is its Python,
        construct by construct.
      </p>
      <ol>
        <li>
          <strong>A string with a line break.</strong> Inside quotes, <code>\n</code> is one character, the line
          break. So <code>&quot;\nUser:&quot;</code> is six characters long.
        </li>
        <li>
          <strong>A prefix as a slice.</strong> <code>stop[:size]</code> is the first <code>size</code> characters
          of the stop sequence, and <code>text.endswith(...)</code> asks whether the text ends with them.
        </li>
        <li>
          <strong>A range that counts down.</strong> <code>range(longest, 0, -1)</code> gives longest, then one
          less, down to 1. The longest possible start is tried first, so the function returns as soon as it
          matches.
        </li>
        <li>
          <strong>A generator.</strong> A function with <code>yield</code> in it does not return a list. It hands
          out one piece each time the caller asks for the next, and waits in between with its variables intact.
          That is why <code>buffer</code> survives from one chunk to the next.
        </li>
        <li>
          <strong>Finding a string in a string.</strong> <code>buffer.find(stop)</code> returns the position where
          the stop sequence begins, or -1 when it is not there. The slice <code>buffer[:position]</code> is
          everything before it.
        </li>
        <li>
          <strong>Ending a generator early.</strong> A bare <code>return</code> ends the stream on the spot. The{' '}
          <code>for</code> loop never asks for another chunk, so the rest of the reply is not even read.
        </li>
        <li>
          <strong>Splitting the buffer.</strong> <code>buffer[:len(buffer) - keep]</code> is sent on and{' '}
          <code>buffer[len(buffer) - keep:]</code> stays. The shorter spelling <code>buffer[-keep:]</code> would be
          wrong when <code>keep</code> is 0, because <code>-0</code> is 0 and the slice would be the whole buffer.
        </li>
        <li>
          <strong>After the loop.</strong> When the chunks run out, whatever is still held was not the start of a
          stop sequence after all, so it is sent.
        </li>
        <li>
          <strong>The demonstration.</strong> <code>repr(piece)</code> shows a string the way it would be typed,
          with its quotes and with <code>\n</code> visible; inside an f-string, <code>!r</code> does the same.{' '}
          <code>list(...)</code> reads a generator to its end, and <code>&quot;&quot;.join(...)</code> glues the
          pieces together.
        </li>
      </ol>
      <p><strong>Trace the stream.</strong> One row per chunk that is read; the last two chunks never are:</p>
      <table>
        <thead><tr><th>chunk</th><th>buffer after adding it</th><th>stop sequence found</th><th>sent on</th><th>held for the next chunk</th></tr></thead>
        <tbody>
          <tr><td><code>&apos;Restart&apos;</code></td><td><code>&apos;Restart&apos;</code></td><td>no</td><td><code>&apos;Restart&apos;</code></td><td>nothing</td></tr>
          <tr><td><code>&apos; the router&apos;</code></td><td><code>&apos; the router&apos;</code></td><td>no</td><td><code>&apos; the router&apos;</code></td><td>nothing</td></tr>
          <tr><td><code>&apos;.\nUs&apos;</code></td><td><code>&apos;.\nUs&apos;</code></td><td>no</td><td><code>&apos;.&apos;</code></td><td><code>&apos;\nUs&apos;</code></td></tr>
          <tr><td><code>&apos;er: thanks&apos;</code></td><td><code>&apos;\nUser: thanks&apos;</code></td><td>yes, at position 0</td><td>nothing</td><td>the stream ends</td></tr>
        </tbody>
      </table>
      <p>
        Three pieces were sent: <code>&apos;Restart&apos;</code>, <code>&apos; the router&apos;</code>, and{' '}
        <code>&apos;.&apos;</code>. Together they read <code>&apos;Restart the router.&apos;</code>
      </p>
      <p>
        <strong>Why these decisions.</strong> The search runs on the buffer because the stop sequence does not
        respect chunk boundaries. Only the end that could still become the stop sequence is held, so the customer
        sees every other character at once. The longest possible start is tried first, because a shorter one
        would send on the beginning of a stop sequence. And the stream ends with <code>return</code> so that the
        caller can stop paying for a reply nobody will see.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When a marker can straddle two pieces of input, keep the tail
        that could still be part of it and decide when the next piece arrives. The same pattern finds a delimiter
        in a file read in blocks, or a line break in a network stream. Its limits here: a possible start may have to
        wait through several chunks, and a complete stop sequence is never sent; the comparison is exact, so a stop sequence in another letter case passes;
        this cuts the text but does not tell the model to stop generating, which the caller still has to do when
        the stream ends; and the practice variation adds what a real service needs, several stop sequences.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <StreamStopViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own six chunks at a reading pace: a little under half a minute
          in all. The chunks slide into a row at the top, one at a time, with the characters of the stop sequence
          in red: three at the end of chunk 3 and three at the start of chunk 4. A white frame moves from chunk to
          chunk as each is handled. First what shipped: each chunk is checked on its own and travels down to the
          end of the line underneath, which grows to the whole reply, red from the stop sequence onward. Then the
          worked stream: chunks 1 and 2 travel down at once; chunk 3 sends its full stop down to the line, and its
          last three characters travel into an amber box that grows to hold them; chunk 4 travels into the box and
          completes the stop sequence, the box turns red, nothing in it is sent, and the last two chunks fade
          because they are never read. The last steps compare the two results and state the practice variation,
          each line dropping into place. Step through with the buttons. The figure rests for two
          minutes before it plays again, and the motion setting in the site header can slow or stop it. Every
          piece comes from the same generators run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Check each chunk on its own (what shipped)',
      preferWhen: 'Every chunk is known to hold whole units, such as complete lines, and the stop sequence is one of those units. Nothing is ever delayed.',
      cost: 'A stop sequence cut in two is never seen. Here it sent 60 characters where 19 were meant, and a single cut inside the stop sequence is enough.',
    },
    {
      name: 'Hold back what could be the start (this lesson)',
      preferWhen: 'The reply is shown as it arrives and the chunks can be cut anywhere, as with a stream of tokens. Nothing sent ever has to be taken back.',
      cost: 'A possible start may wait through several chunks. The buffer holds back at most the length of the stop sequence minus one character.',
    },
    {
      name: 'Collect the whole reply, then cut it',
      preferWhen: 'Nobody is watching the reply arrive, as in a batch job. One search over the finished text is all it takes.',
      cost: 'The customer sees nothing until the model has finished, and the model keeps generating, and billing, past the stop sequence.',
    },
  ],
};

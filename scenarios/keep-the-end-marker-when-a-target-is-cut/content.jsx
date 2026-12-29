import CodeBlock from '../../src/components/CodeBlock.jsx';
import EndMarkerViz from './visuals/EndMarkerViz.jsx';
import solutionSource from './python/src/end_marker/solution.py?raw';
import starterSource from './python/src/end_marker/starter.py?raw';
import answerSource from './python/src/end_marker/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import repliesFixture from './python/fixtures/replies.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit distills a large model into a small one that writes short replies to tickets. The
        replies of the teacher are the training targets, and a target has room for 12 tokens. The
        script that made the targets added the end marker to each reply and then cut the target
        to 12 tokens. So every reply of more than 11 words lost its marker, and the student
        learned that a long reply never ends: in use it wrote on until the server cut it off.
      </p>
      <p>
        <strong>The action to practice:</strong> keep the end marker when a target is cut. The
        rule fits in three sentences:
      </p>
      <ul>
        <li>Every target ends with the end marker, because the marker is how the student learns to stop.</li>
        <li>Cut a long reply to one token less than the room, and put the marker after it: cut first, then end.</li>
        <li>A reply that is cut stops in the middle of a sentence, and the student learns that as well: to cut at the end of a sentence is the practice variation.</li>
      </ul>
      <p>
        <strong>Input.</strong> Eight replies of the teacher, a room of 12 tokens, and the end
        marker. A token is a word here. All of it is inline. Three of the replies:
      </p>
      <table>
        <thead><tr><th>reply</th><th>its text</th><th>words</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>Your refund was sent today.</td><td>5</td></tr>
          <tr><td>3</td><td>We have reset your password. Check your email for the link.</td><td>11, which fills the room with the marker</td></tr>
          <tr><td>4</td><td>The outage is fixed. All services have been running normally since nine this morning.</td><td>14</td></tr>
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
        Change one behavior. The worked example cuts a long reply after eleven words, wherever
        that is: in the middle of a sentence. The student then learns that a reply may stop
        there. Change <code>target</code> so that a reply that has to be cut is cut at the end
        of a sentence: of the words that fit, keep the ones up to the last word that ends a
        sentence. When no sentence ends in the room, keep the plain cut. A reply that fits is not
        cut at all. The file below has the replies, the target of the worked example under the
        name <code>plain_cut</code>, <code>target</code> as shipped, and four checks at the
        bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>word[-1]</code> is the last character of a word, and{' '}
        <code>in</code> asks whether it is one of the characters of{' '}
        <code>SENTENCE_ENDS</code>. Walk back from the last word that fits.
      </p>
      <p>
        <strong>Expected result.</strong> The three long replies end after fixed., report., and
        May., and all eight targets end at the end of a sentence.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The plain cut is made first, and the walk goes back from its last word to the nearest
          word that ends a sentence. There are three mistakes to look for. Walking forward stops
          at the first end of a sentence, and throws away a second sentence that would have fit.
          Cutting to nothing when no sentence ends in the room leaves a target that is the
          marker alone. And walking back in a reply that fits cuts off its last words for no
          reason. The price of the sentence cut is words: 57 words of the teacher are kept here,
          where the plain cut keeps 74. In the measurement below, a small student of the plain
          cut stops in the middle of a sentence in 581 of 2,000 replies, and a student of the
          sentence cut never does. Everything outside the marked region is the practice file
          unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/end_marker/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: eight replies, target_shipped (what shipped: the marker is added, and then the target is cut), target (cut first, then end, with an error for a limit that has no room for the marker), ends, is_cut, told for the output, and a demonstration. Runs alone.' },
    { path: 'python/src/end_marker/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the replies, the target of the worked example as plain_cut, target as shipped, and four checks. Prints NOT OK until a reply that has to be cut is cut at the end of a sentence.' },
    { path: 'python/src/end_marker/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks what shipped, every target against one made another way, token by token, for limits of 1 to 30, the error for a limit below 1, what the cut cannot do, and the practice variation, against targets made sentence by sentence, with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/replies.json', role: 'fixture', language: 'json', source: repliesFixture,
      description: 'The eight replies, the limit, and the end marker exactly as solution.py defines them; the animation runs on this copy and a test pins it to the file.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: as shipped 5
        targets end with the marker, and by the rule all 8; the target of the fourth reply ends
        with the word since and the marker; a reply of eleven words gives the same target either
        way; and no target is longer than the limit. Run your copy and compare its output with
        the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a reply that is longer than the room. The fourth
        reply has 14 words. With its marker it is 15 tokens, the cut keeps 12, and the twelfth is
        the word nine: the marker is gone.
      </p>
      <p>
        <strong>What shipped, on the same replies.</strong> 5 of 8 targets end with the marker,
        and the three long replies lose it. Cut first, then end: 8 of 8, and none is longer than
        12 tokens.
      </p>
      <p>
        <strong>How it was checked.</strong> Every target is compared with one made another way,
        token by token. Then 5,000 seeded replies of one to four sentences, and room for 24
        tokens: 1,648 replies are longer than the room, and as shipped exactly those lose their
        marker. For each way to make the targets, a small student was made that only counts
        which token follows which, and it wrote 2,000 replies with a cap of 60 tokens. The
        student of what shipped was still writing at the cap in 157 replies, and its replies
        were 23.8 tokens long on average. The student of the rule hit the cap in 57, with a mean
        of 17.3 tokens, but it stopped in the middle of a sentence in 581 replies, because 1,497
        of its targets did. The student of the practice variation hit the cap in 22 and stopped
        at the end of a sentence every time, for 75,293 words of the teacher where the plain cut
        keeps 82,572.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the marker, the limit, the replies, what shipped,{' '}
        <code>target</code>, three small functions, and a demonstration. Here is its Python,
        construct by construct.
      </p>
      <ol>
        <li>
          <strong>split.</strong> <code>reply.split()</code> gives the words of a text, however
          many spaces stand between them.
        </li>
        <li>
          <strong>A slice for the first few.</strong> <code>tokens[:limit]</code> gives at most{' '}
          <code>limit</code> items, and never fails when there are fewer.
        </li>
        <li>
          <strong>append, and the order of two lines.</strong>{' '}
          <code>tokens.append(END)</code> adds one item to the list itself. As shipped the
          append comes first and the slice second. By the rule it is the other way round. The
          two lines are the same, and their order is the whole mistake.
        </li>
        <li>
          <strong>One less.</strong> <code>[:limit - 1]</code> leaves one place for the marker.
        </li>
        <li>
          <strong>A slice to minus one.</strong> With a limit of 0 the slice would be{' '}
          <code>[:-1]</code>, which is everything but the last item, and not nothing. That is
          why a limit below 1 is refused.
        </li>
        <li>
          <strong>raise.</strong> <code>raise ValueError(...)</code> stops the function with a
          message, for a limit that cannot work.
        </li>
        <li>
          <strong>The last item.</strong> <code>tokens[-1]</code> is the last item of a list,
          and <code>tokens[-2:]</code> the last two.
        </li>
        <li>
          <strong>and stops early.</strong> In{' '}
          <code>{'len(tokens) > 0 and tokens[-1] == END'}</code> the second part is not looked
          at for an empty list, so nothing fails.
        </li>
        <li>
          <strong>enumerate from one.</strong> <code>enumerate(REPLIES, start=1)</code> numbers
          the replies 1, 2, 3 for the table.
        </li>
        <li>
          <strong>assert with a message.</strong> Four facts about the result are checked before{' '}
          <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace one reply</strong> both ways: the fourth, with 14 words.</p>
      <table>
        <thead><tr><th>step</th><th>as shipped</th><th>cut first, then end</th></tr></thead>
        <tbody>
          <tr><td>first</td><td>the marker is added: 15 tokens</td><td>the words are cut to 11</td></tr>
          <tr><td>then</td><td>the target is cut to 12</td><td>the marker is added: 12 tokens</td></tr>
          <tr><td>the last word</td><td>nine</td><td>since</td></tr>
          <tr><td>the last token</td><td>nine</td><td>the marker</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The marker is appended after the cut, so no cut
        can take it away. The limit counts the marker, because the room of the student does. A
        limit below 1 raises an error and does not quietly give a wrong target, because a slice
        to minus one would not fail. <code>ends</code> is a function of its own, so that a whole
        training file can be checked for the marker in one loop. A token is a word here, to keep
        the example small: the tokenizer of the student decides what a token is. And{' '}
        <code>target_shipped</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Whatever is cut to a length, the part that
        must survive is added after the cut. The limits: the plain cut stops in the middle of a
        sentence, and the student learns to stop there too. That is the practice variation. A
        real tokenizer splits words into pieces and often adds markers of its own, so count the
        room in its tokens, and check whether it adds the end marker itself, or the target gets
        two. A reply that already holds the marker as text gets two as well. A cut reply is no
        longer what the teacher said: when most replies are cut, more room or a shorter teacher
        is the better fix. And the marker teaches the student to stop only if the loss is
        computed on it: a marker that is masked out of the loss is not learned.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <EndMarkerViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own replies at a reading pace: about thirty
          seconds in all. Each reply is a row of boxes, one for each token, and a word that ends
          a sentence has a white edge. First every reply gets its end marker, the green box
          after its last word. Then the cut as shipped comes: a line after the twelfth token,
          and every box past it turns into an outline. For the three long replies the marker is
          one of those, drawn in red, and the row is marked: no marker. The lower chart is the
          rule. The words are cut to eleven first, and the green box follows them, so every row
          has its marker at or before the line. Lines at the bottom give the counts each way and
          the result of the practice variation. In motion, each reply comes in as a row, its
          words growing in one after another and its marker dropping in last. The line of the cut
          grows down the upper chart, and as it reaches each row the boxes past it turn into
          outlines. In the lower chart the words that are cut fade in as outlines, and the marker
          drops into the place after the last word kept. Rings close on what each step points
          at: red on each marker the cut takes away, green on each marker that is kept, white on
          the last word kept of a long reply, which ends no sentence, and amber on what the
          practice changes. Step through with the buttons. The figure rests
          for two minutes before it plays again, and the motion setting in the site header can
          slow or stop it. Every result comes from the same functions run in the browser and is
          compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Add the marker, then cut (what shipped)',
      preferWhen: 'Never. It is right only when no target is ever longer than the room.',
      cost: 'Every long target loses its marker: 1,648 of 5,000 in the measurement, and a student that was still writing at the cap in 157 of 2,000 replies.',
    },
    {
      name: 'Cut first, then end (this lesson)',
      preferWhen: 'Targets have to fit a fixed room, and every one of them must teach the student to stop.',
      cost: 'A long reply stops in the middle of a sentence, and the student learns that: 581 of 2,000 replies in the measurement.',
    },
    {
      name: 'Leave out the replies that do not fit',
      preferWhen: 'Few replies are too long, and a cut reply would teach something false.',
      cost: 'The student never sees a long reply at all: 1,648 of 5,000 replies would be left out in the measurement.',
    },
  ],
};

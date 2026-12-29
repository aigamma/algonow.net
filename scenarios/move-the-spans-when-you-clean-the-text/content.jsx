import CodeBlock from '../../src/components/CodeBlock.jsx';
import MovedSpansViz from './visuals/MovedSpansViz.jsx';
import solutionSource from './python/src/moved_spans/solution.py?raw';
import starterSource from './python/src/moved_spans/starter.py?raw';
import answerSource from './python/src/moved_spans/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import ticketFixture from './python/fixtures/ticket.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit trains a model to find the order number, the name and the address
        in a ticket. People marked them in thousands of tickets. Each mark is a
        span: the place where a piece of the text starts and the place where it
        ends, counted in characters. Then a cleaning step was added to the
        pipeline, which makes one space of every run of blanks. The text got
        shorter, and the spans stayed where they were. No line failed, and the
        model was trained to pick out pieces like <code>na Ruiz,</code> with
        the comma. In the measurement below, 6,086 of 9,823 spans marked other
        characters than the people had marked.
      </p>
      <p>
        <strong>The action to practice:</strong> move the spans when you clean
        the text. The rule fits in three sentences:
      </p>
      <ul>
        <li>Clean the text one character at a time.</li>
        <li>For each character that is kept, write down the place that it had.</li>
        <li>A span moves by counting the kept characters before its start, and before its end.</li>
      </ul>
      <p>
        <strong>Input.</strong> One ticket of 72 characters, with two spaces
        after its first sentence, a line end and four spaces before the
        address, and an empty line before the last words. Three spans were
        marked in it. All of it is inline.
      </p>
      <table>
        <thead><tr><th>span</th><th>from, to</th><th>marks</th></tr></thead>
        <tbody>
          <tr><td>order</td><td>6, 12</td><td>A-5512</td></tr>
          <tr><td>name</td><td>34, 42</td><td>Ana Ruiz</td></tr>
          <tr><td>address</td><td>48, 60</td><td>12 Mill Lane</td></tr>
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
        Change one behavior. Text that was pasted from a web page or from a
        document can hold characters that cannot be seen: a space of no width,
        a soft hyphen, the mark at the start of a file. They are no blanks, so
        the worked example keeps them, and an order number that looks like
        A-5512 does not equal A-5512. Change <code>cleaned</code> so that it
        also leaves out every character of <code>DROP</code>. The places in{' '}
        <code>kept</code> stay those of the text as it came, and a character
        that is left out between two blanks must not leave two spaces behind.
        The file below has a ticket with four such characters and five checks
        at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> the spans mark 'A-5512', 'Ana Ruiz' and '12 Mill Lane'
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          Two lines at the top of the loop: a character of <code>DROP</code> is
          passed over with <code>continue</code> before anything else is asked
          about it. It gets no place in <code>kept</code>, and when the next
          blank comes the last kept character is still a space, so no second
          space is added. Two other ways look as good and are not. Taking the
          characters out of the text before the loop gives the same cleaned
          text and places that belong to another text: in the measurement
          5,317 of 9,812 spans then moved to the wrong place. Taking them out
          in a second pass left two spaces in a row in 1,084 of 4,000 tickets.
          As the starter ships, 620 spans mark a piece with a character in it
          that cannot be seen. Everything outside the marked region is the
          practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/moved_spans/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own ticket and its three spans. Runs alone.' },
    { path: 'python/src/moved_spans/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until cleaned also leaves out the characters that cannot be seen.' },
    { path: 'python/src/moved_spans/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the ticket of the lesson and on small texts made for one purpose each, and checks the practice variation with five wrong versions of it. The same functions on 4,000 seeded tickets are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/ticket.json', role: 'fixture', language: 'json', source: ticketFixture,
      description: 'The ticket and its spans as the file defines them, and those of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        the loop gives the same text as the usual way does, with one place for
        each character; that every moved span marks what was marked; that the
        old places of the name mark <code>na Ruiz,</code>; that a span over
        the whole text becomes the whole cleaned text; that a span of blanks
        that were taken out has nothing left; and that a small text with
        blanks at both ends and a run in the middle is cleaned to its two
        letters with the right places. Run your copy and compare its output
        with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a slice that is wrong and does not
        fail. <code>text[34:42]</code> is eight characters of whatever stands
        there. A span that begins past the end of the text gives an empty
        string, and no error. So the pipeline ran, every file had the right
        shape, and a look at the first span of a ticket found it right more
        often than not.
      </p>
      <p>
        <strong>What shipped, on the same ticket.</strong> The order number
        stands before the first blank that is taken out, so its span is still
        right. The name is one place off and reads <code>na Ruiz,</code>. The
        address is five places off and reads <code>ll Lane. Tha</code>.
      </p>
      <p>
        <strong>How it was checked.</strong> The measurement is 4,000 seeded
        tickets with 9,823 marked spans. The tickets are made up: between two
        words stands one space 86 times in 100, and else two spaces, line
        ends, a tab, or a line end with four spaces. Cleaning takes out 13,003
        of 329,986 characters, 4 in 100. With the old places 3,737 spans still
        mark their words, and 6,086 do not. Of those, 5,899 still touch the
        right place, 187 lie apart from it, and 3 mark nothing at all. 2,936
        of the 4,000 tickets have a wrong span, and in 2,264 tickets the first
        span is still right. A model that puts a label on every word would get
        another label for 5,364 of 65,795 words. With the rule all 9,823 spans
        mark the words that were marked. A separate calculation, which cleans
        the text before each span the usual way and takes its length, gives
        the same place for every one.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the ticket and its spans,{' '}
        <code>cleaned</code>, <code>moved</code>, <code>marked</code>, and a
        demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong><code>for place, letter in enumerate(text)</code></strong>{' '}
          gives each character with its place, counted from 0.
        </li>
        <li>
          <strong><code>letter.isspace()</code></strong> is true for a space, a
          tab, a line end, and the other blanks.
        </li>
        <li>
          <strong><code>if letters and letters[-1] != " "</code>.</strong> A
          list is true when it has an item, and <code>[-1]</code> is its last
          item. So a space is added only after something that is no space: a
          run becomes one space, and a blank at the start becomes none.
        </li>
        <li>
          <strong><code>continue</code></strong> goes on with the next
          character, and <code>letters.pop()</code> takes the last item off: a
          space at the end.
        </li>
        <li>
          <strong><code>return "".join(letters), kept</code></strong> gives two
          values back, and <code>clean, kept = cleaned(TEXT)</code> takes them
          apart.
        </li>
        <li>
          <strong><code>bisect.bisect_left(kept, start)</code></strong> finds,
          in a sorted list, how many items are under a value: here the kept
          characters before the start.
        </li>
        <li>
          <strong><code>text[start:end]</code></strong> is a slice. It never
          fails: past the end it is shorter, or empty.
        </li>
        <li>
          <strong><code>" ".join(TEXT.split())</code></strong> is the usual way
          to clean: without an argument, <code>split</code> takes a run of
          blanks as one.
        </li>
        <li>
          <strong><code>{'{was!r:<16}'}</code></strong> in an f-string writes a
          string with its quotes, in a column 16 wide.
        </li>
      </ol>
      <p><strong>Trace the three spans</strong> through the cleaning.</p>
      <table>
        <thead><tr><th>span</th><th>from, to</th><th>taken out before it</th><th>moves to</th><th>marks</th></tr></thead>
        <tbody>
          <tr><td>order</td><td>6, 12</td><td>0</td><td>6, 12</td><td>A-5512</td></tr>
          <tr><td>name</td><td>34, 42</td><td>1</td><td>33, 41</td><td>Ana Ruiz</td></tr>
          <tr><td>address</td><td>48, 60</td><td>5</td><td>43, 55</td><td>12 Mill Lane</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The loop does what the short way
        does, and one thing more: it knows where each character came from. It
        keeps a list of places and not one count of what was taken out,
        because a count is right for one place only. The list answers for any
        place, with one search. For the start of a span the answer is the new
        place of its first kept character; for the end it is one past its
        last. So a run of blanks inside a span makes the span shorter with no
        more code: in the measurement 932 spans had something other than one
        space between their words. A span of blanks alone comes out empty, and
        has to be left out or looked at.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When a step changes a
        text that other data points into, the step also has to say where each
        character went. The limits: the spans must be those of the same text,
        since a span of another version of the ticket moves somewhere without
        an error. A step that writes two characters for one needs a place for
        each character that it writes. And where the order of the pipeline
        allows it, cleaning before anyone marks anything is simpler: then no
        span has to move.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <MovedSpansViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. The first row is the ticket as it came, each
          character in its own cell, with a dot for a blank and a line under
          each of the three spans. Dark boxes then mark the six blanks that
          cleaning takes out. The second row, in red, is the cleaned text with
          the spans where they were: the line of the name now lies under other
          characters, and that of the address too. The third row, in green, is
          the cleaned text with the spans moved. Two lines give the places
          that were kept and the count before each span. Amber shows the
          practice variation. Three lines give the results. In motion,
          the characters of a cleaned text slide in from their cells in
          the ticket, the green spans slide to their words, and rings
          close on what the spans mark. Step through with the buttons. The figure rests for two minutes before it plays again,
          and the motion setting in the site header can slow or stop it. Every
          result comes from the same functions in the browser and is compared
          with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Clean the text and keep the old places (what shipped)',
      preferWhen: 'Only for a step that takes nothing out and puts nothing in. Never when a single character goes.',
      cost: 'On the seeded tickets 6,086 of 9,823 spans marked other characters, most of them one or two places off, and no line failed.',
    },
    {
      name: 'Write down the place of each kept character and move the spans (this lesson)',
      preferWhen: 'The text was marked before it is cleaned, and the cleaning is code that you can change.',
      cost: 'The cleaning is a loop to read and not one call, with a list as long as the cleaned text; and a span of blanks alone comes out empty.',
    },
    {
      name: 'Search the cleaned text for the marked words',
      preferWhen: 'You cannot change the cleaning step, and each marked piece stands once in its text.',
      cost: 'The first place where the words stand was another place for 1,241 of 9,823 spans, where an order number is said twice. Searching on from the span before was wrong for 253, where a number that nobody marked comes first.',
    },
  ],
};

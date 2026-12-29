import CodeBlock from '../../src/components/CodeBlock.jsx';
import SeenTextViz from './visuals/SeenTextViz.jsx';
import solutionSource from './python/src/seen_text/solution.py?raw';
import starterSource from './python/src/seen_text/starter.py?raw';
import answerSource from './python/src/seen_text/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import ticketsFixture from './python/fixtures/tickets.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit distills a large model into a small classifier of support tickets. The teacher read
        each ticket whole. The student reads only the first twelve words, to be fast. In many
        tickets the request comes at the end, after the story, so the label named something that
        the student never saw. Its agreement with the teacher stopped rising, and more training did
        not help.
      </p>
      <p>
        <strong>The action to practice:</strong> label the text that the student will see. The rule
        fits in three sentences:
      </p>
      <ul>
        <li>The text is cut as the student will see it, by one function, before the teacher labels it.</li>
        <li>Each ticket also gets its label from the whole text, and the tickets where the two differ are named.</li>
        <li>Those tickets cannot be decided from what the student reads, so their number says what the cut costs before any training.</li>
      </ul>
      <p>
        <strong>Input.</strong> Twelve tickets, each an id and a text, and the number of words that
        the student reads. All of it is inline. The teacher in the file is a stand-in of five lines,
        so that the file runs alone: it looks for cancel, refund, and error, in that order, and
        says question when it finds none.
      </p>
      <table>
        <thead><tr><th>tickets</th><th>count</th><th>what the student sees</th></tr></thead>
        <tbody>
          <tr><td>of up to twelve words</td><td>4</td><td>all of it</td></tr>
          <tr><td>longer, with the request in the first twelve words</td><td>3</td><td>the request, and not the end</td></tr>
          <tr><td>longer, with the request after the twelfth word</td><td>5</td><td>the story, and not the request</td></tr>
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
        Change one behavior. The count showed where the cut hurts: in five tickets the request
        comes at the end, after the story. The team keeps the student at twelve words and changes
        which twelve: the first half of them from the start of the ticket, and the rest from its
        end. As the practice file is written, <code>cut</code> takes the first words only. Change it
        so that a text that is longer than the limit gives its first <code>limit // 2</code> words
        followed by its last words, <code>limit</code> words in all, and a shorter text comes back
        as it is. The file below has the tickets, the teacher, <code>cut</code> as shipped, the
        three functions of the worked example, and four checks at the bottom; as shipped it prints{' '}
        <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> A slice from <code>len(words) - tail</code> takes the last{' '}
        <code>tail</code> words. A slice from <code>-tail</code> does too, except when{' '}
        <code>tail</code> is 0: then it takes the whole list.
      </p>
      <p>
        <strong>Expected result.</strong> One label of twelve depends on words that the student
        never sees, where the cut at the start left five.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          Six lines. A text of up to <code>limit</code> words comes back with its words joined. Of
          a longer one, <code>head</code> is half the limit, rounded down, <code>tail</code> is the
          rest, and <code>+</code> puts the two slices together into one list. t11 is still cut:
          its request is the nineteenth of its twenty-six words, and the last six begin at the
          twenty-first. There are three mistakes to look for: cutting a short text as well, which
          repeats its words; taking half the limit from each end, which loses a word when the limit
          is odd; and a slice from minus the tail, which takes the whole list when the tail is
          zero. The teacher has to label this same cut text, with its jump in the middle, and the
          student has to learn to read across the jump. Whether the two ends are the right words to
          keep depends on where the requests stand, which is the measurement below. Everything
          outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/seen_text/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: twelve tickets, a stand-in teacher that labels the text it is given, cut (the text as the student sees it), labels_shipped (what shipped: the teacher labels the whole ticket), labels_seen (the teacher labels the cut text), changed (the tickets whose label depends on words past the cut), and a demonstration that prints both labels of every ticket. Runs alone.' },
    { path: 'python/src/seen_text/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the tickets, the teacher, cut as shipped, the three functions of the worked example, and four checks. Prints NOT OK until cut keeps the start and the end of a long text.' },
    { path: 'python/src/seen_text/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the stand-in teacher, the cut, both sets of labels against labels found another way from the places of the signs among the words, the tickets whose label changes for six cuts, the limits of the count, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/tickets.json', role: 'fixture', language: 'json', source: ticketsFixture,
      description: 'The twelve tickets, the signs, and the limit exactly as solution.py defines them; the animation runs on this copy and a test pins it to the file.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the five tickets
        whose label changes are the ones named; with a cut that is longer than every ticket nothing
        changes; and t04 is a cancellation from the whole text and a question from the cut text.
        Run your copy and compare its output with the expected output above; they must match line
        for line.
      </p>
      <p>
        <strong>The failure case</strong> is a ticket that tells its story first. t04 has twenty
        words, and the word cancel is the eighteenth. The student reads: Hello, I have been a
        customer for three years and I was. As shipped its label is cancel, and nothing in those
        twelve words says so.
      </p>
      <p>
        <strong>What shipped, on the same tickets.</strong> Twelve labels from the whole text, of
        which five name a request that stands after the twelfth word. With the cut first, those
        five come out as a question, the same label as the two tickets that really ask one: the
        cut text does not say more.
      </p>
      <p>
        <strong>How it was checked.</strong> Every label is compared with one found another way:
        the places of the words that hold a sign are looked up, and a sign counts when one of those
        places can be seen, so no text is cut. Then 5,000 seeded tickets of eight to forty words
        that tell a story: 4,207 hold one request, mostly among the first five words or the last
        five. With the first twelve words, 1,751 labels, 35.0 percent, depend on words that the
        student never sees; with eight words it is 2,071, with twenty 1,154, and with thirty-two
        369. So a reader of twelve words that reads them as well as the teacher does agrees with
        3,249 of the 5,000 labels as shipped, 65.0 percent, and training longer does not add to
        that. With six words from each end, 294 labels, 5.9 percent, depend on unseen words. Where
        the request can stand anywhere, the two ends do not help: 1,759 with the first twelve words
        and 1,761 with six from each end.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: twelve tickets, a stand-in teacher, the cut, the labels both
        ways, the tickets that change, and a demonstration. Here is its Python, construct by
        construct.
      </p>
      <ol>
        <li>
          <strong>A list of pairs.</strong> <code>TICKETS</code> and <code>SIGNS</code> are lists
          of pairs, and <code>for sign, label in SIGNS</code> takes each pair apart.
        </li>
        <li>
          <strong>lower.</strong> <code>text.lower()</code> is a copy of the text in small
          letters, so that Cancel and cancel are found alike.
        </li>
        <li>
          <strong>in on a text.</strong> <code>sign in lowered</code> asks whether the text holds
          those letters anywhere, also inside a longer word.
        </li>
        <li>
          <strong>A return inside a loop.</strong> The first sign that is found ends the function,
          so the order of <code>SIGNS</code> decides between two signs.
        </li>
        <li>
          <strong>split.</strong> <code>text.split()</code> is the list of the words of a text,
          whatever the spaces between them.
        </li>
        <li>
          <strong>A slice of a list.</strong> <code>[:limit]</code> is the first{' '}
          <code>limit</code> words, and all of them when there are fewer.
        </li>
        <li>
          <strong>join.</strong> <code>{'" ".join(words)'}</code> puts the words together into one
          text with a space between them.
        </li>
        <li>
          <strong>A dictionary built in a loop.</strong> <code>out[ticket] = teacher(text)</code>{' '}
          keeps each label under the id of its ticket.
        </li>
        <li>
          <strong>Not equal.</strong> <code>whole[ticket] != seen[ticket]</code> is true when the
          two labels differ, and <code>append</code> keeps the id.
        </li>
        <li>
          <strong>assert with a message.</strong> The text after the comma is shown when the check
          fails.
        </li>
      </ol>
      <p><strong>Trace three tickets</strong> through both ways.</p>
      <table>
        <thead><tr><th>ticket</th><th>words</th><th>the request is word</th><th>from the whole text</th><th>the student reads</th><th>from the cut text</th></tr></thead>
        <tbody>
          <tr><td>t01</td><td>12</td><td>2</td><td>cancel</td><td>all 12</td><td>cancel</td></tr>
          <tr><td>t02</td><td>15</td><td>11</td><td>refund</td><td>12 of 15</td><td>refund</td></tr>
          <tr><td>t04</td><td>20</td><td>18</td><td>cancel</td><td>12 of 20</td><td>question</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> A label is a claim about a text, and the student is
        trained to make that claim about the text that it is given. When the teacher was given
        another text, the student is trained to answer from words that it does not have.{' '}
        <code>cut</code> is one function, so the labels and the student cannot drift apart: in
        production the student reads its input through the same function. The label from the whole
        text is kept beside the other, because the difference between the two is the measurement.
        And <code>changed</code> gives ids, in the order of the input, so that somebody can read
        those tickets.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Make the labels on the input that the student
        will see, and count what that changes. The limits: the label of a cut ticket is what can be
        read from it, not what the customer wants. Five customers who asked for something are
        filed as a question, so the count has to lead to an action: a longer input, another cut,
        which is the practice variation, or the large model for the tickets that are cut. The
        stand-in knows letters and no meaning. A real teacher that is handed half a story may
        guess, so it needs an answer that means that the text does not say. In practice the limit
        of a student is counted in tokens, and the cut has to be its own. And the count needs both
        labels, which is twice the work of the teacher on the tickets where it is measured.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <SeenTextViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own twelve tickets at a reading pace: about
          thirty-one seconds in all. Each ticket is a row of small boxes, one for each of its
          words. Then one box in ten of the rows turns bright: the word that carries the request.
          Two tickets ask a question and have none. A line is drawn after the twelfth word, and the
          boxes to its right turn dark: the student does not read them. In five rows the bright box
          is among them, and it gets a red outline. Then the label from the whole text is written
          beside each row, in red for those five, and after it the label from the cut text, which
          is question for the five. Lines at the bottom give the count of each way, and the last
          step gives the result of the practice variation. In motion, each ticket comes in turn:
          its name drops into place and its boxes grow in from the left, one word after another.
          Each bright box lights from its left. The line of the cut grows down, and each row turns
          dark as the line passes it, where the red outline closes in. The labels drop into place
          and the lines rise in. Rings close on what each step points at: white on the shortest and
          longest tickets, on the requests past the cut, on the words cut off, and on the labels
          that agree; red on the labels that name a request the student never sees and on the
          requests cut off; green on the labels from the cut text; and amber on the practice
          variation. Step through with the buttons. The
          figure rests for two minutes before it plays again, and the motion setting in the site
          header can slow or stop it. Every result comes from the same functions run in the browser
          and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Labels from the whole text (what shipped)',
      preferWhen: 'The student reads the whole text as well, or the labels are kept to judge the answers and not to train on.',
      cost: 'With a cut, the student is trained to answer from words that it never sees: 35 percent of the labels in the simulated tickets, so its agreement stops at 65 percent however long it trains.',
    },
    {
      name: 'Cut first, and then label (this lesson)',
      preferWhen: 'The input of the student is fixed and shorter than what the teacher can read.',
      cost: 'The label of a cut ticket is what can be read from it and not what the customer wants, the teacher labels twice where the difference is counted, and the tickets that change still need an answer.',
    },
    {
      name: 'Keep the start and the end of the text (the practice variation)',
      preferWhen: 'Requests stand at the start or at the end, as in tickets that tell a story: 5.9 percent of the labels then depend on unseen words, and not 35.',
      cost: 'Where the request can stand anywhere it changes nothing, 35.2 percent both ways, and the student reads a text with a jump in the middle.',
    },
  ],
};

import CodeBlock from '../../src/components/CodeBlock.jsx';
import ByIdViz from './visuals/ByIdViz.jsx';
import solutionSource from './python/src/by_id/solution.py?raw';
import starterSource from './python/src/by_id/starter.py?raw';
import answerSource from './python/src/by_id/practice_answer.py?raw';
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
        Orbit distills a large model into a small one that sorts support tickets. To save
        money the labeling script put several tickets into one call to the teacher and
        asked for one line for each. It took the lines of the reply in order. One reply
        was a line short, and one began with a line that was no answer. Every label
        after such a line went to the wrong ticket, and nothing said so.
      </p>
      <p>
        <strong>The action to practice:</strong> match the answers of a batched teacher
        by id, not by position. The rule fits in three sentences:
      </p>
      <ul>
        <li>Every ticket goes into the prompt with its id, and every line of the reply carries an id.</li>
        <li>A label is taken by its id, never by its place in the reply.</li>
        <li>A ticket whose id is missing from the reply is asked again, and it is counted.</li>
      </ul>
      <p>
        <strong>Input.</strong> Twelve tickets, asked four in a call. The teacher is a
        stand-in inside the file: it answers from a table, leaves t06 out of the second
        call, and begins the third call with a line that is no answer. A real teacher is
        not this tidy, and the twelve were made to show these two faults. All of it is
        inline. The second call:
      </p>
      <table>
        <thead><tr><th>ticket</th><th>the teacher says</th><th>the reply, read in order</th><th>the reply, read by id</th></tr></thead>
        <tbody>
          <tr><td>t05</td><td>billing</td><td>billing</td><td>billing</td></tr>
          <tr><td>t06</td><td>login</td><td>billing</td><td>no line: asked again</td></tr>
          <tr><td>t07</td><td>billing</td><td>refund</td><td>billing</td></tr>
          <tr><td>t08</td><td>refund</td><td>no label</td><td>refund</td></tr>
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
        Change one behavior. Sometimes the teacher writes a ticket twice in one reply,
        with two different labels: it says one thing and then corrects itself, or the
        other way round. As the practice file is written, <code>read</code> takes the
        first of the two lines, and nothing says which one the teacher would stand by.
        Change <code>read</code> so that an id with two different labels in one reply
        gets no label from that reply. The ticket is then asked again, like one that is
        missing. The file below has eight tickets, a teacher that writes t03 twice,{' '}
        <code>read</code> as shipped, the rule of the worked example, and two checks at
        the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> t03 was asked again, and has the label refund
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The answer keeps a list of the ids that it has dropped, so that a later line
          cannot bring one back. There are two mistakes to look for. One is to take the
          last of the two lines, which is as much a guess as the first. The other is to
          delete the label and forget the id: then a third line for it counts again.
          Two lines with the same label are one answer, and the checks accept either
          way of treating them. In a seeded run in which the teacher wrote a ticket
          twice in one call of ten, it said two different things in 17 calls: taken as
          shipped that left 13 wrong labels, and with the answer none, for 17 tickets
          asked again. Everything outside the marked region is the practice file
          unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/by_id/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own twelve tickets and a stand-in teacher that makes two faults. Runs alone.' },
    { path: 'python/src/by_id/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until an id with two different labels gets none.' },
    { path: 'python/src/by_id/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the twelve tickets and on small replies made for one purpose each, and checks the practice variation with two wrong versions of it. The same functions on 2,000 seeded tickets are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/tickets.json', role: 'fixture', language: 'json', source: ticketsFixture,
      description: 'The twelve tickets, what the teacher says about each, and its two faults as the files define them, with the tickets of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that as
        shipped t08 has no label at all; that five labels went to the wrong ticket; that
        one shifted label is right by luck; that a line that is no label was stored as
        one; that with the rule every ticket has what the teacher said and none is left
        over; and that one ticket was asked again and one line was left out. Run your
        copy and compare its output with the expected output above; they must match
        line for line.
      </p>
      <p>
        <strong>The failure case</strong> looks like a teacher that is a little wrong. A
        spot check finds many right labels, some of them by luck, and the wrong ones
        look like honest mistakes. Nothing fails: <code>zip</code> stops at the shorter
        of two lists and says nothing.
      </p>
      <p>
        <strong>What shipped, on the same tickets.</strong> By position: 3 calls, 11 of
        12 tickets with a label, and 5 of the 11 not what the teacher said. By id: 4
        calls, 12 of 12, and none wrong.
      </p>
      <p>
        <strong>How it was checked.</strong> The reader is compared with one made another
        way on 1,500 seeded replies. The measurement uses 2,000 seeded tickets, ten in
        a call, and a teacher that makes seeded faults: it leaves a ticket out, writes a
        label that is none of the four, writes a ticket twice, swaps the labels of two
        neighbours, and begins or ends a reply with a line that is no answer. All of it
        is made up. By position, 155 of 1,988 labels were not what the teacher says
        about that ticket, 37 of them were no label at all, and 12 tickets had none. By
        id every ticket had a label, 4 were wrong, and 39 tickets were asked again, in
        4 calls more. Of those 4, the teacher wrote 2 under each other's ids. No reading
        can see that: with such swaps in 5 calls of 100, every way of reading stored the
        same 14 wrong labels. The other 2 it wrote twice, with the slip first, which is
        the practice variation. A check of the count alone, which asks a whole call
        again when the number of lines is wrong, still stored 26 wrong labels, 21 of
        them texts that are no label, and asked 310 tickets again. Larger calls make
        position worse: 440 wrong labels with 50 tickets in a call. And the ids cost
        words: the replies were twice as long, 4,152 words against 2,080.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the labels, the tickets, the stand-in teacher's
        table and faults, <code>batches</code>, <code>prompt</code>,{' '}
        <code>teacher</code>, <code>as_shipped</code>, <code>read</code>,{' '}
        <code>by_the_rule</code>, <code>wrong</code>, and a demonstration. Here is its
        Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>range with a step, and a slice.</strong>{' '}
          <code>range(0, len(items), size)</code> gives every start, and{' '}
          <code>items[start:start + size]</code> may run past the end without an error.
        </li>
        <li>
          <strong>A tuple taken apart in the for line.</strong>{' '}
          <code>for name, text in batch</code>.
        </li>
        <li>
          <strong>Lines joined into one text.</strong>{' '}
          <code>{'"\\n".join(lines)'}</code> puts a line break between them.
        </li>
        <li>
          <strong>get that gives None, and continue.</strong>{' '}
          <code>SKIPS.get(call) == name</code> is false for a call without a fault.
        </li>
        <li>
          <strong>zip stops at the shorter list.</strong>{' '}
          <code>zip(batch, lines)</code> gives pairs while both last, and says nothing
          about what is left. With <code>strict=True</code> it raises{' '}
          <code>ValueError</code>.
        </li>
        <li>
          <strong>partition.</strong> <code>{'line.partition(": ")'}</code> always gives
          three parts. For a line without the separator they are the whole line and two
          empty texts.
        </li>
        <li>
          <strong>A condition of three parts.</strong> The id is of the call{' '}
          <code>and</code> has no label yet <code>and</code> the label is one of the
          labels.
        </li>
        <li>
          <strong>update.</strong> <code>labels.update(found)</code> adds the labels of
          one reply to those of all replies.
        </li>
        <li>
          <strong>A for loop with a fixed number of rounds, and break.</strong> The loop
          ends early when nothing is missing, and always after three rounds.
        </li>
        <li>
          <strong>Three results from one function, and assert with a message.</strong>{' '}
          Six facts are checked before <code>OK</code>.
        </li>
      </ol>
      <p><strong>Trace the third call</strong> through <code>read</code>.</p>
      <table>
        <thead><tr><th>line of the reply</th><th>before the separator</th><th>after it</th><th>counts</th></tr></thead>
        <tbody>
          <tr><td>Here are the labels:</td><td>the whole line</td><td>nothing</td><td>no: that is no id of the call</td></tr>
          <tr><td>t09: login</td><td>t09</td><td>login</td><td>yes</td></tr>
          <tr><td>t10: refund</td><td>t10</td><td>refund</td><td>yes</td></tr>
          <tr><td>t11: refund</td><td>t11</td><td>refund</td><td>yes</td></tr>
          <tr><td>t12: other</td><td>t12</td><td>other</td><td>yes</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The ids go into the prompt, because a
        teacher can only write an id that it was given. A line counts only in one strict
        form, and a label that is none of the four is no answer. A missing ticket is
        asked again and never guessed. The loop has three rounds and no more, so that a
        ticket that the teacher never answers goes back to a person. And what shipped
        stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When several things share one
        reply, each answer must name what it answers. The limits: the teacher here is a
        stand-in, and its rates of faults are made up. A label that the teacher writes
        under the wrong id cannot be seen by any reading. The ids cost a word on every
        line. A real reply may need a reader that forgives capitals or spaces, and
        every such loosening needs a test. And a reply as one JSON object with ids is
        the same idea, but a reply that is cut off in the middle is then no JSON at
        all, where lines keep what arrived.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ByIdViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. The three calls stand side by side. Beside every ticket
          stands what the teacher says about it. In the upper half the replies are read
          in order: the second call is a line short, and the third begins with a line
          that is no answer, so the labels in red belong to other tickets. In the lower
          half the same replies carry ids: every label lands on its ticket, the ticket
          without a line is asked again alone, and the line without an id is left out.
          A last line shows the practice variation. In motion, the tickets rise into
          their rows one after another, each with what the teacher says about it. As a
          call is read in order, the line that each ticket gets rises in, one row after
          another. Read by id, the calls come one after another, each row rising in
          with the label that its id finds. Rings close on what each step points at:
          white on the four tickets of each call, on the labels of the first call, on
          the label that is right only by luck, on the ticket without a line, and on
          the line left out; red on each label that belongs to another ticket, on the
          ticket that gets none, and on the five labels that are not what the teacher
          said; green on each of those labels as it lands on its own ticket by id, on
          the call that asks again, and on the result by id; amber on the two lines for
          t03 and on the practice results. Step through with the buttons. The
          figure rests for two minutes before it plays again, and the motion setting in
          the site header can slow or stop it. Every result comes from the same
          functions in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Take the lines in order (what shipped)',
      preferWhen: 'The order is kept by an interface that returns exactly one result for each input, and not by the good behavior of a model that writes text.',
      cost: 'With a model that writes text, one gap moves every label after it: 155 wrong labels in the measurement, and 440 with 50 tickets in a call.',
    },
    {
      name: 'An id on every line, labels taken by id, and the missing asked again (this lesson)',
      preferWhen: 'Several items share one call to a model that writes its reply as text.',
      cost: 'A word more on every line of the reply, 4 calls more in 200, and no way to see a label that the teacher wrote under the wrong id.',
    },
    {
      name: 'One ticket in a call',
      preferWhen: 'The task is short to state, or a wrong label costs more than the words.',
      cost: 'The task is sent again with every ticket: 67,220 words against 23,302 in the measurement. And the reply must still be read with care: taken whole, 123 labels were wrong.',
    },
  ],
};

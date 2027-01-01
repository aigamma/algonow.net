import CodeBlock from '../../src/components/CodeBlock.jsx';
import ClassNamesViz from './visuals/ClassNamesViz.jsx';
import solutionSource from './python/src/class_names/solution.py?raw';
import starterSource from './python/src/class_names/starter.py?raw';
import answerSource from './python/src/class_names/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit distills a small classifier for support tickets from a larger
        teacher. For each ticket the teacher writes a soft label: how sure
        it is of every class. The pipeline stored a soft label as a list of
        shares and nothing else, and the training code read the shares in
        the order of its own list of classes, which it gets by sorting the
        names. Then the class returns was added, and in the sorted list it
        stands before shipping. A row written before has four shares, and
        its last one, the share of shipping, is now read as the share of
        returns. Every row still adds up to one, and nothing fails. In the
        measurement below a student trained on such rows was right for
        4.8% of the tickets about shipping.
      </p>
      <p>
        <strong>The action to practice:</strong> keep the names of the
        classes with a soft label. The rule fits in three sentences:
      </p>
      <ul>
        <li>A row keeps the names of its classes beside its shares.</li>
        <li>The training code takes each share by its name, and a class that the row does not have gets nothing.</li>
        <li>A name that the training code does not have is refused, and so is a name that a row has twice.</li>
      </ul>
      <p>
        <strong>Input.</strong> Four rows that the teacher wrote, and the
        five classes of the training code in sorted order: account,
        billing, other, returns, shipping. All of it is inline.
      </p>
      <table>
        <thead><tr><th>text</th><th>the names of the row</th><th>its shares</th></tr></thead>
        <tbody>
          <tr><td>where is my parcel</td><td>account, billing, other, shipping</td><td>0.02, 0.03, 0.05, 0.90</td></tr>
          <tr><td>I was charged twice</td><td>account, billing, other, shipping</td><td>0.04, 0.90, 0.04, 0.02</td></tr>
          <tr><td>I want to send the shoes back</td><td>account, billing, other, returns, shipping</td><td>0.02, 0.03, 0.05, 0.80, 0.10</td></tr>
          <tr><td>I cannot log in</td><td>shipping, account, returns, other, billing</td><td>0.02, 0.85, 0.01, 0.08, 0.04</td></tr>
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
        Change one behavior. A class can also change its name. The oldest
        rows were written when the class other was still called misc, and
        as shipped <code>by_name</code> refuses such a row, since the
        training code has no class of that name. Change{' '}
        <code>by_name</code> so that an old name is read under its new
        name: <code>RENAMED</code> has the old names. A name that is
        neither a class nor an old name is still refused, and so is a row
        that has a class under both of its names. The row itself is not
        changed. The file below has five rows and six checks at the
        bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> the row that still says misc teaches other 0.70
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One line does it, and its place matters.{' '}
          <code>RENAMED.get(name, name)</code> gives the new name for an old
          one and gives every other name back as it is. The line stands
          before the two tests, so that the tests are made of the new
          name: put after the first test, it would never be reached for
          misc. The new name goes to the name of the loop and not into the
          list of the row, so the row is as it was. And since the name is
          new before the test for a name twice, a row with a share for
          misc and one for other is refused: the two are one class, and
          one of the shares would be lost. In the measurement the 6,000
          rows written before the class returns was added still said misc.
          As shipped the practice file refused every one of them, and the
          answer read each exactly as the same row with its new name.
          Everything outside the marked region is the practice file
          unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/class_names/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own four rows and five classes. Runs alone.' },
    { path: 'python/src/class_names/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until by_name reads an old name of a class under its new name.' },
    { path: 'python/src/class_names/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function by hand and on small rows made for one purpose each, holds the reading by name against a second calculation for seeded rows in every order, and checks the practice variation with five wrong versions of it. The same functions under a small student that is trained on seeded soft labels are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/rows.json', role: 'fixture', language: 'json',
      description: 'The classes of the training code and the four rows as the file defines them, with the old name and the fifth row of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        the parcel and the login are the two rows that teach another
        class by place, and that by name all four teach what the teacher
        named; that by name the parcel gives returns nothing, where by
        place it gives shipping nothing; that a row in the order of the
        training code is read the same both ways; that a name which the
        training code lacks, a share without a name, and a class that is
        named twice are each refused; and that the rows are as they were.
        Run your copy and compare its output with the expected output
        above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a list of numbers that still
        adds up to one. Nothing in a row said that its fourth number was
        the share of shipping, so nothing could notice when the fourth
        class became returns. The training ran, the loss fell, and a spot
        check of a billing row found nothing, since billing kept its
        place. The student came out as a model that is good at four
        classes and calls every parcel that does not come a return.
      </p>
      <p>
        <strong>What shipped, on the same rows.</strong> Read by place, 2
        of the 4 rows teach another class than the teacher named: the
        parcel teaches returns with 0.90, where the teacher said shipping,
        and the login teaches billing with 0.85, where the teacher said
        account. No row adds up to less than 1.00. Read by name, all 4
        teach the class that the teacher named.
      </p>
      <p>
        <strong>How it was checked.</strong> In the measurement a teacher
        writes soft labels for 1,000 seeded tickets a run, 600 of them
        before the class returns was added. A small student, which keeps
        one center for each class and how common each class is, is
        trained on the rows and asked about 2,000 other tickets; ten runs.
        The tickets, the teacher and the student are made up. Read by
        place, 1,785 of the 10,000 rows teach another class: every one of
        the old rows that the teacher gave to shipping. No row adds up to
        anything but one. The student was right for 71.0% of the tickets
        and for 4.8% of those about shipping. Read by name it was right
        for 83.7%, and for 90.3% of those about shipping.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the classes of the training code and
        the four rows, <code>by_place</code>, <code>by_name</code>,{' '}
        <code>top</code>, and a demonstration. Here is its Python,
        construct by construct.
      </p>
      <ol>
        <li>
          <strong><code>dict(zip(classes, row["shares"]))</code></strong>{' '}
          is the line that shipped. <code>zip</code> pairs two lists item
          by item, and <code>dict</code> makes a dictionary of the pairs:
          the first class with the first share, whatever that share was a
          share of.
        </li>
        <li>
          <strong><code>zip</code> stops at the shorter list</strong>{' '}
          without a word. A row with four shares and a list of five
          classes give four pairs, and shipping is left with nothing. That
          is why nothing failed.
        </li>
        <li>
          <strong><code>paired.get(name, 0.0)</code></strong> looks a name
          up in a dictionary and gives 0.0 for a name that is not there,
          where square brackets would stop the file.
        </li>
        <li>
          <strong><code>for name, share in zip(row["classes"], row["shares"], strict=True)</code></strong>{' '}
          takes each pair apart into two names. With <code>strict</code>,{' '}
          <code>zip</code> refuses lists of unequal length, so a share
          without a name cannot go unseen.
        </li>
        <li>
          <strong><code>if name not in classes</code> and <code>if name in said</code>.</strong>{' '}
          <code>in</code> asks a list whether it holds an item, and asks a
          dictionary whether it has a key. Each test is followed by{' '}
          <code>raise ValueError</code> with a message that names the
          class.
        </li>
        <li>
          <strong><code>said[name] = share</code></strong> fills a
          dictionary in a loop, one name at a time.
        </li>
        <li>
          <strong><code>shares.index(max(shares))</code></strong> is the
          place of the largest share. Of two equal shares it is the place
          of the first.
        </li>
        <li>
          <strong><code>return classes[place], shares[place]</code></strong>{' '}
          gives two values back as one pair. <code>told[0]</code> is the
          class, and <code>new == told</code> compares both parts at once.
        </li>
        <li>
          <strong><code>fixed += new == told</code></strong> adds a truth
          value as a number: one for true, nothing for false.
        </li>
        <li>
          <strong><code>repr(ROWS)</code></strong>, taken before and
          compared after, is a cheap way to show that nothing changed the
          rows.
        </li>
      </ol>
      <p><strong>Trace the parcel row both ways.</strong> It was written before the class returns was added.</p>
      <table>
        <thead><tr><th></th><th>account</th><th>billing</th><th>other</th><th>returns</th><th>shipping</th></tr></thead>
        <tbody>
          <tr><td>the row says</td><td>0.02</td><td>0.03</td><td>0.05</td><td>no such class yet</td><td>0.90</td></tr>
          <tr><td>read by place</td><td>0.02</td><td>0.03</td><td>0.05</td><td>0.90</td><td>0.00</td></tr>
          <tr><td>read by name</td><td>0.02</td><td>0.03</td><td>0.05</td><td>0.00</td><td>0.90</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The names go with every row
        and not once with a file, since rows of several runs end up in one
        file, and then a row says what it means on its own. A class that
        the row does not have gets nothing: that is what the teacher said,
        since it could not name the class. A name that the training code
        does not have is refused and not dropped, since a dropped share
        leaves a row that teaches less than it says. And never trust a
        check of the sum here: read by place, every row still adds up to
        one. The order of a list of classes has to come from something
        that is the same every time. A set is not: Python documents that
        the order of a set of texts can change from one run to the next,
        and in 20 runs the five names came out of a set in more than ten
        orders. Sorted, a set is in one order every time, and that order
        still moves when a class is added, which is how this began.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> A list of numbers
        means nothing without the names of its places. That holds for what
        the student says as well: its scores come in the order of its
        classes, so that list has to be kept with the model. The
        Transformers library documents the same habit for a classifier:
        two maps, from each place to its name and back, are made before
        training and given to the model. The limits: read by name, the old
        rows still say that no ticket is about returns, and the student
        was right for 41.1% of the returns tickets. With how common each
        class is taken from the rows written since, it was right for 84.5%
        of all tickets, and with those rows alone for 84.4%, so the old
        rows added little here. A check of the lengths would have refused
        the 6,000 old rows, and it would have let another order of the
        same five names through: with rows in six seeded orders the
        student that read by place was right for between 1.6% and 64.5%.
        A renamed class needs a table of old names. And the tickets, the
        teacher and the student are made up.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ClassNamesViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. The five classes of the training code
          stand in a line, and each row is a band under them: its text at
          the left, and at the right the names that the row has, each over
          its share as a bar. In red, as shipped, the shares are read by
          place: the 0.90 that the parcel has for shipping stands under
          returns, and the 0.85 that the login has for account stands
          under billing. Then the rule, in green: each bar slides to the
          class of its name, and the row says what it teaches. Amber shows
          the practice variation, a row that still has an old name. Three lines give the results. In
          motion, the rows fade and rise into their bands one after another, their shares growing,
          and a white ring closes around the classes of the training code; read by place, red grows
          over the shares of each row, what it teaches rises in, and white rings close around what
          the four rows teach, in order; red marks rise in beside the parcel and the login, red
          rings close around what they teach as shipped and white rings around shipping and account,
          the names that the teacher gave their largest shares, and the result as shipped rises in
          with a white ring around 1.00, the lowest sum; with the rule each share slides with an
          ease to the class of its name, and once the shares of a row have arrived, what it teaches
          rises in and a green ring closes around it; the result of the rule rises in, a red ring
          closes around 2 of 4 in the result as shipped, and then a green ring around 4 of 4; and in
          the practice variation its two lines rise in, an amber ring closes around misc for other,
          a red ring around refused, and a green ring around other 0.70, and its result rises in.
          Step through with the buttons. The figure rests for two minutes before it plays again, and
          the motion setting in the site header can slow or stop it. Every
          result comes from the same functions in the browser and is
          compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'A list of shares, read by place (what shipped)',
      preferWhen: 'One piece of code writes the rows and reads them, with one list of classes that never changes.',
      cost: 'After a class was added the student was right for 71.0% of the tickets and for 4.8% of those about shipping, and with rows in another order of the same names for between 1.6% and 64.5%. Every row still added up to one.',
    },
    {
      name: 'The names of the classes beside the shares (this lesson)',
      preferWhen: 'Rows come from more than one run, or the list of classes can change: the student was right for 83.7% of the tickets, and for 84.5% with how common each class is taken from the rows written since.',
      cost: 'A name is stored for every share, a renamed class needs a table, and old rows still say that a new class does not exist: 41.1% of the returns tickets were right until the mix came from recent rows.',
    },
    {
      name: 'One list of classes that only grows, kept with the data',
      preferWhen: 'Every writer and every reader can be made to use the one list: with the new class at its end, all 10,000 rows gave each class by place the share that it has by name.',
      cost: 'It holds only while nobody sorts the list or builds it from a set, and nothing in a row shows when somebody has.',
    },
  ],
};

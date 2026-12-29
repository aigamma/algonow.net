import CodeBlock from '../../src/components/CodeBlock.jsx';
import ClassNumbersViz from './visuals/ClassNumbersViz.jsx';
import solutionSource from './python/src/class_numbers/solution.py?raw';
import starterSource from './python/src/class_numbers/starter.py?raw';
import answerSource from './python/src/class_numbers/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import weeksFixture from './python/fixtures/weeks.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit trains a model that sorts support tickets into classes, and a model
        works with numbers: every class has one. The job that shipped made the
        numbers anew each week, from the classes it found in the tickets of that
        week, in the order of the alphabet. In the second week a new class
        appeared, account, which comes first in the alphabet. So every old class
        moved up by one, and the examples that were stored in the first week now
        read as other classes. In the measurement below, on 200 histories of ten
        weeks, 205,742 of 400,000 stored examples read as another class at the
        end.
      </p>
      <p>
        <strong>The action to practice:</strong> keep the number of each class in a
        map that only grows. The rule fits in three sentences:
      </p>
      <ul>
        <li>The number of a class is given once, and kept.</li>
        <li>A new class gets the next free number, and no other number moves.</li>
        <li>The map is data: it is saved beside the examples, and beside every model that was trained on them.</li>
      </ul>
      <p>
        <strong>Input.</strong> The classes of the tickets of two weeks, six
        tickets each, as people named them. All of it is inline. The numbers that
        each way gives:
      </p>
      <table>
        <thead><tr><th>class</th><th>week one</th><th>week two, as shipped</th><th>week two, with the rule</th></tr></thead>
        <tbody>
          <tr><td>billing</td><td>0</td><td>1</td><td>0</td></tr>
          <tr><td>bug</td><td>1</td><td>2</td><td>1</td></tr>
          <tr><td>shipping</td><td>2</td><td>3</td><td>2</td></tr>
          <tr><td>account</td><td></td><td>0</td><td>3</td></tr>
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
        Change one behavior. Classes also go away. Bug reports now go to another
        team, and the class bug is retired: no new ticket may carry it. As the
        practice file is written, <code>retire</code> takes the class out of the
        map. But the next free number is the size of the map, so the next new
        class gets a number that another class has. Change <code>retire</code> so
        that the class stays in the map, where its number stays taken, and its
        name goes into the set of retired classes. The file below has the map
        that the worked example saved, <code>retire</code> as shipped, and four
        checks at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> a class that is new after that, returns, gets the number 4
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One line: <code>retired.add(label)</code>. The map is not touched, so
          the size of the map still counts every number that was ever given, and
          an old example with the number 1 can still be read as a bug. The set
          says which classes take no new examples, and{' '}
          <code>numbers_with</code> refuses a label that is in it. In the
          measurement, with the class taken out of the map, two classes ended
          with one number in 145 of 200 histories; with the class kept, in none.
          Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/class_numbers/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own two weeks of tickets. Runs alone.' },
    { path: 'python/src/class_numbers/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until a retired class stays in the map.' },
    { path: 'python/src/class_numbers/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the twelve tickets of the lesson and on small inputs made for one purpose each, and checks the practice variation with four wrong versions of it. The same functions on 200 seeded histories of ten weeks are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/weeks.json', role: 'fixture', language: 'json', source: weeksFixture,
      description: 'The classes of the tickets of the two weeks as the files define them, and the map, the retired class and the new class of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the
        classes of both weeks in the order of the alphabet; that as shipped all
        six examples of the first week read as another class; that with the rule
        the map grew to four classes, the stored numbers are the ones expected,
        and none reads as another class; that a class the map knows gets the
        number it has; that the map comes back from its saved text as it was; and
        what a set, <code>sorted</code>, and <code>index</code> give. Run your
        copy and compare its output with the expected output above; they must
        match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a number that is worked out from the
        data each time. For one batch the result is always the same, which makes
        it look safe. But the next batch has another set of classes, and a number
        that was stored yesterday is read with the list of today. A week in which
        one class has no ticket moves the numbers too: the classes after it move
        down by one.
      </p>
      <p>
        <strong>What shipped, on the same tickets.</strong> The stored numbers
        were 0 1 2 1 0 2 for the first week and 0 2 1 0 3 2 for the second, and
        read with the numbers of the second week, a billing ticket of the first
        week is account, a bug is billing, and a shipping ticket is a bug. With
        the rule the second week is stored as 3 1 0 3 2 1, and all twelve read as
        what they were.
      </p>
      <p>
        <strong>How it was checked.</strong> The measurement is 200 seeded
        histories of ten weeks of 200 tickets, in which new classes appear from
        time to time, and all of it is made up. As shipped, 205,742 of the
        400,000 stored examples read as another class at the end, 51.4 percent,
        and at least one did in 198 of the 200 histories. The two histories that
        lost nothing were lucky: in one no new class appears, and in the other
        the only new class comes last in the alphabet. With the rule no example
        was misread. The same shows in an evaluation: 40,000 predictions of
        stand-in models of the first week, which name the right class nine times
        in ten, are right 92.5 percent of the time when they are read with the
        map that was kept, and 21.1 percent when they are read with the numbers
        of the last week. Nothing about the models has changed.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the two weeks, <code>numbers_as_shipped</code>,{' '}
        <code>numbers_with</code>, <code>names_of</code>, <code>misread</code>,
        two small functions for the lines, and a demonstration. Here is its
        Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong><code>sorted(set(labels))</code>.</strong> A set has each class
          once, and <code>sorted</code> puts them in the order of the alphabet. It
          is a new list for every batch, and that is what moves.
        </li>
        <li>
          <strong><code>classes.index(label)</code></strong> is the place of an
          item in a list: the number as shipped.
        </li>
        <li>
          <strong>A dictionary as a map, and its size as the next number.</strong>{' '}
          <code>label not in number_of</code> asks whether a class is new. The
          numbers given so far run from 0 to one less than{' '}
          <code>len(number_of)</code>, so that size is the next free number.
        </li>
        <li>
          <strong>A function that changes the dictionary it is given.</strong>{' '}
          <code>numbers_with</code> adds to the map, and the caller hands in the
          same map week after week.
        </li>
        <li>
          <strong><code>[None] * n</code>, filled by place.</strong>{' '}
          <code>names_of</code> turns the map around by the numbers, and not by
          the order of the keys, since a saved map may come back in another order.
        </li>
        <li>
          <strong><code>zip</code> with <code>strict=True</code>,</strong>{' '}
          <code>enumerate</code>, and <code>join</code>.
        </li>
        <li>
          <strong><code>json.dumps</code> and <code>json.loads</code>.</strong>{' '}
          The map as text that can be saved, and back.
        </li>
      </ol>
      <p><strong>Trace the twelve tickets</strong> through both ways.</p>
      <table>
        <thead><tr><th></th><th>stored for week one</th><th>stored for week two</th><th>week one, read back</th></tr></thead>
        <tbody>
          <tr><td>as shipped</td><td>0 1 2 1 0 2</td><td>0 2 1 0 3 2</td><td>account, billing, bug, billing, account, bug</td></tr>
          <tr><td>with the rule</td><td>0 1 2 1 0 2</td><td>3 1 0 3 2 1</td><td>billing, bug, shipping, bug, billing, shipping</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The next number is the size of the
        map, which is right as long as nothing is ever taken out of it; the
        practice variation shows what happens when something is. The map is
        changed in place, so one map serves every week and cannot be forgotten at
        a call. And the count of misread examples walks the numbers and the
        labels together with <code>strict=True</code>, so a list that is too
        short is an error and not a smaller count.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> A number that was given out
        is never given again and never changes. The limits: the map has to travel
        with the data and with every model, and a model that is read with another
        map than it was trained with fails in the same way. The numbers follow
        the order in which the classes came, and mean nothing as quantities. A
        class that is renamed, or two classes that are merged, are a change to
        the stored examples and not an edit of the map. And a new class makes the
        last layer of the model one wider, which is a retraining and not a line
        of this file.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ClassNumbersViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. A list gives the three classes of week one with
          their numbers, and six tickets come in, each with its class and the
          number that is stored for it. Then the list of week two as shipped
          appears, with the new class first and every other class one higher, in
          red, and six more tickets. Under each stored number the class that it
          reads as is written: for the six tickets of week one another class than
          it was, in red. Then the lists of the rule appear, in which only the new
          class is added, and under the tickets the numbers that the rule stores,
          each with the class that it reads as, in green. A line shows the map as
          it is saved, and an amber line the map of the practice variation with
          its retired class. Three lines give the results. In motion, the rows of
          each list drop in one after another. Each class of week one glides from
          its row of week one to its row of week two as shipped, one row lower;
          with the rule it glides straight across, to the same row, and the new
          class drops into the next one. Each ticket drops into its column as its
          box grows down from the top, and the results rise in. Rings close on
          what each step points at: red on the classes that moved and the examples
          misread, green on the numbers kept and the examples read right, white on
          the new classes, and amber on the practice variation. Step through with
          the buttons. The figure rests for two minutes before it plays again, and the
          motion setting in the site header can slow or stop it. Every result
          comes from the same functions in the browser and is compared with the
          Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Make the numbers anew from each batch, in the order of the alphabet (what shipped)',
      preferWhen: 'Never for examples that are stored or a model that is kept: only inside one script that encodes, trains, and reads its own outputs in one run.',
      cost: 'On 200 seeded histories, 205,742 of 400,000 stored examples read as another class at the end, and a model that was right 92.5 percent of the time looked 21.1 percent right.',
    },
    {
      name: 'A map that is saved, and only grows (this lesson)',
      preferWhen: 'Examples or models outlive one run, which is nearly always.',
      cost: 'One more file that has to travel with the data and with every model, and numbers in the order in which the classes came, which looks arbitrary to a reader.',
    },
    {
      name: 'Store the name of the class, and give numbers only when a model is trained',
      preferWhen: 'People read the stored examples, or classes are renamed and merged from time to time: a stored name survives any numbering.',
      cost: 'More bytes for every example, and the map is still needed: it is made at training time, and saved with the model to read what the model puts out.',
    },
  ],
};

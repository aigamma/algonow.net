import CodeBlock from '../../src/components/CodeBlock.jsx';
import NewestVersionViz from './visuals/NewestVersionViz.jsx';
import solutionSource from './python/src/newest_version/solution.py?raw';
import starterSource from './python/src/newest_version/starter.py?raw';
import answerSource from './python/src/newest_version/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s help assistant answers from an index of policy documents. When a policy changes, its new
        version is added to the store, and a job keeps the highest version of each document for the index.
        The job compared the versions as text. As text, <code>1.9</code> comes after <code>1.10</code>,
        because the character 9 comes after the character 1. So when the refund policy reached version 1.10,
        with a shorter refund window, the index kept version 1.9, and the assistant went on telling customers
        the old window.
      </p>
      <p>
        <strong>The action to practice:</strong> keep the newest version of each document, with the versions
        compared as numbers. The rule fits in three sentences:
      </p>
      <ul>
        <li>Split a version at its dots, and make a whole number of every part.</li>
        <li>Compare two versions part by part: the first part that differs decides.</li>
        <li>Go through the store once, and keep for each document the entry with the highest version so far.</li>
      </ul>
      <p>
        <strong>Input.</strong> Ten versions of five documents, inline, in the order they were written to the
        store.
      </p>
      <table>
        <thead><tr><th>document</th><th>versions in the store</th></tr></thead>
        <tbody>
          <tr><td>refunds</td><td>1.8, 1.9, 1.10</td></tr>
          <tr><td>shipping</td><td>2.0, 2.1</td></tr>
          <tr><td>privacy</td><td>9, 10</td></tr>
          <tr><td>warranty</td><td>1.2, 1.2.1</td></tr>
          <tr><td>gift-cards</td><td>1.0</td></tr>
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
        Change one behavior. A new version of a policy is written before it is in force. The refund policy
        1.10 starts on January 1, 2027, and today is December 25, 2026: until then the assistant has to
        answer from version 1.9. Write <code>newest_in_force</code>: like <code>newest</code>, and a version
        counts only when its date is not after today. A document that has no version in force yet is left
        out. The file below has the documents, <code>parts</code>, and <code>newest</code> of the worked
        solution, the date from which each version is in force, a version of the new function that does not
        look at the dates, and four checks at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>FROM[(entry[&quot;doc&quot;], entry[&quot;version&quot;])]</code> is the
        date from which a version is in force. The dates are written year, month, day, with two digits for
        the month and the day, so comparing them as text gives the right order. Collect the entries whose
        date is not after today, and hand them to <code>newest</code>.
      </p>
      <p>
        <strong>Expected result.</strong> refunds 1.9, shipping 2.1, which is in force from today, privacy 10,
        and warranty 1.2. gift-cards has no version in force yet, and is left out.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The function collects the entries that are in force and hands them to <code>newest</code>, so the
          rule for the highest version is not written a second time. The date is looked up by a tuple of
          two texts, which works as a key because a tuple cannot change. The dates are compared as text,
          and here that is right: they are written with four digits for the year and two for the month and
          the day, so no part ever gains a digit. Written as 2026-9-25, a day in September would come after
          every day in December, for the reason that 1.9 came after 1.10. The test is <code>&lt;=</code>{' '}
          and not <code>&lt;</code>, because a version is in force on the day it starts. gift-cards drops
          out by itself, because none of its entries is collected. A version that puts it back from the
          newest is caught by the third check. Everything outside the marked region is the practice file
          unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/newest_version/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: ten versions of five documents, parts (a version as a tuple of whole numbers), newest (the highest version of each document), newest_as_text (what shipped), and a demonstration that prints the version each rule puts into the index, how many documents are there with an old version, the two comparisons of 1.9 and 1.10, the two answers about refunds, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/newest_version/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s documents, parts, and newest, the date from which each version is in force, a newest_in_force that does not look at the dates, and four checks for it. Prints NOT OK until only the versions in force today count.' },
    { path: 'python/src/newest_version/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks parts and the versions it refuses, the order of text against the order of tuples, the newest version of each document against a choice made by padding the parts with zeros, that the order of the store does not matter, that the first of two equal versions is kept, that a bad version stops the job, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/documents.json', role: 'fixture', language: 'json',
      description: 'The ten versions exactly as the lesson files define them, with the dates and the day of the practice variation; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further document stores that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further store; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the newest refund policy is
        1.10 and the newest privacy policy is 10; a version with one more part, 1.2.1, is later than 1.2; and
        five documents come out. Run your copy and compare its output with the expected output above; they
        must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a version that is not whole numbers with dots between them:{' '}
        <code>v2</code>, <code>1.x</code>, an empty text, a space in front. <code>parts</code> raises a{' '}
        <code>ValueError</code> that quotes the version, and <code>newest</code> lets that stop the job, even
        when the bad version is the only one of its document. What shipped takes any text, and never
        complains.
      </p>
      <p>
        <strong>What shipped, on the same store.</strong> Two of the five documents are in the index with an
        old version: refunds with 1.9, and privacy with 9. That holds in every order in which the store is
        read. For a customer it is the difference between &quot;Refunds within 30 days.&quot; and
        &quot;Refunds within 14 days.&quot;
      </p>
      <p>
        <strong>How it was checked.</strong> The order of the tuples equals an order found by hand, part by
        part, and one found by padding every part with zeros, for three thousand seeded random pairs of
        versions. In a simulated store of a thousand documents with 6,924 versions, whose histories grow the
        way real ones do, <code>newest</code> finds the last version of every history in whatever order the
        store is read. Text comparison keeps an old version of 167 of the thousand. And it is right for all
        775 documents in which no part has gained a digit yet. That is why the mistake passes every test on
        the day it is written, and waits.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: ten entries, a function for one version, the choice of the newest, the
        choice that shipped, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>Text is compared character by character.</strong>{' '}
          <code>&quot;1.9&quot; &gt; &quot;1.10&quot;</code> is <code>True</code>. The first two characters
          are the same, and then 9 is compared with 1. The length does not count, and neither does the
          number that the characters spell.
        </li>
        <li>
          <strong>Splitting a text.</strong> <code>&quot;1.10&quot;.split(&quot;.&quot;)</code> is the list{' '}
          <code>[&quot;1&quot;, &quot;10&quot;]</code>.
        </li>
        <li>
          <strong>isdecimal before int.</strong> <code>piece.isdecimal()</code> is true when every character
          is a digit and there is at least one. It comes before <code>int</code>, so that a bad version gets
          a message of its own, and because <code>int</code> alone would let a space pass.
        </li>
        <li>
          <strong>A tuple from a list.</strong> <code>tuple(numbers)</code> turns the list into a tuple,
          which cannot be changed afterwards.
        </li>
        <li>
          <strong>Tuples are compared part by part.</strong> <code>(1, 9) &lt; (1, 10)</code>: the first
          parts are equal, so the second parts decide. A tuple that runs out first is the smaller, so{' '}
          <code>(1, 2) &lt; (1, 2, 1)</code>.
        </li>
        <li>
          <strong>A dictionary that keeps the best.</strong> <code>best</code> maps a document to the entry
          kept so far. The first entry of a document is kept, and a later one replaces it only when its
          version is higher.
        </li>
        <li>
          <strong>or stops early.</strong> In <code>name not in best or ...</code>, Python does not look at
          the right side when the left side is true. That is why the version is worked out on a line of its
          own first: every version is checked, also the only one of a document.
        </li>
        <li>
          <strong>A text with its quotes.</strong> <code>{'{version!r}'}</code> writes the version as Python
          would write it in code, quotes included, so an empty version shows as <code>&apos;&apos;</code>.
        </li>
        <li>
          <strong>Quotes inside quotes.</strong> The line that prints the two comparisons is an f-string in
          single quotes, so that it can hold double quotes.
        </li>
      </ol>
      <p><strong>Trace the three refund entries</strong> through both rules.</p>
      <table>
        <thead><tr><th>entry</th><th>as a tuple</th><th>higher than the best so far?</th><th>best so far</th><th>as text, higher?</th><th>best as shipped</th></tr></thead>
        <tbody>
          <tr><td>1.8</td><td>(1, 8)</td><td>the first entry</td><td>1.8</td><td>the first entry</td><td>1.8</td></tr>
          <tr><td>1.9</td><td>(1, 9)</td><td>yes: 9 is above 8</td><td>1.9</td><td>yes: 9 comes after 8</td><td>1.9</td></tr>
          <tr><td>1.10</td><td>(1, 10)</td><td>yes: 10 is above 9</td><td>1.10</td><td>no: 1 comes before 9</td><td>1.9</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> A version becomes a tuple and not a decimal number: read as a
        number, 1.10 is 1.1, which is below 1.9 as well. The store is read once, and nothing is kept but the
        best entry of each document, so no sort is needed. Of two entries with the same version the first
        stays, so that the result is the same on every run. A bad version stops the job: an index built on a
        guess about a version is worse than a job that fails. And <code>newest_as_text</code> stays in the
        file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Compare things as what they are. A version is a row of
        numbers, and a text that spells them has an order of its own. The limits: versions are not always
        numbers with dots. A version such as 2.0-beta or v3 is refused here, and needs a rule of its own.
        To this function 1.0 and 1 are different, because (1, 0) is later than (1,). The highest version is
        the newest only as long as versions are given out in order: a fix to an old line, 1.9.1 written
        after 1.10, has a later date and a lower version, so decide which of the two you mean. Newest is not
        the same as in force, which is the practice below. And this function says what should be in the
        index. Something still has to take the old chunks out.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <NewestVersionViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own documents at a reading pace: about thirty seconds in
          all. First the store appears: five documents, each with its versions dropping into place. Then the
          versions 1.9 and 1.10 are compared twice, with a white bracket walking from pair to pair and staying
          on the pair that decides. On the left as text, one character under the other: two pairs are the
          same, and at the third, 9 comes later than 1. On the right as numbers, one part under the other:
          1 and 1 are the same, and 9 is earlier than 10. Then the version that shipped to the index for each
          document is copied out of the store and travels along its row into the amber column, in red where it
          is an old one, and the newest travels into the green column. Two lines below give what the assistant
          would say about refunds from each. The last step sends the versions that are in force today into a
          third column, for the practice variation. Step through with the
          buttons. The figure rests for two minutes before it plays again, and the motion setting in the
          site header can slow or stop it. Every result comes from the same functions run in the browser
          and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Compare versions as text (what shipped)',
      preferWhen: 'Every part of every version has the same number of digits and always will, as with dates written year, month, day.',
      cost: 'It is right until a part gains a digit. Here that is 2 of 5 documents, and 167 of a thousand in the simulated store, with nothing to warn of it.',
    },
    {
      name: 'Compare versions as tuples of whole numbers (this lesson)',
      preferWhen: 'Versions are whole numbers with dots between them, however many parts they have.',
      cost: 'It refuses every other way of writing a version, so a store that holds v2 or 2.0-beta needs a rule for those first.',
    },
    {
      name: 'Write versions with a fixed number of digits, such as 1.09 and 1.10',
      preferWhen: 'You decide how versions are written, and the order of text is all that the tools downstream can use.',
      cost: 'The width has to be chosen before it is needed: with two digits, the order of text breaks again at 1.100. In the simulated store two digits are enough for every document.',
    },
  ],
};

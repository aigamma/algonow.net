import CodeBlock from '../../src/components/CodeBlock.jsx';
import StrictDecodeViz from './visuals/StrictDecodeViz.jsx';
import solutionSource from './python/src/strict_decode/solution.py?raw';
import starterSource from './python/src/strict_decode/starter.py?raw';
import answerSource from './python/src/strict_decode/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import recordsFixture from './python/fixtures/records.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();
// The two signs of the lesson, written by their numbers so that this file stays plain ASCII.
const CAFE = 'caf\u00e9';
const EURO = '\u20ac';

export const content = {
  brief: (
    <>
      <p>
        Orbit's support tickets come from two helpdesks, as bytes. The new one writes UTF-8.
        The old one writes Windows-1252, in which a letter with an accent is a single byte. The
        loader that shipped read everything as UTF-8 and told Python to ignore what it could
        not decode. Every accented letter and every euro sign from the old helpdesk vanished
        without a word: {CAFE} became caf, and a price of 20 {EURO} lost its euro sign. The
        model was trained on those texts, and nobody knew how many there were.
      </p>
      <p>
        <strong>The action to practice:</strong> decode strictly, and count what is not UTF-8.
        The rule fits in three sentences:
      </p>
      <ul>
        <li>A record is read as UTF-8 strictly: bytes that are not UTF-8 raise an error, and nothing is dropped.</li>
        <li>A record that fails is read with the second encoding that is known, strictly too.</li>
        <li>A record that fits neither is set aside with its bytes untouched, and every kind is counted.</li>
      </ul>
      <p>
        <strong>Input.</strong> Seven records as bytes, and the two encodings in the order in
        which they are tried. All of it is inline.
      </p>
      <table>
        <thead><tr><th>the word {CAFE}, as bytes</th><th>as shipped</th><th>by the rule</th></tr></thead>
        <tbody>
          <tr><td>from the new helpdesk: 63 61 66 c3 a9</td><td>{CAFE}</td><td>{CAFE}, read as utf-8</td></tr>
          <tr><td>from the old helpdesk: 63 61 66 e9</td><td>caf</td><td>{CAFE}, read as cp1252</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Expected output.</strong> <code>python solution.py</code> prints exactly this. The file holds its own
        input, so nothing else is needed. The texts are printed with <code>ascii()</code>,
        which writes a sign outside plain letters by its number: <code>\xe9</code> is the
        accented letter of {CAFE}, and <code>\u20ac</code> is the euro sign.
      </p>
      <pre className="expected-output"><code>{expectedOutput}</code></pre>
    </>
  ),

  starter: (
    <>
      <p>
        Change one behavior. The new helpdesk begins every export file with a byte order mark:
        three bytes that say that the file is UTF-8. Read as plain UTF-8, they become one
        invisible character at the start of the first record. As the practice file is written,{' '}
        <code>text_of</code> reads plain UTF-8, so the first ticket of a file has an id that
        matches nothing. Change <code>text_of</code> so that a mark at the start is skipped,
        and nothing else is. The file below has four records of one file, the ids that are
        known, <code>text_of</code> as shipped, and four checks at the bottom; as shipped it
        prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> The encoding <code>"utf-8-sig"</code> reads UTF-8 and skips a
        mark at the start, if there is one.
      </p>
      <p>
        <strong>Expected result.</strong> 3 of 4 ids are known.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One word changes: the name of the encoding. There are three mistakes to look for.
          Cutting the first sign off every record spoils every record that has no mark. Taking
          every mark out of the text also takes out one that stands in the middle, where it is
          text. And <code>lstrip</code> with the three bytes looks right and is not: it takes
          any of the three bytes off the start, one by one, so it breaks a record that begins
          with another character that starts with the same byte. On the 7,938 sound records of
          the new helpdesk, in 80 files of 100, the first record of all 80 files is wrong as
          the practice file ships; with the change none is, and the other 7,858 records are
          the same both ways. Everything outside the marked region is the practice file
          unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/strict_decode/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: seven records as bytes, ignoring (what shipped: UTF-8 with errors ignored), decode (each known encoding tried strictly, in order, or None), and a demonstration that counts each kind. Runs alone.' },
    { path: 'python/src/strict_decode/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: four records of a file that begins with a byte order mark, the ids that are known, text_of as shipped, and four checks. Prints NOT OK until a mark at the start is skipped.' },
    { path: 'python/src/strict_decode/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every record against one read by hand, with UTF-8 by its own rules and Windows-1252 from its table, the order of the two encodings, the record that fits neither, the limits of the rule, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The measurement of what shipped on seeded records is in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/records.json', role: 'fixture', language: 'json', source: recordsFixture,
      description: 'The records, as hex, and the encodings exactly as solution.py defines them, sixty seeded byte strings that hold the animation to Python, and the records of the practice file; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: as shipped
        the accented letter is gone; by the rule the same bytes are read with the second
        encoding; the same word in UTF-8 is read with the first; a byte that fits neither sets
        its record aside; and the counts are 3 bytes dropped as shipped, and 4, 2, and 1
        records by the rule. Run your copy and compare its output with the expected output
        above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is an error that is switched off. With errors
        ignored, a failure becomes a loss that leaves no trace.
      </p>
      <p>
        <strong>What shipped, on the same records.</strong> As shipped 3 bytes are dropped
        without a word, one from each of three records. By the rule 4 records are read as
        utf-8 and 2 as cp1252, 1 is set aside, and no byte is dropped.
      </p>
      <p>
        <strong>How it was checked.</strong> Every record is compared with one read by hand:
        UTF-8 by its own rules, byte by byte, and Windows-1252 from its table. The measurement
        is a seeded world of 10,000 records: 8 in 10 from the new helpdesk, the others from
        the old one, 3 in 10 with a word outside plain ASCII, and 54 that are damaged on the
        way by one byte that does not belong. Its shares are made up. As shipped 650 records
        come out wrong, among them all 645 sound records of the old helpdesk that hold such a
        word, and 1,335 bytes are dropped. By the rule no sound record comes out wrong: 9,301
        are read as utf-8 and 697 as cp1252. The limits are measured too. The second encoding
        reads almost any bytes: of the 54 damaged records only 2 are set aside, and 52 pass
        as cp1252 and come out wrong, where what shipped put 49 of the 54 right by accident,
        since the byte that it dropped was the one that did not belong. With the two encodings
        tried the other way round, 2,126 records come out wrong. And where each record says
        which helpdesk it is from, reading it strictly with the encoding of that helpdesk is
        better still: 9,946 right; 44 set aside, which is every damaged record of the new
        helpdesk; and 10 wrong, the damaged records of the old one.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the records, the encodings, <code>ignoring</code>,{' '}
        <code>decode</code>, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>Bytes.</strong> <code>{'b"caf\\xe9"'}</code> is four bytes, and{' '}
          <code>\xe9</code> is one byte, written by its number. Bytes are not text until they
          are decoded.
        </li>
        <li>
          <strong>decode.</strong> <code>data.decode("utf-8")</code> turns bytes into text,
          and raises a <code>UnicodeDecodeError</code> when they are not UTF-8.
        </li>
        <li>
          <strong>errors="ignore".</strong> With it, <code>decode</code> drops what it cannot
          read and raises nothing. This is what shipped.
        </li>
        <li>
          <strong>A loop over a tuple.</strong> <code>for encoding in ENCODINGS</code> tries
          the encodings in their order.
        </li>
        <li>
          <strong>try, except, and pass.</strong> The decode is tried; on the error,{' '}
          <code>pass</code> does nothing, and the loop goes on to the next encoding.
        </li>
        <li>
          <strong>return inside the loop.</strong> The first encoding that fits ends the
          function, with the text and the name of the encoding.
        </li>
        <li>
          <strong>None as a result and as a key.</strong> <code>return None, None</code> for
          a record that fits neither, and <code>counts[None]</code> counts those.
        </li>
        <li>
          <strong>ascii.</strong> <code>ascii(text)</code> shows a text with every sign
          outside plain ASCII by its number, so the output prints the same on every screen.
        </li>
        <li>
          <strong>assert with a message.</strong> Five facts about the result are checked
          before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace one record</strong> both ways: the order of {CAFE} from the old helpdesk, 24 bytes.</p>
      <table>
        <thead><tr><th>step</th><th>as shipped</th><th>by the rule</th></tr></thead>
        <tbody>
          <tr><td>read as UTF-8</td><td>the byte e9 does not decode, and is dropped</td><td>the byte e9 does not decode: an error</td></tr>
          <tr><td>what follows</td><td>nothing: the read goes on</td><td>the next encoding is tried: cp1252 reads all 24 bytes</td></tr>
          <tr><td>the text</td><td>caf order not delivered</td><td>{CAFE} order not delivered</td></tr>
          <tr><td>what is known afterwards</td><td>nothing</td><td>one more record that was not UTF-8</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> UTF-8 is tried first, because it refuses nearly
        everything that is not UTF-8, while Windows-1252 reads nearly any bytes: tried the
        other way round, every UTF-8 record with an accent would be read wrongly, and without
        an error. Both reads are strict, so that nothing is dropped. A record that fits neither
        gets <code>None</code>, and its bytes stay as they are, for someone to look at. Every
        kind is counted, because a count that jumps is the first sign of a change upstream.
        And <code>ignoring</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Let a failure be a failure: catch it,
        decide what to do, and count it, and never switch it off. The limits: the second
        encoding reads almost any bytes, so a damaged record passes as it. Which second
        encoding is the right one has to be known: the same byte is a euro sign in
        Windows-1252 and a control sign in Latin-1. A record that holds both ways of writing
        is read wrongly as a whole. And where each record says where it comes from, read it
        with the encoding of its source.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <StrictDecodeViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own records at a reading pace: about
          thirty-one seconds in all. The seven records come in as the loader that shipped
          reads them, and nothing looks broken. Then a red mark appears at each place where a
          byte was dropped, with the byte under it. Then the rule reads each record strictly
          as UTF-8: four fit, and three do not. Those three are read with the second
          encoding: two fit, with the signs that were lost back in green, and one fits neither
          and is set aside. A tally counts each kind. Lines at the bottom give both results
          and the result of the practice variation. In motion, each record drops into its
          row as it fades in, each red mark grows down from its top as its byte drops in
          under it, each read drops in as it comes, and rings close on the parts that make
          each point: the three dropped bytes in turn, the three records that raise an error,
          each sign that comes back, each count with the rows or bytes it counts, and in the
          results what is gone, that nothing is, and the ids known. Step through with the
          buttons. The figure
          rests for two minutes before it plays again, and the motion setting in the site
          header can slow or stop it. Every result comes from the same rules run in the
          browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'UTF-8 with errors ignored (what shipped)',
      preferWhen: 'The text is looked at once and thrown away, and a missing sign does no harm.',
      cost: 'Every byte that is not UTF-8 is gone without a trace: 650 of 10,000 seeded records came out wrong, with all 645 sound records of the old helpdesk that hold an accented word among them.',
    },
    {
      name: 'Strict UTF-8, then a second known encoding, then set aside (this lesson)',
      preferWhen: 'The bytes come from a few known sources, and a record does not say which one it is from.',
      cost: 'The second encoding reads almost any bytes: of 54 damaged records 52 passed as Windows-1252 and came out wrong, and 2 were set aside.',
    },
    {
      name: 'UTF-8 with errors replaced by a mark',
      preferWhen: 'The loss has to be seen and cannot be repaired: a mark in the text can be searched for and counted.',
      cost: 'The letters are still lost: 699 records carried a mark, 1,335 marks in all.',
    },
  ],
};

import CodeBlock from '../../src/components/CodeBlock.jsx';
import TextKeysViz from './visuals/TextKeysViz.jsx';
import solutionSource from './python/src/text_keys/solution.py?raw';
import starterSource from './python/src/text_keys/starter.py?raw';
import answerSource from './python/src/text_keys/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

// The names as they look on a screen. They are written here with escapes, as in the Python file,
// so that this source holds exactly the characters that the lesson is about.
const LOOKS = [
  ['c01', 'Jos\u00e9 Pe\u00f1a', 'each letter with its accent is one character'],
  ['c02', 'Jose\u0301 Pen\u0303a', 'the accents are characters of their own, after their letters'],
  ['c03', 'JOS\u00c9 PE\u00d1A', 'capitals'],
  ['c04', 'Zo\u00eb Lambert', ''],
  ['c05', 'Zo\u00eb\u00a0Lambert', 'a no-break space between the words, copied from a web page'],
  ['c06', 'J\u00f6rg Wei\u00df', ''],
  ['c07', 'J\u00d6RG WEISS', 'capitals from an older system: the sharp s became SS'],
  ['c08', 'J\u00f6rg Wei\u00df', 'two spaces before, two between, and one after'],
  ['c09', 'Griffin Shaw', ''],
  ['c10', 'Gri\ufb03n Shaw', 'one character for the three letters ffi, out of a PDF'],
  ['c11', 'Max Berg', ''],
  ['c12', 'max berg', 'small letters, and a space at the end'],
];

export const content = {
  brief: (
    <>
      <p>
        Orbit splits its fine-tuning set by customer, so that no customer is on both sides of the
        split. The name of the customer is typed by agents in two tools, and some names come out of
        invoices. The key that shipped was the name without outer spaces and in lower case. Twelve
        conversations of five customers were counted as ten customers, and a customer who is counted
        twice can land on both sides.
      </p>
      <p>
        <strong>The action to practice:</strong> before a text is used as a key, bring it into one
        shape. The rule fits in three sentences:
      </p>
      <ul>
        <li>Bring the text into one Unicode form, so that an accent joins its letter and another shape of a character becomes the plain one.</li>
        <li>Fold the case with <code>casefold</code>, and squeeze the spaces.</li>
        <li>Use the key for matching only: what people read stays as it was typed.</li>
      </ul>
      <p>
        <strong>Input.</strong> Twelve conversations, each with the name of the customer as exported,
        inline. In the file the names are written with escapes, so that every character can be seen.
        This is how they look, and what the text holds:
      </p>
      <table>
        <thead><tr><th>id</th><th>as it looks</th><th>what the text holds</th></tr></thead>
        <tbody>
          {LOOKS.map(([id, name, holds]) => (
            <tr key={id}><td>{id}</td><td>{name}</td><td>{holds}</td></tr>
          ))}
        </tbody>
      </table>
      <p>
        <strong>Expected output.</strong> <code>python solution.py</code> prints exactly this. The file holds its own
        input, so nothing else is needed. <code>ascii</code> prints a text with every character
        outside the plain ones as its number, which is how a difference that a screen hides is shown:
      </p>
      <pre className="expected-output"><code>{expectedOutput}</code></pre>
    </>
  ),

  starter: (
    <>
      <p>
        Change one behavior. Three more conversations arrive. Their names hold characters that
        cannot be seen, and that the key keeps: a byte order mark from the start of a file, a
        zero-width space, and a soft hyphen. As the practice file is written, <code>visible</code>{' '}
        gives a text back as it came, and the fifteen conversations are counted as eight customers.
        Change it so that it removes every character that is listed in <code>INVISIBLE</code>. The
        file below has the names, the list, the three steps of the key, <code>visible</code> as
        shipped, a <code>key</code> that calls it first, and four checks at the bottom; as shipped it
        prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>replace</code> gives a copy of a text with every occurrence of
        one piece swapped for another, and the other piece can be the empty text.
      </p>
      <p>
        <strong>Expected result.</strong> Fifteen conversations, five customers.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          A loop over the list, and one <code>replace</code> for each mark. A text cannot be
          changed in place, so each <code>replace</code> gives a new text, and the name{' '}
          <code>text</code> is pointed at it. With the marks gone, the three new names have the keys
          of Max Berg, of the second customer, and of Griffin Shaw, and the fifteen conversations are
          five customers again. There are three mistakes to look for: cleaning only the ends of the
          text, which misses a mark between two letters; removing the first occurrence of a mark and
          not every one; and keeping plain characters only, which takes the accents away with the
          marks. The step runs first, before the form, because a mark between a letter and its accent
          would keep the two apart. And the list is short on purpose: some characters that cannot be
          seen are needed by the scripts that use them, so only the ones that are named are removed.
          Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/text_keys/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: twelve names written with escapes, key_shipped (what shipped: outer spaces removed, lower case), one_form (one Unicode form), fold_case (casefold, and the form once more), squeeze (one space between words), key (the three steps, one after the other), group (the ids under each key), and a demonstration that prints the key of every name both ways and the customers that each way counts. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/text_keys/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the names, three more that hold characters that cannot be seen, the list of those characters, the three steps, visible as shipped, a key that calls it first, and four checks. Prints NOT OK until visible removes every listed character and nothing else.' },
    { path: 'python/src/text_keys/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks that the files and their output are plain characters only, what the shipped key keeps apart, each of the three steps with a text that shows why it is needed, the key of every name, every pair of forty texts against a longer recipe that takes texts apart where the lesson joins them, the limits of the key, a tempting key that empties names in other scripts, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/names.json', role: 'fixture', language: 'json',
      description: 'The twelve names exactly as solution.py defines them, with the three names and the list of the practice variation; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of twelve names, that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of names; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: what shipped counts
        ten customers and the rule five; a name with its accent apart and the same name in capitals
        have one key; and for what shipped those are two names. Run your copy and compare its output
        with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is the second conversation. Its name looks like the first
        on any screen, and it is not the same text: it has eleven characters where the first has
        nine, because each accent is a character of its own. <code>==</code> says that the two
        differ, and so does a dictionary.
      </p>
      <p>
        <strong>What shipped, on the same names.</strong> Ten groups for five customers. Trimming outer spaces and
        converting to lower case bring together two pairs: the capitals of the first name, and
        the last name with a space at its end. The other differences stay.
      </p>
      <p>
        <strong>How it was checked.</strong> Every key is compared with one found another way: a
        longer recipe that takes each text apart into its pieces, where the lesson joins them. The
        two agree on which texts match for all 1,600 pairs of forty texts, and for 40,000 seeded
        pairs of names typed in other ways. Seven ways of typing a name differently were tried
        20,000 times, alone and two at a time, and every result has the key of the name. Then 300
        seeded customers with 1,337 conversations, the name typed another way in 366 of them. What
        shipped counts 541 customers, and 169 of the 300 more than once. Split in two by a hash of
        the key, with one key in five for testing, 71 customers have conversations on both sides.
        With the rule there are 300 keys, and no customer is on both sides.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: twelve names, what shipped, the three steps, the key, the
        grouping, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>An escape in a text.</strong> <code>{'"\\u00e9"'}</code> is one character, written
          by its number. The file uses escapes so that nothing in it has to be guessed.
        </li>
        <li>
          <strong>ascii.</strong> <code>ascii(name)</code> gives a text as Python would write it,
          with every character outside the plain ones as an escape.
        </li>
        <li>
          <strong>import, and a function of a module.</strong>{' '}
          <code>unicodedata.normalize(&quot;NFKC&quot;, text)</code> comes with Python, and the first
          value names the form.
        </li>
        <li>
          <strong>casefold.</strong> <code>text.casefold()</code> is made for comparing. It turns a
          sharp s into ss, and <code>lower</code> does not.
        </li>
        <li>
          <strong>split and join.</strong> <code>text.split()</code> gives the words without any
          space, and <code>{'" ".join(...)'}</code> puts one space between them.
        </li>
        <li>
          <strong>A call inside a call.</strong> <code>squeeze(fold_case(one_form(text)))</code> is
          read from the inside out: the form first, the squeeze last.
        </li>
        <li>
          <strong>A function as a value.</strong> <code>group(RECORDS, key)</code> hands the
          function over without calling it, and <code>group</code> calls it for each name.
        </li>
        <li>
          <strong>setdefault.</strong> <code>groups.setdefault(k, [])</code> gives the list that is
          under the key, and puts an empty one there first when there is none.
        </li>
        <li>
          <strong>Two names in a for.</strong> <code>for record_id, name in records</code> takes
          each pair apart.
        </li>
        <li>
          <strong>A width in an f-string.</strong> <code>{'{ascii(name):<26}'}</code> pads the text
          to 26 places, so that the next column starts in line.
        </li>
      </ol>
      <p><strong>Trace three names</strong> through the three steps. Watch what each step changes.</p>
      <table>
        <thead><tr><th>name as exported</th><th>one form</th><th>case folded</th><th>spaces squeezed</th></tr></thead>
        <tbody>
          <tr><td><code>{"'Jose\\u0301 Pen\\u0303a'"}</code></td><td><code>{"'Jos\\xe9 Pe\\xf1a'"}</code></td><td><code>{"'jos\\xe9 pe\\xf1a'"}</code></td><td><code>{"'jos\\xe9 pe\\xf1a'"}</code></td></tr>
          <tr><td><code>{"'J\\xd6RG WEISS'"}</code></td><td><code>{"'J\\xd6RG WEISS'"}</code></td><td><code>{"'j\\xf6rg weiss'"}</code></td><td><code>{"'j\\xf6rg weiss'"}</code></td></tr>
          <tr><td><code>{"'max berg '"}</code></td><td><code>{"'max berg '"}</code></td><td><code>{"'max berg '"}</code></td><td><code>{"'max berg'"}</code></td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The form is the one that also replaces other shapes of
        a character, because names arrive with a no-break space, with one character for ffi, and
        with the wide letters of an East Asian keyboard. The form is applied before the folding and
        once more after it: before, so that a sign that stands for capitals is replaced first, and
        after, because folding can leave a few characters in pieces. The case is folded with{' '}
        <code>casefold</code> and not with <code>lower</code>, or a sharp s and SS stay apart. The
        key is three small functions, so that each step can be checked alone. And{' '}
        <code>key_shipped</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Before a text becomes a key in a dictionary, a
        set, a join, or a split by group, bring it into one form, fold its case, and squeeze its
        spaces. The limits: the key can bring together two names that differ for their owners, as
        a sharp s and ss do. It keeps apart a name and the same name without its accent, a letter
        and a letter of another script that looks like it, and a text with a character that cannot
        be seen, which is the practice variation. The key loses shapes, so it is never shown to
        anybody. And where the source has an id for the customer, the id is the better key.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <TextKeysViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own twelve names at a reading pace: about
          thirty-one seconds in all. The names slide into a list as <code>ascii</code> prints them.
          A first column of numbers is written in from the top down, the group of each name as
          shipped: ten groups, and only the last customer is in one. Then the three steps of the key
          are taken one by one. The text of each name is shown after the step, with the changed ones
          standing out, and a new column gives its group: nine groups after the form, seven after the
          folding, five after the squeeze. A number is green when its group holds the whole customer,
          and red when the customer is in more than one. Beside each column, a line is drawn down that
          joins the names sharing a key, with a short arm to each of them, so the lines grow and join
          more names at every step. Lines at the bottom give the two totals, and the last step
          gives the result of the practice variation. Step through with the buttons. The figure
          rests for two minutes before it plays again, and the motion setting in the site header can
          slow or stop it. Every result comes from the same functions run in the browser and is
          compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Outer spaces removed and lower case (what shipped)',
      preferWhen: 'The texts are plain letters from one tool, such as codes or tags picked from a fixed list.',
      cost: 'Every difference that cannot be seen makes a new key: ten groups for five customers here, and in the simulated set 541 for 300, with 71 customers on both sides of the split.',
    },
    {
      name: 'One form, case folded, spaces squeezed (this lesson)',
      preferWhen: 'Names or titles are typed by people in several tools, and are used to group, to join, or to remove duplicates.',
      cost: 'It can bring together two names that differ for their owners, as a sharp s and ss do, and it does not find a missing accent or a typing error.',
    },
    {
      name: 'Keep the plain letters only',
      preferWhen: 'Never for names. It looks thorough, because a name and the same name without its accents get one key.',
      cost: 'Every name in another script becomes the empty key, and all of those customers are counted as one: a Greek name and two Chinese names in the tests.',
    },
  ],
};

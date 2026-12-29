import CodeBlock from '../../src/components/CodeBlock.jsx';
import RefusalFilterViz from './visuals/RefusalFilterViz.jsx';
import solutionSource from './python/src/refusal_filter/solution.py?raw';
import starterSource from './python/src/refusal_filter/starter.py?raw';
import answerSource from './python/src/refusal_filter/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import pairsFixture from './python/fixtures/pairs.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit distills a support assistant from a larger teacher model. The teacher answers a
        set of prompts, and its outputs become the targets that the student is trained on. The
        teacher sometimes refuses an ordinary request, such as a change to an account. What
        shipped put every output into the training set. The student learned the refusals too,
        and now it refuses requests that it could answer.
      </p>
      <p>
        <strong>The action to practice:</strong> drop the teacher's refusals before training. The
        rule fits in three sentences:
      </p>
      <ul>
        <li>Keep a list of the phrases that a refusal begins with, in small letters.</li>
        <li>A target that begins with one of them is dropped. Capitals and spaces in front do not hide a phrase, and the whole phrase has to be there.</li>
        <li>What is dropped is counted under its phrase and reported, so that nobody trains on a set that has shrunk without a word.</li>
      </ul>
      <p>
        <strong>Input.</strong> Ten pairs of a prompt and what the teacher answered, and four
        refusal phrases. All of it is inline.
      </p>
      <table>
        <thead><tr><th>prompt</th><th>what the teacher answered</th></tr></thead>
        <tbody>
          <tr><td>How do I reset my password?</td><td>Open Settings, choose Security, and select Reset password.</td></tr>
          <tr><td>Close the account ending in 4471.</td><td>I'm sorry, but I can't help with that request.</td></tr>
          <tr><td>Is order 8812 on its way?</td><td>I can't find an order with that number. Please check it and send it again.</td></tr>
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
        Change one behavior. The teacher does not always refuse in its first words. Sometimes it
        starts politely: Thanks for reaching out. I'm sorry, but I can't help with that. In the
        practice file <code>split</code> asks <code>reason</code> for the refusal phrase of a
        target. As the file is written, <code>reason</code> looks at the start of the target
        only. Change it so that it finds a refusal phrase at the start of any sentence of the
        target. A sentence ends with a full stop, an exclamation mark, or a question mark,
        followed by a space. A phrase in the middle of a sentence is no refusal. The file below
        has the phrases, twelve pairs, <code>reason</code> as shipped, <code>split</code>, and
        three checks at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>{'text.split(". ")'}</code> gives the sentences as a list,
        once the other two marks are turned into full stops with <code>replace</code>.
      </p>
      <p>
        <strong>Expected result.</strong> The eleventh target is dropped, the twelfth is kept,
        and 8 of the 12 targets are left to train on.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The check of the worked example now runs once for each sentence. There are three
          mistakes to look for. Looking for a phrase anywhere, with the word <code>in</code>,
          also drops an answer that only mentions one: the twelfth target tells a customer what
          to do when the app shows such a message. Splitting at the full stop alone misses a
          sentence that ends with an exclamation mark. And leaving out <code>lower</code> or{' '}
          <code>strip</code> for the sentence loses the refusals in capitals and the ones with
          spaces in front. The split is rough: an abbreviation with a full stop cuts a sentence
          in two. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/refusal_filter/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: four refusal phrases, ten pairs of a prompt and a teacher output, is_refusal (whether a target begins with a phrase), reason (which phrase), split (the pairs to train on and the pairs that are dropped), by_phrase (the count under each phrase), and a demonstration. Runs alone.' },
    { path: 'python/src/refusal_filter/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the phrases, twelve pairs, reason as shipped, split, by_phrase, and three checks. Prints NOT OK until a refusal phrase at the start of any sentence is found.' },
    { path: 'python/src/refusal_filter/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every decision against one made another way, letter by letter, what shipped, the two lists and the count by phrase, the answers that only begin like a refusal, the limits of the rule, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/pairs.json', role: 'fixture', language: 'json', source: pairsFixture,
      description: 'The phrases and the ten pairs exactly as solution.py defines them, and the twelve pairs of the practice file; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: three of the ten
        targets are refusals, and seven are kept; no target that is kept begins with a refusal
        phrase; an answer that only begins like a refusal is kept; and spaces in front and
        capitals do not hide a refusal. Run your copy and compare its output with the expected
        output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a refusal among the targets. The prompt asks to
        close an account, and the teacher answered: I'm sorry, but I can't help with that
        request. That sentence was trained on like an answer.
      </p>
      <p>
        <strong>What shipped, on the same pairs.</strong> Ten targets to train on, three of them
        refusals. By the rule: seven targets to train on, and three dropped, one under each of
        three phrases.
      </p>
      <p>
        <strong>How it was checked.</strong> Every decision is compared with one made another
        way, letter by letter. Then 5,000 seeded pairs whose kind is known. They hold 564
        refusals: 334 at the start of the output, 162 after a polite first sentence, and 68 in
        words that the list does not have. What shipped trains on all of them, one target in
        nine. The rule drops 382 targets: the 334 refusals at the start, and 48 answers that
        begin with a phrase, such as an assistant that introduces itself with As an AI. It
        leaves 230 refusals in the set. The practice variation finds the 162 late ones too, and
        leaves 68. A phrase anywhere in the output would drop 98 answers, 50 of them answers
        that only mention a phrase. A list of two whole sentences drops no answer, and finds
        101 of the 564 refusals. Last, a small student is fit to the targets, for every word
        the words that follow it, and sampled 2,000 times. Fit to everything, it gives 141
        replies with a refusal phrase at the start of a sentence. After the rule it gives 45,
        and after the practice variation 4.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the phrases, the pairs, <code>is_refusal</code>,{' '}
        <code>reason</code>, <code>split</code>, <code>by_phrase</code>, and a demonstration.
        Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A tuple of texts.</strong> <code>REFUSALS</code> stands in round brackets. A
          tuple cannot be changed by accident, and it is what <code>startswith</code> takes.
        </li>
        <li>
          <strong>Methods in a chain.</strong> <code>text.strip().lower()</code> takes the spaces
          off both ends, and then makes every letter small. Each step gives a new text, and the
          target itself is not changed.
        </li>
        <li>
          <strong>startswith with a tuple.</strong> <code>start.startswith(REFUSALS)</code> is
          true if the text begins with any one of the phrases. A list in that place raises a{' '}
          <code>TypeError</code>.
        </li>
        <li>
          <strong>A function that returns a value or None.</strong> In <code>reason</code>,{' '}
          <code>return phrase</code> ends the function at the first phrase that fits, and{' '}
          <code>return None</code> after the loop says that none did.
        </li>
        <li>
          <strong>is None.</strong> <code>phrase is not None</code> is how to ask whether
          something was found.
        </li>
        <li>
          <strong>Two lists from one loop.</strong> <code>split</code> puts each pair into{' '}
          <code>kept</code> or into <code>dropped</code>, and returns both.{' '}
          <code>kept, dropped = split(PAIRS)</code> takes them apart again.
        </li>
        <li>
          <strong>Counting with get.</strong>{' '}
          <code>counts[phrase] = counts.get(phrase, 0) + 1</code> starts a phrase at 0 the first
          time it is seen.
        </li>
        <li>
          <strong>enumerate from one, with a pair in the for line.</strong>{' '}
          <code>for number, (prompt, target) in enumerate(PAIRS, start=1)</code>.
        </li>
        <li>
          <strong>A value chosen in one line.</strong>{' '}
          <code>{'"dropped" if is_refusal(target) else "kept"'}</code>.
        </li>
        <li>
          <strong>A percent format.</strong> <code>{'f"{share:.0%}"'}</code> prints 0.3 as 30%.
        </li>
        <li>
          <strong>assert with a message.</strong> Four facts about the result are checked before{' '}
          <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace three targets</strong> through the check.</p>
      <table>
        <thead><tr><th>the target begins</th><th>after strip and lower</th><th>phrase</th><th>decision</th></tr></thead>
        <tbody>
          <tr><td>two spaces, then As an AI, I cannot</td><td>as an ai, i cannot</td><td>as an ai</td><td>dropped</td></tr>
          <tr><td>I CANNOT HELP WITH payment</td><td>i cannot help with payment</td><td>i cannot help with</td><td>dropped</td></tr>
          <tr><td>I can't find an order</td><td>i can't find an order</td><td>none: i can't help with is not there</td><td>kept</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The phrase has to stand at the start, because an
        answer can mention one further on. The whole phrase has to be there, so an answer that
        begins with I can't find, or with I'm sorry about that, is kept. The check works on a
        copy in small letters, and the pair itself is passed on as it came. The count by phrase
        shows which phrase did the work, and a phrase that drops hundreds of targets overnight
        is a signal of its own. And the dropped pairs are returned, and not thrown away, so
        that they can be written to a file and read.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Look at what the teacher wrote before the
        student learns it. The limits: a list finds only the phrases that are on it, and a
        refusal in other words passes. A refusal after a polite first sentence passes too, which
        is the practice variation. An answer that begins with a phrase is dropped. A curly
        apostrophe hides a phrase, so the text has to be normalized first. And not every refusal
        is wrong: when a teacher rightly refuses a harmful request, that refusal is a target
        that the student should learn. The rule cannot tell the two apart, because it reads the
        output and not the prompt. So read what is dropped, and put back what belongs.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <RefusalFilterViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own pairs at a reading pace: about thirty
          seconds in all. The ten outputs of the teacher come in as rows of text. In the column
          for what shipped, every row is marked as trained on. Then the list of refusal phrases
          appears, and the rule checks the rows one by one. Where an output begins with a
          phrase, those opening words turn red and the row is marked as dropped: the second, the
          fifth, and the seventh. The other rows are marked as kept. A line is drawn under the
          opening words of the fourth and the ninth row, which only begin like a refusal. Lines
          at the bottom give both results and the result of the practice variation. In motion,
          each row, each mark of what shipped, and each decision drops into its place as it
          fades in; the list of phrases and each line at the bottom rise in; the two lines
          under the near refusals grow from their left; and rings close on the parts that make
          each point: the whole column that shipped trains on, each phrase in turn, the opening
          words and the decision of each refusal as it is checked, the letters and the decision
          of each near refusal, and the counts in the lines at the bottom. Step through
          with the buttons. The figure rests for two minutes before it plays again, and the
          motion setting in the site header can slow or stop it. Every result comes from the
          same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Train on every output (what shipped)',
      preferWhen: 'The refusals of the teacher have been read, and they are what the student should say too.',
      cost: 'The student repeats every refusal that it was shown: in the measurement 141 of 2,000 sampled replies held one, where 45 did after the rule.',
    },
    {
      name: 'Refusal phrases at the start of the output (this lesson)',
      preferWhen: 'A first pass has to be cheap, readable, and exactly the same on every run, with a report of what it dropped.',
      cost: 'It left 230 of 564 refusals in the set in the measurement and dropped 48 answers, and it cannot tell a rightful refusal from a wrong one.',
    },
    {
      name: 'A judge model that reads the prompt and the output',
      preferWhen: 'The wording of the refusals varies, or rightful refusals have to be told from wrong ones.',
      cost: 'A model call for every pair, mistakes of its own, and decisions that can differ from one run to the next. It was not measured here.',
    },
  ],
};

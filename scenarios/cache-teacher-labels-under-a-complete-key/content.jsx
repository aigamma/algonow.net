import CodeBlock from '../../src/components/CodeBlock.jsx';
import LabelCacheViz from './visuals/LabelCacheViz.jsx';
import solutionSource from './python/src/label_cache/solution.py?raw';
import starterSource from './python/src/label_cache/starter.py?raw';
import answerSource from './python/src/label_cache/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit labels its distillation set with a teacher model, and keeps the labels in a cache, so
        that a run that is repeated does not pay for the same labels twice. The cache that shipped was
        keyed by the prompt alone. Then the team moved to a newer teacher and gave it an instruction
        with one more class. The next run found every prompt in the cache, and the new teacher was
        never asked. The new training set was labeled by the old teacher, and nothing said so.
      </p>
      <p>
        <strong>The action to practice:</strong> make the key out of everything that shapes the
        answer. The rule fits in three sentences:
      </p>
      <ul>
        <li>The key holds the teacher, the instruction, and the prompt, as one tuple.</li>
        <li>A request whose key is in the cache gets the cached label, and no call is made.</li>
        <li>A change in any one part is another key, so the teacher is asked, and the old labels stay beside the new ones.</li>
      </ul>
      <p>
        <strong>Input.</strong> Twelve prompts, two teachers, and two instructions, inline. Four runs
        label the same prompts: two with the old teacher and the old instruction, and two with the new
        ones.
      </p>
      <table>
        <thead><tr><th>run</th><th>teacher</th><th>instruction</th></tr></thead>
        <tbody>
          <tr><td>1 and 2</td><td>teacher-v1</td><td>Label the ticket as billing, outage, or account.</td></tr>
          <tr><td>3 and 4</td><td>teacher-v2</td><td>Label the ticket as billing, refund, outage, or account.</td></tr>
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
        Change one behavior. The cache moves into a file, and the keys of a file have to be text. As
        the practice file is written, <code>text_key</code> writes the three parts one after another.
        Then two different requests can share a key: the parts <code>ab</code> and <code>c</code> run
        together exactly as <code>a</code> and <code>bc</code> do. Change <code>text_key</code> so that
        different parts can never give the same text. The file below has the prompts, the two
        instructions, <code>text_key_shipped</code>, <code>text_key</code> as shipped, and four checks
        at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>json.dumps</code> of a list of the three parts puts each part in
        quotes and escapes any quote inside it, so that no part can run into the next.
      </p>
      <p>
        <strong>Expected result.</strong> The twelve prompts under two teachers have 24 different
        keys, and the pairs of requests in the checks no longer share one.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          A JSON list writes each part in quotes with a comma between, and escapes a quote that stands
          inside a part. The three parts can be read back out of the key, so two requests that differ
          cannot share one. Written one after another, <code>ab</code> with <code>c</code> and{' '}
          <code>a</code> with <code>bc</code> are both <code>abc</code>. A mark between the parts only
          moves the mistake to a part that holds the mark. Returning the tuple is right for a
          dictionary in memory and wrong for a file, which needs text. And <code>hash</code> is no
          way out: the Python documentation says that the hash of text is salted with a random value,
          constant within one run of Python and not predictable from one run to the next. A key that
          is too long can be shortened with <code>hashlib.sha256</code> of this text. Everything
          outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/label_cache/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: twelve prompts, two instructions, four runs, teacher (a stand-in with fixed rules that records its calls), key_shipped (what shipped: the prompt alone), key_complete (the teacher, the instruction, and the prompt as one tuple), label_all (a label for every prompt, from the cache or from the teacher), stale (the labels that the teacher would not give), and a demonstration that prints the calls and the stale labels of the four runs, both ways. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/label_cache/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the prompts, the two instructions, text_key_shipped, text_key as shipped, and four checks. Prints NOT OK until text_key writes the three parts as text in which no part can run into the next.' },
    { path: 'python/src/label_cache/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the labels of the stand-in teacher for both teachers and both instructions, the two keys, a run that is repeated, the change of teacher both ways, every cached run against the same run with no cache at all in three orders, a return to the old teacher, prompts that are new, and the practice variation with five wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/prompts.json', role: 'fixture', language: 'json',
      description: 'The two instructions, the four runs, and the twelve prompts exactly as solution.py defines them; the animation runs on this copy and a test pins it to the file.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of twelve prompts that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of prompts; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: as shipped, the
        teacher was asked in the first run only; with the rule, each teacher was asked once for each
        prompt; and the stale labels are 5 as shipped and 0 with the rule. Run your copy and compare
        its output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a hit that should not be one. The prompt{' '}
        <em>where is my refund</em> is in the cache as billing, from the old teacher. The new
        instruction has a class for it, refund, and the cache answers before the new teacher can.
      </p>
      <p>
        <strong>What shipped, on the same prompts.</strong> Run 3 makes 0 calls, and 5 of its 12
        labels are stale: the three refunds, which the new instruction names, and the two tickets
        about logging in, which the new teacher files under account.
      </p>
      <p>
        <strong>How it was checked.</strong> Every run through the cache is compared with the same run
        with no cache at all. For 300 seeded random series of runs, 1,094 runs in all, the rule gives
        the same labels, and asks the teacher for exactly what it was never asked before. As shipped,
        425 of those runs give a set with wrong labels in it. Then a year in which 2,000 prompts are
        labeled twelve times, while the teacher and the instruction change through five
        configurations. As shipped the year is 2,000 calls, and from the fifth run on about four
        labels in ten are not the teacher&apos;s: 797 of 2,000, and 767 at the end. With the rule it
        is 10,000 calls and no stale label. Emptying the cache on every change makes 14,000 calls,
        because going back to an earlier teacher is paid for again, and no cache at all makes 24,000.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: two instructions, four runs, twelve prompts, a stand-in teacher,
        the two keys, the loop that labels through a cache, a count of stale labels, and a
        demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list of pairs.</strong> <code>RUNS</code> holds a teacher and an instruction for
          each run, and <code>model, instruction = RUNS[number]</code> takes a pair apart.
        </li>
        <li>
          <strong>A dictionary as a cache.</strong> <code>key not in cache</code> asks whether a key is missing, <code>cache[key] = ...</code> stores a label, and <code>cache[key]</code> reads it.
        </li>
        <li>
          <strong>A tuple as a key.</strong> <code>(model, instruction, prompt)</code> is three values
          as one. Two tuples with equal parts are the same key. A list could not be a key.
        </li>
        <li>
          <strong>A function handed to a function.</strong> <code>label_all</code> calls whatever it
          was given as <code>make_key</code>, so both keys run through the same loop.
        </li>
        <li>
          <strong>A list that counts.</strong> The teacher appends to <code>calls</code>, a list that
          the caller owns, and <code>len(calls)</code> is the number of calls so far.
        </li>
        <li>
          <strong>in on text.</strong> <code>&quot;refund&quot; in prompt</code> is true when the word
          stands anywhere in the prompt.
        </li>
        <li>
          <strong>The first rule that fits.</strong> The teacher&apos;s <code>if</code> lines are
          tried from the top, and a <code>return</code> ends the function.
        </li>
        <li>
          <strong>A list that is thrown away.</strong> <code>stale</code> asks the teacher with{' '}
          <code>[]</code> for the calls, because those calls are not to be counted.
        </li>
        <li>
          <strong>Two names at once.</strong> <code>old_cache, new_cache = {'{}'}, {'{}'}</code> makes
          two separate dictionaries.
        </li>
        <li>
          <strong>The last element.</strong> <code>RUNS[-1][0]</code> is the teacher of the last run.
        </li>
      </ol>
      <p><strong>Trace one prompt</strong>, <em>where is my refund</em>, through the four runs.</p>
      <table>
        <thead><tr><th>run</th><th>teacher, instruction</th><th>as shipped: key is the prompt</th><th>with the rule: key is all three</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>teacher-v1, old</td><td>not in the cache: asked, billing</td><td>not in the cache: asked, billing</td></tr>
          <tr><td>2</td><td>teacher-v1, old</td><td>found: billing</td><td>found: billing</td></tr>
          <tr><td>3</td><td>teacher-v2, new</td><td>found: billing, which is stale</td><td>not in the cache: asked, refund</td></tr>
          <tr><td>4</td><td>teacher-v2, new</td><td>found: billing, which is stale</td><td>found: refund</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The key is a tuple and not three texts put together, so
        that no part can run into another. The key function is handed in, so that what shipped and the
        rule go through one loop and can be compared. The teacher is a stand-in with fixed rules, so
        that the file runs alone; what matters is that its answer depends on all three parts. The
        calls are counted in a list that the caller owns, so the count outlives the call. And{' '}
        <code>key_shipped</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> A cache is right only when its key holds
        everything that the answer depends on. Here that is three things. A real call has more: its
        settings, such as the temperature and the limit on tokens, the format that is asked for, the
        examples in the prompt, and the version of the code that builds the prompt. Leave one out and
        the mistake is back. The limits: the cache grows by one set of labels for every
        configuration, 24 here, and nothing removes the old ones. An answer that is drawn at random is
        frozen at its first draw. And a name that stays the same while the model behind it changes
        cannot be seen by any key.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <LabelCacheViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own twelve prompts at a reading pace: about
          thirty-one seconds in all. The prompts stand in a column on the left. Beside them is the
          cache that shipped, one label for each prompt, and further right the cache of the rule, with
          one column of labels for each teacher and instruction. Every call to a teacher is a label
          that travels from the teacher box, at the bottom right, up to its row and into its cell; a
          run that finds every label sends a cursor down the column, and nothing travels. The first
          run fills both caches with the old teacher&apos;s labels. Then the teacher changes. As
          shipped every prompt is looked up and found, and five of the labels turn red, each with the
          label that the new teacher gives travelling to its place beside it. With the rule a second
          column fills with the new teacher&apos;s labels, and the old ones stay where they were. The
          totals grow as bars on the right, lines at the bottom give the calls and the stale labels
          of each run and the size of each cache, and the last step runs the parts of two requests
          together into one key, the result of the practice variation. Step through with the
          buttons. The figure rests for two minutes before
          it plays again, and the motion setting in the site header can slow or stop it. Every result
          comes from the same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Key by the prompt alone (what shipped)',
      preferWhen: 'There is one teacher and one instruction for the whole life of the cache, as in a single labeling job.',
      cost: 'Any change is invisible: 5 of 12 labels here, and about four labels in ten after a few changes in the simulated year.',
    },
    {
      name: 'A complete key (this lesson)',
      preferWhen: 'Teachers, instructions, or settings change while the cache lives, or two of them are to be compared.',
      cost: 'One set of labels is paid for and kept for every configuration: 10,000 calls in the simulated year where the prompt alone made 2,000. And the list of what shapes the answer has to be complete.',
    },
    {
      name: 'Empty the cache on every change',
      preferWhen: 'The cache has to stay small, or old answers must not be kept.',
      cost: 'Going back to an earlier teacher, or comparing two, pays for every label again: 14,000 calls in the simulated year against 10,000.',
    },
  ],
};

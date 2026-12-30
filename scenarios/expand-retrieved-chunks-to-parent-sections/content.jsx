import CodeBlock from '../../src/components/CodeBlock.jsx';
import ParentRetrievalViz from './visuals/ParentRetrievalViz.jsx';
import solutionSource from './python/src/parent_retrieval/solution.py?raw';
import starterSource from './python/src/parent_retrieval/starter.py?raw';
import answerSource from './python/src/parent_retrieval/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s help center is indexed sentence by sentence, because a small chunk matches a question
        precisely. The retriever&apos;s four best sentences went straight into the prompt. For a question about
        resetting a password they held two of the four steps of the procedure, and the model made up the rest: a
        chunk that is small enough to match well is too small to answer from.
      </p>
      <p>
        <strong>The action to practice:</strong> retrieve single sentences, and hand the model the sections they
        come from. The rule fits in three sentences:
      </p>
      <ul>
        <li>Match the question against small chunks, and keep the best hits.</li>
        <li>Look up the section of each hit, and keep every section once, in the order of its best hit.</li>
        <li>Send those sections whole, and measure what it costs: more of the answer, for more words.</li>
      </ul>
      <p>
        <strong>Input.</strong> A help center of three sections, inline, and the hits a retriever returned for one
        question: a section, a sentence number, and a similarity score for each. The question is{' '}
        <em>How do I reset my password?</em>, and the whole answer is the reset-password section.
      </p>
      <table>
        <thead><tr><th>section</th><th>sentences</th><th>hits (sentence number: score)</th></tr></thead>
        <tbody>
          <tr><td>reset-password</td><td>4</td><td>3: 0.78, 0: 0.74, 2: 0.41</td></tr>
          <tr><td>account-security</td><td>3</td><td>1: 0.83, 0: 0.47</td></tr>
          <tr><td>billing</td><td>4</td><td>3: 0.52</td></tr>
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
        Change one behavior. The worked example puts a section where its best hit is, so the security page, with
        one strong hit, comes before the reset procedure, with two. Try the other common rule, and let every hit
        count. Write <code>sections_by_total</code>: the sections of the k best hits, ordered by the total score
        of their hits, highest total first. The file below is the worked solution with a version of that function
        that still orders by best hit, and a check at the bottom; as shipped it prints <code>NOT OK</code> and
        stops.
      </p>
      <p>
        <strong>Hint.</strong> Keep a running total for each section in a dictionary:{' '}
        <code>totals[name] = totals.get(name, 0.0) + score</code>, where <code>get</code> returns 0.0 for a
        section that has no total yet. Then <code>sorted(totals, key=..., reverse=True)</code> sorts the names by
        their totals. Sections with the same total keep the order of their best hit, because the sort is stable.
      </p>
      <p>
        <strong>Expected result.</strong> reset-password with 1.52, then account-security with 0.83, then billing
        with 0.52. The section that holds the answer moves from place 2 to place 1.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          <code>totals.get(name, 0.0)</code> reads a key that may not be there yet, which is what makes a running
          total in a dictionary a single line. <code>sorted</code>, given a dictionary, sorts its keys, and the
          key function looks each name up in the totals. It is not always the better rule. Over three hundred
          seeded help centers, the section with the answer came first 231 times by best hit and 212 times by
          total, because a total favors a long section: it has more sentences that can score. Measure both on
          your own questions before choosing. Everything outside the marked region is the practice file
          unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/parent_retrieval/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: a help center of three sections, the hits for one question, best_hits (the k highest scores), sentences_only (what shipped), parent_sections (each section once, in the order of its best hit), whole_sections, measure (words, and steps of the answer held), and a demonstration that prints both contexts, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/parent_retrieval/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s help center, hits, best_hits, and parent_sections with a sections_by_total that still orders by best hit, and a check for it. Prints NOT OK until the sections are ordered by the total score of their hits.' },
    { path: 'python/src/parent_retrieval/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the best hits, what shipped sent, the sections and their order against an independent grouping, the words and steps of both contexts, and the practice variation, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/help-center.json', role: 'fixture', language: 'json',
      description: 'The sections, the question, and the hits exactly as the lesson files define them; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further help centers that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further help center; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the four sentences alone hold 2
        of the 4 steps, and the sections hold all 4; the sections come in the order account-security,
        reset-password, billing; no sentence is sent twice; and every sentence the retriever hit is still in the
        context. Run your copy and compare its output with the expected output above; they must match line for
        line.
      </p>
      <p>
        <strong>The failure case</strong> is a question for which no hit points at the right section. With only
        the single best hit, the context is the security section, and it holds none of the four steps. Sending
        sections cannot repair a retriever that looked in the wrong place.
      </p>
      <p>
        <strong>What shipped, on the same hits.</strong> Four sentences, 36 words, and two of the four steps: the
        steps it left out are <em>Enter the email address of your account</em> and{' '}
        <em>Open the link in the email within 15 minutes</em>. The sections are 11 sentences and 89 words, two
        and a half times as many, and they hold all four.
      </p>
      <p>
        <strong>How it was checked.</strong> On three hundred seeded random help centers, the sections and their
        order equal an independent grouping of the hits; the sections hold every hit, no sentence twice, and
        never less of the answer than the hits alone; and the order in which the retriever returns its hits
        changes nothing. On those help centers, with four hits, the sentences alone hold 48.6% of the
        answer&apos;s sentences on average, and the sections 91.7%. The whole answer is there 23 times in 300 for
        the sentences and 275 times for the sections; in the other 25 no hit points at the right section. The
        price is 2.8 times the words.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: a help center and some hits, the best hits, what shipped, the sections of
        the hits, the sections sent whole, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>Two indexes in a row.</strong> <code>SECTIONS</code> is a dictionary of lists, so{' '}
          <code>sections[name][index]</code> first finds the section by its name and then one sentence by its
          number.
        </li>
        <li>
          <strong>A list of tuples.</strong> Each hit is a tuple of three values: section, sentence number,
          score. <code>hit[2]</code> is the score.
        </li>
        <li>
          <strong>Sort, then slice.</strong> <code>sorted(hits, key=..., reverse=True)[:k]</code> sorts by what
          the key returns, highest first, and keeps the first k of the result. The original list is not changed.
        </li>
        <li>
          <strong>Unpacking in a for loop.</strong> <code>for name, index, score in ...</code> gives the three
          parts of each tuple their own names.
        </li>
        <li>
          <strong>Nested unpacking with enumerate.</strong> <code>enumerate(..., start=1)</code> pairs each hit
          with its rank, and <code>for rank, (name, index, score) in ...</code> opens the pair and the tuple
          inside it at once.
        </li>
        <li>
          <strong>A dictionary that remembers the order.</strong> <code>found.setdefault(name, []).append(rank)</code>{' '}
          starts a list the first time a section is seen. A dictionary keeps its keys in the order they arrived,
          and the hits arrive best first, so the sections come out in the order of their best hit.
        </li>
        <li>
          <strong>Looping over a dictionary.</strong> <code>for name in parent_sections(...)</code> walks the keys
          in that order, and <code>.items()</code> gives each key together with its value.
        </li>
        <li>
          <strong>extend, not append.</strong> <code>context.extend(sections[name])</code> adds every sentence of
          the section. <code>append</code> would add the whole list as one item.
        </li>
        <li>
          <strong>Counting words.</strong> <code>&quot; &quot;.join(context)</code> makes one string, and{' '}
          <code>.split()</code> cuts it at the spaces. <code>map(str, ranks)</code> turns numbers into text for a
          join.
        </li>
      </ol>
      <p><strong>Trace the four best hits.</strong></p>
      <table>
        <thead><tr><th>rank</th><th>score</th><th>hit</th><th>the dictionary after it</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>0.83</td><td>account-security[1]</td><td>account-security: [1]</td></tr>
          <tr><td>2</td><td>0.78</td><td>reset-password[3]</td><td>account-security: [1], reset-password: [2]</td></tr>
          <tr><td>3</td><td>0.74</td><td>reset-password[0]</td><td>account-security: [1], reset-password: [2, 3]</td></tr>
          <tr><td>4</td><td>0.52</td><td>billing[3]</td><td>account-security: [1], reset-password: [2, 3], billing: [4]</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The sentences stay the unit of matching, because a section about
        many things matches no question well. A section is sent once, however many hits point at it, because a
        repeated passage costs words and tells the model nothing new. The sections keep the order of their best
        hit, so the model reads the likeliest passage first. And the hits are sorted inside the function, so that
        only ties can depend on the order in which a retriever returns them.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Use one size of text to find and another to read: match on
        the small one, and look up the large one it belongs to. The same pattern returns the function around a
        matched line of code, or the page around a matched caption. Its limits here: the sections cost two and a
        half times the words, and one weak hit drags a whole section in, as the fourth hit does with billing. A
        section can also be too long to send, and then a window of sentences around the hit is the middle way.
        And nothing here helps when the retriever finds no sentence of the right section.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ParentRetrievalViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own help center and hits at a reading pace: a little under
          half a minute in all. On the right is the help center, one sentence to a row, under the name of its
          section, each section sliding in. On the left the four best hits appear, best first, and the amber
          outline of each flies from its line to its sentence on the right: one in account-security, two in
          reset-password, one in billing. What shipped sent those four sentences alone, and the count on the
          left says 36 words, as a bar that grows, and 2 of 4 steps, as boxes that fill for steps 1 and 4. Then
          each section that holds a hit gets its place and a green bracket down its sentences:
          account-security first, reset-password second, billing third. Sent whole, a green shade sweeps across all eleven sentences,
          and the count says 89 words and 4 of 4 steps. The last step states the practice variation, and the
          total score of each section grows as a bar on its heading row. Step through with the buttons. The figure rests for two
          minutes before it plays again, and the motion setting in the site header can slow or stop it. Every
          result comes from the same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Send the matched sentences alone (what shipped)',
      preferWhen: 'Each sentence answers a question by itself: a glossary, a list of facts, one line for each setting.',
      cost: 'A procedure arrives in pieces. Here 4 sentences held 2 of the 4 steps, and over three hundred seeded help centers the whole answer was there 23 times.',
    },
    {
      name: 'Send the section of each hit, once (this lesson)',
      preferWhen: 'Answers are passages of several sentences, and the sections are short enough to send whole.',
      cost: 'More words, 2.5 times here, and a weak hit brings a whole section that has nothing to do with the question.',
    },
    {
      name: 'Index whole sections and match on those',
      preferWhen: 'Every section is about one thing, so the section itself is a good unit to match.',
      cost: 'A long section about several things matches no question well, because its one score has to stand for all of them. That is why the sentences were indexed.',
    },
  ],
};

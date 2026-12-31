import CodeBlock from '../../src/components/CodeBlock.jsx';
import CitedSourcesViz from './visuals/CitedSourcesViz.jsx';
import solutionSource from './python/src/cited_sources/solution.py?raw';
import starterSource from './python/src/cited_sources/starter.py?raw';
import answerSource from './python/src/cited_sources/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s answer bot shows a citation such as [2] as a link to its source. The retriever returned
        five passages, and the three that fit the prompt were numbered 1 to 3 there. But the page looked a
        citation up in the retriever&apos;s list of five. So the link under [2] opened a passage the model had
        never seen, and a citation of [4], which no passage in the prompt had, opened a document all the same.
      </p>
      <p>
        <strong>The action to practice:</strong> number the sources in one place, and check every citation.
        The rule fits in three sentences:
      </p>
      <ul>
        <li>Decide first which passages go into the prompt, and number only those.</li>
        <li>Build the numbered text and the list of sources in the same loop, and hand both on together.</li>
        <li>Find every number that an answer cites, and report the ones that the list does not have.</li>
      </ul>
      <p>
        <strong>Input.</strong> Five retrieved passages, a budget of 32 words of context, and one answer,
        inline.
      </p>
      <table>
        <thead><tr><th>hit</th><th>document</th><th>words</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>refunds-eu.md</td><td>10</td></tr>
          <tr><td>2</td><td>refunds-policy.md</td><td>32</td></tr>
          <tr><td>3</td><td>refunds-calendar.md</td><td>10</td></tr>
          <tr><td>4</td><td>refunds-us.md</td><td>18</td></tr>
          <tr><td>5</td><td>cards.md</td><td>8</td></tr>
        </tbody>
      </table>
      <p>
        The answer: &quot;A refund takes 5 working days in Europe [1]. Weekends do not count [2]. It goes to
        the card that paid [3], or to another card [4].&quot;
      </p>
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
        Change one behavior. The worked example finds a citation only when a pair of brackets holds one
        number. Models also write [1, 2] for two sources at once. Write <code>cited_lists</code>: a pair of
        brackets may hold several numbers with commas between them, and it counts as a citation only if every
        piece in it is a number. The file below has the <code>cited</code> of the worked solution, a list of
        sources, an answer with such brackets, a version of the new function that is still the worked one, and
        a check at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Split what is inside the brackets at the commas. Go through the pieces, strip
        the spaces from each, and collect as numbers the ones for which <code>isdecimal</code> is true. If you
        collected as many numbers as there are pieces, add them all to the result with <code>extend</code>.
      </p>
      <p>
        <strong>Expected result.</strong> The answer in the file cites 1, 2, 3, and 5, where the worked example
        finds only 3 and 5. The citation that no passage in the prompt has is 5.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          What is inside a pair of brackets is split once more, at the commas, into pieces.{' '}
          <code>strip</code> takes the spaces off a piece, so that <code>[1, 2]</code> and{' '}
          <code>[1,2]</code> read the same. The numbers of one pair of brackets are first collected in a list
          of their own, <code>found</code>, and only when every piece was a number does{' '}
          <code>extend</code> add them to the result. That is what keeps <code>[2, x]</code> out: with{' '}
          <code>append</code> in the inner loop, the 2 would already be in the result when the x is seen.{' '}
          <code>extend</code> adds the items of a list one by one, where <code>append</code> would add the
          list itself as one item. Why it matters: in the worked example the two sources in{' '}
          <code>[1, 2]</code> are never checked at all. Everything outside the marked region is the practice
          file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/cited_sources/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: five retrieved passages, a budget, and an answer, pack (the passages that fit), numbered_context (the text for the prompt and the source behind each number, from one loop), cited (the numbers in brackets in an answer), unknown_citations, shipped_link (what shipped), and a demonstration that prints the context, the sources, what each citation points at both ways, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/cited_sources/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s cited, a list of sources, an answer that cites two sources in one pair of brackets, a cited_lists that is still the worked function, and a check for it. Prints NOT OK until a pair of brackets with several numbers is read.' },
    { path: 'python/src/cited_sources/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the packing against an independent walk over the hits, that the numbers of the context are the numbers of the list, the citations found against a regular expression, a character that only looks like a digit, the refusal of a budget that nothing fits, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/hits.json', role: 'fixture', language: 'json',
      description: 'The five hits, the budget, the answer, and the practice answer exactly as the lesson files define them, and the counts from a thousand random result lists drawn with a seeded generator; the animation runs on this copy, and a test pins it to the files and draws the lists again.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of hits that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of hits; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the sources behind 1, 2, and 3
        are refunds-eu.md, refunds-calendar.md, and cards.md; the context has three lines and begins with [1];
        the only citation that no passage has is 4; and three links are wrong as shipped. Run your copy and
        compare its output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a budget that no passage fits. <code>pack</code> raises a{' '}
        <code>ValueError</code> that names the budget, where it would otherwise return an empty context, and a
        model that is given nothing answers from nothing.
      </p>
      <p>
        <strong>What shipped, on the same answer.</strong> Three of four links open something the citation
        does not stand for. The link under 2 opens the long passage that did not fit into the prompt. The
        citation of 4 opens a document, although no passage in the prompt had that number. A citation of 0
        would open the last hit, because in Python position minus one counts from the end, and a citation of
        6 would stop the page with an error.
      </p>
      <p>
        <strong>How it was checked.</strong> On a thousand seeded random result lists, the packing keeps
        exactly the hits that an independent walk keeps, and never goes over the budget. On two thousand
        random answers, the citations found are the ones a regular expression finds. As shipped, 407 of the
        994 prompts that could be built had at least one wrong link, and 500 of 2,572 numbers pointed at the
        wrong passage: 19.4%. A link is right as shipped exactly when no hit before it was skipped.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: five hits, a budget, an answer, the packing, the numbering, the search for
        citations, the check, the lookup that shipped, and a demonstration. Here is its Python, construct by
        construct.
      </p>
      <ol>
        <li>
          <strong>A list of pairs.</strong> Each hit is a pair of a document name and a text, and{' '}
          <code>for doc, text in hits</code> names the two parts. Two pieces of text side by side inside the
          parentheses, as in the second hit, are one string.
        </li>
        <li>
          <strong>Skipping to the next item.</strong> <code>continue</code> ends this turn of the loop and goes
          on with the next hit. A hit that does not fit is passed over, and the loop does not stop.
        </li>
        <li>
          <strong>Counting from one.</strong> <code>enumerate(kept, start=1)</code> gives each kept passage a
          number that begins at 1, and <code>number, (doc, text)</code> takes the number and the pair apart in
          one line.
        </li>
        <li>
          <strong>Two results from one loop.</strong> <code>numbered_context</code> fills a list of lines and
          a dictionary side by side, and returns both. The caller writes{' '}
          <code>context, sources = numbered_context(kept)</code>.
        </li>
        <li>
          <strong>Splitting to find what is inside.</strong> <code>answer.split(&quot;[&quot;)[1:]</code> is
          every piece of the answer that follows an opening bracket, and{' '}
          <code>part.split(&quot;]&quot;)[0]</code> is that piece up to the closing one.
        </li>
        <li>
          <strong>Asking whether text is a number.</strong> <code>inside.isdecimal()</code> is true for text
          made only of digits. Its cousin <code>isdigit</code> also says yes to a superscript two, which{' '}
          <code>int</code> cannot read.
        </li>
        <li>
          <strong>The difference of two sets.</strong> <code>set(cited(answer)) - set(sources)</code> is every
          cited number that is not a key of the dictionary, each once. <code>sorted</code> puts them in order.
        </li>
        <li>
          <strong>A default for a missing key.</strong> <code>sources.get(number, &quot;no such source&quot;)</code>{' '}
          answers for a number the list does not have, where square brackets would raise an error.
        </li>
        <li>
          <strong>Padding in a column.</strong> <code>:&lt;20</code> pads a name to twenty characters, so the
          second column of the printout lines up.
        </li>
      </ol>
      <p><strong>Trace the packing</strong> with a budget of 32 words.</p>
      <table>
        <thead><tr><th>hit</th><th>words</th><th>used before</th><th>fits</th><th>number in the prompt</th></tr></thead>
        <tbody>
          <tr><td>refunds-eu.md</td><td>10</td><td>0</td><td>yes</td><td>1</td></tr>
          <tr><td>refunds-policy.md</td><td>32</td><td>10</td><td>no, 42 words</td><td></td></tr>
          <tr><td>refunds-calendar.md</td><td>10</td><td>10</td><td>yes</td><td>2</td></tr>
          <tr><td>refunds-us.md</td><td>18</td><td>20</td><td>no, 38 words</td><td></td></tr>
          <tr><td>cards.md</td><td>8</td><td>20</td><td>yes</td><td>3</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The numbers are given after the packing, so the prompt shows 1,
        2, 3 with no gaps, and each of those numbers has a source in the prompt. The text and the list come
        from one loop, because two loops are two chances to disagree. The check reports an unknown citation
        and does not repair it: such a citation gets no link, and what to do with the answer is for the caller
        to decide. And <code>shipped_link</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When two parts of a system need the same numbering, make
        it once and pass it along with the data. That holds for a prompt and the page that renders its
        answer, and just as well for the items of a batch and their results. The limits: the check says that
        a citation points at a passage that was in the prompt. It does not say that the passage supports the
        sentence, which takes a check of the text itself. A pair of brackets with two numbers is not read,
        which the practice variation changes. Brackets that mean something else are read as citations when
        they hold a number: a year in brackets is reported as a citation with no source. And the budget is
        counted in words here, where a real prompt is counted in tokens.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <CitedSourcesViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own five hits at a reading pace: about thirty-five seconds
          in all. The hits are listed at the top with their word counts. A cursor tries each in turn: a green
          line says that it fits, with the sum, and a red line says that it is skipped, and the meter on the
          right fills by the words of each hit that is kept, to 28 of 32. Then the three hits that were kept
          get their numbers, the context of the prompt is written out under them, and the source behind each
          number travels from its hit to its place beside the line. The model writes its answer out, and under
          it comes a row for each number it cites. First, for each citation, an amber box travels to the hit
          that the lookup that shipped opens, and the amber column shows that document. Then a green box
          travels to the source in the list, or to the empty place after it for a number no passage has, and
          the green column shows the source, with a note in red where the two differ. The last steps give the
          counts and state the
          practice variation. Step through with the buttons. The figure rests for two minutes before it plays
          again, and the motion setting in the site header can slow or stop it. Every result comes from the
          same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Look a citation up among the retriever\'s hits (what shipped)',
      preferWhen: 'Every hit goes into the prompt, in the retriever\'s order, with nothing skipped, merged, or moved.',
      cost: 'As soon as one hit is left out, every number after it points at an earlier hit than the passage it stands for. Here 3 of 4 links are wrong, and even 4 opens a document, though no passage in the prompt has that number.',
    },
    {
      name: 'Number after packing, and keep the list with the prompt (this lesson)',
      preferWhen: 'The prompt holds a selection of the hits, after packing, removing duplicates, or merging.',
      cost: 'The list has to travel with the answer to the place where links are made, so it has to be stored or sent along, and not built a second time.',
    },
    {
      name: 'Keep the retriever\'s numbers in the prompt, with their gaps',
      preferWhen: 'Other parts of the system already speak in the retriever\'s ranks, and a second list cannot be carried.',
      cost: 'The prompt shows 1, 3, and 5. A model that cites 2 cites a passage it was never shown, so the check is needed all the same.',
    },
  ],
};

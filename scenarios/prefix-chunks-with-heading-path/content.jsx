import CodeBlock from '../../src/components/CodeBlock.jsx';
import HeadingPathViz from './visuals/HeadingPathViz.jsx';
import solutionSource from './python/src/heading_chunks/solution.py?raw';
import starterSource from './python/src/heading_chunks/starter.py?raw';
import answerSource from './python/src/heading_chunks/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import pageFixture from './python/fixtures/page.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();
const helpPage = JSON.parse(pageFixture).page;

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s help center is cut into one chunk for each paragraph, and the retriever searches the chunks.
        Two paragraphs say almost the same thing about refunds, one under the heading United States and one
        under Europe. The headings were cut away with the rest of the page, so nothing told the two apart. A
        customer in Europe asked how long a refund takes and was told 10 working days. The page says 5.
      </p>
      <p>
        <strong>The action to practice:</strong> give every chunk the path of headings above it. The rule fits
        in three sentences:
      </p>
      <ul>
        <li>Read the page from the top, and keep a list of the headings that are open.</li>
        <li>A heading first closes every open heading at its own level or deeper, and is then added to the list.</li>
        <li>A paragraph becomes a chunk with a copy of that list, and the list goes in front of the text that is searched.</li>
      </ul>
      <p>
        <strong>Input.</strong> One help page of fourteen lines, inline, as a string. A heading starts with one{' '}
        <code>#</code> for each level. There are also five test questions, each with the number of the chunk that
        answers it.
      </p>
      <pre className="expected-output"><code>{helpPage}</code></pre>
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
        Change one behavior. The worked example makes one chunk for each line of text, and that is right only
        while every paragraph is one line long. In a real page a paragraph runs over several lines, and an empty
        line separates two paragraphs. Write <code>paragraph_chunks</code>: the lines of one paragraph are joined
        with a space into one chunk, and a paragraph ends at an empty line, at a heading, or at the end of the
        page. The file below has the page and the functions of the worked solution, a second page whose
        paragraphs run over more than one line, a version of that function that still makes one chunk for each
        line, and a check at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Keep a list of the lines of the paragraph that is open. A line of text is added
        to it. An empty line or a heading closes it: if the list is not empty, append the chunk, with a copy of
        the path and <code>&quot; &quot;.join</code> of the lines, and start a new list. Close the paragraph
        before the heading changes the path. Looping over <code>text.splitlines() + [&quot;&quot;]</code> closes
        the last paragraph too.
      </p>
      <p>
        <strong>Expected result.</strong> The practice page of nine lines gives three chunks, and the first
        holds both lines of its paragraph. One chunk for each line would have made four.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The loop has three cases, in the order that matters. A line of text is collected, and{' '}
          <code>continue</code> goes straight to the next line. Anything else, an empty line or a heading, ends
          the open paragraph, and the chunk gets a copy of the path as it is at that moment, before the heading
          changes it. Only then does a heading change the path. The one extra empty string at the end of the
          loop plays the part of an empty line after the last paragraph, so the page does not have to end with
          one. Why it matters: the question &quot;Do weekends count in the 5 working days of a refund?&quot;
          needs both lines of the first paragraph. It shares three words with each line alone, and six with the
          paragraph. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/heading_chunks/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: a help page of fourteen lines as one string, five test questions, chunks_with_paths (one chunk for each paragraph, with a copy of the list of open headings), with_heading (the path in front of the text), words and best (a retriever that counts shared words), and a demonstration that prints the chunks, the pick for each question without the headings and with them, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/heading_chunks/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s page, chunks_with_paths, and with_heading, a second page whose paragraphs run over more than one line, a paragraph_chunks that still makes one chunk for each line, and a check for it. Prints NOT OK until the lines of a paragraph are joined.' },
    { path: 'python/src/heading_chunks/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the chunks against an independent reading of the page that keeps the open heading of each level in a dictionary, the copy of the path, the retriever, the refusal of an empty list of chunks, and the practice variation with six wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/page.json', role: 'fixture', language: 'json', source: pageFixture,
      description: 'The help page, the five questions, and the practice page exactly as the lesson files define them; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further help pages that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further help page; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the third chunk is the refund
        paragraph for Europe with the path Billing, Europe, Refunds; the two refund paragraphs differ in one
        word, the number 10; and the retriever gets three of five questions right without the headings and five
        of five with them. Run your copy and compare its output with the expected output above; they must match
        line for line.
      </p>
      <p>
        <strong>The failure case</strong> is an empty list of chunks, which is what an empty page gives.{' '}
        <code>best</code> raises a <code>ValueError</code> that says there are no chunks to search, where{' '}
        <code>max</code> of nothing would stop with an error that does not say what was missing.
      </p>
      <p>
        <strong>What shipped, on the same page.</strong> The text alone gets three of five questions right, and
        two of those three are luck. Every question about refunds gets chunk 0, whatever region it names,
        because both refund paragraphs share one word with it and the first one wins. Put Europe first in the
        file and the questions about Europe come out right, and the ones about the United States come out wrong.
        With the headings in front, all five are right in either order. With only the nearest heading in front,
        nothing is gained: both paragraphs sit under a heading named Refunds.
      </p>
      <p>
        <strong>How it was checked.</strong> On three hundred seeded random pages, with headings that skip
        levels, empty lines, and text above the first heading, the chunks equal an independent reading of the
        page, and every line of text lands in exactly one chunk. On a hundred generated pages where two to five
        regions hold the same paragraphs with different numbers, the text alone answers 309 of 1,108 questions:
        exactly the ones about the region that comes first, which is one in two with two regions and one in five
        with five. With the path in front, all 1,108 are answered.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: a page, five questions, a function that cuts the page into chunks with
        their headings, a function that puts the headings in front, a small retriever, and a demonstration. Here
        is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A string in triple quotes.</strong> Three quotation marks open a string that runs over
          several lines, and the line breaks you type are part of it. <code>text.splitlines()</code> cuts it
          into a list of lines, without the line breaks.
        </li>
        <li>
          <strong>A test on the start of a string.</strong> <code>line.startswith(&quot;#&quot;)</code> is true
          for a heading.
        </li>
        <li>
          <strong>Counting the marks.</strong> <code>line.lstrip(&quot;#&quot;)</code> is the line without the
          marks at its start, so <code>len(line) - len(line.lstrip(&quot;#&quot;))</code> is how many there
          were. That number is the level.
        </li>
        <li>
          <strong>del with a slice, then append.</strong> <code>del path[level - 1:]</code> takes the end of the
          list out, from that position on, and changes the list itself. For a heading of level 2 it keeps one
          entry. A slice that starts past the end takes nothing out, and is not an error.{' '}
          <code>path.append</code> then adds the new heading at the end.
        </li>
        <li>
          <strong>A copy of a list.</strong> <code>list(path)</code> makes a new list with the same entries.
          Without it every chunk would hold the one list that goes on changing, and at the end all five chunks
          would say Access, Password.
        </li>
        <li>
          <strong>A tuple, taken apart again.</strong> A chunk is the pair <code>(list(path), line.strip())</code>,
          and <code>path, text = chunk</code> gives its two parts their names back.
        </li>
        <li>
          <strong>join inside an f-string.</strong> <code>&apos; &gt; &apos;.join(path)</code> glues the entries
          of a list together with a separator between them. Inside an f-string in double quotes, the separator
          is written in single quotes.
        </li>
        <li>
          <strong>A set of words.</strong> <code>set()</code> starts an empty set, and <code>add</code> puts a
          word in once, however often it comes. <code>word.strip(&quot;.,:?&gt;&quot;)</code> takes any of those
          characters off both ends of a word. <code>asked &amp; words(text)</code> is the set of words that both
          have, and <code>len</code> of it is the score.
        </li>
        <li>
          <strong>max with a key.</strong> <code>max(range(len(texts)), key=...)</code> goes through the numbers
          of the texts and returns the number whose score is the highest. Of several with the same score it
          returns the first.
        </li>
        <li>
          <strong>One value, two names.</strong> <code>right_plain = right_headed = 0</code> starts two counters
          at once. That is safe for a number. For a list it would be the trap of point 5: two names for one
          list.
        </li>
      </ol>
      <p><strong>Trace the list</strong> at six of the nine headings.</p>
      <table>
        <thead><tr><th>heading</th><th>level</th><th>taken out</th><th>the list after it</th></tr></thead>
        <tbody>
          <tr><td>### Refunds</td><td>3</td><td>nothing</td><td>Billing, United States, Refunds</td></tr>
          <tr><td>### Invoices</td><td>3</td><td>Refunds</td><td>Billing, United States, Invoices</td></tr>
          <tr><td>## Europe</td><td>2</td><td>United States, Invoices</td><td>Billing, Europe</td></tr>
          <tr><td>### Refunds</td><td>3</td><td>nothing</td><td>Billing, Europe, Refunds</td></tr>
          <tr><td># Access</td><td>1</td><td>Billing, Europe, Invoices</td><td>Access</td></tr>
          <tr><td>## Password</td><td>2</td><td>nothing</td><td>Access, Password</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The path goes in front of the text that is searched, because a
        retriever can only use what is in the text it scores. The whole path goes there, and not only the
        nearest heading, because the word that tells the two refund paragraphs apart is one level up. A chunk
        keeps its path and its text apart, and <code>with_heading</code> joins them at the last moment, so the
        same chunk can still be shown without its path. A heading that skips a level sits directly under the last
        open one. The list keeps no level numbers, so two level three headings in a row after a level one can look
        like parent and child. And text above the first heading gets an empty path, with nothing in front of it.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When you cut a document into pieces, give each piece what
        a reader of the whole document would have known at that point. For a table row that is the column
        names, for a function the file it is in, and for a line of a transcript the speaker. The limits here:
        the path helps only with the words the headings contain. A question about refunds in the EU still gets
        the paragraph for the United States, with the path and without it. The path costs words in every chunk:
        16 on top of 41 on this page, where every paragraph is one line long. The retriever in this file only
        counts shared words, and it always returns a chunk, even for a question that shares no word with any of
        them. The file takes every line that starts with <code>#</code> for a heading. In a Markdown code block, a <code>#</code> is part of the code. A parser can tell it from a heading. The list of open headings works the same way after that. And a page with no headings gains nothing: there,
        a line of context has to be written for each chunk, by a person or by a model.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <HeadingPathViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own page at a reading pace: about forty seconds in all. The
          page is on the left, and its lines drop in. First its five paragraphs travel over to the right as the
          chunks that shipped, text alone, and an amber box grows across the two refund chunks that differ in
          one word. Then the page is read from the top, one line at a time, with a bar that slides down beside
          the line that is being read. The list of open headings is written out above the chunks: the title of
          each heading travels into it from the page, what the heading closes falls out of it, and a line says
          what it took out and what it added, while the headings that are open at that moment are green on the
          page. Each time a paragraph is reached, a copy of the list travels down to its chunk, in green above
          its text. Then one question is scored against every chunk, in two columns, from the top down, and the
          box of the pick moves only when a chunk scores higher: in the text alone it stays on the first of two
          equal chunks and turns red, the wrong pick, and in the text with its path it moves on to the right
          one and turns green. The last steps give the picks for all five
          questions and state the practice variation. Step through with the buttons. The figure rests for two
          minutes before it plays again, and the motion setting in the site header can slow or stop it. Every
          result comes from the same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Search the text of each paragraph alone (what shipped)',
      preferWhen: 'Every paragraph names its own subject, as in a list of questions and answers where each answer repeats what it is about.',
      cost: 'Paragraphs that recur under different headings cannot be told apart. Here two refund paragraphs differ in one word, and the text alone gets 3 of 5 questions right, two of them by the order of the file.',
    },
    {
      name: 'Put the path of headings in front of each chunk (this lesson)',
      preferWhen: 'The documents have headings that say what a section is about, and the same sentences recur for different regions, plans, products, or versions.',
      cost: 'More words in every chunk, 16 on top of 41 here, and no help with a word the headings do not contain: a question about the EU still gets the United States.',
    },
    {
      name: 'Keep the path as a field and filter on it before ranking',
      preferWhen: 'The application already knows the region, from the account and not from the question. Then only the chunks for that region are ranked, and no wording can pick another one.',
      cost: 'Something has to supply the value for every question. When it is guessed from the question and the guess is wrong, the right chunk is not just ranked lower: it is never seen.',
    },
  ],
};

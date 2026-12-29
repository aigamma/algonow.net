import CodeBlock from '../../src/components/CodeBlock.jsx';
import ClosestWordViz from './visuals/ClosestWordViz.jsx';
import solutionSource from './python/src/closest_word/solution.py?raw';
import starterSource from './python/src/closest_word/starter.py?raw';
import answerSource from './python/src/closest_word/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import searchesFixture from './python/fixtures/searches.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit's help center has a keyword search: a search finds the pages that
        have every word of it. The search that shipped looked each word up as it
        was typed. A customer who typed "refnud policy" got no page at all, and
        so did everyone whose finger slipped once. In the measurement below, none
        of 2,000 searches with one slip found a page.
      </p>
      <p>
        <strong>The action to practice:</strong> read a misspelled query word as
        the closest word of the index. The rule fits in three sentences:
      </p>
      <ul>
        <li>A word that the index does not have is read as the closest word that the index has, if that one is at least as close as a bar.</li>
        <li>A word that the index has is never changed.</li>
        <li>A word with no close word stays as it is, so a search for something that is not there still finds nothing.</li>
      </ul>
      <p>
        <strong>Input.</strong> Five pages, each a name and a line of text, and
        three searches. All of it is inline. Each search has one word that no
        page has:
      </p>
      <table>
        <thead><tr><th>search</th><th>the word that no page has</th><th>closest word of the index</th><th>how close</th></tr></thead>
        <tbody>
          <tr><td>refnud policy</td><td>refnud</td><td>refund</td><td>0.83</td></tr>
          <tr><td>pasword reset</td><td>pasword</td><td>password</td><td>0.93</td></tr>
          <tr><td>delivery opera</td><td>opera</td><td>order</td><td>0.60</td></tr>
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
        Change one behavior. Two words of the index can be equally close to a
        word that was typed: erport is one slip away from export, and one slip
        away from report. As the practice file is written,{' '}
        <code>closest</code> takes one of the two and says nothing. Change it so
        that it gives both words, in the order of the alphabet, when the two
        closest words are equally close; the search then asks which one was
        meant. One word that is closer than every other is still read without a
        question. The file below has four pages, <code>closest</code> as
        shipped, and five checks at the bottom; as shipped it prints{' '}
        <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> erport orders   no page  erport could be export or report
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          <code>n=2</code> asks for the two closest words.{' '}
          <code>how_close</code> gives the count for each, and when the two
          counts are equal, <code>sorted</code> gives both words in the order of
          the alphabet. Otherwise <code>close[:1]</code> is a list with the first
          word, or an empty list when there is none: a slice never fails on a
          short list. In the measurement the search asked 20 times in 2,000
          searches, and 8 of the 18 wrong readings went away; so did 12 right
          ones, which had been lucky guesses. Everything outside the marked
          region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/closest_word/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own five pages and three searches. Runs alone.' },
    { path: 'python/src/closest_word/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until the search asks when two words are equally close.' },
    { path: 'python/src/closest_word/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the five pages of the lesson and on small inputs made for one purpose each, and checks the practice variation with four wrong versions of it. The same functions on 300 seeded pages and 3,000 searches are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/searches.json', role: 'fixture', language: 'json', source: searchesFixture,
      description: 'The pages, the searches and the two bars as the file defines them, and the pages and the word of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        as shipped the search with a slip finds nothing; that with the rule it is
        read as refund policy and finds page P1; that two pages have the word
        policy; that opera has no close word at the bar of 0.80 and would be read
        as order at 0.60; that known words are not changed; what{' '}
        <code>how_close</code> gives for the same word and for words with nothing
        in common; and one example from the documentation of{' '}
        <code>get_close_matches</code>. Run your copy and compare its output with
        the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is an exact lookup: it treats a slip of
        the finger like a word that the help center has nothing about. There is
        an opposite failure too. <code>get_close_matches</code> has a bar of 0.60
        when none is given, and at that bar a word that the help center has
        nothing about is read as some word that it has: a search for opera finds
        the page about the delivery of an order.
      </p>
      <p>
        <strong>What shipped, on the same searches.</strong> None of the three
        finds a page. With the rule, refnud is read as refund and the search
        finds P1, pasword is read as password and the search finds P2, and the
        search with opera still finds no page.
      </p>
      <p>
        <strong>How it was checked.</strong> The measurement is a seeded help
        center of 300 pages of six words each, drawn from 262 real words, with
        2,000 searches in which a finger slips once, and 1,000 searches for a
        word that no page has. The slips are made up. As shipped, none of the
        2,000 found a page. With the rule and a bar of 0.80, 1,821 found the
        pages that were wanted, 18 words were read as another word, and 161 had
        no close word. Those 161 are short words: of 312 words of three or four
        letters, 161 were too far from their slip, and every longer word was read
        as some word. Of the 1,000 words that no page has, 41 were read as a word
        of the index, and 2 searches showed pages. At a bar of 0.60 it was 740
        words and 94 searches.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the pages and the searches,{' '}
        <code>index_of</code>, <code>found</code>, <code>how_close</code>,{' '}
        <code>closest</code>, <code>read</code>, a small function for the lines,
        and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong><code>index.setdefault(word, set()).add(name)</code>.</strong>{' '}
          A dictionary of sets: <code>setdefault</code> gives the set of a word,
          and makes an empty one the first time the word is seen.
        </li>
        <li>
          <strong><code>index.get(word, set())</code> and <code>&amp;</code>.</strong>{' '}
          <code>get</code> gives an empty set for a word that the index does not
          have, and <code>&amp;</code> keeps the pages that are in both sets.
        </li>
        <li>
          <strong><code>pages is None</code></strong> for "no word has been
          looked at yet", which is not the same as an empty set of pages.
        </li>
        <li>
          <strong><code>difflib.get_close_matches(word, list(index), n=1, cutoff=bar)</code>.</strong>{' '}
          A list of the words that are at least as close as the cutoff, the
          closest first, and no more than <code>n</code>. It is empty when no
          word is close enough.
        </li>
        <li>
          <strong><code>if close:</code>, <code>close[0]</code>, and{' '}
          <code>return None</code>.</strong> A list counts as true when it has an
          item, and the caller asks <code>is None</code>.
        </li>
        <li>
          <strong>A default argument,</strong> <code>bar=BAR</code>, and{' '}
          <code>continue</code> to go on with the next word.
        </li>
        <li>
          <strong><code>difflib.SequenceMatcher(None, other, word).ratio()</code></strong>{' '}
          for the count itself, and <code>:&lt;16</code> in an f-string to fill
          a column.
        </li>
      </ol>
      <p><strong>Trace the three searches</strong> through both ways.</p>
      <table>
        <thead><tr><th>search</th><th>as shipped</th><th>read as</th><th>with the rule</th></tr></thead>
        <tbody>
          <tr><td>refnud policy</td><td>no page</td><td>refund policy</td><td>P1</td></tr>
          <tr><td>pasword reset</td><td>no page</td><td>password reset</td><td>P2</td></tr>
          <tr><td>delivery opera</td><td>no page</td><td>delivery opera</td><td>no page</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> Only a word that the index does not
        have is looked up for a close word: a word that is on a page is what the
        customer asked for. The bar is 0.80 and not the 0.60 that{' '}
        <code>get_close_matches</code> has when none is given, because of the
        words that no page has. A word with no close word stays in the search, so
        the search finds nothing and says so. And <code>read</code> gives its
        notes back, so the page can say "read as refund" and the customer can
        see what was searched.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> A word that is not in a
        list of known words is replaced by the closest known word, above a bar.
        The limits: the closest word is a guess. A real word that the index does
        not have is read as a close word that it has: form is read as for. One
        slip in a word of four letters moves it under the bar, so card is not
        found for crad. Two words can be equally close, which is the practice
        variation. Every word that the index does not have is compared with every
        word that it has, which is fine for some thousands of words and too slow
        for millions. And the count of <code>difflib</code> is its own: it
        depends on which word is given first, so <code>how_close</code> gives
        the words the way round that <code>get_close_matches</code> does.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ClosestWordViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. Three searches come in, each with one word that
          the index does not have. As shipped, each finds no page, in red. Then
          bars show how close the three closest words of the index are to the
          word that was typed, and a line marks the bar of 0.80: refund and
          password reach it and turn green, and order, the closest word to opera,
          stays under it. The rule then finds a page for two of the three
          searches. A second line shows the lower bar of 0.60, at which opera
          would be read as order. Amber shows the two equally close words of the
          practice variation. Three lines give the results. In motion, the line of
          the bar grows down the figure and each closest word that reaches it
          turns green as the line passes; once the lower line is down, a ring
          closes on order. Step through with the buttons. The figure rests for two
          minutes before it plays again, and the motion setting in the site header
          can slow or stop it. Every result comes from the same functions in the
          browser and is compared with the
          Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Look each word up as it was typed (what shipped)',
      preferWhen: 'The words are identifiers, part numbers or names, where the closest word is another thing. Never for ordinary words that people type.',
      cost: 'On the seeded help center none of 2,000 searches with one slip found a page.',
    },
    {
      name: 'The closest word of the index, above a bar (this lesson)',
      preferWhen: 'People type ordinary words, and the index has some hundreds or thousands of them.',
      cost: 'At a bar of 0.80, 18 of 2,000 slips were read as another word, 161 short words were not repaired, and 41 of 1,000 words that no page has were read as a word. Each such word is compared with the whole index.',
    },
    {
      name: 'Ask before reading: show the closest word, and search for it only when the customer agrees',
      preferWhen: 'A wrong page costs more than one more step, as in a search over orders or over legal text.',
      cost: 'A second step for the 91 percent of slips that the rule reads rightly on its own.',
    },
  ],
};

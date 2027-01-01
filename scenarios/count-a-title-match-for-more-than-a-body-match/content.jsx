import CodeBlock from '../../src/components/CodeBlock.jsx';
import TitleWeightViz from './visuals/TitleWeightViz.jsx';
import solutionSource from './python/src/title_weight/solution.py?raw';
import starterSource from './python/src/title_weight/starter.py?raw';
import answerSource from './python/src/title_weight/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s help search made one text of each page, its title and
        then its body, and scored that text with BM25. BM25 holds its length
        against a text, and for bodies that is right. But the page called
        Refund policy is long, and a short note about orders mentions refunds
        twice. So for the query refund policy the note came first: the two
        words of the title counted like any other two words of the page. In
        the measurement below, the page whose title was asked for came first
        for 26 of 174 such queries.
      </p>
      <p>
        <strong>The action to practice:</strong> count a match in the title
        for more than a match in the body. The rule fits in three sentences:
      </p>
      <ul>
        <li>A page stays one text, and one score judges it.</li>
        <li>The title is written into that text several times, so a word of the title counts that many times.</li>
        <li>How many times is a weight, and it is measured on real queries: too light and a short note still wins, too heavy and a title outweighs a page that has every word.</li>
      </ul>
      <p>
        <strong>Input.</strong> Six help pages and the query refund policy.
        All of it is inline.
      </p>
      <table>
        <thead><tr><th>page</th><th>words of the query in its title</th><th>in its body</th><th>words in the body</th></tr></thead>
        <tbody>
          <tr><td>Refund policy</td><td>2</td><td>2</td><td>59</td></tr>
          <tr><td>Order status</td><td>0</td><td>3</td><td>13</td></tr>
          <tr><td>Gift cards</td><td>0</td><td>1</td><td>7</td></tr>
          <tr><td>Privacy policy</td><td>1</td><td>1</td><td>26</td></tr>
          <tr><td>Shipping times, Contact us</td><td>0</td><td>0</td><td>18, 10</td></tr>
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
        Change one behavior. The help pages now have a third field: tags, a
        few words that an editor gave a page, and not every page has them.
        The weights are a dictionary, with one weight for each field. As
        shipped, <code>text_of</code> knows the title and the body by name
        and no other field. So the page about sending an item back, whose
        tags have the word refund, scores nothing for the query. Change{' '}
        <code>text_of</code> so that it writes every field that has a weight
        into the text, as often as the weight says. A page that lacks a
        field has no words in it. The file below has seven pages and four
        checks at the bottom; as shipped it prints <code>NOT OK</code> and
        stops.
      </p>
      <p>
        <strong>Expected result.</strong> the page Send an item back is now number 4 of 7
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          <code>weights.items()</code> gives each field with its weight, so
          a fourth field needs no new code. <code>page.get(field, &quot;&quot;)</code>{' '}
          gives an empty text for a page that lacks the field, where{' '}
          <code>page[field]</code> would stop with <code>KeyError</code>.
          The text stands in a list before it is multiplied:{' '}
          <code>[text] * 3</code> is three texts, which <code>join</code>{' '}
          parts with blanks, where <code>text * 3</code> is one text with
          its copies glued together, and the last word of one copy and the
          first of the next become one word. In the measurement every
          manual has one tag that stands nowhere else on it, 60 queries ask
          with a tag, and the title has a weight of 10. As the starter
          ships, the manual came first for none of them. With the tags
          written once it came first for 16, with a weight of 3 for 53, and
          with 5 and with 10 for all 60. Everything outside the marked
          region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/title_weight/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own six pages and one query. Runs alone.' },
    { path: 'python/src/title_weight/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until text_of writes every field that has a weight.' },
    { path: 'python/src/title_weight/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the six pages of the lesson and on small texts made for one purpose each, with every score worked out by hand, and checks the practice variation with eight wrong versions of it. The same functions on 300 seeded queries over 250 pages are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/pages.json', role: 'fixture', language: 'json',
      description: 'The pages, the query and the weight as the file defines them, and those of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        as shipped the note about orders is first; that with the rule the
        page with the title is; that a weight of 2 is too light for these
        pages; that with the title five times the page has 12 matches in 69
        words; that the title of a small page is written twice before its
        body; that the same word in a longer text scores less; that two
        pages with one score keep their order; and that a text without a
        word of the query, and no text at all, score nothing. Run your copy
        and compare its output with the expected output above; they must
        match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a line that looks harmless.{' '}
        <code>title + &quot; &quot; + body</code> puts everything into the
        index, and nothing fails afterwards: the right page is found, in
        second place. BM25 is doing what it should. A long text has more
        chances to hold a word, so its length is held against it. Only the
        title is not such a chance: it says what the whole page is about.
      </p>
      <p>
        <strong>What shipped, on the same pages.</strong> Refund policy has
        4 matches in 61 words and scores 1.33. Order status has 3 in 15 and
        scores 1.89. With the title five times they score 2.22 and 1.82.
      </p>
      <p>
        <strong>How it was checked.</strong> The measurement is a seeded
        help center of 250 pages: 60 manuals of 216 words on average, 180
        notes of 45 that mention topics in passing, and 10 index pages of
        427 that list many topics. The pages are made up. Of 300 queries,
        174 are the title of a manual, 60 are two words of detail that
        stand in no title, and 66 name two topics, for which a note about
        both is wanted. As shipped the manual came first for 26 of the 174,
        and a note for the other 148. With a weight of 2 it was 32, with
        the 5 of the worked example 131, and with 10 all 174, with every
        other query still right. A second calculation that writes no text
        and counts a word of the title that many times agrees to ten
        places. With other pages and queries, a weight of 10 was right for
        170 of 173 where the title once was right for 21.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the pages and the query,{' '}
        <code>scores</code>, <code>text_of</code>, <code>scored</code>,{' '}
        <code>matches</code>, <code>ranked</code>, and a demonstration. Here
        is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong><code>[page[&quot;title&quot;]] * weight</code>.</strong> A
          list times a number is that list so many times, and no list at all
          for 0. The whole rule is this one expression.
        </li>
        <li>
          <strong><code>&quot; &quot;.join(parts)</code></strong> makes one
          text of a list of texts, with a blank between them.
        </li>
        <li>
          <strong><code>text.lower().split()</code></strong> gives the words
          in small letters. With no argument, <code>split</code> parts at
          any run of blanks.
        </li>
        <li>
          <strong><code>having += word in words</code>.</strong> A truth
          value added as a number: <code>True</code> counts as 1.
        </li>
        <li>
          <strong><code>words.count(word)</code></strong> is how often an
          item stands in a list. It counts whole words: refund is not found
          in refunds.
        </li>
        <li>
          <strong><code>if count:</code></strong> A number as a truth value:
          0 is false, so a word that the text lacks adds nothing.
        </li>
        <li>
          <strong><code>for word, worth in rare.items()</code>.</strong> A
          dictionary holds each word of the query once, and{' '}
          <code>items</code> gives it with its weight.
        </li>
        <li>
          <strong><code>return found, len(words)</code></strong> gives two
          values back, and <code>few, short = matches(...)</code> takes them
          apart.
        </li>
        <li>
          <strong><code>sorted(pairs)</code></strong> orders pairs by their
          first value and then their second. With{' '}
          <code>(-value, place)</code> the best score comes first, and of
          two pages with one score the earlier.
        </li>
        <li>
          <strong><code>zip(PAGES, shipped, counted)</code></strong> walks
          three lists together, one item of each at a time.
        </li>
      </ol>
      <p><strong>Trace one word</strong> through the formula. A word that few texts have is worth more; here each word of the query is worth 0.69.</p>
      <table>
        <thead><tr><th>the word comes</th><th>in a text of mean length it adds</th><th>in one twice as long</th></tr></thead>
        <tbody>
          <tr><td>once</td><td>1.00 of its worth</td><td>0.71</td></tr>
          <tr><td>twice</td><td>1.38</td><td>1.07</td></tr>
          <tr><td>six times</td><td>1.83</td><td>1.63</td></tr>
          <tr><td>however often</td><td>less than 2.20</td><td>less than 2.20</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> One text and one score,
        because the other way was measured: with the title scored among the
        titles, the body among the bodies, and the two added, no weight was
        right for both kinds of query. A word cannot add more than a
        ceiling in one text, but in two scores one word of a title can
        outweigh two words of a body. The length stays in the formula:
        with it switched off the manual came first for all 174, and an
        index page for 47 of the 66 queries of two topics. And the title is
        not scored alone: for the 60 queries of detail that found nothing.
        The two numbers of the formula, 1.2 and 0.75, are the usual ones,
        and the defaults of BM25 in Elasticsearch.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> A field that says what
        a page is about deserves more than its share of the words, and the
        cheapest way to give it is to count it several times. Elasticsearch
        describes the boost of its <code>combined_fields</code> query the
        same way: with a boost of 2 on the title, the score is calculated
        as if each term in the title appeared twice. The limits: the weight
        is a dial. The 5 that repairs the six pages was too light for the
        help center, and 50 lost 14 of the 66 queries of two topics. A
        title that says nothing gets the weight too. A query whose words
        stand in no title gains nothing. And the numbers come from pages
        that are made up, with manuals nearly five times as long as notes.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <TitleWeightViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. Six pages come with their matches: how often
          the words of the query stand in the text of a page, and how many
          words that text has. Red bars grow to the scores as shipped, and
          the short note about orders is marked as the first. Then the rule
          writes the title five times: the counts on the right change, green
          bars grow to the new scores, and the page with the title is marked
          as the first. A line says what lighter weights do. Amber shows the
          practice variation. Three lines give the results. In motion, the
          rows rise in one after another, the bars grow, and the scores and
          each word first rise in; red rings close on the matches and scores
          of the two pages and on the word first as shipped, and green rings
          on their matches and the word first with the rule. Step through
          with the buttons. The figure rests for two minutes before it plays
          again, and the motion setting in the site header can slow or stop
          it. Every result comes from the same functions in the browser and
          is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'One text with the title once (what shipped)',
      preferWhen: 'The bodies are short and of about one length, or the titles say nothing about the page.',
      cost: 'The manual came first for 26 of 174 queries that were its title. Nothing fails: it is found, behind a note.',
    },
    {
      name: 'One text with the title several times (this lesson)',
      preferWhen: 'A title names what its page is about, and the bodies differ in length.',
      cost: 'A weight to measure: 5 was right for 131 of 174, 10 for all 300 queries, and 50 lost 14 of the 66 that name two topics.',
    },
    {
      name: 'Two scores, the title and the body apart, added with a weight',
      preferWhen: 'The fields cannot share one text, as when each is analyzed in its own way, or when a hit in the title alone is the answer.',
      cost: 'No weight was right for both kinds: at half weight 34 queries that were a title were lost, and at 1 a manual with one word in its title passed the note with both for 34 of 66.',
    },
  ],
};

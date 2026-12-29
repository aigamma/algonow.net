import CodeBlock from '../../src/components/CodeBlock.jsx';
import PluralMatchViz from './visuals/PluralMatchViz.jsx';
import solutionSource from './python/src/plural_match/solution.py?raw';
import starterSource from './python/src/plural_match/starter.py?raw';
import answerSource from './python/src/plural_match/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import searchFixture from './python/fixtures/search.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit's help center has a search. It cuts a question and every
        page into words and gives the page that has the most words of the
        question. A customer asks about a refund, and the page says
        refunds. To this search those are two words, so the question finds
        a page by a small word like for, or it finds nothing. Nothing
        fails, and the customer reads the wrong page. In the measurement
        below, 3,575 of 10,000 queries found their page.
      </p>
      <p>
        <strong>The action to practice:</strong> match a word and its
        plural on both sides of a search. The rule fits in three sentences:
      </p>
      <ul>
        <li>One function cuts a plural ending from a word: policies gives policy, and refunds gives refund.</li>
        <li>A short word, and a word that ends in ss or us, is left as it is.</li>
        <li>The same function reads the words of the question and the words of every page.</li>
      </ul>
      <p>
        <strong>Input.</strong> Four help pages with a short text each, and
        four queries, each with the page that it is for. A query writes
        the plural where its page has the singular, or the other way
        round. All of it is inline.
      </p>
      <table>
        <thead><tr><th>page</th><th>its text</th><th>the query for it</th></tr></thead>
        <tbody>
          <tr><td>refunds</td><td>how refunds are paid back to your card</td><td>refund for my cards</td></tr>
          <tr><td>policy</td><td>our policy for a late delivery</td><td>deliveries and policies</td></tr>
          <tr><td>invoice</td><td>download an invoice for an order</td><td>invoices for orders</td></tr>
          <tr><td>address</td><td>change the address on your account</td><td>addresses on accounts</td></tr>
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
        Change one behavior. Some plurals end in es: an address has
        addresses, and a box has boxes. As shipped <code>stem</code> cuts
        their s alone, so addresses gives addresse, which is not the word
        address. Change <code>stem</code> so that the ending es is cut
        after ss and after x. A word like invoices or cases still loses
        its s alone. The file below has four checks at the bottom; as
        shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> addresses on accounts finds address by 3 words
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One test does it, and its place matters.{' '}
          <code>word.endswith(("sses", "xes"))</code> asks for either
          ending in one call, and <code>word[:-2]</code> leaves the last
          two letters off. The test stands before the test for a plain s:
          put after it, it would never be reached, since addresses ends in
          s and has lost that s by then. It asks for the four letters sses
          and not for ses, so that cases keeps its e. And it leaves every
          other es alone, so that invoices still gives invoice. Of the
          sixty real words in the measurement the answer joins six more
          with their plurals: address, box, tax, class, process and inbox.
          It still misses batch, wish, bonus and crash, whose plurals end
          in es after other letters. With it 7,486 of 10,000 queries found
          their page, where the worked example found 6,829. Everything
          outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/plural_match/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own four pages and four queries. Runs alone.' },
    { path: 'python/src/plural_match/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until stem cuts the ending es after ss and after x.' },
    { path: 'python/src/plural_match/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function by hand and on small texts made for one purpose each, holds the search against a second calculation for seeded pages, and checks the practice variation with five wrong versions of it and two right ones written another way. What the rule does with sixty real words, and a seeded search over 300 pages, are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/search.json', role: 'fixture', language: 'json', source: searchFixture,
      description: 'The four pages and the four queries as the file defines them, with the query and the five words of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        as written one query finds its page, by one word at most, and that
        with the rule all four find theirs; that the query about
        deliveries finds nothing as written; that the query about a refund
        and the query about invoices both find the page about a policy by
        the word for; that with the rule the first of them finds its page
        by refund and card; that policies and policy give one word; that
        address, status and bus are left as they are, and ties gives tie;
        and that a text is put in small letters first. Run your copy and
        compare its output with the expected output above; they must match
        line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a search that compares words
        letter by letter. It never stops and never reports an error. A
        query that finds nothing may show up in a report. A query that
        finds another page by the word for shows up nowhere, and it reads
        like a search that works.
      </p>
      <p>
        <strong>What shipped, on the same input.</strong> As written the
        right page is found for 1 of the 4 queries, and no page is found
        by more than 1 word. The query about a refund finds the page about
        a policy by the word for. So does the query about invoices: its
        own page has the word too, and the other page comes first. The
        query about deliveries finds nothing. The query about addresses
        finds its page by the word on. With the rule on both sides all 4
        find their page, by 2 or 3 words.
      </p>
      <p>
        <strong>How it was checked.</strong> First on sixty real words and
        their plurals. The rule joins 40 of them: all 30 that add an s and
        all 10 that change y to ies. It joins none of the 10 that add es,
        none of the 4 words in ie like movie, and none of the 6 that
        follow no rule, like child and children. Then in a seeded search
        of 300 pages a run, five runs. A page is about two of the sixty
        words, each in its singular or its plural by the toss of a coin,
        and a query asks for the two words of a page the same way; a word
        that few pages have counts for more. The pages and the queries are
        made up. As written 3,575 of 10,000 queries found their page:
        2,381 of the 2,421 that wrote both words as the page did, 1,194 of
        the 5,054 that wrote one of them so, and none of the 2,525 that
        wrote neither. With the rule on both sides 6,829 found it.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the pages and the queries,{' '}
        <code>plain</code>, <code>stem</code>, <code>stemmed</code>,{' '}
        <code>best</code>, <code>told</code>, and a demonstration. Here is
        its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong><code>text.lower().split()</code></strong> is two calls
          in a row: the text in small letters, then cut into a list of
          words. Without an argument <code>split</code> cuts at blanks of
          any length.
        </li>
        <li>
          <strong><code>word.endswith("ies")</code></strong> asks whether
          a text ends in some letters. Given a tuple, as in{' '}
          <code>word.endswith(("ss", "us"))</code>, it asks for any one of
          several endings.
        </li>
        <li>
          <strong><code>word[:-3] + "y"</code></strong> is a slice with a
          negative end: the word without its last three letters. Then a y
          is put after it.
        </li>
        <li>
          <strong><code>len(word) &gt; 4 and ...</code></strong> joins
          tests with <code>and</code> and <code>not</code>. The test of
          the length keeps ties from becoming ty, and leaves a word of
          three letters like gas alone.
        </li>
        <li>
          <strong><code>words.append(stem(word))</code></strong> in a loop
          builds a new list, one word at a time.
        </li>
        <li>
          <strong><code>set(words(query))</code></strong> holds each word
          once. <code>wanted &amp; set(words(text))</code> is the set of
          the words that two sets share, and <code>len</code> counts them.
        </li>
        <li>
          <strong><code>best(query, PAGES, stemmed)</code></strong> hands a
          function over as a value, with no brackets after its name.
          Inside, <code>words(query)</code> and <code>words(text)</code>{' '}
          call the one function that was given.
        </li>
        <li>
          <strong><code>for name, text in pages.items()</code></strong>{' '}
          goes through a dictionary, with the key and the value of each
          item under two names.
        </li>
        <li>
          <strong><code>top, most = name, count</code></strong> sets two
          names in one line, and <code>return top, most</code> gives two
          values back as one pair. <code>name, count = found</code> takes
          such a pair apart.
        </li>
        <li>
          <strong><code>{"{'s' if count != 1 else ''}"}</code></strong>{' '}
          inside an f-string chooses between two texts, and{' '}
          <code>{'{query:<25}'}</code> pads a text to a width.{' '}
          <code>new += after[0] == wanted</code> adds a truth value as a
          number.
        </li>
      </ol>
      <p><strong>Trace one query both ways.</strong> The query is invoices for orders, and its page is invoice.</p>
      <table>
        <thead><tr><th></th><th>words of the query</th><th>the page policy has</th><th>the page invoice has</th><th>found</th></tr></thead>
        <tbody>
          <tr><td>as written</td><td>invoices, for, orders</td><td>for</td><td>for</td><td>policy, the first of the two</td></tr>
          <tr><td>with the rule</td><td>invoice, for, order</td><td>for</td><td>invoice, for, order</td><td>invoice, by 3 words</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The function that reads the
        words is handed to <code>best</code> once and used for the query
        and for the pages, so the two sides cannot come apart. That is the
        whole rule, and one side alone is worse than no rule. With the
        rule on the query alone 3,144 of 10,000 queries found their page,
        and on the pages alone 2,934, where the words as written found
        3,575. A page that says refunds and a query that says refunds
        match as written; cut on one side, they no longer do. The rule
        cuts little on purpose. A rule that cut the first of fourteen
        endings joined 36 of the sixty pairs, fewer than the 40 of this
        one, since it cut a word and its plural at different places. It
        also made one word of police and policy, of universe and
        university, and of bus and busy, and 6,390 queries found their
        page. What <code>stem</code> gives back does not have to be a
        word. It has to be the same for a word and its plural.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Whatever is done to
        the words of the pages has to be done to the words of the query.
        Elasticsearch documents the same habit: in most cases the same
        analyzer should be used at index and search time, so that the text
        of a field and the query are changed into the same form. It also
        documents that a stemmer made of rules may not work for words like
        mouse and mice, which do not hold their root. The limits here: the
        rule joins 40 of sixty pairs, and it reads news as new, customs as
        custom, goods as good, premises as premise and means as mean,
        which are other words. A match of words that are one letter apart,
        with no rule at all, found 6,611 of 10,000, close to the 6,829 of
        the rule; it joins 36 of the pairs and also takes change for
        charge and wish for with. Pages are read by the rule when they are
        stored, so when the rule changes every page has to be read again.
        And the pages and the queries of the measurement are made up; only
        the words and their plurals are real.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <PluralMatchViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. At the top stand the four pages, each
          with its words. Under them each query has a line: what the
          search finds for it, and under the name of each page how many
          words of the query that page has. In red, as shipped, the words
          are compared as they are written: a small box marks the page
          that is found, and a thin line the page that the query is for.
          Then the rule, in green: the words of the pages and of the
          queries stand again without their plural endings, each query is
          searched again, and every green box stands over the line of its
          query. Amber shows the practice variation, the ending es. Three
          lines give the results. In motion, each page comes in turn: its
          name and then its words rise into place, one word after another.
          Each query rises in, then the count of each page, then the small
          box grows and what the query finds rises in beside it. The thin
          lines grow from the left, and the words with the rule rise in
          the same way, first those of the pages and then those of the
          queries. The result lines rise in. Rings close on what each step
          points at: white on the words of the first page, on the count of
          each right page, and on refund and refunds, a word and its plural;
          red on what each query finds as shipped and on 1 of 4; green on
          refund as the rule cuts it, on the first query as the rule reads
          it, on what each query finds with the rule, on 4 of 4, and on
          refund on both sides; and amber on the practice variation. Step
          through with the buttons. The
          figure rests for two minutes before it plays again, and the
          motion setting in the site header can slow or stop it. Every
          result comes from the same functions in the browser and is
          compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The words as they are written (what shipped)',
      preferWhen: 'The queries are codes or names of products, where a last s is part of the word and must not be cut.',
      cost: 'In the measurement 3,575 of 10,000 queries found their page, and none of the 2,525 that wrote neither of their two words as the page did.',
    },
    {
      name: 'One rule for plural endings, on both sides (this lesson)',
      preferWhen: 'Questions and pages are ordinary English and differ in singular and plural: 6,829 of 10,000 queries found their page, and 7,486 with es cut after ss and after x.',
      cost: 'It joins 40 of sixty real pairs and reads news as new; when the rule changes every page has to be read again; and on one side alone it found fewer than no rule, 3,144 and 2,934.',
    },
    {
      name: 'A match of words that are one letter apart, with no rule',
      preferWhen: 'Typing mistakes matter as much as plurals: it found 6,611 of 10,000 with the words as written.',
      cost: 'It takes change for charge, wish for with and get for set, and it misses policies and addresses. Here each word of a query was compared with every word of the pages, where an exact word is looked up.',
    },
  ],
};

import CodeBlock from '../../src/components/CodeBlock.jsx';
import QueryGlossaryViz from './visuals/QueryGlossaryViz.jsx';
import solutionSource from './python/src/query_glossary/solution.py?raw';
import starterSource from './python/src/query_glossary/starter.py?raw';
import answerSource from './python/src/query_glossary/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import queriesFixture from './python/fixtures/queries.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s handbook search matches the words of a question against the words of each
        page. Staff type abbreviations, such as PTO and SSO, and the handbook mostly writes them
        out. So a question with an abbreviation found nothing, or it found a page that happened to
        share another word.
      </p>
      <p>
        <strong>The action to practice:</strong> expand the abbreviations of a query from a
        glossary. The rule fits in three sentences:
      </p>
      <ul>
        <li>Each typed word is looked up in a glossary, and its long form is added to the query, once.</li>
        <li>An added long form has to stand in the page as a phrase, its words one after another, and it counts half as much as a typed word.</li>
        <li>Only typed words are looked up, so what was added is never expanded again.</li>
      </ul>
      <p>
        <strong>Input.</strong> Ten pages of the handbook, a glossary of four abbreviations, and
        eight queries, each with the page that answers it. All of it is inline.
      </p>
      <table>
        <thead><tr><th>queries</th><th>count</th><th>as typed</th></tr></thead>
        <tbody>
          <tr><td>an abbreviation alone</td><td>3</td><td>nothing is found: no page uses it</td></tr>
          <tr><td>an abbreviation and another word</td><td>4</td><td>the other word finds a page, the right one three times</td></tr>
          <tr><td>no abbreviation</td><td>1</td><td>the same both ways</td></tr>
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
        Change one behavior. The handbook has more than one way to write a thing out: paid time
        off is also annual leave, and work from home is also remote work. So the glossary of the
        practice file gives each abbreviation a list of long forms. As the file is written,{' '}
        <code>expand</code> adds only the first long form of a word. Change it so that it adds
        every long form of each typed word that the glossary knows: in the order of the query, then
        in the order of the glossary, and each long form once. The file below has the pages, the
        practice glossary, the queries, <code>expand</code> as shipped, the other functions of the
        worked example, and four checks at the bottom; as shipped it prints <code>NOT OK</code> and
        stops.
      </p>
      <p>
        <strong>Hint.</strong> A loop inside the loop goes over the list of one word. The function{' '}
        <code>once</code>, which is in the file, keeps the first of two equal items.
      </p>
      <p>
        <strong>Expected result.</strong> The eight queries find 14 pages, where one long form for
        each word found 10: the two queries about wfh also find the page about remote work, and
        the two about pto also find the page about annual leave.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One more loop. For each typed word that the glossary knows, the inner loop goes over its
          list of long forms and adds each, and <code>once</code> keeps the first of two equal
          ones. There are three mistakes to look for: leaving <code>once</code> out, so that a long
          form that two words share is added twice and counts twice; a loop over the glossary and
          not over the query, which gives the order of the glossary; and adding an unknown word
          itself, a trap of <code>get</code> with a default. The four pages that are found in
          addition are p09, about annual leave, for the two queries about pto, and p10, about
          remote work, for the two about wfh. In the measurement below, every page of a topic is
          then found, 800 of 800. The price is small and real: two phrases are found by chance
          more often than one, so the share of the first three results that are about the topic
          goes from 93.6 to 91.5 percent. Everything outside the marked region is the practice
          file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/query_glossary/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: ten pages, a glossary, eight queries, words (a text as words in small letters without marks), once (each item the first time only), expand (the long forms to add), holds (a phrase as words one after another), score, search (the pages best first), search_shipped (what shipped: the same search with an empty glossary), and a demonstration that prints the pages found for every query both ways. Runs alone.' },
    { path: 'python/src/query_glossary/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the pages, a glossary with a list of long forms for each abbreviation, the queries, expand as shipped, the other functions of the worked example, and four checks. Prints NOT OK until expand adds every long form of a typed word.' },
    { path: 'python/src/query_glossary/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks words, once, expand, holds, and score one by one, every list of results against a search written another way, what shipped, the limits of the rule, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/queries.json', role: 'fixture', language: 'json', source: queriesFixture,
      description: 'The pages, the glossary, the queries, and the practice glossary exactly as the lesson files define them; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: as typed, sso finds
        nothing, and with the glossary it finds p03 with half a point; for pto rules, p02 stands
        first with 1.5 points; pto alone finds p01 before p02; a query without an abbreviation is
        not changed; and all eight queries have their page first. Run your copy and compare its
        output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a query that is one abbreviation. Nobody writes sso in
        the handbook, so the search has nothing to match and returns nothing, although p03 is about
        exactly that. The quieter failure is pto rules: p01 holds pto and p02 holds rules, each
        has one point, and the page about the balance stands first because of its id.
      </p>
      <p>
        <strong>What shipped, on the same queries.</strong> As typed, four of eight queries have
        their page first: three find nothing, and one has another page first. Six pages are found
        in all, and ten with the glossary.
      </p>
      <p>
        <strong>How it was checked.</strong> Every list of results is compared with one from a
        search written another way: it finds a phrase by sliding along the words of a page, and it
        takes the best page again and again. Then a seeded handbook of 800 pages on 200 topics.
        Each topic has a short form and two long forms of three common words, and each of its four
        pages names it in one way: 238 pages by the short form, 382 by the first long form, and
        180 by the second. Every topic is asked for by its short form. As typed, 42 of the 200
        queries find nothing, and 238 of the 800 pages are found, 29.8 percent. With one long form
        as a phrase, every query finds something, 620 pages are found, 77.5 percent, and 193
        queries have a page of their topic first. Of the results among the first three, 93.6
        percent are about the topic; the others hold the three words in a row by chance. With a
        full point for an added phrase, such a page can stand before a page with the typed word,
        and 169 queries have a page of their topic first. With the long form as loose words, a
        query gets 631 results on average, and 14.2 percent of the first three are about the topic.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the pages, the glossary, the queries, five small functions,
        the search, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A dictionary as a table.</strong> <code>GLOSSARY</code> gives the long form of
          each short form. <code>word in glossary</code> asks for a key, and{' '}
          <code>glossary[word]</code> gives its value.
        </li>
        <li>
          <strong>strip with marks.</strong> <code>{'word.strip(".,:;?!()")'}</code> takes those
          marks off the two ends of a word, and leaves the middle alone.
        </li>
        <li>
          <strong>An empty text counts as false.</strong> <code>if word:</code> keeps a word only
          when something is left of it.
        </li>
        <li>
          <strong>not in on a list.</strong> <code>if item not in out</code> keeps the first of two
          equal items, which is all of <code>once</code>.
        </li>
        <li>
          <strong>A phrase inside a text.</strong> The words of the page are joined with spaces,
          and <code>in</code> looks for the phrase. The spaces that are put around both keep a
          phrase from beginning or ending inside a word.
        </li>
        <li>
          <strong>Adding to a number.</strong> <code>points += 1</code> for a typed word, and{' '}
          <code>points += ADDED</code> for a long form.
        </li>
        <li>
          <strong>A list of pairs.</strong> <code>found.append((page, points))</code> keeps a page
          with its points.
        </li>
        <li>
          <strong>sorted with a key.</strong>{' '}
          <code>{'key=lambda pair: (-pair[1], pair[0])'}</code> sorts by the points, the highest
          first because of the minus, and then by the id.
        </li>
        <li>
          <strong>An empty dictionary as an argument.</strong> <code>{'search(query, pages, {})'}</code>{' '}
          is what shipped: the same search with a glossary that knows nothing.
        </li>
        <li>
          <strong>and that stops early.</strong> <code>found and found[0][0] == answer</code> does
          not look at the first page when the list is empty.
        </li>
      </ol>
      <p><strong>Trace three queries</strong> through both ways.</p>
      <table>
        <thead><tr><th>query</th><th>added</th><th>as typed</th><th>with the glossary</th></tr></thead>
        <tbody>
          <tr><td>sso</td><td>single sign on</td><td>nothing</td><td>p03 0.5</td></tr>
          <tr><td>pto balance</td><td>paid time off</td><td>p01 2.0</td><td>p01 2.0, p02 0.5</td></tr>
          <tr><td>pto rules</td><td>paid time off</td><td>p01 1.0, p02 1.0</td><td>p02 1.5, p01 1.0</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The glossary is data and not code, so the people who
        know the handbook can read it and correct it. A long form is matched as a phrase because
        its words are common ones, such as time, off, sign, and on, and each of them alone is in
        many pages. An added long form counts half because it is a guess about what was meant, and
        the typed word is not: a page that holds what was typed stands first. Only typed words are
        looked up, so one expansion cannot set off another. And what shipped is the same search
        with an empty glossary, so the comparison changes one thing.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Translate the words of the user into the
        words of the documents before matching, and keep the translation in a table that people
        can read. The limits: the glossary has to be kept, and a missing entry fails as quietly as
        before. An abbreviation with two meanings gets the long form of the glossary, whatever was
        meant. The other direction is not covered: a query that writes paid time off out does not
        find the page that says PTO. The search knows no word forms, so rule is not rules. One
        long form for each word finds three quarters of the pages in the measurement, and the
        practice variation takes several. A search by meaning, with embeddings, finds another
        wording without a table, at the price of a model and an index, and an abbreviation that
        only one company uses may still need the table.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <QueryGlossaryViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own eight queries at a reading pace: about
          thirty-one seconds in all. The queries stand in rows as they were typed. Then the long
          form that the glossary adds is written beside seven of them. The next column gives the
          pages found as typed, the first of them in a box: green when it is the page that answers
          the query, red when it is another, and three queries find nothing. The last column gives
          the pages found with the glossary, and all eight boxes are green. Below the table, the
          points of two pages for the query pto rules are added up: one point for the page that
          holds pto, and one and a half for the page that holds rules and the phrase paid time
          off. Lines at the bottom give the count of each way, and the last step gives the result
          of the practice variation. In motion, each row of a column drops into its place as it
          fades in, box and text together, and so does each line of the points; every line at
          the bottom rises in. A white ring closes on each abbreviation in turn. Red rings close
          on each query that finds nothing or another page first as typed, and on what the line
          says of them; green rings close on each query that the glossary puts right, and on the
          count of its line. Then a green ring closes on the phrase that earns the half point and
          on the page it puts first, a red ring on the column as typed and a green ring on the
          column with the glossary, and amber rings on what the practice changes and what that
          comes to. Step through with the buttons. The figure rests for two
          minutes before it plays again, and the motion setting in the site header can slow or stop
          it. Every result comes from the same functions run in the browser and is compared with
          the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The words as typed (what shipped)',
      preferWhen: 'Staff and handbook use the same words, or the queries are codes and names that have to match exactly.',
      cost: 'An abbreviation that the pages write out finds nothing: 42 of 200 queries in the measurement, and 29.8 percent of the pages of a topic.',
    },
    {
      name: 'A glossary whose long forms are matched as phrases (this lesson)',
      preferWhen: 'The abbreviations are known and few enough to list, and the pages write them out.',
      cost: 'The glossary has to be kept, an abbreviation with two meanings gets the wrong phrase, one long form finds 77.5 percent of the pages, and a phrase of common words is also found by chance: 6.4 percent of the first three results.',
    },
    {
      name: 'The long form added as loose words',
      preferWhen: 'Never for long forms made of common words. It can be defended only when every added word is rare, such as a product code.',
      cost: 'Each word counts wherever it stands: 631 results for a query in the measurement, and 14.2 percent of the first three are about the topic.',
    },
  ],
};

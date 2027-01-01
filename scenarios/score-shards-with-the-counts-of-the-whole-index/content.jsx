import CodeBlock from '../../src/components/CodeBlock.jsx';
import WholeCountsViz from './visuals/WholeCountsViz.jsx';
import solutionSource from './python/src/whole_counts/solution.py?raw';
import starterSource from './python/src/whole_counts/starter.py?raw';
import answerSource from './python/src/whole_counts/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit's help center search keeps its documents in two shards, one for each
        product. A word of the query weighs more the fewer documents have it, and
        every shard counted in its own documents. Nearly every billing page says
        invoice, so the word weighed little there, and it weighed much in the API
        shard, where one page has it. For the query download invoice, two API pages
        with one of the words came before every billing page that has both. In the
        measurement below, with shards by product, the first result had every word
        of the query for 259 of 400 queries.
      </p>
      <p>
        <strong>The action to practice:</strong> score every shard with the counts
        of the whole index. The rule fits in three sentences:
      </p>
      <ul>
        <li>First ask every shard in how many of its documents each word of the query is, and add the counts up.</li>
        <li>Then score every shard with those same counts.</li>
        <li>Compare only scores that were made with the same counts.</li>
      </ul>
      <p>
        <strong>Input.</strong> Ten documents in two shards, each document a set of
        three words, and a query of two words. All of it is inline.
      </p>
      <table>
        <thead><tr><th>counted in</th><th>documents</th><th>with download</th><th>with invoice</th></tr></thead>
        <tbody>
          <tr><td>the billing shard</td><td>5</td><td>4</td><td>5</td></tr>
          <tr><td>the api shard</td><td>5</td><td>1</td><td>1</td></tr>
          <tr><td>the whole index</td><td>10</td><td>5</td><td>6</td></tr>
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
        Change one behavior. A shard does not send every document that it has: it
        sends its best ones, and what the shards send is put together. As the
        practice file is written, <code>search</code> shares k out among the shards,
        so for the best 4 each of the two shards sends 2, and two billing pages with
        both words are left out for two API pages with one. Change{' '}
        <code>search</code> so that it gives the best k of the whole index, and no
        shard sends more than k results. The file below has the index,{' '}
        <code>from_shard</code>, which notes how many results a shard sent,{' '}
        <code>search</code> as shipped, and three checks at the bottom; as shipped
        it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> b1, b2, b3, b5
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          A shard cannot know how many of the best k are its own: all of them can
          be in one shard, as the four billing pages are here. So every shard sends
          its best k, and <code>best</code> puts what was sent in order again and
          keeps k. Nothing better can be missing, because a document that its own
          shard did not send has k better ones before it. The price is in what is
          sent. In the measurement, for the best 8 of four shards, a share of 2 from
          each shard kept 1,328 of the 3,200 results that belong there and gave no
          query its right list, and 8 from each shard sent 12,781 results where the
          shares sent 3,200. Everything outside the marked region is the practice
          file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/whole_counts/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own ten documents. Runs alone.' },
    { path: 'python/src/whole_counts/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until every shard sends its best k.' },
    { path: 'python/src/whole_counts/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the ten documents of the lesson and on small inputs made for one purpose each, and checks the practice variation with four wrong versions of it. The same functions on a seeded index of 1,200 documents in four shards are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/index.json', role: 'fixture', language: 'json',
      description: 'The ten documents and the query as the file defines them, with the words of a document in the order of the alphabet; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the
        counts of the billing shard, of the API shard, and of the whole index; the
        line of the best three as shipped; that one of them has every word of the
        query, and all three with the rule; the score of one API page with the
        counts of its shard and with those of the index; that equal scores come by
        name; what <code>in</code> says of a set; and that the search gives the same
        for two shards as for one shard with every document. Run your copy and
        compare its output with the expected output above; they must match line for
        line.
      </p>
      <p>
        <strong>The failure case</strong> is a comparison. Each shard's scores are
        right among its own documents: in the API shard a page with a word of the
        query is rare, and comes first there. The mistake is to put the scores of
        two shards into one list, when one shard gave invoice a weight of 0.69 and
        the other a weight of 1.79.
      </p>
      <p>
        <strong>What shipped, on the same documents.</strong> The best three are
        a1, a2, and b1, and one of them has both words. With the rule they are b1,
        b2, and b3, and all three have both.
      </p>
      <p>
        <strong>How it was checked.</strong> The measurement is a seeded index:
        1,200 documents of four products in four shards, and 400 queries of two
        words, a word of a product and a general word of one document. All of it is
        made up. A word of a product is in 80.6 documents of its own shard and in
        3.5 of each other shard, on average. As shipped the first result had both
        words for 259 of the 400 queries, and of the 1,171 places among the best
        three that a document with both words could fill, 614 were filled. With the
        counts of the whole index it is all 400 and all 1,171, and that side is
        right by construction: with one set of weights, a document with every word
        cannot be beaten. The same documents spread at random into four shards gave
        400 of 400 both ways. Shards of 600, 300, 200, and 100 documents gave 273
        by product, and 400 at random.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the index, <code>counts</code>,{' '}
        <code>score</code>, <code>best</code>, <code>search_as_shipped</code>,{' '}
        <code>whole</code>, <code>search</code>, four small functions for the lines
        of the output, and a demonstration. Here is its Python, construct by
        construct.
      </p>
      <ol>
        <li>
          <strong>A set, written with braces.</strong>{' '}
          <code>{'{"download", "invoice", "pdf"}'}</code> holds each word once, and{' '}
          <code>word in words</code> asks whether one is there. Empty braces are a
          dictionary; an empty set is <code>set()</code>.
        </li>
        <li>
          <strong>A dictionary of dictionaries.</strong>{' '}
          <code>shards.values()</code> gives the documents of each shard, and{' '}
          <code>documents.items()</code> each name with its words.
        </li>
        <li>
          <strong>Two values from one function.</strong>{' '}
          <code>return len(documents), found</code>, and{' '}
          <code>total, found = counts(documents, query)</code> takes them apart.
        </li>
        <li>
          <strong><code>math.log</code>.</strong>{' '}
          <code>math.log(1 + total / found[word])</code>: a word in every document
          weighs log 2, and a word in one of five weighs log 6.
        </li>
        <li>
          <strong>Counts added up with <code>get</code>.</strong>{' '}
          <code>found[word] = found.get(word, 0) + here[word]</code>.
        </li>
        <li>
          <strong>A minus sign, and a sort of pairs.</strong> Pairs sort by their
          first part and then by their second. So <code>(-points, name)</code> puts
          the highest score first and equal scores by name, and{' '}
          <code>order[:k]</code> keeps the first k.
        </li>
        <li>
          <strong><code>update</code>, <code>.2f</code>, and assert with a message.</strong>{' '}
          <code>index.update(documents)</code> puts the documents of a shard into
          one dictionary of all.
        </li>
      </ol>
      <p><strong>Trace two documents</strong> through both searches.</p>
      <table>
        <thead><tr><th>document</th><th>words of the query</th><th>with the counts of its shard</th><th>with the counts of the index</th></tr></thead>
        <tbody>
          <tr><td>a1, in api</td><td>download</td><td>log(1 + 5/1) = 1.79</td><td>log(1 + 10/5) = 1.10</td></tr>
          <tr><td>a2, in api</td><td>invoice</td><td>log(1 + 5/1) = 1.79</td><td>log(1 + 10/6) = 0.98</td></tr>
          <tr><td>b1, in billing</td><td>download, invoice</td><td>log(1 + 5/4) + log(1 + 5/5) = 1.50</td><td>1.10 + 0.98 = 2.08</td></tr>
          <tr><td>b4, in billing</td><td>invoice</td><td>log(1 + 5/5) = 0.69</td><td>0.98</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The counts are gathered for the words
        of one query, so a shard sends a few numbers and no document. They are
        gathered before any score is made, because a score cannot be corrected
        afterwards without the counts that made it. And the weight of a word is
        worked out only for a document that has the word, so a count of nothing is
        never divided by.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Numbers are compared only
        when they were made the same way. The limits: the rule costs one more
        exchange with every shard before the search. Where documents are spread
        over the shards at random, each shard counts nearly what the whole index
        counts, and the exchange buys nothing: both ways put a document with every
        word first for all 400 queries of the measurement. The score here leaves out how often a word is in a document
        and how long the document is, which a full keyword score counts too. And
        Elasticsearch names both ways: by default each shard scores with its own
        counts, and the search type <code>dfs_query_then_fetch</code> asks every
        shard for its counts first, at the price of one more round trip.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <WholeCountsViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. The ten documents come in under their shards, each
          with the words of the query that it has, and then each shard gets its own
          counts. Red bars grow for the scores as shipped: a1 and a2, with one word
          each, have the longest, and b1 is third. Then the counts of the whole
          index appear, and green bars grow for the scores of the rule: the four
          billing pages with both words have the longest, and b1, b2, and b3 are
          the best three. A line compares a1 and b1 both ways. Three lines give the
          results, and a last line the practice variation. In motion, the documents
          rise in one after another, the counts of each shard come in with its line,
          the bars grow, and the numbers and places rise in; red rings close on the
          line of each shard and on the places as shipped, green rings on the line of
          the whole index and on the places with the rule, and then rings on both
          scores of a1 and on the green score of b1. Step through with the
          buttons. The figure rests for two minutes before it plays again, and the
          motion setting in the site header can slow or stop it. Every result comes
          from the same functions in the browser and is compared with the Python
          run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Every shard scores with its own counts (what shipped)',
      preferWhen: 'Documents are spread over the shards at random, so that every shard counts nearly what the index counts: both ways put a document with every word first for all 400 queries.',
      cost: 'Where shards are filled by a rule, the weights differ from shard to shard: with shards by product the first result had every word for 259 of 400 queries.',
    },
    {
      name: 'Gather the counts first (this lesson)',
      preferWhen: 'Shards are filled by a rule, or several indexes are searched as one, and the best results of all have to be in one order.',
      cost: 'One more exchange with every shard before each search, and a count for every word of the query from every shard.',
    },
    {
      name: 'One shard for everything',
      preferWhen: 'The index is small enough for one machine: then there is one set of counts and nothing to gather.',
      cost: 'It does not grow: once the documents no longer fit, the index is split, and the choice between the two ways above comes back.',
    },
  ],
};

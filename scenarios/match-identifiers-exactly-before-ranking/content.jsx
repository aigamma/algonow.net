import CodeBlock from '../../src/components/CodeBlock.jsx';
import ExactIdsViz from './visuals/ExactIdsViz.jsx';
import solutionSource from './python/src/exact_ids/solution.py?raw';
import starterSource from './python/src/exact_ids/starter.py?raw';
import answerSource from './python/src/exact_ids/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import chunksFixture from './python/fixtures/chunks.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit's support assistant finds help chunks by similarity, and hands the two most similar
        ones to the model. A customer asked what error E-4012 means. The most similar chunk was
        about E-4021, another error, on a page that happens to be worded like the question, and
        the assistant explained the wrong error. Asked about a code that has no page at all, it
        was handed two chunks about other errors.
      </p>
      <p>
        <strong>The action to practice:</strong> match the identifiers of a query exactly before
        ranking. The rule fits in three sentences:
      </p>
      <ul>
        <li>A token with a digit and a letter in it is an identifier: an error code, a version, a part number.</li>
        <li>Only a chunk that holds every identifier of the query, letter for letter, is a candidate. Capitals and punctuation at the ends are set aside.</li>
        <li>The candidates are ranked by similarity as before. If no chunk holds the identifier, none is handed over, and the assistant can say that it has no page on it.</li>
      </ul>
      <p>
        <strong>Input.</strong> Six help chunks, two queries, and the similarity of every chunk
        to each query. All of it is inline.
      </p>
      <table>
        <thead><tr><th>chunk</th><th>similarity to the first query</th><th>text</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>0.84</td><td>Error E-4021 means that the card was declined. Ask for another card.</td></tr>
          <tr><td>2</td><td>0.82</td><td>Error E-4012 means that the session has expired. Sign in again.</td></tr>
          <tr><td>6</td><td>0.79</td><td>Error e-4012 can also follow a change of password.</td></tr>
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
        Change one behavior. An order number has no letter in it, so the worked example does not
        see it as an identifier, and a customer who asks for order 88123 gets the chunk about
        order 88132 first. Change <code>is_identifier</code> so that a token with five digits or
        more is an identifier too. A plain number, such as the 14 in 14 days or the year 2024,
        stays a plain number, and so does a version such as 4.0.12, which has only four digits.
        The file below has four chunks about orders, a query with its similarities,{' '}
        <code>is_identifier</code> as shipped, the other functions of the worked example, and
        three checks at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Count the digits in a number, in place of the{' '}
        <code>True</code> and <code>False</code> for the digit. The count can then be compared
        with 5.
      </p>
      <p>
        <strong>Expected result.</strong> The query holds the identifier 88123, and the chunks 2
        and 4 are handed over in place of the chunks 1 and 2.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          A count takes the place of a flag, and the last line has two ways to be true. There are
          three mistakes to look for. Taking every token with a digit for an identifier makes the
          14 in 14 days a demand on every chunk. Counting the signs of the token, with{' '}
          <code>len</code>, takes the version 4.0.12 for an order number, because it has six
          signs. And <code>{'digits > 5'}</code> wants six digits where five are enough. The
          rule is still a guess from the shape of a token: a date written in digits and an
          amount of money have five digits too. Everything outside the marked region is the
          practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/exact_ids/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: six help chunks, two queries with the similarity of every chunk, is_identifier (a token with a digit and a letter), identifiers (the identifiers of a text as a set), by_similarity (what shipped: the most similar chunks), by_identifier (the most similar chunks among those that hold every identifier of the query), told for the output, and a demonstration. Runs alone.' },
    { path: 'python/src/exact_ids/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: four chunks about orders, a query, is_identifier as shipped, the other functions, and three checks. Prints NOT OK until a token with five digits or more is an identifier too.' },
    { path: 'python/src/exact_ids/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the identifiers against ones found with patterns, and every ranking against one made by a filter and a stable sort, what shipped, a code that no chunk holds, a query without an identifier, the limits of the rule, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/chunks.json', role: 'fixture', language: 'json', source: chunksFixture,
      description: 'The six chunks, the two queries with their similarities, and the number of chunks to hand over exactly as solution.py defines them, and the input of the practice file; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the two most
        similar chunks are 1 and 2, and the first of them is about another error; by the rule
        the chunks 2 and 6 are handed over; for the code that no chunk holds, none is handed
        over; and a query without an identifier gets what shipped. Run your copy and compare its
        output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a look-alike code in first place. The chunk about
        E-4021 has a similarity of 0.84 to the question about E-4012, and the chunk about E-4012
        itself has 0.82.
      </p>
      <p>
        <strong>What shipped, on the same input.</strong> The chunks 1 and 2 for both queries.
        By the rule: the chunks 2 and 6 for E-4012, and no chunk for E-4099.
      </p>
      <p>
        <strong>How it was checked.</strong> The identifiers are compared with ones found with
        patterns, and every ranking with one made by a filter and a stable sort. Then 390 seeded
        help pages: one for each of 300 error codes, 30 overviews that name three codes each,
        and 60 guides without a code. The similarity is the cosine over letter triples. It
        stands in for an embedding: like one, it sees that two codes look alike, and it is not
        one. For 200 queries about a code that has a page, the most similar chunk holds that
        code for 52, and one of the first two for 63. By the rule the first chunk holds the code
        for all 200: for 159 it is the page of the code itself, and for the others an overview
        that names it. For 50 queries about a code that has no page, what shipped puts a page
        about another code first 50 times, and the rule hands over nothing 50 times. For 60
        queries without a code, both ways give the same chunks. A ranking by shared words puts a
        chunk with the code first for 162 of the 200, and its fusion with the similarity for
        158. For a code without a page, both of those answer with another code every time.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the chunks, the queries with their similarities,{' '}
        <code>is_identifier</code>, <code>identifiers</code>, the two ways to choose the chunks,
        and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A dictionary from a text to a list.</strong> <code>QUERIES</code> gives for
          each query the similarities of the six chunks. <code>QUERIES.items()</code> gives the
          pairs, and <code>first, second = QUERIES</code> takes the dictionary apart into its
          keys.
        </li>
        <li>
          <strong>Questions to a single sign.</strong> <code>sign.isdigit()</code> and{' '}
          <code>sign.isalpha()</code> ask whether a sign is a digit or a letter. Two names start
          as <code>False</code> and are set in the loop, and <code>digit and letter</code> is
          true only if both were.
        </li>
        <li>
          <strong>split with nothing in the brackets.</strong> <code>text.split()</code> cuts a
          text at every run of spaces.
        </li>
        <li>
          <strong>strip with signs.</strong> <code>token.strip(ENDS)</code> takes those signs off
          both ends of a token, and none out of its middle, so the hyphen and the dots stay.{' '}
          <code>upper()</code> then makes the letters capitals.
        </li>
        <li>
          <strong>A set.</strong> <code>found = set()</code> starts an empty one, and{' '}
          <code>found.add(token)</code> puts a token in. A set holds a value once.
        </li>
        <li>
          <strong>One set inside another.</strong> <code>{'wanted <= held'}</code> is true when
          every member of the first set is in the second. The empty set lies in every set, so a
          query without an identifier passes every chunk.
        </li>
        <li>
          <strong>sorted with a key.</strong>{' '}
          <code>sorted(range(1, len(scores) + 1), key=lambda number: -scores[number - 1])</code>{' '}
          gives the numbers of the chunks, and the minus sign puts the most similar first.
        </li>
        <li>
          <strong>or for an empty text.</strong> <code>{"' '.join(...) or 'none'"}</code> prints
          the word none where the joined text is empty, because an empty text counts as false.
        </li>
        <li>
          <strong>A list as a condition.</strong> <code>if ruled:</code> is true when the list
          holds something.
        </li>
        <li>
          <strong>assert with a message.</strong> Four facts about the result are checked before{' '}
          <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace the first query</strong> through the rule. It holds one identifier, E-4012.</p>
      <table>
        <thead><tr><th>chunk, by similarity</th><th>similarity</th><th>identifiers</th><th>holds E-4012</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>0.84</td><td>E-4021</td><td>no</td></tr>
          <tr><td>2</td><td>0.82</td><td>E-4012</td><td>yes: handed over</td></tr>
          <tr><td>6</td><td>0.79</td><td>E-4012, written e-4012</td><td>yes: handed over</td></tr>
          <tr><td>3</td><td>0.71</td><td>E-4010, E-4012, E-4019</td><td>yes, and two are enough</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The rule is a filter, and not a bonus on the score:
        with a bonus a look-alike can still come first, and a code without a page still gets an
        answer. An identifier is known by its shape, so there is no list of codes to keep. The
        candidates are ranked by similarity as before: the rule decides who may be ranked, and
        not how. An empty list is a result of its own, and the caller has to say that there is
        no page. A plain number is no identifier, or the 14 in 14 days would be a demand on
        every chunk. And <code>by_similarity</code> stays in the file, because it is what
        shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Where a near miss is a wrong answer, match
        exactly first and rank second. The limits: a code that is written another way, E4012
        without its hyphen, finds nothing, and so does a code with a typing mistake. Known
        formats have to be made alike before they are compared. An order number has no letter,
        which is the practice variation. A word such as 3rd is taken for an identifier. A range
        of codes is not understood. A chunk can hold the code and be about something else: for
        41 of the 200 queries in the measurement the first chunk was an overview. And two
        identifiers in one query have to stand in one chunk.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ExactIdsViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own chunks at a reading pace: about
          thirty-one seconds in all. The query stands at the top, and the six chunks come in as
          rows, each with a bar for its similarity to the query. In the column for what shipped,
          the two most similar chunks are marked as handed over, and the first of them is about
          E-4021. Then the code of the query turns green, in the query and in the chunks 2, 3,
          and 6, and the other codes turn violet. The chunks that do not hold the code fade, and
          in the column for the rule the chunks 2 and 6 are marked as handed over. Below, a
          second query asks about E-4099: what shipped hands over the same two chunks, and by
          the rule no chunk holds that code. Lines at the bottom give both results and the
          result of the practice variation. In motion, the chunks come one after another, each
          row rising into place as its bar grows from its left; then what each way hands over
          rises in, the most similar chunk first. White rings close on the similarity of each
          chunk as it lands, on the query, on the code of the first chunk handed over, and on
          the similarity of each candidate. Red rings close on what shipped hands over, green
          rings on the code of the query wherever it is marked and on what the rule hands over,
          violet rings on every other code, and amber rings on the result of the practice
          variation. Step through with the buttons. The figure rests for
          two minutes before it plays again, and the motion setting in the site header can slow
          or stop it. Every result comes from the same functions run in the browser and is
          compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Similarity alone (what shipped)',
      preferWhen: 'The questions are in everyday words and carry no code, where a chunk that is close in meaning is the right one.',
      cost: 'Two codes that look alike are close too: in the measurement the first chunk held the code that was asked for 52 of 200 queries, and for a code without a page it was about another code 50 times of 50.',
    },
    {
      name: 'Exact identifiers before the ranking (this lesson)',
      preferWhen: 'Queries carry codes, versions, or part numbers, and a near miss is a wrong answer.',
      cost: 'It finds nothing for a code that is written another way or mistyped, it needs a rule for what an identifier looks like, and a chunk that holds the code can still be about something else.',
    },
    {
      name: 'Fusing a ranking by words with the similarity',
      preferWhen: 'Exact words matter in every kind of query, and one way of ranking should serve them all.',
      cost: 'It makes the right code likely, and not sure: the first chunk held the code for 158 of 200 queries in the measurement, and for a code without a page it still answered with another code 50 times of 50.',
    },
  ],
};

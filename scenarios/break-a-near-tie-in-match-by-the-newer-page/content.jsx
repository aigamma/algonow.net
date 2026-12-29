import CodeBlock from '../../src/components/CodeBlock.jsx';
import NearTieViz from './visuals/NearTieViz.jsx';
import solutionSource from './python/src/near_tie/solution.py?raw';
import starterSource from './python/src/near_tie/starter.py?raw';
import answerSource from './python/src/near_tie/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import foundFixture from './python/fixtures/found.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit's help center holds release notes and guides, and the assistant answers from the
        chunks that a search finds. A user asked how many rows an export may have. Two release
        notes matched: one from 2024 that says 1,000 rows, and one from 2026 that says 10,000.
        The old one matched the words of the question a little better, 0.82 against 0.79. The
        search that shipped ranked by the match alone, and the assistant answered 1,000.
      </p>
      <p>
        <strong>The action to practice:</strong> break a near tie in match by the newer page.
        The rule fits in three sentences:
      </p>
      <ul>
        <li>Chunks whose match lies within a small margin of the best match are near ties.</li>
        <li>Among near ties the newest page comes first, and then the same is done again with the chunks that are left.</li>
        <li>A page that matches clearly best stays first, however old it is.</li>
      </ul>
      <p>
        <strong>Input.</strong> Four questions, each with three chunks that the search found:
        the page, the day it was published, and its match. The margin is 0.05. All of it is
        inline.
      </p>
      <table>
        <thead><tr><th>the export question</th><th>published</th><th>match</th><th>as shipped</th><th>by the rule</th></tr></thead>
        <tbody>
          <tr><td>note 2024-03: 1,000 rows</td><td>2024-03-04</td><td>0.82</td><td>first</td><td>second</td></tr>
          <tr><td>note 2026-09: 10,000 rows</td><td>2026-09-14</td><td>0.79</td><td>second</td><td>first</td></tr>
          <tr><td>guide exports</td><td>2023-06-20</td><td>0.61</td><td>third</td><td>third</td></tr>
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
        Change one behavior. The rule put a release note about a new invitation email ahead of
        the guide that says how to invite a teammate: the two match about equally, and the
        guide is from 2023. But the guide was reviewed in October 2026, after the note came
        out, and found to be right. As the practice file is written, the day that counts for a
        page is the day it was published. Change <code>counted</code> so that a review counts:
        it returns the day of the last review, if the page has one and it is later than the
        day it was published. The file below has the chunks with the day of their last review,
        one question more than the worked example, <code>counted</code> as shipped, and three
        checks at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> The right page comes first for 4 of 5 questions.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One test with two parts, joined by <code>and</code>: the first part asks whether
          there is a review at all, and only then does the second part compare two days. There
          are three mistakes to look for. Returning the day of the review every time gives{' '}
          <code>None</code> for a page that was never reviewed. Taking the later of the two
          days without asking for <code>None</code> first ends in an error. And a review dated
          before the page was published, a slip in the data, must not make a page look older
          than it is. The fifth question shows what the change cannot do: its guide was never
          reviewed, and still loses to a newer note. Over the 834 seeded questions that a guide
          answers, a review that counts gives the guide first for 816 in place of 806 with a
          margin of 0.1, and for 692 in place of 599 with a margin of 0.2. Everything outside
          the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/near_tie/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: four questions with their chunks, by_match (what shipped), next_one (the newest of the near ties of the best match), ranked (the same again with the chunks that are left), and a demonstration that prints both orders. Runs alone.' },
    { path: 'python/src/near_tie/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the chunks with the day of their last review, one question more, counted as shipped, and three checks. Prints NOT OK until a review counts as the day of a page.' },
    { path: 'python/src/near_tie/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every ranking against one made from the definition of the rule, for the lesson and for 400 seeded lists of chunks, checks a chunk at exactly the margin, a chain of near ties, the limits of the rule, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The measurement on 2,000 seeded questions, with a weight that halves with age and other rivals beside the rule, is in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/found.json', role: 'fixture', language: 'json', source: foundFixture,
      description: 'The questions, their chunks, the right pages, and the margin exactly as solution.py defines them, and the reviews and the fifth question of the practice file; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: as shipped the
        old note is first for the export question; by the rule the new note is first and the
        old one second; the guide for passwords has no near tie and stays first; with no margin
        the order is the order by match; and the right page comes first for 2 of 4 questions as
        shipped and for 3 of 4 by the rule. Run your copy and compare its output with the
        expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a difference in match that means nothing: 0.03
        between two notes about the same thing decided which fact the user was told.
      </p>
      <p>
        <strong>What shipped, on the same chunks.</strong> As shipped the right page comes
        first for 2 of 4 questions: two outdated notes are ahead of the notes that replaced
        them. By the rule it comes first for 3 of 4. The fourth shows the price: a newer note
        about something else is a near tie of the guide that holds the answer.
      </p>
      <p>
        <strong>How it was checked.</strong> Every ranking is compared with one made straight
        from the definition of the rule, for the lesson and for 400 seeded lists of chunks.
        The measurement is a seeded world of 2,000 questions: 1,166 about a fact that release
        notes have stated one to four times, and 834 that an old guide answers. Its shares,
        matches, and ages are made up. As shipped the right page comes first for 1,428
        questions, and an outdated note for 572 of the 885 that have one. By the rule, with a
        margin of 0.05, the right page comes first for 1,634, an outdated note for 366, and no
        question that was right goes wrong: in this world no page about something else comes
        that close to a right guide, and the fourth question of the lesson shows that one can.
        The margin is the thing to choose. At 0.1 the count rises to 1,788, and 28 questions
        that were right as shipped go wrong; at 0.2 it is 1,709, with 281 gone wrong; at 0.3 it
        is 1,090, under what shipped. Two rivals were measured beside it. Sorting the matches
        into buckets of 0.05 and then by day gets 1,539, 95 fewer than the margin, since two
        matches on either side of an edge are no tie. And a weight that halves with age, a
        common way to prefer what is new, gets 615 with a half-life of a year: it puts any
        fresh page ahead of an old guide, and only 92 of the 834 guides come first.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the margin, the chunks and the right pages,{' '}
        <code>match_of</code>, <code>by_match</code>, <code>next_one</code>,{' '}
        <code>ranked</code>, <code>pages</code>, and a demonstration. Here is its Python,
        construct by construct.
      </p>
      <ol>
        <li>
          <strong>A dictionary of lists of tuples.</strong> <code>FOUND</code> maps a question
          to its chunks, and a chunk is a page, a day, and a match.
        </li>
        <li>
          <strong>date.</strong> <code>date(2026, 9, 14)</code> is a day, and two days compare
          as days: the later one is the greater.
        </li>
        <li>
          <strong>A tuple taken apart.</strong>{' '}
          <code>page, published, match = chunk</code> gives its three parts names;{' '}
          <code>chunk[1]</code> reads the day alone.
        </li>
        <li>
          <strong>sorted with a key, in reverse.</strong>{' '}
          <code>sorted(found, key=match_of, reverse=True)</code> puts the best match first, and
          keeps equal matches in the order in which they were found.
        </li>
        <li>
          <strong>A rounded difference.</strong>{' '}
          <code>round(a - b, 9)</code> comes before the comparison with the margin, because
          0.8 less 0.75 is a hair over 0.05 in floats.
        </li>
        <li>
          <strong>A truth value in a name.</strong> <code>near</code> holds the answer of a
          comparison, and <code>and</code> joins it to a second one.
        </li>
        <li>
          <strong>The best so far.</strong> <code>pick</code> begins as the best match, and a
          loop replaces it with every near tie that is newer.
        </li>
        <li>
          <strong>while, on a list that shrinks.</strong> <code>list(found)</code> makes a
          copy, <code>while left</code> goes on as long as it holds a chunk, and{' '}
          <code>left.remove(pick)</code> takes the chosen one out.
        </li>
        <li>
          <strong>join.</strong> <code>{'", ".join(names)'}</code> makes one line of several
          names.
        </li>
        <li>
          <strong>assert with a message.</strong> Six facts about the result are checked
          before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace one question</strong> both ways: how many rows can I export?</p>
      <table>
        <thead><tr><th>step</th><th>as shipped</th><th>by the rule</th></tr></thead>
        <tbody>
          <tr><td>the best match</td><td>note 2024-03, with 0.82</td><td>note 2024-03, with 0.82</td></tr>
          <tr><td>its near ties</td><td>not asked for</td><td>note 2026-09, 0.03 under it; the guide is 0.21 under it</td></tr>
          <tr><td>first</td><td>note 2024-03</td><td>note 2026-09, the newer of the two</td></tr>
          <tr><td>then</td><td>note 2026-09, guide exports</td><td>note 2024-03, guide exports</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The day decides only among near ties, so a page
        that matches clearly best is never passed by one that is merely new. The margin is
        measured from the best match that is left, and not from the chunk that was taken, so a
        chain of near ties cannot pull a far worse match to the front. A chunk at exactly the
        margin counts as a near tie, and the rounding makes that hold in floats. Of two near
        ties that are as new, the better match comes first. And <code>by_match</code> stays in
        the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Do not let a difference that means
        nothing decide: call it a tie, and break the tie with something that does mean
        something. The limits: the rule trusts the days of the pages. A newer page about
        something else wins when it comes within the margin. The margin is in the units of the
        match, so the scores of another search need a margin of their own, chosen on questions
        whose right page is known. And where a new page names the page that it replaces, take
        the old one out of the index: then no ranking has to tell them apart.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <NearTieViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own chunks at a reading pace: about
          thirty-one seconds in all. The four questions come in, each with its three chunks
          as rows: the page, the day it was published, and a dot at its match. A square marks
          the page that holds the answer of today. Then the order that shipped is written at
          the right, with a red ring around each best match. Then a band appears that ends at
          the best match of each question: the chunks inside it are near ties. Then the order
          of the rule is written, with a green ring around the newest chunk in each band. A
          note marks the one best match that has no near tie. Lines at the bottom give both
          results and the result of the practice variation, with an amber ring where a review
          changes the order. In motion, each question drops in and each dot slides along its
          line to its match, the places drop into each column as a ring closes on the first,
          the bands grow out to the left from the best match before a ring closes on each near
          tie, a green box closes on the day of each newer page that the rule takes, and rings
          mark the band with no near tie and the price in the last question. Step through with
          the buttons. The figure rests for two minutes
          before it plays again, and the motion setting in the site header can slow or stop
          it. Every result comes from the same rules run in the browser and is compared with
          the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'By the match alone (what shipped)',
      preferWhen: 'Nothing in the collection goes out of date, or every page that is replaced is taken out on the same day.',
      cost: 'An outdated note came first for 572 of the 885 seeded questions that had one.',
    },
    {
      name: 'The newest of the near ties of the best match (this lesson)',
      preferWhen: 'Pages about the same thing match about equally, and the days of the pages can be trusted.',
      cost: 'A newer page about something else wins when it comes within the margin: with a margin of 0.1, 28 seeded questions that were right as shipped went wrong, and with 0.2, 281.',
    },
    {
      name: 'The match times a weight that halves with age',
      preferWhen: 'Everything in the collection goes out of date at about the same rate, as in a feed of news, and nothing old is still right.',
      cost: 'It buries what stays true: with a half-life of a year the right page came first for 615 of 2,000 seeded questions, against 1,428 as shipped, and an old guide for 92 of 834.',
    },
  ],
};

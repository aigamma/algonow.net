import CodeBlock from '../../src/components/CodeBlock.jsx';
import ClusterBootstrapViz from './visuals/ClusterBootstrapViz.jsx';
import solutionSource from './python/src/cluster_bootstrap/solution.py?raw';
import starterSource from './python/src/cluster_bootstrap/starter.py?raw';
import answerSource from './python/src/cluster_bootstrap/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import documentsFixture from './python/fixtures/documents.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit's benchmark has 40 questions, five written from each of eight help documents.
        When the retriever finds a document, nearly all of its five questions come out right,
        and when it misses the document, nearly all come out wrong: the questions of one
        document rise and fall together. The report that shipped put an interval around the
        accuracy by drawing the 40 questions again and again, each on its own, as if they were
        40 separate pieces of evidence. The interval came out narrow, the next benchmark, on
        other documents, fell outside it, and the team searched for a regression that was not
        there.
      </p>
      <p>
        <strong>The action to practice:</strong> resample the unit that was sampled. The rule
        fits in three sentences:
      </p>
      <ul>
        <li>The benchmark is a sample of documents, so a resample draws whole documents, as many as the benchmark has.</li>
        <li>All the questions of a drawn document come with it, and a document that is drawn twice counts twice.</li>
        <li>The interval is the range that holds the middle 95 in 100 of the scores of the resamples.</li>
      </ul>
      <p>
        <strong>Input.</strong> For each of eight documents, the results of its five
        questions, 1 for a right answer and 0 for a wrong one; 2,000 resamples; and a seed, so
        that every run draws the same. All of it is inline.
      </p>
      <table>
        <thead><tr><th>one resample</th><th>what is drawn</th><th>how often</th></tr></thead>
        <tbody>
          <tr><td>as shipped</td><td>one question, whatever its document</td><td>40 times</td></tr>
          <tr><td>by the rule</td><td>one document, with its five questions</td><td>8 times</td></tr>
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
        Change one behavior. The documents of the practice file have different numbers of
        questions, from one to eight. The benchmark reports the right answers of all questions
        over all questions. As the practice file is written, <code>score_of</code> gives the
        mean of the accuracies of the drawn documents, so a document with one question weighs
        as much as a document with eight, and the interval is put around another number than
        the one the benchmark reports. Change <code>score_of</code> so that it gives the right
        answers of all drawn documents over all their questions. The file below has six
        documents, <code>score_of</code> as shipped, the drawing of the worked example, and
        three checks at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Add up <code>sum(results)</code> and <code>len(results)</code>{' '}
        over the drawn documents, and divide once, at the end.
      </p>
      <p>
        <strong>Expected result.</strong> 79.2% right, with an interval from 43.8% to 94.1%.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          Two sums and one division. There are three mistakes to look for. Dividing the right
          answers by the number of documents gives a number that is no share at all. Counting
          a document only once, when it was drawn twice, takes the drawing back: a resample
          has to hold a document as often as it was drawn. And rounding the score on the way
          moves the ends of the interval. As the practice file ships, the interval runs from
          25.0% to 91.7% around 59.2%, where the benchmark reports 79.2%. Everything outside
          the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/cluster_bootstrap/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: eight documents with the results of their questions, draw (a whole number below a count), by_question (what shipped: every question drawn on its own), by_document (whole documents drawn), interval (the middle 95 in 100 of the scores), and a demonstration. Runs alone.' },
    { path: 'python/src/cluster_bootstrap/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: six documents with different numbers of questions, score_of as shipped, and three checks. Prints NOT OK until the score of a resample is its right answers over its questions.' },
    { path: 'python/src/cluster_bootstrap/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks that a draw is one call of random, every list of scores against one made another way from the same draws, the places that the interval takes, both intervals for six seeds, the limits of the rule, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The measurement on seeded benchmarks whose true accuracy is known is in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/documents.json', role: 'fixture', language: 'json', source: documentsFixture,
      description: 'The documents, the number of resamples, and the seed exactly as solution.py defines them, and the documents of the practice file; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the measured
        accuracy lies in both intervals; the interval by document is the wider one; the same
        seed gives the same interval; and scores that are all the same give an interval with
        no width. Run your copy and compare its output with the expected output above; they
        must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is evidence that is counted more often than it was
        gathered. Five questions from one document are closer to one piece of evidence than to
        five.
      </p>
      <p>
        <strong>What shipped, on the same answers.</strong> As shipped the interval runs from
        60.0% to 87.5%, 27.5 points wide. By the rule it runs from 47.5% to 100.0%, 52.5
        points wide. Its upper end is 100% because 51 of the 2,000 resamples hold no wrong
        answer at all; with another seed it is 97.5%.
      </p>
      <p>
        <strong>How it was checked.</strong> Every list of scores is compared with one made
        another way from the same draws. The measurement is a seeded world in which the truth
        is known, which it never is for a real benchmark: a document is found in 3 of 4 cases,
        and its questions are right in 92 of 100 cases when it is found and in 15 of 100 when
        it is missed, so the true accuracy is 72.75%. Its chances are made up. Each setting is
        200 benchmarks, and an interval of 95 in 100 should hold the true accuracy in about
        190 of them. With 8 documents of 5 questions, the interval as shipped holds it in 148,
        and the interval by document in 179. With 40 documents it is 146 against 184. The
        limits are measured too. With 8 documents even the interval by document falls short of
        190, and with 4 documents it holds the true accuracy in 141 of 200: no way of drawing
        makes up for too few documents. Where every question is right or wrong on its own,
        the interval that shipped is the right one, with 193 of 200, and the one by document
        is a little too narrow, with 177. And two questions from each document are enough to
        make the interval that shipped too narrow: 173 against 186.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the documents, <code>draw</code>,{' '}
        <code>by_question</code>, <code>by_document</code>, <code>interval</code>, and a
        demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A generator with a seed.</strong> <code>random.Random(SEED)</code> makes
          a generator that gives the same numbers on every run, so the output can be compared.
        </li>
        <li>
          <strong>A draw.</strong> <code>rng.random()</code> is a number from 0 up to, and
          not including, 1. Times a count, and cut off with <code>int</code>, it is a place in
          a list of that length.
        </li>
        <li>
          <strong>A loop in a loop.</strong> The outer one goes through the documents and the
          inner one through the results of a document: together they lay all answers end to
          end in one list.
        </li>
        <li>
          <strong>Two counts in one line.</strong> <code>right, asked = 0, 0</code> starts
          both, and <code>+=</code> adds to each.
        </li>
        <li>
          <strong>sum and len of a list.</strong> For a list of ones and zeros,{' '}
          <code>sum</code> is the right answers and <code>len</code> the questions.
        </li>
        <li>
          <strong>sorted, and a place by a share.</strong>{' '}
          <code>ordered[int(0.025 * len(ordered))]</code> is the score with 25 in 1,000 of
          the scores under it.
        </li>
        <li>
          <strong>A function that returns a pair.</strong> <code>return low, high</code>, and
          the caller takes it apart.
        </li>
        <li>
          <strong>A percent in an f-string.</strong> <code>{'{low:.1%}'}</code> prints 0.6 as
          60.0%.
        </li>
        <li>
          <strong>assert with a message.</strong> Five facts about the result are checked
          before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace the first resample</strong> both ways, with the seed 7.</p>
      <table>
        <thead><tr><th>step</th><th>as shipped</th><th>by the rule</th></tr></thead>
        <tbody>
          <tr><td>what is drawn</td><td>40 questions, each on its own</td><td>8 documents</td></tr>
          <tr><td>what comes up</td><td>25 different questions, one of them five times</td><td>billing, export, and roles twice, refunds and audit log once</td></tr>
          <tr><td>right answers</td><td>31 of 40</td><td>24 of 40</td></tr>
          <tr><td>the score</td><td>77.5%</td><td>60.0%</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> Whole documents are drawn because the documents
        were what was chosen when the benchmark was built; the questions followed from them.
        A document that is drawn twice counts twice, because that is what drawing with
        replacement means. The draw is made from <code>random()</code> alone, the one method
        whose numbers Python promises to keep the same for a seed from version to version, so
        the expected output stays what it is. The ends of the interval are places in the
        sorted scores, so no formula is needed. And <code>by_question</code> stays in the
        file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Before any interval, ask what was drawn
        when the data was gathered, and draw that again. The limits: eight documents are
        little evidence, and the interval says so by being wide; with very few documents no
        way of drawing gives an interval that can be trusted. A resample knows nothing about
        documents that are not in the benchmark. And where every question stands on its own,
        the drawing by question is the right one.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ClusterBootstrapViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own documents with their own seed, at a
          reading pace: about thirty-one seconds in all. The eight documents come in at the
          left, each with five boxes. Then the first resample as shipped is drawn: a dot
          appears under a question each time it is drawn, here and there across all documents.
          At the right, the scores of 2,000 such resamples grow as red bars, in one narrow
          hill, with their interval under them. Then the first resample by the rule is drawn:
          whole rows are framed in green, some of them twice and some not at all. The scores
          of 2,000 such resamples grow as green bars, spread far apart, with their interval. A
          vertical line marks the measured accuracy in both. Lines at the bottom give both
          results and the result of the practice variation. Step through with the buttons. The
          figure rests for two minutes before it plays again, and the motion setting in the
          site header can slow or stop it. Every result comes from the same functions run in
          the browser, with the same random numbers as Python, and is compared with the Python
          run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Every question drawn on its own (what shipped)',
      preferWhen: 'Every question stands on its own: one question for each document, or answers that do not rise and fall together.',
      cost: 'With several questions from each document the interval is too narrow: in the measurement it held the true accuracy in 148 of 200 benchmarks, where it should hold it in about 190.',
    },
    {
      name: 'Whole documents drawn, each with all its questions (this lesson)',
      preferWhen: 'The benchmark was built from a sample of documents, users, or conversations, with several questions from each.',
      cost: 'It needs enough documents: with 8 it held the true accuracy in 179 of 200 benchmarks, with 40 in 184, and with 4 in 141.',
    },
    {
      name: 'One question from each of many documents',
      preferWhen: 'The benchmark is still being built: 40 questions from 40 documents gave an interval of 26.3 points in the measurement, where 40 questions from 8 documents gave 43.6.',
      cost: 'Every question needs a document of its own to be read and written from, and a benchmark that already exists cannot be changed this way.',
    },
  ],
};

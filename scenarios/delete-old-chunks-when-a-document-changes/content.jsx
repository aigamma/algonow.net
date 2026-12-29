import CodeBlock from '../../src/components/CodeBlock.jsx';
import ChunkSyncViz from './visuals/ChunkSyncViz.jsx';
import solutionSource from './python/src/chunk_sync/solution.py?raw';
import starterSource from './python/src/chunk_sync/starter.py?raw';
import answerSource from './python/src/chunk_sync/practice_answer.py?raw';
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
        Orbit's assistant answers from an index of chunks. A chunk is filed under the
        name of its document and its place in it, and a nightly job writes the chunks
        of every document that changed. The refund policy was cut from five chunks to
        three, so the job wrote three, and the old fourth and fifth stayed where they
        were. The assistant went on reading a refund window that the policy no longer
        has. In the measurement below, an index kept this way for a year held 1,240
        chunks, and 769 of them were from text that was gone.
      </p>
      <p>
        <strong>The action to practice:</strong> delete old chunks when a document
        changes. The rule fits in three sentences:
      </p>
      <ul>
        <li>When a document is written again, remove every chunk that the index holds for it and the new text does not have.</li>
        <li>When a document is taken down, remove all of its chunks.</li>
        <li>Return what was removed, so that every night can be counted.</li>
      </ul>
      <p>
        <strong>Input.</strong> Three documents as they were the night before, two of
        them as they are today, and one question. All of it is inline.
      </p>
      <table>
        <thead><tr><th></th><th>chunks in the index</th><th>from text that is gone</th><th>found for the question</th></tr></thead>
        <tbody>
          <tr><td>as shipped</td><td>10</td><td>4</td><td>within 30 days, and within 60 days</td></tr>
          <tr><td>with the rule</td><td>6</td><td>0</td><td>within 30 days, and for annual plans</td></tr>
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
        Change one behavior. Tonight the help center could not be read for one
        document: the job got <code>None</code> in place of its text. As the practice
        file is written, <code>nightly</code> takes <code>None</code> for a document
        with no text, and removes every chunk of it. So one bad night at the source
        empties a document that nobody changed. Change <code>nightly</code> so that a
        document that could not be read keeps its chunks and is named in the list of
        unread documents. A page that is there and has no text is another matter: its
        chunks are removed, as before. So are those of a document that is no longer
        listed. The file below has an index of eleven chunks, the documents of
        tonight, <code>nightly</code> as shipped, and four checks at the bottom; as
        shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> 6 chunks removed; exports could not be read and keeps its 2 chunks
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          Two lines are new: the name goes on the list of unread documents, and{' '}
          <code>continue</code> passes on to the next document. The mistake to look
          for is <code>if not chunks</code>. It is true for <code>None</code> and for
          an empty list alike, so a page that really has no text would keep its old
          chunks. <code>is None</code> asks for <code>None</code> and nothing else.
          In the seeded collection, a night in which 11 documents could not be read
          cost their 34 chunks as the file shipped, and none with the answer.
          Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/chunk_sync/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own documents of two nights and one question. Runs alone.' },
    { path: 'python/src/chunk_sync/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until a document that could not be read keeps its chunks.' },
    { path: 'python/src/chunk_sync/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the documents of the lesson and on small inputs made for one purpose each, and checks the practice variation with five wrong versions of it. The same functions on a seeded collection that is edited for a year are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/documents.json', role: 'fixture', language: 'json', source: documentsFixture,
      description: 'The documents of the two nights and the question as the files define them, with the index and the documents of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        the index holds ten chunks as shipped and six by the rule; which four chunks
        were removed; that as shipped the old window is found; that a document whose
        name begins like another is not touched; that a name may hold a # sign of its
        own; that a longer document grows; and that a question with no shared word
        finds nothing. Run your copy and compare its output with the expected output
        above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> never fails. Every write succeeds, every
        chunk of today is in the index, and a count of the documents is right. What
        is wrong is what was left behind, and nothing looks for that.
      </p>
      <p>
        <strong>What shipped, on the same documents.</strong> As shipped: 10 chunks,
        4 of them from text that is gone, and the question finds both refund
        windows. With the rule: 6 chunks, and the question finds one.
      </p>
      <p>
        <strong>How it was checked.</strong> The measurement is a seeded collection:
        200 documents with 878 chunks, edited for 52 weeks. In a week one document in
        ten is cut short, made longer, or rewritten, one in a hundred is taken down,
        and in a week out of two, by chance, a new one is added. All of it is made
        up. After the year the documents had 471 chunks. The index as shipped held
        1,240: 769 were from text that was gone, 487 of them from documents that had
        been taken down and 282 from documents that had got shorter. There were 284
        of them after a quarter of the year and 526 after half of it, and their
        number fell in only 3 of the 52 weeks: a document that grows again writes
        over its old chunks. Of 300 questions, each made of
        four words from a chunk of today, 239 got at least one old chunk in their top
        three. With the rule the index held the chunks of the documents and nothing
        else in every one of the 53 weeks, and no question got an old chunk.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the documents of two nights, the question,{' '}
        <code>chunk_id</code>, <code>document_of</code>, <code>write_as_shipped</code>,{' '}
        <code>write</code>, <code>nightly</code>, <code>found</code>,{' '}
        <code>built</code>, and a demonstration. Here is its Python, construct by
        construct.
      </p>
      <ol>
        <li>
          <strong>A name made with an f-string.</strong>{' '}
          <code>{'f"{name}#{place}"'}</code> gives <code>refunds#4</code>.
        </li>
        <li>
          <strong><code>rsplit</code> cuts from the right.</strong>{' '}
          <code>key.rsplit("#", 1)</code> cuts at the last # sign only, so a document
          may have a # sign in its own name.
        </li>
        <li>
          <strong><code>enumerate</code> with a start.</strong>{' '}
          <code>enumerate(chunks, start=1)</code> gives each chunk with its place,
          counted from 1.
        </li>
        <li>
          <strong>Collect first, then <code>del</code>.</strong> Python stops with
          an error when a key is removed from a dictionary while a loop walks over
          it. So the loop walks over{' '}
          <code>sorted(index)</code>, which is a list of its own, and puts the names
          to remove in a second list.
        </li>
        <li>
          <strong><code>+=</code> on a list.</strong>{' '}
          <code>removed += write(...)</code> adds what one document lost to the list
          of the night.
        </li>
        <li>
          <strong>Sets, and <code>&</code>.</strong> <code>lower</code> makes the
          letters small, <code>rstrip(".")</code> takes the full stop off the end,
          and <code>split</code> cuts at the spaces. The words of the question and
          of a chunk are then two sets, and <code>&</code> gives the words that both
          have.
        </li>
        <li>
          <strong>Pairs that sort.</strong> A pair of the count with a minus sign and
          the name sorts the chunk with the most shared words first, and equal ones
          by their names.
        </li>
        <li>
          <strong>A slice, and assert with a message.</strong>{' '}
          <code>scored[:count]</code> is the first <code>count</code> pairs, or all
          of them when there are fewer.
        </li>
      </ol>
      <p><strong>Trace the refund policy</strong> through the two nights.</p>
      <table>
        <thead><tr><th>name</th><th>the night before</th><th>tonight, as shipped</th><th>tonight, with the rule</th></tr></thead>
        <tbody>
          <tr><td>refunds#1</td><td>Refunds are for annual plans.</td><td>written again</td><td>written again</td></tr>
          <tr><td>refunds#2</td><td>Ask for a refund in the billing page.</td><td>Refunds are possible within 30 days.</td><td>the same</td></tr>
          <tr><td>refunds#3</td><td>A refund takes five days to arrive.</td><td>Ask for a refund in the billing page.</td><td>the same</td></tr>
          <tr><td>refunds#4</td><td>Refunds are possible within 60 days.</td><td>stays</td><td>removed</td></tr>
          <tr><td>refunds#5</td><td>After 60 days a credit is given.</td><td>stays</td><td>removed</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The rule looks at the names in the index
        itself and at no list from the night before, because the index is the one
        record of what it holds that cannot be out of date. It removes every name of
        the document that the new text does not have, also names with a gap between
        them, and not only the next numbers. And it returns what it removed, so that
        a night can be counted and a strange night stands out.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Writing is half of keeping an
        index true to its source, and removing is the other half. The limits: the
        rule takes the list of documents at its word. In the seeded collection a night
        in which the source listed no document removed all 471 chunks, so a job like
        this needs a guard on how much one night may remove, and the practice
        variation is the first part of it. The file reads every name in the index for
        every document, 5.3 million names in the year here; an index that can list
        the chunks of one document does not have to. And names made from the place of
        a chunk move when a paragraph is put in at the top; names made from the text
        do not, and then the same rule removes the names that the new text no longer
        gives.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ChunkSyncViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. Two lists have a row for each chunk: its name and its
          text. The left list is the index as it shipped. The nine chunks of the night
          before come first, and then the chunks of tonight are written over them.
          The fourth and fifth chunk of refunds and both chunks of trials stay, and
          turn red: they are from text that is gone. A mark stands before the two
          chunks that the question finds, and one of them is red. The right list is
          the index with the rule: the same six chunks of today, and the word removed
          in the four other rows. Three lines give the results, and a last line the
          practice variation. In motion, each chunk drops into its row as it fades in,
          and again as its text of tonight is written; each mark grows down from its top;
          each line of text rises in; and rings close on the parts that make each point:
          the four rows of text that is gone, each chunk the question finds, the rows that
          say removed, and in the lines what is gone, what is left, and what the practice
          keeps. Step through with the buttons. The figure rests for
          two minutes before it plays again, and the motion setting in the site
          header can slow or stop it. Every result comes from the same functions in
          the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Write the chunks of today and remove nothing (what shipped)',
      preferWhen: 'Documents only grow, like a log that is added to and never edited.',
      cost: 'After a year 769 of the 1,240 chunks in the index were from text that was gone, and 239 of 300 questions got one of them in their top three.',
    },
    {
      name: 'Remove what a document no longer has (this lesson)',
      preferWhen: 'Documents are edited and taken down, and the index is written one document at a time.',
      cost: 'A look at the names in the index for every document, and trust in the list of documents: a night in which the source listed nothing removed all 471 chunks.',
    },
    {
      name: 'Build the whole index anew every night',
      preferWhen: 'The collection is small, or the way of cutting chunks has changed, so that every chunk is new anyway.',
      cost: 'Every chunk is embedded again: 32,948 chunks written in the year, where the documents that changed had 4,034.',
    },
  ],
};

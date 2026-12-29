import CodeBlock from '../../src/components/CodeBlock.jsx';
import ChunkIdsViz from './visuals/ChunkIdsViz.jsx';
import solutionSource from './python/src/chunk_ids/solution.py?raw';
import starterSource from './python/src/chunk_ids/starter.py?raw';
import answerSource from './python/src/chunk_ids/practice_answer.py?raw';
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
        Orbit&apos;s retrieval evaluation names the right chunk for each question by its id, and the
        id was the name of the document and the place of the chunk in it. Then one sentence was added
        near the top of the handbook. Every chunk below it moved down one place, and four of five
        gold ids pointed at another text. The evaluation reported that retrieval had collapsed, and
        nothing in retrieval had changed.
      </p>
      <p>
        <strong>The action to practice:</strong> give a chunk an id that it keeps when other chunks
        move. The rule fits in three sentences:
      </p>
      <ul>
        <li>The id of a chunk is its document and a hash of its own text, and its place plays no part.</li>
        <li>The text is hashed with single spaces, so that a new line break in the source does not make a new id.</li>
        <li>After an edit, an id that is no longer there says that its text was changed, and whatever pointed at it has to be looked at again.</li>
      </ul>
      <p>
        <strong>Input.</strong> The chunks of one document before and after an edit, and five
        questions, each with its gold chunk before the edit. All of it is inline.
      </p>
      <table>
        <thead><tr><th>place</th><th>before the edit</th><th>after the edit</th></tr></thead>
        <tbody>
          <tr><td>0</td><td>Orders ship in two working days.</td><td>Orders ship in two working days.</td></tr>
          <tr><td>1</td><td>Track a parcel on the account page.</td><td>Orders after 3 pm ship the next day. (new)</td></tr>
          <tr><td>2</td><td>Returns are accepted for 30 days.</td><td>Track a parcel on the account page.</td></tr>
          <tr><td>3</td><td>Refunds go to the card that was used.</td><td>Returns are accepted for 60 days. (changed)</td></tr>
          <tr><td>4</td><td>Gift cards cannot be returned.</td><td>Refunds go to the card that was used.</td></tr>
          <tr><td>5</td><td>Support answers in one working day.</td><td>Gift cards cannot be returned.</td></tr>
          <tr><td>6</td><td></td><td>Support answers in one working day.</td></tr>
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
        Change one behavior. The handbook now says one sentence three times, once in each of three
        sections. An id that is made from the text alone is the same for all three chunks, and an
        index by id holds four chunks where the document has six. As the practice file is written,{' '}
        <code>ids</code> gives every chunk the id of its text. Change it so that the second chunk
        with a text gets <code>-2</code> at the end of its id, and the third <code>-3</code>, while
        the first keeps the id as it is. The file below has the six chunks,{' '}
        <code>id_by_content</code> from the worked example, <code>ids</code> as shipped, and four
        checks at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> A dictionary can count how often each id has been made so far:{' '}
        <code>get</code> gives the count, or 0 when the id is new.
      </p>
      <p>
        <strong>Expected result.</strong> Six chunks, six different ids.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The dictionary <code>seen</code> holds, for each id that has been made, how many chunks
          have had it. <code>seen.get(plain, 0) + 1</code> is one for a new id and one more for each
          later chunk. The first chunk keeps the id without a number, so every id that is already in
          use stays good, and a later one gets its number at the end. The count is by id and not by
          the text as it is written, so two chunks whose words are the same and whose spaces differ
          are counted together. There are three mistakes to look for: giving the first chunk a
          number as well, which changes every id that is in use; giving every later chunk the
          number two, so that the second and the third collide; and counting the texts as they are
          written. A number is a place in disguise: if a fourth copy of the sentence is added above
          the others, the copies below it change their numbers. For the same text in the same
          document there is nothing else to tell the copies apart. Everything outside the marked
          region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/chunk_ids/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: the chunks of one document before and after an edit, five questions with their gold chunks, id_shipped (what shipped: the document and the place), id_by_content (the document and the start of a hash of the text), index (from each id to its text), check (same text, another text, or gone), review (the gold id of each question and what it points at after the edit), count, and a demonstration that prints both ids of every gold chunk with what they point at. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/chunk_ids/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: six chunks with one sentence three times, id_by_content from the worked example, ids as shipped, and four checks. Prints NOT OK until a later chunk with the same text gets its number at the end of its id.' },
    { path: 'python/src/chunk_ids/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the ids by place and by content, each id against one made another way with the words fed to the hash one at a time, each verdict against a search for the text itself among the new chunks, the limits of the rule, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/chunks.json', role: 'fixture', language: 'json', source: chunksFixture,
      description: 'The chunks before and after the edit, the questions, and the chunks of the practice variation exactly as the files define them, with the twelve signs of the hash of every text; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: by place, four gold
        ids point at another text; by content, none does and one is gone; and the id of a text is the
        same whatever its place and its spaces. Run your copy and compare its output with the
        expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is an id that still exists and holds another text.{' '}
        <code>handbook#1</code> was the chunk about tracking a parcel. After the edit it is the new
        sentence about orders after 3 pm. A retrieval that finds the right chunk is marked wrong,
        and one that finds the new sentence is marked right.
      </p>
      <p>
        <strong>What shipped, on the same chunks.</strong> One gold id of five points at the same
        text. The other four point at the chunk one place above the right one. By content, four
        gold ids point at the same text in its new place, and the fifth is gone, because its chunk
        says 60 days where it said 30. That question needs a new judgment, and now it is known.
      </p>
      <p>
        <strong>How it was checked.</strong> Every id is compared with one made another way, with
        the words fed to the hash one at a time, and every verdict with a search for the text itself
        among the new chunks. Then 200 seeded documents with 6,062 chunks, 154 of them edited: up to
        two chunks added, up to two changed, and up to one removed. Of 2,000 gold chunks, 1,916 were
        not touched. By place, 1,265 gold ids point at the same text, 724 at another text, and 11 at
        nothing. By content, all 1,916 are found, the other 84 are named as gone, and none points at
        another text. Among 200,000 seeded texts, a hash cut to four signs gives 137,635 texts an id
        that another text has, a hash cut to eight gives 3, and one cut to twelve gives none.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the document, its chunks before and after, the questions, the
        two ways to make an id, the index, the check, the review, a count, and a demonstration. Here
        is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>import.</strong> <code>import hashlib</code> brings in a module that comes with
          Python.
        </li>
        <li>
          <strong>encode.</strong> A hash works on bytes and not on text, so{' '}
          <code>{'words.encode("utf-8")'}</code> turns the text into bytes first.
        </li>
        <li>
          <strong>A hash as text.</strong> <code>hashlib.sha256(...).hexdigest()</code> gives 64
          signs, the same in every run and on every machine for the same bytes.
        </li>
        <li>
          <strong>A slice.</strong> <code>digest[:12]</code> is the first twelve signs.
        </li>
        <li>
          <strong>split and join.</strong> <code>{'" ".join(text.split())'}</code> is the text with
          single spaces and no line breaks.
        </li>
        <li>
          <strong>enumerate.</strong> <code>for place, text in enumerate(chunks)</code> gives each
          chunk with its place, from zero; <code>start=1</code> counts from one.
        </li>
        <li>
          <strong>A function as a value.</strong> <code>index(document, chunks, make_id)</code> is
          handed one of the two id functions and calls it. Both take the same three values, so that
          either fits.
        </li>
        <li>
          <strong>in on a dictionary.</strong> <code>gold_id not in new_index</code> asks whether a
          key is there.
        </li>
        <li>
          <strong>An early return.</strong> <code>check</code> answers the first question that
          settles the matter, and the lines below it are for what is left.
        </li>
        <li>
          <strong>A loop over pairs of a name and a value.</strong> The last loop of the
          demonstration prints one line for each way from a tuple of two pairs.
        </li>
      </ol>
      <p><strong>Trace three questions</strong> through both ways.</p>
      <table>
        <thead><tr><th>question</th><th>gold chunk</th><th>by place</th><th>holds after the edit</th><th>by content</th><th>holds after the edit</th></tr></thead>
        <tbody>
          <tr><td>q1</td><td>Orders ship in two working days.</td><td>handbook#0</td><td>the same text</td><td>handbook-a917d873640f</td><td>the same text</td></tr>
          <tr><td>q2</td><td>Track a parcel on the account page.</td><td>handbook#1</td><td>Orders after 3 pm ship the next day.</td><td>handbook-065e137d61b7</td><td>the same text, at place 2</td></tr>
          <tr><td>q3</td><td>Returns are accepted for 30 days.</td><td>handbook#2</td><td>Track a parcel on the account page.</td><td>handbook-f2ff1a6f1c6a</td><td>nothing: the id is gone</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The id is made from what the chunk is and not from
        where it stands, because an id is used long after it was made: in gold sets, in feedback, in
        citations, in caches. The document is part of the id, so that the same sentence in two
        documents is two chunks. The hash is <code>hashlib</code>&apos;s and not Python&apos;s own{' '}
        <code>hash</code>, which gives another number for the same text in the next run. Twelve
        signs of it are kept: enough inside one document, and short enough to read. Spaces are
        squeezed before hashing and nothing else is, since a changed letter is a changed text. And{' '}
        <code>id_shipped</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Name a thing by what it is when the name has
        to outlive a reordering. The limits: every correction of a text makes a new id, even a
        comma, so each edit leaves gold ids that are gone and have to be judged again; that is the
        honest answer, and it is work. Two chunks with the same text in one document have one id,
        which is the practice variation. The id says nothing about where the chunk is, so its place
        has to be kept beside it. And if the way of cutting a document into chunks changes, every
        text changes, and every id with it.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ChunkIdsViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own chunks at a reading pace: about thirty-one
          seconds in all. The six chunks before the edit stand on the left, five of them with the
          number of their question. The seven chunks after the edit appear on the right, and the two
          whose text was not there before get a colored edge. Then an arrow is drawn for each gold id
          made from the place, straight across: the first is green, and the other four are red,
          because they end at another text. Then an arrow is drawn for each gold id made from the
          content, to wherever the same text stands now: one straight and three slanting down one
          place, all green. The gold chunk whose text was changed gets a short line that ends in the
          word gone. Lines at the bottom give the totals, and the last step gives the result of the
          practice variation. In motion, the chunks below the new sentence slide down one place, each
          arrow grows from its gold chunk, and rings close on the text that it reaches. Step through
          with the buttons. The figure rests for two minutes before
          it plays again, and the motion setting in the site header can slow or stop it. Every
          result comes from the same functions run in the browser and is compared with the Python
          run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The document and the place (what shipped)',
      preferWhen: 'The documents never change after they are indexed, or nothing outside the index keeps an id.',
      cost: 'One added sentence moves every id below it to another text, without a sign: 4 of 5 gold ids here, and 724 of 2,000 in the simulated documents.',
    },
    {
      name: 'The document and a hash of the text (this lesson)',
      preferWhen: 'Gold sets, feedback, citations, or caches keep chunk ids, and documents are edited.',
      cost: 'Every changed text gets a new id, so each edit leaves some ids gone that have to be looked at again, 84 of 2,000 in the simulated documents; and equal texts in one document need a number.',
    },
    {
      name: 'An id that is given once and stored',
      preferWhen: 'A chunk has to keep its id through small corrections of its text, and there is a store to keep the ids in.',
      cost: 'Something has to decide, at every edit, which new chunk is the old one corrected and which is new: that is a matching problem, and a wrong match is the silent error again.',
    },
  ],
};

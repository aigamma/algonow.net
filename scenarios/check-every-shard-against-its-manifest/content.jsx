import CodeBlock from '../../src/components/CodeBlock.jsx';
import ShardManifestViz from './visuals/ShardManifestViz.jsx';
import solutionSource from './python/src/shard_manifest/solution.py?raw';
import starterSource from './python/src/shard_manifest/starter.py?raw';
import answerSource from './python/src/shard_manifest/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import shardsFixture from './python/fixtures/shards.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit's training set is written every night as shards, files with one record a
        line, and copied to the training machine. The loader that shipped read every
        file that it found there. One night the copy went wrong in four ways at once: a
        shard was missing, one stopped in the middle of a record, one had a changed
        byte, and one arrived twice. The loader left out the half record, as it leaves
        out any broken line, and the run trained on 10 records where the source had
        written 12. Nothing said so.
      </p>
      <p>
        <strong>The action to practice:</strong> check every shard against a manifest
        before a record is read. The rule fits in three sentences:
      </p>
      <ul>
        <li>The job that writes the shards also writes a manifest: for every shard its size in bytes and the SHA-256 of its bytes.</li>
        <li>The loader checks the names, then the sizes, then the hashes, and names everything that is wrong.</li>
        <li>No record is read until the check finds nothing.</li>
      </ul>
      <p>
        <strong>Input.</strong> Twelve records, sorted by their label, three to a shard,
        and the copy of that night. All of it is inline.
      </p>
      <table>
        <thead><tr><th></th><th>records read</th><th>of the 12 of the source</th><th>what is said</th></tr></thead>
        <tbody>
          <tr><td>as shipped</td><td>10</td><td>3 twice, 1 changed, 5 missing</td><td>nothing</td></tr>
          <tr><td>with the rule</td><td>0</td><td>none is used</td><td>4 problems, each with its shard</td></tr>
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
        Change one behavior. A real shard is not 36 bytes long. It is a gigabyte, and a
        hash reads every byte of it, where a name and a size cost nothing to look at. As
        the practice file is written, <code>check</code> computes the hash of every
        shard that has the right size, also when another shard is missing or too short
        and the copy has to be made again anyway. Change <code>check</code> so that it
        looks at every name and every size first, and computes no hash at all while one
        of those is wrong. The file below has the same shards and the same copy,{' '}
        <code>check</code> as shipped with a list that shows which hashes were
        computed, and three checks at the bottom; as shipped it prints{' '}
        <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> the copy of that night: 3 problems, and no hash was computed
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          Two passes: the names and sizes of everything, an early return when one of
          them is wrong, and only then the hashes. There are two mistakes to look for.
          One is to stop at the first name or size that is wrong: they cost nothing,
          so all of them are named. The other is to leave out the hashes altogether,
          which passes the copy with the changed byte. That byte is found on the next
          run, after the copy has been made again. In the seeded measurement the
          practice file as shipped hashed 236 of 243 million bytes over 800 damaged
          copies, and the answer 30 million. Everything outside the marked region is
          the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/shard_manifest/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own twelve records and the copy that went wrong. Runs alone.' },
    { path: 'python/src/shard_manifest/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until no hash is computed while a name or a size is wrong.' },
    { path: 'python/src/shard_manifest/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the twelve records and on small inputs made for one purpose each, and checks the practice variation with three wrong versions of it. The same functions on 30 seeded shards and 800 damaged copies of them are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/shards.json', role: 'fixture', language: 'json', source: shardsFixture,
      description: 'The twelve records and the number of records to a shard, as the files define them; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: what the
        loader that shipped reads, with its three counts; that the check names all four
        problems; that a copy that went well has none; that such a copy gives the
        records back as they were written; that the shard with the changed byte has
        the size of the manifest; and that the loader with the rule refuses the copy of
        that night. Run your copy and compare its output with the expected output
        above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> looks like a loader that is tolerant in the
        right way: it skips a broken line and goes on. But a file that stops early
        ends in a broken line, and then the tolerance hides the loss.
      </p>
      <p>
        <strong>What shipped, on the same copy.</strong> As shipped: 10 records read, 3
        of them twice, 1 changed, 5 of the 12 missing. With the rule: 4 problems named,
        and no record read.
      </p>
      <p>
        <strong>How it was checked.</strong> The check is compared with a comparison of
        the bytes themselves. The measurement has 6,000 seeded records in 30 shards,
        303,315 bytes, and 800 copies of them: 100 for each of eight kinds of damage,
        one shard damaged in each copy. All of it is made up. The loader that shipped
        read all 800 copies without a word, and in 700 of them the records were not
        those of the source. The names alone refused 200 copies: a shard that is
        missing, and one that arrives twice. Names and sizes refused 700 without
        reading a byte of a shard, all but the 100 copies with one changed byte. With
        the hashes, all 800 were refused. The limits were measured as well. When every
        shard has one size, two shards under each other's names have the right sizes:
        the sizes passed all 100 such copies, and the hashes none. The rule is strict:
        those 100 copies hold every record once, and it refuses them all the same. And
        a seeded test changed the lesson: with more than ten shards, the names sorted
        as text put shard-10 before shard-2, so the names now have three digits.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the records, <code>write</code>,{' '}
        <code>manifest_of</code>, <code>copied</code>, <code>read</code>,{' '}
        <code>check</code>, <code>load</code>, <code>compared</code>, and a
        demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>Text and bytes.</strong> <code>text.encode("utf-8")</code> gives the
          bytes of a file, <code>decode</code> the text again, and{' '}
          <code>len</code> of bytes is the size.
        </li>
        <li>
          <strong>range with a step, and whole division.</strong>{' '}
          <code>range(0, 12, 3)</code> is 0, 3, 6, 9, and <code>9 // 3</code> is 3.
        </li>
        <li>
          <strong>A number with three digits.</strong> <code>{'{...:03d}'}</code>{' '}
          writes 2 as 002, so that the names sort as the shards come.
        </li>
        <li>
          <strong>A dictionary of dictionaries.</strong>{' '}
          <code>manifest[name]["bytes"]</code> is one fact about one shard.
        </li>
        <li>
          <strong>A hash.</strong> <code>hashlib.sha256(data).hexdigest()</code> is 64
          hex digits that change when any byte changes.
        </li>
        <li>
          <strong>A copy of a dictionary, and del.</strong> <code>dict(shards)</code>{' '}
          can lose a key while the first one keeps it.
        </li>
        <li>
          <strong>A slice of bytes, and replace.</strong> <code>data[:15]</code> is
          the first 15 bytes.
        </li>
        <li>
          <strong>All but the last piece.</strong> A text that ends with a line break
          splits into its lines and one empty piece, and <code>lines[:-1]</code> are
          the lines.
        </li>
        <li>
          <strong>continue, and elif.</strong> A missing shard is named and passed
          over, and a hash is computed only for a shard of the right size.
        </li>
        <li>
          <strong>raise, try and except, and assert with a message.</strong> The
          loader refuses with <code>ValueError</code>.
        </li>
      </ol>
      <p><strong>Trace the four names of the manifest</strong> through <code>check</code>, and then the files.</p>
      <table>
        <thead><tr><th>name</th><th>there</th><th>size</th><th>hash</th><th>what is named</th></tr></thead>
        <tbody>
          <tr><td>shard-000</td><td>yes</td><td>36, as in the manifest</td><td>the same</td><td>nothing</td></tr>
          <tr><td>shard-001</td><td>yes</td><td>36, as in the manifest</td><td>another</td><td>the right size, and another hash</td></tr>
          <tr><td>shard-002</td><td>yes</td><td>15, where the manifest has 30</td><td>not computed</td><td>the two sizes</td></tr>
          <tr><td>shard-003</td><td>no</td><td></td><td></td><td>missing</td></tr>
          <tr><td>shard-000-again</td><td>yes, and not in the manifest</td><td></td><td></td><td>not in the manifest</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The manifest is written at the source, by
        the job that knows what it wrote; one that is written from the copy says that
        the copy is right. The sizes come before the hashes, because a size costs
        nothing. The hash is taken over the whole shard. A file that the manifest does
        not have is a problem too: a second copy of a shard is every record of it
        twice. Every problem is named, and not only the first, so that one look tells
        what to copy again. And nothing is read until all is right, because a training
        set is whole or it is not the set that was written.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Who writes data writes down what
        it wrote, and who reads it checks before reading: shards, exports, model
        weights. The limits: a manifest says that the copy is the source, and not
        that the source is right. A hash reads every byte, 303,315 in the measurement
        and far more in practice, which is why the practice variation puts the names
        and sizes first. The check cannot tell harm from none: it refuses two shards
        under each other's names, in which no record is lost. And the SHA-256 guards
        against accidents here; against someone who can also change the manifest it
        guards nothing.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ShardManifestViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. The upper row has the four shards of the source, each
          record a box, with a line of the manifest under each shard. The lower row
          has the files that arrived. First a line runs under the ten records that the
          loader that shipped reads. Then the check takes its three steps and writes
          under each file what it finds: the names, where one shard is missing and one
          file is not in the manifest; the sizes, where one shard has 15 of 30 bytes;
          and the hashes, where one shard has another hash and its changed record
          turns red. A last line gives the practice variation. In motion, each file
          glides down from the shard that it is a copy of, and a ring closes on each
          record that the loader reads a second time or with another text, and on each
          problem as the check names it. Step through with the buttons. The figure rests
          for two minutes before it plays again, and the motion setting in the site
          header can slow or stop it. Every result comes from the same functions in the
          browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Names and sizes only',
      preferWhen: 'The check has to cost nothing: it reads no byte of a shard, and it can run every time a file is opened.',
      cost: 'It passes a changed byte, 100 of 100 such copies in the measurement, and with shards of one size also two shards under each other\'s names, 100 of 100.',
    },
    {
      name: 'Names, sizes, and SHA-256 (this lesson)',
      preferWhen: 'What reads the shards is costly or hard to undo: a training run of hours, an index that is built once.',
      cost: 'Every byte is read before the first record is used, and the check is strict: it refused 100 copies in which no record was lost, because two shards had changed names.',
    },
    {
      name: 'A check sum in every record',
      preferWhen: 'A reader should keep the good records of a damaged shard, and say which record is bad.',
      cost: 'It noticed 200 of the 800 copies, a changed byte and a record that is cut. A shard that is missing, arrives twice, or ends after a whole record has only records that are right.',
    },
  ],
};

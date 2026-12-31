import CodeBlock from '../../src/components/CodeBlock.jsx';
import ShardPackingViz from './visuals/ShardPackingViz.jsx';
import solutionSource from './python/src/shard_packing/solution.py?raw';
import starterSource from './python/src/shard_packing/starter.py?raw';
import answerSource from './python/src/shard_packing/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit exports training records as JSON Lines, packed into shards for upload. The store takes files of
        up to a fixed number of bytes. The packer that shipped measured a shard with <code>len()</code> of
        its text, which counts characters. For tickets written entirely in ASCII the two numbers are the same. Then tickets in
        French, German, Spanish, and Japanese came through. The shards were larger in bytes than they
        looked, and the upload refused them.
      </p>
      <p>
        <strong>The action to practice:</strong> pack lines into shards that are measured in bytes. The rule
        fits in three sentences:
      </p>
      <ul>
        <li>Measure a line after it is encoded, because the limit is in bytes.</li>
        <li>Start a new shard when the next line would not fit, and never cut a line.</li>
        <li>A line that is over the limit by itself goes into no shard, and is reported.</li>
      </ul>
      <p>
        <strong>Input.</strong> Nine support tickets, inline, and a limit of 150 bytes for a shard: tiny, so
        that the example fits on a page. Each ticket becomes one line of JSON.
      </p>
      <table>
        <thead><tr><th>ticket</th><th>its text</th><th>characters of its line</th><th>bytes of its line</th></tr></thead>
        <tbody>
          <tr><td>t1</td><td>English</td><td>55</td><td>55</td></tr>
          <tr><td>t2</td><td>French</td><td>63</td><td>66</td></tr>
          <tr><td>t3</td><td>German</td><td>67</td><td>69</td></tr>
          <tr><td>t4</td><td>Japanese</td><td>47</td><td>83</td></tr>
          <tr><td>t5</td><td>English</td><td>53</td><td>53</td></tr>
          <tr><td>t6</td><td>English, a long trace</td><td>158</td><td>158</td></tr>
          <tr><td>t7</td><td>Spanish</td><td>59</td><td>63</td></tr>
          <tr><td>t8</td><td>Japanese</td><td>39</td><td>67</td></tr>
          <tr><td>t9</td><td>English, with an emoji</td><td>49</td><td>52</td></tr>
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
        Change one behavior. Whoever downloads the shards wants to check what arrived. Write{' '}
        <code>manifest</code>: one entry for each shard, with its name, the number of records in it, its
        size in bytes, and the SHA-256 checksum of its bytes. The file below has the records and{' '}
        <code>pack</code> of the worked solution, a <code>manifest</code> that is empty, and four checks at
        the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>enumerate</code> gives the number for the name, and{' '}
        <code>{'f"shard-{number:03d}.jsonl"'}</code> writes it with three digits. A shard has one newline
        byte for each record, so <code>{'shard.count(b"\\n")'}</code> is the number of records.{' '}
        <code>hashlib.sha256(shard).hexdigest()</code> is the checksum, as 64 characters of text.
      </p>
      <p>
        <strong>Expected result.</strong> Five entries. The first is <code>shard-000.jsonl</code>, with 2
        records and 121 bytes.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          <code>enumerate(shards)</code> hands out the number for the name, from 0.{' '}
          <code>{'{number:03d}'}</code> writes it with at least three digits, so that the names sort in
          order as text: <code>shard-010</code> comes after <code>shard-009</code>, where{' '}
          <code>shard-10</code> would come before <code>shard-9</code>.{' '}
          <code>{'shard.count(b"\\n")'}</code> counts newline bytes, and there is exactly one for each
          record, because JSON escapes a newline inside a text. <code>len(shard)</code> is a number of
          bytes here, since a shard is bytes. <code>hashlib.sha256(shard)</code> reads the bytes, and{' '}
          <code>hexdigest()</code> gives the checksum as 64 characters. The last line of the output shows
          what it is for. One digit of an order number changes in <code>shard-002.jsonl</code>: the shard
          still has 2 records and 136 bytes, and another checksum. Everything outside the marked region is
          the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/shard_packing/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: nine tickets in several languages, line_of (one record as a line of JSON), pack_shipped (what shipped: a shard is measured in characters), pack (every line is measured in the bytes it has when encoded), ids_in, and a demonstration that prints both sets of shards with their sizes in characters and in bytes, the record that is too big, how many shards are over the limit, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/shard_packing/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s records and pack, a manifest that is empty, and four checks for it. Prints NOT OK until every shard has an entry with its name, its records, its bytes, and its checksum.' },
    { path: 'python/src/shard_packing/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks that a character is one to four bytes, that no shard is over the limit, that the shards together are exactly the lines that fit, in order, that a new shard starts only when the next line would not fit, the edges of the limit, the record that is too big, what shipped, that both packers agree on plain English text, that a shard has to be split as bytes, and the practice variation with nine wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/records.json', role: 'fixture', language: 'json',
      description: 'The records and the limit exactly as the lesson files define them, with the checksums of the five shards for the last step of the animation; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of records that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further input; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: every shard is within the
        limit and ends with a newline; as shipped, three shards are over it; the record that is too big is
        t6; and every record is in a shard or reported. Run your copy and compare its output with the
        expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a line that is over the limit by itself. It is reported by its
        id and goes into no shard, so no shard is ever over the limit. A line of exactly the limit still
        fits: with a limit of 158 bytes t6 gets a shard, and with 157 it is reported.
      </p>
      <p>
        <strong>What shipped, on the same tickets.</strong> Three of five shards are over the limit. The
        shard of t3 and t4 has 114 characters, which fit, and 152 bytes, which do not. For ASCII lines that each fit
        the limit, the two packers make the same shards, which is how this one passed its tests.
      </p>
      <p>
        <strong>How it was checked.</strong> For 1,500 seeded sets of random records, whose texts mix
        characters of one to four bytes, the shards are whole lines within the limit, and together exactly
        the lines that fit, in order. A packer written another way, which sees only a list of sizes, makes
        the same groups. In a simulated export of 20,000 tickets in five languages, 4,103,091 characters
        are 4,529,484 bytes. With a limit of 65,536 bytes, 62 of 63 shards are over the limit as shipped,
        the largest by 13.1%. When the tickets arrive market by market, the largest is 149,195 bytes, more
        than twice the limit. Measured in bytes there are 70 shards, none over, and 99.8% full.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: a limit and nine records, a function that writes a record as a line,
        the packer that shipped, the packer that measures bytes, a small reader, and a demonstration. Here
        is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>Text and bytes are two types.</strong> A <code>str</code> holds characters. A{' '}
          <code>bytes</code> value holds what a file or a network carries. <code>.encode(&quot;utf-8&quot;)</code>{' '}
          turns text into bytes, and <code>.decode(&quot;utf-8&quot;)</code> turns them back.
        </li>
        <li>
          <strong>len counts what the value holds.</strong> Characters for text, bytes for bytes. In UTF-8 a
          plain letter is 1 byte, an accented letter 2, a Japanese character 3, and the emoji of t9 is 4.
        </li>
        <li>
          <strong>Bytes are written with a b.</strong> <code>b&quot;&quot;</code> is an empty bytes value, and{' '}
          <code>+=</code> adds bytes to bytes. Adding text to bytes raises a <code>TypeError</code>, which
          is a help: the two cannot be mixed up by accident.
        </li>
        <li>
          <strong>A loop that fills groups.</strong> For every line: if the shard would pass the limit with
          it, the shard is appended to the list and a new one starts. Then the line is added.
        </li>
        <li>
          <strong>The last group, after the loop.</strong> A shard is closed when the next line arrives.
          After the last line nothing arrives, so <code>if current:</code> adds what is left.
        </li>
        <li>
          <strong>continue.</strong> It ends this pass of the loop and goes on with the next record. Here
          it follows the line that puts a record on the list of those that are too big.
        </li>
        <li>
          <strong>Two results.</strong> <code>return shards, too_big</code> returns both, and{' '}
          <code>shards, too_big = pack(...)</code> takes them apart again.
        </li>
        <li>
          <strong>json.dumps with two options.</strong> <code>ensure_ascii=False</code> keeps é and 返 as
          they are. Without it, each such character is written as an escape of six plain characters.{' '}
          <code>sort_keys=True</code> writes the keys in a fixed order, so the same record is always the
          same line.
        </li>
        <li>
          <strong>One record, one line.</strong> JSON writes a newline inside a text as an escape, so the
          only newline byte of a line is the one at its end.
        </li>
        <li>
          <strong>Reading a shard.</strong> <code>shard.splitlines()</code> cuts the bytes at their
          newlines, and <code>json.loads</code> reads a line of bytes directly.
        </li>
      </ol>
      <p><strong>Trace the packing in bytes</strong>, line by line, with the limit of 150.</p>
      <table>
        <thead><tr><th>line</th><th>its bytes</th><th>the shard with it</th><th>what happens</th></tr></thead>
        <tbody>
          <tr><td>t1</td><td>55</td><td>0 + 55 = 55</td><td>added</td></tr>
          <tr><td>t2</td><td>66</td><td>55 + 66 = 121</td><td>added</td></tr>
          <tr><td>t3</td><td>69</td><td>121 + 69 = 190</td><td>the shard of 121 is closed, and t3 starts the next</td></tr>
          <tr><td>t4</td><td>83</td><td>69 + 83 = 152</td><td>the shard of 69 is closed, and t4 starts the next</td></tr>
          <tr><td>t5</td><td>53</td><td>83 + 53 = 136</td><td>added</td></tr>
          <tr><td>t6</td><td>158</td><td>over the limit by itself</td><td>reported, in no shard</td></tr>
          <tr><td>t7</td><td>63</td><td>136 + 63 = 199</td><td>the shard of 136 is closed, and t7 starts the next</td></tr>
          <tr><td>t8</td><td>67</td><td>63 + 67 = 130</td><td>added</td></tr>
          <tr><td>t9</td><td>52</td><td>130 + 52 = 182</td><td>the shard of 130 is closed, and t9 starts the next</td></tr>
          <tr><td>the end</td><td></td><td>52</td><td>what is left is added as the last shard</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The bytes are measured, not estimated from the characters,
        because measuring is exact and costs one encoding that the file needs anyway. A line is never cut,
        because half a record is no record to whoever reads the shard. The record that is too big is
        reported and left out, where the old packer gave it a shard that the upload would refuse. The keys
        are sorted so that a record always has the same bytes, which a checksum relies on. And{' '}
        <code>pack_shipped</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> A limit has a unit: measure in that unit, at the place
        where the unit exists. Bytes exist after encoding, as tokens exist after tokenizing. The limits:{' '}
        <code>current += data</code> copies the shard every time, which is fine for kilobytes; for large
        shards, collect the lines in a list and join them once. A real packer writes a shard to its file
        when it closes, and does not hold them all. If the store counts compressed size, the bytes to
        measure are the compressed ones. Split a shard as bytes: split as text, it would also be cut at a
        few characters that JSON does not escape. And <code>len</code> of text counts code points, which is
        not always what a person calls a character.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ShardPackingViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own records at a reading pace: about thirty-five seconds
          in all. Every line of JSON is a block as wide as its bytes. The dark part of a block is one byte
          for each of its characters, which is what the old packer counted. The violet part is the further
          bytes of accented and Japanese characters, which it did not count. The dotted line is the limit of
          150 bytes. Each line slides in from the right to the end of its shard. The five rows on top are
          the shards as shipped: there a line comes in taking the room of its characters only, and once the
          shard is measured its violet bytes grow out of it and push the shard along; three of them reach
          past the limit, and that part then turns red. The five rows below are the shards measured in
          bytes, whose lines come in at their full size and none of which reaches the line, and under them
          the one ticket that is too big for any shard. The last
          step shows a line of the manifest that the practice variation writes. Step through with the
          buttons. The figure rests for two minutes before it plays again, and the motion setting in the
          site header can slow or stop it. Every result comes from the same functions run in the browser
          and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Measure a shard in characters (what shipped)',
      preferWhen: 'Every line is guaranteed to be ASCII and fit the limit: then the two counts are the same, and the two packers make the same shards.',
      cost: 'One accented letter makes the count wrong, with no error: 62 of 63 shards over the limit in the simulated export. A margin does not save it. Counted against half the limit, 8 shards were still over when the tickets came market by market.',
    },
    {
      name: 'Measure the encoded bytes (this lesson)',
      preferWhen: 'The limit is in bytes, as the limits of files, uploads, and messages are.',
      cost: 'A shard is bytes from then on, and text and bytes cannot be mixed: every step that reads one has to say which encoding it means.',
    },
    {
      name: 'Escape every character that is not ASCII, as json.dumps does by default',
      preferWhen: 'The reader cannot be trusted with UTF-8. Characters and bytes are then the same, though a line can still be too long for a shard.',
      cost: 'The simulated export grows by 17.8%, and its Japanese tickets by 84.2%, and nobody can read the text in the file.',
    },
  ],
};

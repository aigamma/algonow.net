import CodeBlock from '../../src/components/CodeBlock.jsx';
import DriftViz from './visuals/DriftViz.jsx';
import solutionSource from './python/src/schema_drift/solution.py?raw';
import starterSource from './python/src/schema_drift/starter.py?raw';
import answerSource from './python/src/schema_drift/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every number on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s nightly export of labeled support tickets passed the loader&apos;s only check, that every
        record has an id and a text. Three hours into the fine-tuning job a filter on score failed: two of
        today&apos;s scores were strings. The same export had renamed one field and left another empty. No record
        looked wrong by itself. The problem only shows when today&apos;s batch is set beside yesterday&apos;s.
      </p>
      <p>
        <strong>The action to practice:</strong> detect schema drift between two batches of records. The rule fits
        in three sentences:
      </p>
      <ul>
        <li>Profile each batch: for every field, collect the names of the types its values have, and count the records that carry it.</li>
        <li>Compare the two profiles field by field: in the new one only, in the old one only, or in both with different types.</li>
        <li>Also report a field that some of the new records lack, because a missing field and an empty one fail in different places.</li>
      </ul>
      <p>
        <strong>Input.</strong> Yesterday&apos;s three records and today&apos;s four, inline as two lists of
        dictionaries.
      </p>
      <table>
        <thead><tr><th>record</th><th>label</th><th>score</th><th>source or channel</th><th>ms</th></tr></thead>
        <tbody>
          <tr><td>a1 (old)</td><td>&quot;account&quot;</td><td>0.91</td><td>source: &quot;email&quot;</td><td>120</td></tr>
          <tr><td>a2 (old)</td><td>&quot;billing&quot;</td><td>0.85</td><td>source: &quot;chat&quot;</td><td>95</td></tr>
          <tr><td>a3 (old)</td><td>&quot;bug&quot;</td><td>0.78</td><td>source: &quot;chat&quot;</td><td>130</td></tr>
          <tr><td>b1 (new)</td><td>&quot;billing&quot;</td><td>0.88</td><td>channel: &quot;email&quot;</td><td>101.5</td></tr>
          <tr><td>b2 (new)</td><td>&quot;account&quot;</td><td>&quot;0.82&quot;</td><td>channel: &quot;chat&quot;</td><td>99</td></tr>
          <tr><td>b3 (new)</td><td>None</td><td>&quot;0.79&quot;</td><td>channel: &quot;chat&quot;</td><td>140</td></tr>
          <tr><td>b4 (new)</td><td>(no label)</td><td>0.73</td><td>channel: &quot;email&quot;</td><td>88</td></tr>
        </tbody>
      </table>
      <p>
        Every record also has an <code>id</code> and a <code>text</code>, both strings.
      </p>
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
        Change one behavior. The report flags the field <code>ms</code> because yesterday&apos;s values were whole
        numbers and today&apos;s logger writes some of them with a decimal point. Nothing downstream cares: 99 and
        101.5 are both numbers. Make <code>type_name</code> answer <code>&quot;number&quot;</code> for an int and
        for a float, so that mix is no longer reported, while a number that turned into a string still is. The file
        below is the worked solution with a check for the new behavior at the bottom; as shipped it prints{' '}
        <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>isinstance(value, (int, float))</code> is true for both. Test for{' '}
        <code>bool</code> first: in Python, <code>True</code> and <code>False</code> also count as ints, and they
        should stay <code>&quot;bool&quot;</code>.
      </p>
      <p>
        <strong>Expected result.</strong> The retyped fields become label and score, and ms drops out of the
        report. In the table, ms reads number in both batches and score reads number, str in the new one. The file
        prints the table, the report, a line naming the kind of five sample values, and <code>OK</code>.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One function changed, and the report lost its one harmless finding and kept the others.{' '}
          <code>isinstance(value, (int, float))</code> takes a tuple of types and is true when the value is any of
          them. The test for <code>bool</code> has to come first, because <code>isinstance(True, int)</code> is
          true in Python: without it, a flag that turned into a count would not be reported. The practice
          file&apos;s check tries exactly that, and prints <code>NOT OK</code> when <code>True</code> comes back
          as a number. Deciding which differences count is a policy: here whole and decimal numbers are one kind,
          and a number written as text is still a different kind. Everything outside the marked region is the
          practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/schema_drift/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: yesterday\'s three records and today\'s four, type_name, profile, schema_drift, the check that shipped, a printing helper, and a demonstration that prints each field\'s types in both batches, the drift report, what the filter on score raises on the new batch, the rejected call, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/schema_drift/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution with a check that whole and decimal numbers are reported as one kind. Prints NOT OK until they are.' },
    { path: 'python/src/schema_drift/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the profile and the report of the lesson batches against a second implementation, the report read in the other direction, the rejected inputs, and the practice variation, and pins the animation fixtures to the solution. The seeded property checks and the comparison with the check that shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/batches.json', role: 'fixture', language: 'json',
      description: 'The two batches exactly as the lesson files define them; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further pairs of batches, yesterday\'s and today\'s, that the animation compares after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further pair of batches; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the check that shipped accepts the
        new batch; the report names channel as added, source as removed, label, ms, and score as retyped, and label
        as partial; and yesterday&apos;s batch compared with itself reports nothing. Run your copy and compare its output with the
        expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case.</strong> A comparison needs something on both sides, so an empty batch raises a{' '}
        <code>ValueError</code>, and the demonstration prints the rejected call. An empty new batch would otherwise
        report every field as removed, which is true and useless: the export itself failed.
      </p>
      <p>
        <strong>What shipped, on the same batches.</strong> Every one of the seven records has an id and a text,
        so the check that shipped accepts both batches. The report lists six findings of four kinds. The filter on
        score, run on today&apos;s batch, passes record b1 and stops at b2 with Python&apos;s own message, printed
        in the output above: a string cannot be compared with a float. The rename shows as source removed and
        channel added, and the two fields hold the same values, email and chat. The label is reported twice for
        two different records: b3 holds None, which changes the types, and b4 has no label at all, which makes the
        field partial.
      </p>
      <p>
        <strong>How it was checked.</strong> The profile and the report are compared with a second implementation,
        written field first where the lesson goes record first, on these batches and on three hundred seeded
        random pairs of batches. On the same pairs a batch compared with itself has no added, removed, or retyped fields, though a partial field still shows up, and reading a comparison the
        other way swaps added with removed and keeps the retyped fields.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the two batches, a function that names a value&apos;s type, one that profiles
        a batch, one that compares two profiles, the check that shipped, a printing helper, and a demonstration.
        Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list of dictionaries.</strong> Each record is a dictionary from field names to values, and the
          values have different types on purpose: strings, numbers, and <code>None</code>. Record b4 simply has no{' '}
          <code>&quot;label&quot;</code> key.
        </li>
        <li>
          <strong>The name of a type.</strong> <code>type(value)</code> is the type of a value, and{' '}
          <code>.__name__</code> is that type&apos;s name as a string: <code>&quot;str&quot;</code>,{' '}
          <code>&quot;float&quot;</code>, <code>&quot;int&quot;</code>, <code>&quot;NoneType&quot;</code>. The value{' '}
          <code>&quot;0.82&quot;</code> is a <code>str</code>, whatever it looks like.
        </li>
        <li>
          <strong>Two loops, one inside the other.</strong> The outer loop takes one record at a time, and{' '}
          <code>for field, value in record.items()</code> takes each of its fields with the value.
        </li>
        <li>
          <strong>A dictionary of sets.</strong> <code>types.setdefault(field, set())</code> returns the set stored
          under the field, and stores an empty one first if there is none yet; <code>.add(...)</code> then puts the
          type name in it. A set keeps each name once, so three strings leave one <code>&quot;str&quot;</code>.
        </li>
        <li>
          <strong>Counting with a default.</strong> <code>counts.get(field, 0) + 1</code> reads the count so far, or
          0 the first time, and adds one. After the loops, a field&apos;s count is the number of records that have
          it.
        </li>
        <li>
          <strong>Two results.</strong> <code>profile</code> returns both dictionaries with a comma, and the caller
          unpacks them: <code>old_types, old_counts = profile(old_records)</code>.
        </li>
        <li>
          <strong>Every field of either batch.</strong> <code>set(old_types)</code> is the set of a
          dictionary&apos;s keys, <code>|</code> is the union of two sets, and <code>sorted(...)</code> turns the
          result into a list in alphabetical order, so the report comes out the same on every run.
        </li>
        <li>
          <strong>A chain of tests, then one more.</strong> <code>if</code>, <code>elif</code>, <code>elif</code>{' '}
          picks at most one of added, removed, and retyped. <code>old_types[field] != new_types[field]</code>{' '}
          compares two sets, which are equal when they hold the same names in any order. The test for partial is a
          separate <code>if</code>, because a field can be both retyped and partial.
        </li>
        <li>
          <strong>The demonstration.</strong> <code>old_types.get(field, set())</code> supplies an empty set for a
          field the batch does not have. <code>&quot;, &quot;.join(sorted(names))</code> writes a set as text. The
          filter on score is run inside <code>try</code>, and <code>except TypeError as error</code> catches what
          Python raises and prints its message.
        </li>
      </ol>
      <p><strong>Trace the profile of the new batch.</strong> One row per record; the sets after it has been read:</p>
      <table>
        <thead><tr><th>after record</th><th>label</th><th>score</th><th>ms</th><th>count of label</th></tr></thead>
        <tbody>
          <tr><td>b1</td><td>str</td><td>float</td><td>float</td><td>1</td></tr>
          <tr><td>b2</td><td>str</td><td>float, str</td><td>float, int</td><td>2</td></tr>
          <tr><td>b3</td><td>NoneType, str</td><td>float, str</td><td>float, int</td><td>3</td></tr>
          <tr><td>b4</td><td>NoneType, str</td><td>float, str</td><td>float, int</td><td>3</td></tr>
        </tbody>
      </table>
      <p>
        Record b4 has no label, so the label&apos;s count stays at 3 while the batch has 4 records: that is the
        partial finding. Set beside the old profile, where label was str, score was float, and ms was int, all
        three are retyped.
      </p>
      <p>
        <strong>Why these decisions.</strong> The profile records type names, not values, because the schema is
        what the next stage depends on. It keeps every name it sees, so one bad record in a million is enough to
        change the set. Missing and None are reported differently because they fail differently:{' '}
        <code>record[&quot;label&quot;]</code> raises on a missing key and returns None for an empty one. The
        report is built from sorted names so two runs can be compared as text.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Summarize each batch into a small profile, then compare the
        profiles: the same shape checks a new prompt template&apos;s output against the old one, or an evaluation
        file against the format a grader expects. Its limits here: it looks at the top level only, so a change
        inside a nested dictionary or a list goes unseen; it compares types, not meaning, so a score that moves
        from a 0 to 1 scale to a 0 to 100 scale passes; one odd record changes a set but the report does not say
        how many records were affected; and yesterday&apos;s batch is assumed to be right.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <DriftViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own two batches at a reading pace: about half a minute in all.
          On the left the two batches are grids, a row per record and a column per field, and each cell shows the
          type of one value; an empty cell means the record has no such field. The records drop into the grids.
          First each batch is read record by record: an amber frame moves to the record in hand, and each type name
          it adds to a field travels from its cell to that field&apos;s row in the table on the right. Then the two
          profiles are compared a finding at a time, each compared row read from left to right before its verdict
          drops in: the rename, then score, label, and ms, then the two fields that did not change. The last steps
          show the filter on score going down today&apos;s score column to the text it stops at, what it raised,
          the report beside it, and the practice variation. Step through with the buttons. The figure rests for two
          minutes before it plays again, and the motion setting in the site header can slow or stop it. Every type
          name and verdict comes from the same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Check a few required fields (what shipped)',
      preferWhen: 'The producer is your own code in the same repository and changes with the consumer, so the check only has to catch a truncated file.',
      cost: 'It says nothing about types, renames, or fields that are sometimes empty. Here it accepted a batch whose score was text in two records, and the job failed three hours later.',
    },
    {
      name: 'Profile both batches and compare (this lesson)',
      preferWhen: 'The data comes from another team or a vendor and the format is whatever arrived. Yesterday\'s batch is the specification, and nothing has to be written down in advance.',
      cost: 'It can only say that something changed, not which side is right, and it inherits whatever was wrong yesterday. It reads every record of both batches, and it sees the top level only.',
    },
    {
      name: 'Validate every record against a declared schema',
      preferWhen: 'The format is agreed and stable. A declared schema names the one bad record and the rule it broke, and it catches a batch that is wrong from the first day.',
      cost: 'Someone has to write the schema and keep it current, and a field the schema does not mention passes or fails depending on a setting that is easy to get wrong.',
    },
  ],
};

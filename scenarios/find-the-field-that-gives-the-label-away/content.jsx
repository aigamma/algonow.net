import CodeBlock from '../../src/components/CodeBlock.jsx';
import LabelLeakViz from './visuals/LabelLeakViz.jsx';
import solutionSource from './python/src/label_leak/solution.py?raw';
import starterSource from './python/src/label_leak/starter.py?raw';
import answerSource from './python/src/label_leak/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import ticketsFixture from './python/fixtures/tickets.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit trains a classifier that says whether a ticket has to be escalated to an engineer.
        It was right for 98 percent of its validation tickets, and for 71 percent in its first
        week of use. The training export held a field, <code>resolved_by</code>, that names who
        closed the ticket. It is filled in after a person has decided, so it is the label under
        another name, and in use it is empty.
      </p>
      <p>
        <strong>The action to practice:</strong> find the field that gives the label away. The
        rule fits in three sentences:
      </p>
      <ul>
        <li>For each field, make a rule from half of the tickets: every value gets the label that it most often goes with.</li>
        <li>Score that rule on the other half, where a value it has never seen gets the most frequent label.</li>
        <li>A field that is right almost always on its own is a question, and not yet a feature: read how it is made before any training.</li>
      </ul>
      <p>
        <strong>Input.</strong> Sixteen tickets as dictionaries, with five fields and the label.
        All of it is inline.
      </p>
      <table>
        <thead><tr><th>field</th><th>values</th></tr></thead>
        <tbody>
          <tr><td>id</td><td>t01 to t16</td></tr>
          <tr><td>channel</td><td>email, chat, or web</td></tr>
          <tr><td>plan</td><td>free, pro, or team</td></tr>
          <tr><td>resolved_by</td><td>agent or engineer</td></tr>
          <tr><td>incident_id</td><td>empty, or an id such as i-311</td></tr>
          <tr><td>escalated, the label</td><td>yes for 6 tickets, no for 10</td></tr>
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
        Change one behavior. The check of the worked example compares values. The field{' '}
        <code>incident_id</code> holds another id in every ticket that has one, so no value is
        ever seen twice, and the field does no better than the fallback: 5 of 8. But it is filled
        only for tickets that were escalated: whether it is filled gives the label away. In the
        practice file, <code>presence</code> is meant to hand back the same records with one
        field turned into <code>True</code>, for a value that is there, or <code>False</code>,
        for an empty text or <code>None</code>. As the file is written, it hands the records back
        as they are. Change it. The records that are handed in must stay as they are. The file
        below has the tickets, the functions of the worked example, <code>presence</code> as
        shipped, and three checks at the bottom; as shipped it prints <code>NOT OK</code> and
        stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>dict(record)</code> makes a new dictionary with the same
        keys and values. A value is there when it is not <code>None</code> and not an empty
        text. The number 0 is a value.
      </p>
      <p>
        <strong>Expected result.</strong> As filled or empty, <code>incident_id</code> gets 8 of 8
        right.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          Each record is copied with <code>dict</code>, and the copy gets <code>True</code> or{' '}
          <code>False</code> in the place of the value. There are three mistakes to look for.
          Asking only <code>is not None</code> takes an empty text for a value, so every ticket
          counts as filled. Writing into the record itself changes the tickets of the caller,
          and every later check then reads <code>True</code> where an id was. And{' '}
          <code>bool(value)</code> takes the number 0 for nothing, which is wrong for a field
          such as a refund of 0. In the measurement below, the field is right for 71.2 percent
          by its values, and for 95.0 percent as filled or empty. Everything outside the marked
          region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/label_leak/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: sixteen tickets, majority (the most frequent label), rule_from (for every value of a field the label it most often goes with), right (what a rule gets right, with a fallback for a new value), leak_report (each field scored on tickets that did not make its rule), fields_shipped (what shipped: every field is a feature), suspects (the fields above the limit), and a demonstration. Runs alone.' },
    { path: 'python/src/label_leak/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the tickets, the functions of the worked example, presence as shipped, and three checks. Prints NOT OK until presence hands back new records with one field turned into filled or empty.' },
    { path: 'python/src/label_leak/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the most frequent label and its ties, every rule and every count against ones made another way, with a Counter, the report and its order, that an id is never wrong on the tickets that made its rule, the limit, what the check cannot see, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/tickets.json', role: 'fixture', language: 'json', source: ticketsFixture,
      description: 'The sixteen tickets, the name of the label, and the limit exactly as solution.py defines them; the animation runs on this copy and a test pins it to the file.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>:{' '}
        <code>resolved_by</code> stands first in the report, with 7 of 8; it is the only field
        above the limit; the id gets exactly what the fallback gets; and on the tickets that made
        its rule, <code>resolved_by</code> is never wrong. Run your copy and compare its output
        with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a field that is filled in after the decision. In
        the sixteen tickets, an engineer closed five of the six escalated tickets and none of
        the others. The one exception is t08, which was escalated and then closed by an agent.
      </p>
      <p>
        <strong>What shipped, on the same tickets.</strong> Every field was a feature: id,
        channel, plan, resolved_by, and incident_id. The check gives <code>resolved_by</code> 7
        of 8, the plan 6, and the other three fields 5, which is what the answer no gets alone.
      </p>
      <p>
        <strong>How it was checked.</strong> Every rule and every count is compared with one
        made another way, with a Counter. Then 20,000 seeded tickets, half to make the rules and
        half held back, in which escalation depends on the plan, a little on the channel and on
        the length, and not on the region. The fallback is right for 71.2 percent. On its own,{' '}
        <code>resolved_by</code> is right for 97.8 percent, the plan for 74.6, and the channel,
        the region, the length, the id, and the incident id for 71.2: nothing over the fallback.
        As filled or empty, the incident id is right for 95.0 percent. A small classifier
        trained on every field is right for 97.8 percent of the held back tickets, and for 71.2
        percent when the two fields are empty, as they are in use: it answers no every time.
        Trained without the two fields, it is right for 74.7 percent both times. And scored on
        the tickets that made the rules, the id is never wrong: that is why half of the tickets
        are held back.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the tickets, <code>majority</code>, <code>rule_from</code>,{' '}
        <code>right</code>, <code>leak_report</code>, what shipped, <code>suspects</code>, and a
        demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list of dictionaries.</strong> Each ticket is a dictionary, and{' '}
          <code>record[field]</code> reads a field whose name is in a variable.
        </li>
        <li>
          <strong>A slice with a step.</strong> <code>RECORDS[0::2]</code> is every second
          ticket from the first, and <code>RECORDS[1::2]</code> every second from the second:
          two halves without a random number.
        </li>
        <li>
          <strong>Counting with get.</strong>{' '}
          <code>counts[label] = counts.get(label, 0) + 1</code> starts a label at zero the first
          time it is seen.
        </li>
        <li>
          <strong>sorted on a dictionary.</strong> <code>sorted(counts)</code> gives the keys in
          the order of the alphabet, so a tie always ends the same way.
        </li>
        <li>
          <strong>None as a start.</strong> <code>best</code> starts as <code>None</code>, and{' '}
          <code>best is None</code> lets the first label in.
        </li>
        <li>
          <strong>setdefault to group.</strong>{' '}
          <code>seen.setdefault(value, []).append(label)</code> makes the list for a new value,
          and adds to it.
        </li>
        <li>
          <strong>get with a fallback.</strong> <code>rule.get(record[field], fallback)</code>{' '}
          gives the answer of the rule, or the fallback for a value it has never seen.
        </li>
        <li>
          <strong>A loop over a dictionary gives its keys.</strong>{' '}
          <code>for name in records[0]</code> walks the names of the fields in the order of the
          export.
        </li>
        <li>
          <strong>A tuple as a sort key.</strong>{' '}
          <code>{'key=lambda row: (-row[1], row[0])'}</code> puts the highest count first, and
          equal counts in the order of the alphabet.
        </li>
        <li>
          <strong>assert with a message.</strong> Four facts about the result are checked before{' '}
          <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace one field:</strong> resolved_by.</p>
      <table>
        <thead><tr><th>step</th><th>result</th></tr></thead>
        <tbody>
          <tr><td>the eight tickets that make the rule</td><td>agent five times, always with no; engineer three times, always with yes</td></tr>
          <tr><td>the rule</td><td>agent gives no, and engineer gives yes</td></tr>
          <tr><td>the eight tickets held back</td><td>agent with no five times, engineer with yes twice, and t08: agent with yes</td></tr>
          <tr><td>right</td><td>7 of 8</td></tr>
          <tr><td>the limit</td><td>7 / 8 is 0.875, which is above 0.8</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> A rule is scored on tickets that did not make it,
        because a rule that is scored on its own tickets has learned them by heart: an id would
        be right every time. The split takes every second ticket, so it needs no random number
        and is the same on every run. A tie goes to the first label in the alphabet, for the
        same reason. The count is read beside the fallback, because the most frequent label is
        free. The limit is a share, and a flag is a question: the plan would be named at a
        limit of 0.7, and it is an honest field. And <code>fields_shipped</code> stays in the
        file, because that is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Before you train, ask what each input
        knows on its own. The limits: the check compares values, so a field whose values are
        all different does no better than the fallback, even when it gives the label away by
        being filled. That is the practice variation. The check looks at one field at a time,
        and two fields can give the label away together. A strong honest field looks like a
        leak, and only the story of how a field is made tells them apart: when is it written,
        and by whom. Half of a small file is very few tickets: 7 of 8 is a reason to look, and
        not a proof. And a field can be honest in the export and missing in use: the check
        cannot see what the model will be handed later.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <LabelLeakViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own tickets at a reading pace: about
          thirty-one seconds in all. The rows are the eight tickets that are held back, each
          with its label. First a rule is made for resolved_by from the other eight tickets:
          agent gives no, and engineer gives yes. Its column then shows, for each ticket, the
          value of the field and the answer of the rule, in red where the answer is wrong: 7 of
          8 are right. Then the columns of the other fields come: the plan with 6, and the
          channel, the id, and the incident id with 5. A star marks a value that no rule has
          seen, which gets the fallback. Then the column of resolved_by is put on a band: it is
          above the limit, and is read first. Lines at the bottom give what shipped, what the
          check says, and the result of the practice variation. In motion, each ticket, value,
          answer, and count drops into its place as it fades in, and so do the rule and the note
          of the limit; the band grows down from its top, and every line at the bottom rises in.
          White rings close on each label that the fallback alone gets right, and on each part
          of the rule. A red ring closes on the wrong answer and a white ring on its value, then
          on the count. Green rings close on the count, the note, and the name of the field
          above the limit. A red ring closes on every field that shipped, a green ring on what
          the check finds, and amber rings on the incident id that it cannot see and on what the
          practice finds. Step through with the buttons.
          The figure rests for two minutes before it plays again, and the motion setting in the
          site header can slow or stop it. Every result comes from the same functions run in the
          browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Every field of the export as a feature (what shipped)',
      preferWhen: 'Never without a look at how each field is made. It is right only when every field exists at the moment of the prediction.',
      cost: 'A field that is filled in afterwards made the validation read 97.8 percent for a classifier that is right for 71.2 percent in use.',
    },
    {
      name: 'One rule for each field, scored on tickets held back (this lesson)',
      preferWhen: 'Before any training, on every new export and every new field.',
      cost: 'It sees one field at a time and only by its values, and a strong honest field is named as well: every flag has to be read by a person.',
    },
    {
      name: 'Train with the field and without it, and compare (an ablation)',
      preferWhen: 'A field is in doubt, and a training run is cheap.',
      cost: 'A whole training run for each field, and it says how much a field helps, and not whether the field will be there in use.',
    },
  ],
};

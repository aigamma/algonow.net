import CodeBlock from '../../src/components/CodeBlock.jsx';
import ToolCallViz from './visuals/ToolCallViz.jsx';
import solutionSource from './python/src/tool_call_check/solution.py?raw';
import starterSource from './python/src/tool_call_check/starter.py?raw';
import answerSource from './python/src/tool_call_check/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s assistant can issue refunds by calling a tool. The arguments of each call are written by the
        model, so they can be anything: a number as text, a missing field, a negative amount. What shipped passed
        them straight to the function. Some calls crashed deep inside, with an error nobody could act on. Worse,
        some ran although they never should have: a refund of minus 20 went through.
      </p>
      <p>
        <strong>The action to practice:</strong> validate a model&apos;s tool call before running it. Here is the
        rule.
      </p>
      <ul>
        <li>Describe what the tool accepts in a schema: for each argument its type, and any range or list of allowed values.</li>
        <li>Check every call against the schema before the tool runs, and collect every problem, not only the first.</li>
        <li>Run the call only when the list is empty. Otherwise hand the list back, in words the model can read and correct.</li>
      </ul>
      <p>
        <strong>Input.</strong> A schema for the refund tool and five tool calls, inline. The tool takes a ticket
        id, which is text; an amount, a number from 0.01 to 500; and a reason, one of duplicate, damaged, or late.
      </p>
      <table>
        <thead><tr><th>call</th><th>ticket_id</th><th>amount</th><th>reason</th><th>anything else</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>&apos;T-1042&apos;</td><td>49.5</td><td>&apos;duplicate&apos;</td><td></td></tr>
          <tr><td>2</td><td>&apos;T-1043&apos;</td><td>&apos;50&apos;</td><td>&apos;late&apos;</td><td></td></tr>
          <tr><td>3</td><td>&apos;T-1044&apos;</td><td>-20</td><td>&apos;damaged&apos;</td><td></td></tr>
          <tr><td>4</td><td>not given</td><td>30</td><td>&apos;changed my mind&apos;</td><td>note: &apos;customer is upset&apos;</td></tr>
          <tr><td>5</td><td>&apos;T-1046&apos;</td><td>True</td><td>&apos;late&apos;</td><td></td></tr>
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
        Change one behavior. The fourth call carries a note for the agent, and the check calls it an unknown
        argument. The tool should accept a note, but not require one. Write{' '}
        <code>validate_with_optional</code>: a rule may carry <code>&quot;optional&quot;: True</code>; an optional
        argument that is missing is no problem, and one that is present is checked like any other. The file below
        is the worked solution with a version of that function that treats every rule as required and a check at
        the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> The worked function already does all the checking. Build a smaller schema first:
        walk <code>schema.items()</code>, and keep a rule when its argument is in <code>args</code>, or when{' '}
        <code>rule.get(&quot;optional&quot;, False)</code> is false. Then return what <code>validate</code> says
        about <code>args</code> and that smaller schema.
      </p>
      <p>
        <strong>Expected result.</strong> With an optional note in the schema, the first call has no problems, and
        the fourth has two: the missing ticket_id and the reason.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The trick is to change the schema, not the checker. An optional rule whose argument is absent is left
          out, so nothing is reported as missing; one whose argument is present stays in, so its type is still
          checked, and it is no longer unknown. <code>rule.get(&quot;optional&quot;, False)</code> reads a key that
          most rules do not have, and falls back to <code>False</code>. The practice file builds its schema with{' '}
          <code>dict(SCHEMA)</code>, which makes a copy, so adding the note does not change the original.
          Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/tool_call_check/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: a schema for the refund tool and five calls, refund (the tool), validate (every problem with a call, as sentences), run_checked (run only when there are none), run_unchecked (what shipped), and a demonstration that prints, for each call, what shipped did and what the check says, the totals, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/tool_call_check/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s schema, calls, and validate with a validate_with_optional that treats every rule as required and a check for it. Prints NOT OK until a rule marked optional may be left out.' },
    { path: 'python/src/tool_call_check/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the problems named for each call of the lesson against an independent checker, the number and text rules one by one, that the tool is only called for a valid call, and the practice variation, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/calls.json', role: 'fixture', language: 'json',
      description: 'The schema and the five calls exactly as the lesson files define them, and the optional rule of the practice variation; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of tool calls that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of calls; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the first call has no problems; of
        the five, what shipped got one right, crashed on two, and ran two that never should have; those two are
        the refund of -20.00 and the refund of 1.00; and the fourth call has three problems, all named. Run your
        copy and compare its output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure cases</strong> are the subject of this lesson: four of the five calls are rejected,
        and the output shows the reasons. A rejected call is a normal result, not an exception, because the caller
        is going to send the list back to the model.
      </p>
      <p>
        <strong>What shipped, on the same calls.</strong> It crashed twice. The message for the second call is{' '}
        <code>Unknown format code &apos;f&apos; for object of type &apos;str&apos;</code>, which does not even
        name the argument. The message for the fourth names the unexpected note and neither of that call&apos;s
        other two problems. And it ran two calls that the check rejects: the amount of -20 became a refund of
        -20.00, and the amount of <code>True</code> became a refund of 1.00, because Python formats{' '}
        <code>True</code> as the number 1.
      </p>
      <p>
        <strong>How it was checked.</strong> On three hundred seeded random calls, damaged in many ways, the
        problems named equal those of an independent checker that looks at the exact type of each value. A call
        with no problems always runs, and its arguments are always inside the rules. The order in which the model
        writes the arguments changes nothing. On those same three hundred calls, 50 are valid; run unchecked, the
        other 250 crash 181 times and run 69 times.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: a schema and five calls, the tool, the check, the two ways to run a call, and
        a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A dictionary of rules.</strong> <code>SCHEMA</code> maps each argument name to a small
          dictionary: its type, and for some a <code>min</code>, a <code>max</code>, or a <code>one_of</code>{' '}
          list. The check reads the schema; nothing about refunds is written into the code.
        </li>
        <li>
          <strong>Set arithmetic on keys.</strong> <code>schema.keys() - args.keys()</code> is the set of names
          the schema has and the call lacks: the missing arguments. The other way round gives the unknown ones.{' '}
          <code>sorted</code> puts each set in a fixed order.
        </li>
        <li>
          <strong>Skipping with continue.</strong> A missing argument has already been reported, so the loop
          moves on to the next rule.
        </li>
        <li>
          <strong>A type test with a trap.</strong> <code>isinstance(value, (int, float))</code> is true for
          whole and decimal numbers. It is also true for <code>True</code> and <code>False</code>, because in
          Python a bool is a kind of int. So the check asks about bool first.
        </li>
        <li>
          <strong>A key that may not be there.</strong> <code>&quot;min&quot; in rule and ...</code> reads the
          limit only when the rule has one. The comparison is written as <code>not value &gt;= ...</code> so that
          a value that is not a number at all, such as nan, fails it too.
        </li>
        <li>
          <strong>A chain of elif.</strong> Each argument gets at most one sentence: the first rule it breaks.
          Different arguments each get their own.
        </li>
        <li>
          <strong>Sentences as results.</strong> Every problem names the argument and the rule it broke. A wrong
          type or an out-of-range value is reported too. <code>type(value).__name__</code> is the name of a value&apos;s type, and{' '}
          <code>!r</code> shows a string with its quotes.
        </li>
        <li>
          <strong>A dictionary as arguments.</strong> <code>refund(**args)</code> calls the function with each
          key of the dictionary as a named argument. That is why a key the function does not know makes Python
          raise a <code>TypeError</code>.
        </li>
        <li>
          <strong>Catching two kinds of error.</strong> <code>except (TypeError, ValueError) as error</code>{' '}
          handles either one, and <code>type(error).__name__</code> names which it was.
        </li>
      </ol>
      <p><strong>Trace the five calls.</strong></p>
      <table>
        <thead><tr><th>call</th><th>what shipped did</th><th>problems the check names</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>refunded 49.50</td><td>none: the call runs</td></tr>
          <tr><td>2</td><td>crashed with ValueError</td><td>amount must be a number, got str</td></tr>
          <tr><td>3</td><td>refunded -20.00</td><td>amount must be at least 0.01, got -20</td></tr>
          <tr><td>4</td><td>crashed with TypeError</td><td>missing argument: ticket_id; unknown argument: note; reason must be one of duplicate, damaged, late</td></tr>
          <tr><td>5</td><td>refunded 1.00</td><td>amount must be a number, got bool</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> All problems are collected because the model gets one chance to
        correct a call, and fixing three things in one round is cheaper than three rounds. The messages name the
        argument and the rule because the reader is a model, which can only act on what the text says. Unknown
        arguments are rejected, not ignored, because an argument the tool ignores is usually one the model thought
        mattered. And the check returns a list, where raising an exception would stop at the first problem.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Never pass input you did not write straight into a function
        that acts: describe what is allowed, check against the description, and report in full. The same pattern
        guards a form, a configuration file, or an API request. Its limits here: the schema knows two types and
        three rules, where a real one needs lists, nested objects, and patterns, which is what a schema library
        is for; a call can be valid and still wrong, such as a refund of 500 on a ticket that is worth 20; and a
        check before the tool does not replace limits inside the tool.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ToolCallViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own five calls at a reading pace: a little under half a minute
          in all. Each call is a row, with its arguments as small boxes exactly as the model wrote them, written
          out one after another. First what shipped did with each call: a token carries the call straight to the
          tool, and where it lands the outcome is written: one refund that is right, two crashes in red, and in
          amber two refunds that ran and never should have, of -20.00 and of 1.00. Then the check goes through the
          calls, a line sweeping along the boxes of each. In the first, every box turns green as the line passes,
          and only this call travels on to run. In the second, third, and fifth, the amount turns red, with a few
          words that drop out underneath to say why. In the fourth, the boxes move apart to make room, a dashed
          box appears for the ticket id that is missing, and the note and the reason turn red as well: three
          problems, named together. Two lines of
          totals follow, and the last step states the practice variation. Step through with the buttons. The
          figure rests for two minutes before it plays again, and the motion setting in the site header can slow or
          stop it. Every result comes from the same functions run in the browser and is compared with the Python
          run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Run the call as it comes (what shipped)',
      preferWhen: 'The arguments come from your own code, not from a model or a person, and the function already checks what it needs.',
      cost: 'A bad call either crashes with a message about the inside of the function or, worse, runs. Here 2 of 5 calls crashed and 2 issued refunds that never should have happened.',
    },
    {
      name: 'Check against a schema and name every problem (this lesson)',
      preferWhen: 'The arguments are written by a model, which can read a list of problems and send a corrected call. Nothing runs until the list is empty.',
      cost: 'The schema is one more thing to keep in step with the tool, and a call can pass every rule and still be the wrong thing to do.',
    },
    {
      name: 'Repair the arguments instead of rejecting them',
      preferWhen: 'A mistake has one obvious meaning, such as the text 50 for the number 50, and a round trip to the model costs more than the risk.',
      cost: 'Every repair is a guess made on the model\'s behalf. Here the text 50 can be read as the number 50, which still has to pass the checks. Guessing a missing ticket id or clamping -20 to 0.01 would change the request.',
    },
  ],
};

import CodeBlock from '../../src/components/CodeBlock.jsx';
import CascadeViz from './visuals/CascadeViz.jsx';
import solutionSource from './python/src/teacher_cascade/solution.py?raw';
import starterSource from './python/src/teacher_cascade/starter.py?raw';
import answerSource from './python/src/teacher_cascade/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every number on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit serves a distilled student and keeps its teacher as a fallback. When the student&apos;s confidence is
        at or below a threshold, the request goes to the teacher, which costs ten times as much. The threshold that
        shipped, 0.50, was picked by feel. A reviewer then audited ten requests, marking whether each model was
        right, and at 0.50 the cascade answered seven of them correctly.
      </p>
      <p>
        <strong>The action to practice:</strong> choose the escalation threshold from audited requests. The rule
        fits in three sentences:
      </p>
      <ul>
        <li>Run the cascade at one threshold: count the requests escalated, the answers that come out right, and the cost per request.</li>
        <li>Try every threshold the audit can tell apart: zero, and each confidence that occurs.</li>
        <li>Return the first one whose accuracy reaches the target. The cost only grows with the threshold, so the first is the cheapest.</li>
      </ul>
      <p>
        <strong>Input.</strong> Ten audited requests, inline. The student costs 1.00 a request and always runs; the
        teacher adds 10.00 for each request it answers.
      </p>
      <table>
        <thead><tr><th>request</th><th>student&apos;s confidence</th><th>student</th><th>teacher</th></tr></thead>
        <tbody>
          <tr><td>q1</td><td>0.95</td><td>right</td><td>right</td></tr>
          <tr><td>q2</td><td>0.92</td><td>right</td><td>wrong</td></tr>
          <tr><td>q3</td><td>0.90</td><td>right</td><td>right</td></tr>
          <tr><td>q4</td><td>0.85</td><td>right</td><td>right</td></tr>
          <tr><td>q5</td><td>0.80</td><td>wrong</td><td>right</td></tr>
          <tr><td>q6</td><td>0.75</td><td>right</td><td>right</td></tr>
          <tr><td>q7</td><td>0.70</td><td>wrong</td><td>right</td></tr>
          <tr><td>q8</td><td>0.60</td><td>wrong</td><td>right</td></tr>
          <tr><td>q9</td><td>0.55</td><td>right</td><td>right</td></tr>
          <tr><td>q10</td><td>0.40</td><td>wrong</td><td>right</td></tr>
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
        Change one behavior. The worked example asks for a target accuracy and finds the cheapest threshold that
        reaches it. Finance asks the opposite question: the cost per request is capped, so how accurate can the
        cascade be? Write <code>choose_within_budget</code>: the most accurate threshold whose cost per request is
        at most the budget, and among equally accurate ones the cheapest. The file below is the worked solution
        with an empty version of that function and a check at the bottom; as shipped it prints <code>NOT OK</code>{' '}
        and stops.
      </p>
      <p>
        <strong>Hint.</strong> Walk <code>thresholds_to_try</code> in order, as <code>choose_threshold</code> does.
        Keep the best record so far in a variable that starts as <code>None</code>. Stop with <code>break</code> as
        soon as a cost is over the budget. Replace the best record only when the new accuracy is strictly higher,
        so a cheaper threshold with the same accuracy is kept.
      </p>
      <p>
        <strong>Expected result.</strong> With a budget of 6.00 the threshold is 0.70 (accuracy 0.90, cost 5.00).
        With 8.00 it is 0.80 (accuracy 1.00, cost 7.00). With 11.00 it is still 0.80, because spending more buys
        nothing. With 0.50, less than the student costs, the answer is <code>None</code>.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          This is the best-so-far pattern with two criteria. <code>best</code> starts as <code>None</code>, and{' '}
          <code>best is None or ...</code> lets the first affordable record in without comparing it to anything.
          The comparison is strictly greater, so when 0.75 arrives with the same accuracy as 0.70 and a higher cost,
          the cheaper record stays. <code>break</code> leaves the loop at the first cost over the budget; that is
          safe only because the cost never falls as the threshold rises. A wrong version that is easy to write
          keeps the last affordable threshold: with a budget of 6.00 it returns 0.75 at a cost of 6.00 for the
          accuracy that 0.70 gives for 5.00, and the practice file&apos;s check catches it. Everything outside the
          marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/teacher_cascade/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: ten audited requests, run_cascade, thresholds_to_try, choose_threshold, a printing helper, and a demonstration that prints the student and the teacher alone, one row per threshold, the cascade at the threshold that shipped, the thresholds chosen for two targets, a target nothing reaches, the rejected call, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/teacher_cascade/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution with an empty choose_within_budget and a check for it. Prints NOT OK until the function returns the most accurate threshold within a cost budget.' },
    { path: 'python/src/teacher_cascade/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every row of the sweep against a second implementation and the choices against a brute-force search, the boundary at the threshold, the default costs, the rejected input, and the practice variation, and pins the animation fixtures to the solution. The seeded property checks and the comparison with the threshold that shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/requests.json', role: 'fixture', language: 'json',
      description: 'The ten audited requests, the two costs, the threshold that shipped, and the targets and budgets the page uses; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further audits that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further audit; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: at the threshold that shipped the
        accuracy is 0.70; for a target of 0.90 the chosen threshold is 0.70 at a cost of 5.00; and for a target of
        0.99 the cascade reaches 1.00. Run your copy and compare its output with the expected output above; they
        must match line for line.
      </p>
      <p>
        <strong>The failure cases.</strong> An empty list of requests raises a <code>ValueError</code>, because an
        accuracy over no requests is a division by zero, and the demonstration prints the rejected call. A target
        that no threshold reaches is not an error: <code>choose_threshold</code> returns <code>None</code>, and the
        output shows it for a target of 1.01. The caller has to decide what to do then, and cannot mistake{' '}
        <code>None</code> for a threshold.
      </p>
      <p>
        <strong>What shipped, on the same requests.</strong> At 0.50 one request is escalated, q10, and the cascade
        is right on seven of ten for a cost of 2.00. The student&apos;s wrong answers at 0.60, 0.70, and 0.80 are
        confident enough to go out. At 0.70 four requests are escalated and nine answers are right, which is the
        teacher&apos;s own accuracy, for 5.00 against the teacher&apos;s 10.00. From 0.80 to 0.90 all ten are
        right: better than the teacher alone, because the student is right on q2 and the teacher is not. At 0.92
        that request is escalated and the accuracy falls back to 0.90. Escalating everything costs 11.00, more than
        using the teacher alone, for the same 0.90.
      </p>
      <p>
        <strong>How it was checked.</strong> Every row is compared with a second implementation that first decides
        who answers each request and then counts, and the choice with a brute-force search over every candidate, on
        these requests and on three hundred seeded random audits. On those, each candidate threshold escalates at
        least one more request than the one before, which is what makes the first qualifying threshold the cheapest.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the audited requests, a function that runs the cascade at one threshold, one
        that lists the thresholds worth trying, one that chooses, a printing helper, and a demonstration. Here is
        its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>Records with true and false.</strong> Each request is a dictionary, and two of its values are the
          booleans <code>True</code> and <code>False</code>. A boolean can stand directly after <code>if</code>:{' '}
          <code>if answer_right:</code> needs no comparison.
        </li>
        <li>
          <strong>Default arguments for the two costs.</strong> <code>student_cost=1.0, teacher_cost=10.0</code>{' '}
          let every call in the file leave the costs out, and a caller with other prices pass them by name.
        </li>
        <li>
          <strong>One if and else inside a loop.</strong> For each request, the condition{' '}
          <code>request[&quot;confidence&quot;] &lt;= threshold</code> decides who answers. One branch counts an
          escalation and takes the teacher&apos;s result; the other takes the student&apos;s. Either way{' '}
          <code>answer_right</code> holds the result of the answer that was returned.
        </li>
        <li>
          <strong>A record as the return value.</strong> <code>run_cascade</code> returns a dictionary with four
          named results. The caller reads <code>result[&quot;accuracy&quot;]</code> and cannot mix up the order, as
          it could with four bare numbers.
        </li>
        <li>
          <strong>A set to keep each value once.</strong> <code>seen = set()</code> starts empty, and{' '}
          <code>seen.add(...)</code> ignores a confidence that is already there. <code>[0.0] + sorted(seen)</code>{' '}
          puts 0.0 in front of the sorted values: one list, lowest first.
        </li>
        <li>
          <strong>An early return.</strong> In <code>choose_threshold</code>, <code>return result</code> inside the
          loop ends the function at the first threshold that qualifies. The <code>return None</code> after the loop
          runs only when none did.
        </li>
        <li>
          <strong>None as an answer.</strong> <code>None</code> is Python&apos;s value for nothing. The demonstration
          prints it for a target of 1.01. A caller tests for it with <code>is None</code>.
        </li>
        <li>
          <strong>The demonstration.</strong> <code>{'{...:>17.2f}'}</code> right aligns a number in seventeen
          columns with two decimals, and the header line uses matching widths. <code>for target in [0.90, 0.99]</code>{' '}
          runs the same lines for two targets.
        </li>
      </ol>
      <p><strong>Trace the sweep.</strong> One row per threshold; each escalates one more request than the row above:</p>
      <table>
        <thead><tr><th>escalate at or below</th><th>newly escalated</th><th>its effect</th><th>right of 10</th><th>cost</th></tr></thead>
        <tbody>
          <tr><td>0.00</td><td>none</td><td>the student alone</td><td>6</td><td>1.00</td></tr>
          <tr><td>0.40</td><td>q10</td><td>wrong becomes right</td><td>7</td><td>2.00</td></tr>
          <tr><td>0.55</td><td>q9</td><td>right stays right</td><td>7</td><td>3.00</td></tr>
          <tr><td>0.60</td><td>q8</td><td>wrong becomes right</td><td>8</td><td>4.00</td></tr>
          <tr><td>0.70</td><td>q7</td><td>wrong becomes right</td><td>9</td><td>5.00</td></tr>
          <tr><td>0.75</td><td>q6</td><td>right stays right</td><td>9</td><td>6.00</td></tr>
          <tr><td>0.80</td><td>q5</td><td>wrong becomes right</td><td>10</td><td>7.00</td></tr>
          <tr><td>0.92</td><td>q2</td><td>right becomes wrong</td><td>9</td><td>10.00</td></tr>
        </tbody>
      </table>
      <p>
        The rows for 0.85, 0.90, and 0.95 each move a request that both models get right, so only the cost changes.
        For a target of 0.90 the loop stops at 0.70, the first row with nine right.
      </p>
      <p>
        <strong>Why these decisions.</strong> The candidates are the confidences that occur, because any threshold
        between two of them escalates the same requests and gives the same numbers. The comparison is at or below,
        so that each candidate escalates the request it is named after. The choice takes the first qualifying
        threshold, not the most accurate one: the target is the requirement and the cost is what is being saved.
        The function returns the whole record, so the caller sees what the threshold costs and delivers, not only
        the number to configure.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Evaluate one setting, list the settings worth trying, take
        the first that passes: the same three functions choose a similarity cutoff for retrieval or a score cutoff
        for a filter. Its limits here: ten requests are far too few, and one request moves the accuracy by ten
        points, so a real audit needs hundreds; the threshold fits these requests and has to be confirmed on others
        that were not used to choose it; it trusts the student&apos;s confidence to mean something, which is worth
        checking first; and it counts cost per request only, where the teacher also adds latency.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <CascadeViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own ten audited requests at a reading pace: about half a minute
          in all. Each request is a pair of squares placed by the student&apos;s confidence: the student&apos;s
          result above and the teacher&apos;s below, green for right and red for wrong. The pairs drop into place,
          the least confident first. The amber line is the threshold, and everything at or below it, in the shaded
          band, is answered by the teacher; the outlined square in each pair is the answer returned, and the outline
          moves down to the teacher&apos;s square when the line reaches the request, and back up when the line
          leaves it. First the line glides in to 0.50, where it shipped. Then it goes back to the start and sweeps
          to the right, one request at a time, and under it the accuracy of the cascade is plotted: each new dot
          travels from the one before it, drawing the curve, with the cost written below. The dashed line is the
          target of 0.90. The curve reaches it at 0.70, rises to 1.00, and comes back down when the last requests
          are escalated. The line then returns to 0.70, the choice, and a ring closes in on its dot. Step
          through with the buttons. The figure rests for two minutes before it plays again, and the motion setting
          in the site header can slow or stop it. Every number comes from the same functions run in the browser and
          is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'A threshold picked by feel (what shipped)',
      preferWhen: 'There is no audited data yet and the cascade has to start somewhere. A low threshold keeps the cost near the student\'s while audits are collected.',
      cost: 'Nobody knows what it delivers. Here 0.50 escalated one request in ten and let three confident wrong answers through: 0.70 accuracy where 0.90 was available for 5.00.',
    },
    {
      name: 'Sweep the threshold on audited requests (this lesson)',
      preferWhen: 'A reviewed sample exists, the requirement can be stated as a target accuracy or a cost budget, and the student\'s confidence carries information.',
      cost: 'It needs the audit, and enough of it: the chosen threshold is only as good as the sample, drifts when the traffic changes, and has to be chosen again after every new student.',
    },
    {
      name: 'Send every request to the teacher',
      preferWhen: 'The student is not yet good enough to trust on anything, or a wrong answer costs far more than the teacher does.',
      cost: 'Ten times the cost per request and the teacher\'s latency on every one, and on these requests no better than the cascade at 0.70, and worse than it at 0.80.',
    },
  ],
};

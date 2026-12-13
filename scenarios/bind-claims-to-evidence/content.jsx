import CodeBlock from '../../src/components/CodeBlock.jsx';
import Walkthrough from './visuals/Walkthrough.jsx';
import solution from './python/src/fact_binding/solution.py?raw';
import starter from './python/src/fact_binding/starter.py?raw';
import answer from './python/src/fact_binding/practice_answer.py?raw';
import tests from './python/tests/test_lesson.py?raw';
import expected from './python/fixtures/expected-output.txt?raw';
import practice from './python/fixtures/expected-practice-output.txt?raw';

const snippet = answer.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trimEnd();

export const content = {
  brief: (
    <>
      <p>The assistant had three synthetic records from the same week. Each record gives the project, what was counted and the number of tickets.</p>
      <p><strong>r1</strong> &nbsp; Oak resolved 30<br/><strong>r2</strong> &nbsp; Elm resolved 90<br/><strong>r3</strong> &nbsp; Oak opened 90</p>
      <p>Check four claims in order. Oak resolved 30 according to r1. Oak resolved 90 according to r2. Oak resolved 90 according to r3. Elm resolved 90 according to r4.</p>
      <p>Use a tuple to keep the three fields together. A matching row supports the claim. A different row gives a mismatch. A missing record leaves the citation unknown.</p>
      <h3>Expected output</h3>
      <pre className="expected-output">{expected.trimEnd()}</pre>
    </>
  ),
  visual: <Walkthrough />,
  solution: (
    <>
      <p><code>records</code> is a dictionary. Looking up a key such as <code>"r2"</code> gives one tuple, an ordered group of values. We assume that names are standardized and counts are integers. The function takes claims that have already been broken into fields.</p>
      <p>The loop unpacks four values from each claim. It uses the first to look up the source and keeps the other three for comparison. With <code>get</code>, a missing key gives <code>None</code>. Test for that first.</p>
      <p><code>elif</code> runs another test only if the first one failed. Two tuples are equal when their lengths and corresponding values agree. The claim about Oak resolving 90 fails against r2 on the project. Against r3 it fails on the verb. Ninety is present in both rows.</p>
      <p><code>append</code> adds one verdict to the list. <code>return</code> sits outside the loop so the caller receives all four verdicts. The final block runs when you execute the file directly. Its assertion checks the order as well as the labels.</p>
    </>
  ),
  evidence: (
    <>
      <p>Change the last reference from r4 to r2. That statement now passes, even though you left every word and number of the claim alone.</p>
      <p>Keep related fields together when checking generated reports. If the period or unit can vary, include those too. This check measures agreement with one structured source. It cannot establish the accuracy of that source or whether a model extracted the right fields from prose.</p>
    </>
  ),
  starter: (
    <>
      <p>When an ID is missing, distinguish a statement supported elsewhere from one you cannot locate. Use <code>wrong citation</code> in the first case and <code>unknown</code> in the second. Keep the existing mismatch rule for IDs that do resolve.</p>
      <p>Replace the marked line that raises <code>NotImplementedError</code>. Finding a different source should never silently approve the original citation.</p>
      <pre className="expected-output">{practice.trimEnd()}</pre>
      <details><summary>Hint</summary><p>Use records.values() to look at the tuples without their IDs. The in operator checks membership of the entire tuple.</p></details>
      <details><summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={snippet} />
      </details>
    </>
  ),
  files: [
    { path: 'python/src/fact_binding/solution.py', role: 'reference', language: 'python', source: solution, primary: true, description: 'Run this file on its own.' },
    { path: 'python/src/fact_binding/starter.py', role: 'starter', language: 'python', source: starter, primary: true, description: 'Replace the marked lines to complete the variation.' },
    { path: 'python/src/fact_binding/practice_answer.py', role: 'reference', language: 'python', source: answer, description: 'Complete practice solution.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: tests, description: 'Regression and fixture checks.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expected, description: 'Worked output.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: practice, description: 'Practice output.' },
  ],
  tradeoffs: [
    {
      name: "Check field membership separately",
      preferWhen: "You want to flag an unfamiliar name or metric before a stricter review.",
      cost: "Oak, resolved and 90 all pass separately. No source contains that combination."
    },
    {
      name: "Index complete tuples by their source IDs",
      preferWhen: "Many missing citations need to be checked against the same collection.",
      cost: "You pay for another index and have to keep it current when records change."
    },
  ],
};

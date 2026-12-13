import CodeBlock from '../../src/components/CodeBlock.jsx';
import Walkthrough from './visuals/Walkthrough.jsx';
import solution from './python/src/attempts/solution.py?raw';
import starter from './python/src/attempts/starter.py?raw';
import answer from './python/src/attempts/practice_answer.py?raw';
import tests from './python/tests/test_lesson.py?raw';
import expected from './python/fixtures/expected-output.txt?raw';
import practice from './python/fixtures/expected-practice-output.txt?raw';

const snippet = answer.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trimEnd();

export const content = {
  brief: (
    <>
      <p>Two synthetic logs cover the same minute. Each row represents an attempt, including retries. The caller keeps its request ID when it tries again.</p>
      <p><strong>Gateway</strong> &nbsp; A, B, A, C<br/><strong>Model server</strong> &nbsp; C, B, A, B</p>
      <p>Read down one ID at a time. A appears twice at the gateway and once at the server. Which other ID conceals the discrepancy when you just count the rows?</p>
      <p>Use a Python dictionary to keep a running balance for each ID. A positive number means more attempts logged at the gateway. A negative number means more at the server.</p>
      <h3>Expected output</h3>
      <pre className="expected-output">{expected.trimEnd()}</pre>
    </>
  ),
  visual: <Walkthrough />,
  solution: (
    <>
      <p><code>def</code> names the function and its two inputs. Inside it, <code>balance = {'{}'}</code> starts an empty dictionary. Each ID will be a key and the number beside it will be its value.</p>
      <p>The first <code>for</code> loop visits the gateway entries in order. On the first A, <code>balance.get(key, 0)</code> supplies zero because A is absent. Adding one and assigning the result to <code>balance[key]</code> creates the entry. The second A finds the one already there and raises it to two.</p>
      <p>Now subtract one for every server entry. C reaches zero immediately. B reaches zero and then goes negative on the last row. A stays positive. Even a server ID the gateway has never seen gets counted, since <code>get</code> supplies the same starting zero.</p>
      <p><code>return</code> hands the dictionary back to the caller. The final block runs when you execute this file directly. <code>assert</code> checks the entire dictionary before the program prints OK. The order in which the keys appear has no bearing on the equality check.</p>
    </>
  ),
  evidence: (
    <>
      <p>Change the last B on the server to A. All three balances should now be zero. You still have four rows on each side and precisely the same three IDs as before. A set would have thrown away the one piece of information that changed.</p>
      <p>The reusable pattern is to add from one source and subtract from the other <em>before</em> aggregating. An unmatched attempt gives you a place to look. It could reflect a delayed log, a retry or two systems counting different events. Matching counts alone cannot establish that two records describe the very same attempt.</p>
    </>
  ),
  starter: (
    <>
      <p>Return a shorter dictionary showing only the IDs that need investigation. Keep negative balances. The starter stops at <code>NotImplementedError</code> until you replace the marked lines.</p>
      <pre className="expected-output">{practice.trimEnd()}</pre>
      <details><summary>Hint</summary><p>Create a second dictionary. Iterating over the first gives you its keys. Copy a key and its balance only when the balance differs from zero.</p></details>
      <details><summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={snippet} />
      </details>
    </>
  ),
  files: [
    { path: 'python/src/attempts/solution.py', role: 'reference', language: 'python', source: solution, primary: true, description: 'Run this file on its own.' },
    { path: 'python/src/attempts/starter.py', role: 'starter', language: 'python', source: starter, primary: true, description: 'Replace the marked lines to complete the variation.' },
    { path: 'python/src/attempts/practice_answer.py', role: 'reference', language: 'python', source: answer, description: 'Complete practice solution.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: tests, description: 'Regression and fixture checks.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expected, description: 'Worked output.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: practice, description: 'Practice output.' },
  ],
  tradeoffs: [
    {
      name: "Count all attempts",
      preferWhen: "A capacity chart needs the total traffic per minute.",
      cost: "An extra row can hide a missing one."
    },
    {
      name: "Join on a unique attempt ID",
      preferWhen: "Each retry carries a new identifier in both systems.",
      cost: "You need that identifier on both sides and must handle late records before declaring a mismatch."
    },
  ],
};

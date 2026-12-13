import CodeBlock from '../../src/components/CodeBlock.jsx';
import Walkthrough from './visuals/Walkthrough.jsx';
import solution from './python/src/usage_pages/solution.py?raw';
import starter from './python/src/usage_pages/starter.py?raw';
import answer from './python/src/usage_pages/practice_answer.py?raw';
import tests from './python/tests/test_lesson.py?raw';
import expected from './python/fixtures/expected-output.txt?raw';
import practice from './python/fixtures/expected-practice-output.txt?raw';

const snippet = answer.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trimEnd();

export const content = {
  brief: (
    <>
      <p>A synthetic usage service returns at most two rows per call. A separate receipt says 50 cents. The first call returns A for 12 cents and B for 8. Both amounts are correct.</p>
      <p>For this exercise, a Python list stands in for the service. Page two contains C for 22 cents and D for 8. The list stays in order while you read it. The service promises that every page before the last is full.</p>
      <p>Use a loop to fetch all the pages and reconcile the bill in integer cents. How many calls are required for four rows?</p>
      <h3>Expected output</h3>
      <pre className="expected-output">{expected.trimEnd()}</pre>
    </>
  ),
  visual: <Walkthrough />,
  solution: (
    <>
      <p><code>offset</code> counts how many rows you have passed. <code>rows[0:2]</code> gives you the first two entries. Python includes the left boundary and excludes the right. A slice starting just beyond the final entry gives you an empty list.</p>
      <p><code>while True</code> repeats until <code>break</code> or an error stops the loop. A page size of zero would never move the offset, so the first guard rejects it. Inside the loop, <code>for key, cents in page</code> unpacks each pair, and <code>total += cents</code> adds the charge to the running total. The key becomes important in the variation.</p>
      <p>At offset two the total reaches 50. Should the loop stop? A fifth row could still be waiting. Only the empty page at offset four satisfies <code>len(page) &lt; limit</code>. Now compare the final total with the separate receipt. A difference raises an error.</p>
      <p>The last block runs the example when you execute the file directly. The assertion checks the returned amount. The three printed offsets make an unnecessary or missing call visible.</p>
    </>
  ),
  evidence: (
    <>
      <p>Change the page size to three. You should see one page with three entries and one with a single entry. The amount is unchanged. Next set the receipt to 20. Even though that matches the first page, the complete read must fail reconciliation.</p>
      <p>Keep the end-of-data rule separate from the financial check. The provider’s paging contract tells you when to stop reading. The receipt tells you whether the amounts agree. Neither proves you read each row exactly once.</p>
    </>
  ),
  starter: (
    <>
      <p>Replace the final D with another copy of B. Both cost eight cents. The receipt still agrees. Reject the repeated ID before counting it. Assume IDs identify individual usage rows, so any repeat in this export is an error.</p>
      <p>The starter has the changed data and a check at the bottom. <code>try</code> runs the function and <code>except ValueError</code> examines its error. The <code>else</code> block runs if no error appeared, which would fail this exercise. Replace the marked unfinished line and initialize the set above the loop.</p>
      <pre className="expected-output">{practice.trimEnd()}</pre>
      <details><summary>Hint</summary><p>Use seen = set() once before the loop. Test membership with key in seen. Raise ValueError("Repeated row") on a repeat and use seen.add(key) on a new ID.</p></details>
      <details><summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={snippet} />
      </details>
    </>
  ),
  files: [
    { path: 'python/src/usage_pages/solution.py', role: 'reference', language: 'python', source: solution, primary: true, description: 'Run this file on its own.' },
    { path: 'python/src/usage_pages/starter.py', role: 'starter', language: 'python', source: starter, primary: true, description: 'Replace the marked lines to complete the variation.' },
    { path: 'python/src/usage_pages/practice_answer.py', role: 'reference', language: 'python', source: answer, description: 'Complete practice solution.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: tests, description: 'Regression and fixture checks.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expected, description: 'Worked output.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: practice, description: 'Practice output.' },
  ],
  tradeoffs: [
    {
      name: "Follow the next cursor",
      preferWhen: "The server supplies a continuation token, even for a short page.",
      cost: "You need to detect a repeated cursor and know when the provider considers a snapshot complete."
    },
    {
      name: "Compare individual receipts",
      preferWhen: "You have a stable row identifier in both exports.",
      cost: "You need a matching rule for retries, late charges and adjustments."
    },
  ],
};

import CodeBlock from '../../src/components/CodeBlock.jsx';
import HistoryViz from './visuals/HistoryViz.jsx';
import solutionSource from './python/src/chat_history/solution.py?raw';
import starterSource from './python/src/chat_history/starter.py?raw';
import answerSource from './python/src/chat_history/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every number on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s support assistant sends the whole conversation to the model on every turn. Conversations grow,
        the context window does not, and one long chat finally asked for more tokens than the model accepts. The code
        that shipped handled it by keeping the first messages that fit. That drops from the wrong end: the newest
        message is the first to go, so the model never saw the question being asked and answered the one before it
        a second time.
      </p>
      <p>
        <strong>The action to practice:</strong> trim a chat history to a token budget by walking from the newest
        turn backward. The rule fits in three sentences:
      </p>
      <ul>
        <li>Charge the system message first: it is always sent.</li>
        <li>Walk the turns from the newest to the oldest, keeping each one while the running total stays within the budget.</li>
        <li>Stop at the first turn that does not fit, then put what was kept back in its original order.</li>
      </ul>
      <p>
        <strong>Input.</strong> One system message and seven turns, inline as dictionaries with a role and the text,
        and a budget of 85 tokens. A token here is one word, a stand-in for a real tokenizer:
      </p>
      <table>
        <thead><tr><th>turn</th><th>role</th><th>tokens</th><th>content</th></tr></thead>
        <tbody>
          <tr><td></td><td>system</td><td>13</td><td>You are Orbit&apos;s support assistant. Answer from the runbooks and name the runbook.</td></tr>
          <tr><td>1</td><td>user</td><td>7</td><td>My API key stopped working this morning.</td></tr>
          <tr><td>2</td><td>assistant</td><td>20</td><td>Keys expire after ninety days. Open Settings, choose API keys, and rotate the key. The new key works at once.</td></tr>
          <tr><td>3</td><td>user</td><td>12</td><td>I rotated it, but the old key still works. Is that expected?</td></tr>
          <tr><td>4</td><td>assistant</td><td>15</td><td>Yes. The old key stays valid for one hour so that running jobs can finish.</td></tr>
          <tr><td>5</td><td>user</td><td>10</td><td>Can I revoke the old key now instead of waiting?</td></tr>
          <tr><td>6</td><td>assistant</td><td>17</td><td>Yes. Press Revoke now on the old key&apos;s row. Any job still using it fails at once.</td></tr>
          <tr><td>7</td><td>user</td><td>9</td><td>Which of my jobs still use the old key?</td></tr>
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
        Change one behavior. Tighten the budget to 70 tokens and the worked solution keeps four turns, of which the
        oldest is turn 4, an assistant reply: &quot;Yes. The old key stays valid for one hour...&quot;. Its question
        was cut, so the model is shown an answer with nothing to tie it to, and some chat formats refuse a history
        that does not begin with a user turn. Make <code>trim_history</code> drop assistant replies from the front of
        what it kept. The file below is the worked solution at a budget of 70 with a check for the new behavior at the
        bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> After <code>kept.reverse()</code>, look at <code>kept[0]</code>. While more than one
        turn is kept and <code>kept[0][&quot;role&quot;]</code> is <code>&quot;assistant&quot;</code>, subtract its
        tokens from <code>used</code> and remove it with <code>kept.pop(0)</code>.
      </p>
      <p>
        <strong>Expected result.</strong> Four messages and 49 tokens: the system message, then turns 5, 6, and 7
        (user, assistant, user). Turn 4 is removed and its 15 tokens are given back. The file also prints that a
        budget of 85 still sends six messages and 76 tokens, the two rejected calls, and <code>OK</code>.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          A <code>while</code> loop repeats as long as its condition holds, so it handles a history where several
          assistant messages stand at the front, not only one. <code>kept.pop(0)</code> removes the first item of a
          list and shifts the rest down; <code>pop()</code> with no argument would remove the last. The condition{' '}
          <code>len(kept) &gt; 1</code> comes first on purpose: it protects the newest turn, which is never removed
          even if it is an assistant message. Giving the tokens back keeps <code>used</code> honest, since the
          function returns it. The price is a little more history lost, 49 tokens sent where 64 would have fit.
          Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/chat_history/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: the conversation, count_tokens, trim_history, and a demonstration that prints what is sent, what shipped, the two rejected calls, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/chat_history/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution at a budget of 70 with a check for a history that begins with a user turn. Prints NOT OK until trim_history drops a leading assistant reply.' },
    { path: 'python/src/chat_history/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone, checks the result against a brute-force search over every suffix of the history for every budget and on seeded random conversations, the boundaries and rejected inputs, the practice variation, and what the shipped rule and a skipping variant send on the same conversation; pins the animation fixtures to the solution.' },
    { path: 'python/fixtures/conversation.json', role: 'fixture', language: 'json',
      description: 'The system message, the seven turns, and the two budgets exactly as the lesson files define them; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further conversations, each with its own budget, that the animation trims after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further conversation; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the system message leads and the
        newest turn is last, the turns sent are exactly turns 3 to 7 in their original order, 76 tokens are used, and
        the shipped rule did not send the newest question. Run your copy and compare its output with the expected
        output above; they must match line for line.
      </p>
      <p>
        <strong>The failure cases.</strong> A budget of 20 raises a <code>ValueError</code>, because the system
        message and the newest turn alone need 22 tokens and a request without the question being asked is not worth
        sending. An empty history raises one too, since there is no newest turn. The demonstration prints both as
        rejected lines. The tests in the project download also confirm that a budget of exactly 22 sends only the
        system message and the newest turn, that 103 or more sends everything, and that the caller&apos;s list is never reordered:{' '}
        <code>reversed</code> walks it without changing it.
      </p>
      <p>
        <strong>What shipped, on the same conversation.</strong> Walking from the oldest turn keeps turns 1 to 5, 77
        tokens: nearly the same spend as the 76 the repair uses, and the last thing the model sees is &quot;Can I
        revoke the old key now instead of waiting?&quot;, the previous question. For every budget from 22 tokens up
        to but short of 103 the shipped rule never sends the newest turn, and the repair always does. The tests check the repair
        against an independent definition, the longest run of newest turns that fits, for every budget from 22 to 120
        and on four hundred seeded random conversations.
      </p>
      <p>
        <strong>Why stop instead of skipping.</strong> When the walk stops at turn 2 there are 9 tokens left, and
        turn 1 costs only 7. A version that skips what does not fit and keeps looking would take it, sending turn 1
        followed directly by turn 3: a question about a key that stopped working, then a remark about having rotated
        it, with the advice to rotate missing in between. The tests measure exactly that: 83 tokens sent and a hole
        where turn 2 was.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the conversation, a small function that counts tokens, the function that does
        the work, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>Messages as dictionaries.</strong> Each message is a dictionary with two keys,{' '}
          <code>&quot;role&quot;</code> and <code>&quot;content&quot;</code>, and the history is a list of them in the
          order they were said. <code>message[&quot;content&quot;]</code> reads the text of one message.
        </li>
        <li>
          <strong>A token counter.</strong> <code>text.split()</code> with no argument cuts a string at every run of
          spaces, tabs, or line breaks and returns the pieces as a list; <code>len</code> of that list is the number
          of words. One token per word is a stand-in: a real tokenizer returns other numbers, and nothing else in the
          file would change.
        </li>
        <li>
          <strong>The last item of a list.</strong> <code>history[-1]</code> is the newest turn. A negative index
          counts from the end, so <code>-1</code> is the last item and <code>-2</code> the one before it. An empty list
          has no last item, which is why the guard for an empty history comes first.
        </li>
        <li>
          <strong>Two guards.</strong> <code>raise ValueError(...)</code> stops the function at once with a message.
          The second guard adds the system message and the newest turn and compares the sum with the budget: if even
          those two do not fit, no trimming can help, and it is better to say so than to send a request with no
          question in it.
        </li>
        <li>
          <strong>Walking backward.</strong> <code>for message in reversed(history):</code> visits the turns from the
          newest to the oldest. <code>reversed</code> does not build a new list and does not touch the old one; it
          only hands out the items in the other order. <code>history.reverse()</code> would instead turn the
          caller&apos;s list around in place.
        </li>
        <li>
          <strong>A running total and break.</strong> <code>used</code> starts at the system message&apos;s tokens.
          For each turn the loop computes its <code>cost</code> and asks whether <code>used + cost</code> is over the
          budget. If it is, <code>break</code> leaves the loop entirely: no older turn is looked at. Otherwise the turn
          is appended to <code>kept</code> and <code>used += cost</code> adds its cost to the total.{' '}
          <code>continue</code> would skip this one turn and go on to older ones, which is the hole described above.
        </li>
        <li>
          <strong>Back in order.</strong> The loop appended the newest turn first, so <code>kept</code> is newest
          first. <code>kept.reverse()</code> turns that list around in place. This list belongs to the function, so
          changing it harms no one.
        </li>
        <li>
          <strong>Two results.</strong> <code>return [system] + kept, used</code> returns two values separated by a
          comma. <code>[system] + kept</code> joins a one-item list and the kept turns into a new list. The caller
          receives both with <code>messages, used = trim_history(...)</code>.
        </li>
        <li>
          <strong>The demonstration.</strong> <code>message[&apos;content&apos;][:41]</code> is a slice: the first 41
          characters of the text, enough to recognize each line. <code>{'{message[\'role\']:<9}'}</code> left aligns
          the role in nine columns and <code>{'{tokens:>2}'}</code> right aligns the count. The comparison block
          runs the same loop without <code>reversed</code>, which is all the shipped code was, and{' '}
          <code>HISTORY[-1] in shipped</code> asks whether the newest turn is among what it kept.
        </li>
      </ol>
      <p><strong>Trace the walk.</strong> Follow <code>used</code> from the newest turn back. The budget is 85:</p>
      <table>
        <thead><tr><th>turn</th><th>role</th><th>cost</th><th>used + cost</th><th>decision</th><th>used after</th></tr></thead>
        <tbody>
          <tr><td></td><td>system</td><td>13</td><td></td><td>always sent</td><td>13</td></tr>
          <tr><td>7</td><td>user</td><td>9</td><td>22</td><td>keep</td><td>22</td></tr>
          <tr><td>6</td><td>assistant</td><td>17</td><td>39</td><td>keep</td><td>39</td></tr>
          <tr><td>5</td><td>user</td><td>10</td><td>49</td><td>keep</td><td>49</td></tr>
          <tr><td>4</td><td>assistant</td><td>15</td><td>64</td><td>keep</td><td>64</td></tr>
          <tr><td>3</td><td>user</td><td>12</td><td>76</td><td>keep</td><td>76</td></tr>
          <tr><td>2</td><td>assistant</td><td>20</td><td>96</td><td>over 85: break</td><td>76</td></tr>
          <tr><td>1</td><td>user</td><td>7</td><td></td><td>never looked at</td><td>76</td></tr>
        </tbody>
      </table>
      <p>
        After the loop <code>kept</code> holds turns 7, 6, 5, 4, 3 in that order, and <code>kept.reverse()</code>{' '}
        makes it 3, 4, 5, 6, 7. Six messages go to the model, 76 tokens, with 9 to spare.
      </p>
      <p>
        <strong>Why these decisions.</strong> The newest turn is the question, so it is the one message besides the
        system prompt that must survive; walking from the newest end guarantees it. Stopping at the first turn that
        does not fit keeps the history an unbroken run, which is what a reader, human or model, can follow. The system
        message is charged before anything else because it carries the instructions for every answer. The guard
        rejects a budget too small for the question instead of quietly sending nothing useful.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Walk a list from one end with a running total and stop at the
        first item that breaks the limit: the same shape packs log lines into a report, files into an upload, and
        retrieved chunks into a prompt. Its limits here: one token per word undercounts, and a real request also
        pays a few tokens of framing per message and needs room reserved for the answer, so the budget passed in must
        already be the window minus those. Old turns are forgotten entirely; a long-running assistant summarizes them
        instead. And a single enormous newest message still fails, loudly, because nothing can be trimmed to make room
        for it.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <HistoryViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The function from the file, run on its own conversation at a reading pace: about half a minute in all. The
          eight messages are listed oldest first with their token counts, and the meter on the right fills against a
          dashed budget line. The system message is charged, then an amber cursor walks up from the newest turn: each
          turn that fits turns green and joins the meter, the first that does not turns red and ends the walk, and the
          turn above it is marked as one that would have fit and is left out. The kept blocks then re-stack oldest
          first, the shipped rule&apos;s choice is outlined, and the practice variation lowers the budget to 70 and
          drops the reply left without its question. Step through with the buttons. The figure rests for two minutes
          before it plays again, and the motion setting in the site header can slow or stop it. Every sum comes from
          the same function run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Keep the first messages that fit (what shipped)',
      preferWhen: 'The opening of the conversation is what matters and the rest is disposable: a long document pasted first, followed by small talk.',
      cost: 'In a chat the newest turn is the question. On this conversation it sent turns 1 to 5 for 77 tokens and left out turn 7, so the model answered the previous question again.',
    },
    {
      name: 'Keep the newest turns that fit (this lesson)',
      preferWhen: 'An ordinary assistant, where each request must contain the question being asked and as much recent context as the window allows.',
      cost: 'Everything older than the cut is forgotten completely, including the customer\'s original problem. Here turns 1 and 2 are gone, and a tighter budget can leave a reply without its question, which the practice variation repairs.',
    },
    {
      name: 'Summarize the old turns and keep the recent ones',
      preferWhen: 'Long sessions where early facts still matter: an account number given in the first minute, a decision made an hour ago.',
      cost: 'A second model call to write the summary, a delay while it runs, and a summary that can drop or distort a detail with no record of what was lost. It also needs the same trimming for the recent turns it keeps.',
    },
  ],
};

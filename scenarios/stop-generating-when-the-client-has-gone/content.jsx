import CodeBlock from '../../src/components/CodeBlock.jsx';
import GoneClientViz from './visuals/GoneClientViz.jsx';
import solutionSource from './python/src/gone_client/solution.py?raw';
import starterSource from './python/src/gone_client/starter.py?raw';
import answerSource from './python/src/gone_client/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import requestsFixture from './python/fixtures/requests.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit's assistant streams an answer token by token. A user who has seen enough
        closes the tab, and the connection is gone. The server that shipped went on to
        the end of the answer all the same. For the eight requests here, 605 of 1,140
        tokens were made after the client had left, on a model slot that the next request
        was waiting for.
      </p>
      <p>
        <strong>The action to practice:</strong> stop generating when the client has
        gone. The rule fits in three sentences:
      </p>
      <ul>
        <li>Every few tokens, look whether the client is still there.</li>
        <li>When it is not, stop, and the slot is free for the next request.</li>
        <li>The first look comes before the first token, so that an answer nobody waits for is never started.</li>
      </ul>
      <p>
        <strong>Input.</strong> Eight requests in the order in which one model slot takes
        them: for each the length of the full answer in tokens, and after how many tokens
        its client leaves. The connection is a stand-in inside the file. All of it is
        inline.
      </p>
      <table>
        <thead><tr><th>request r2: an answer of 200 tokens, the client leaves after 30</th><th>tokens made</th><th>unread</th></tr></thead>
        <tbody>
          <tr><td>as shipped: to the end of the answer</td><td>200</td><td>170</td></tr>
          <tr><td>with the rule: looks at 0, 8, 16, and 24 find the client, the look at 32 does not</td><td>32</td><td>2</td></tr>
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
        Change one behavior. Orbit starts one model call for requests that ask the same
        thing at the same moment, and every caller reads from that one stream. So a call
        can have several clients. As the practice file is written,{' '}
        <code>by_the_rule</code> looks at the first caller only, and stops the call when
        that one has left: the others lose an answer that they were still waiting for.
        Change it so that the call stops only when no caller is left. The file below has{' '}
        <code>connected</code>, <code>by_the_rule</code> as shipped, and four checks at
        the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> two callers, one leaves after 30 tokens and one stays: 200 tokens
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          At every look the loop asks each caller, and one that is still there is
          enough to go on. There are three mistakes to look for. One is to stop as soon
          as any caller has left, which is what shipped with another name. Another is to
          ask the last caller in place of the first. The third is an empty list: a call
          that nobody waits for must not start, and a loop that needs to find someone
          gone never stops it. Everything outside the marked region is the practice file
          unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/gone_client/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own eight requests and a stand-in for the connection. Runs alone.' },
    { path: 'python/src/gone_client/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until a call with several callers stops only when the last of them has left.' },
    { path: 'python/src/gone_client/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the requests of the lesson and on a grid of small cases, and checks the practice variation with four wrong versions of it. A seeded queue of 3,000 requests is measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/requests.json', role: 'fixture', language: 'json', source: requestsFixture,
      description: 'The eight requests as the files define them, with the callers of the practice variation; the animation counts this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the
        tokens that each way makes, and the tokens that nobody read; that nothing is
        started for a client that has left; that a client that stays gets the whole
        answer; that with the rule fewer tokens go unread than lie between two looks; and
        that the next request waits less. Run your copy and compare its output with the
        expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> has no error in it. Every answer is complete
        and correct, and the log shows a request that finished. The cost is somewhere
        else: in a bill for tokens that nobody read, and in the wait of the requests
        behind, which no one connects with a tab that was closed.
      </p>
      <p>
        <strong>What shipped, on the same requests.</strong> As shipped: 1,140 tokens
        made, 605 of them unread, and the last request starts after 1,040 tokens of
        work. With the rule: 544 made, 9 unread, and the last request starts after 444.
        Half of the clients here leave, which is more than in the measurement below.
      </p>
      <p>
        <strong>How it was checked.</strong> The rule is compared with a version made
        without a loop. The measurement uses a seeded queue of 3,000 requests in front of
        four model slots, in which three clients in ten leave at a moment of chance. All
        of it is made up. As shipped, 119,144 of 477,469 tokens, a quarter, were made
        after the client had left, and a request waited 651 units of time for a slot in
        the mean. With a look every 8 tokens, 1,180 tokens went unread and the mean wait
        was 80 units. Shorter waits kept clients: 458 fewer gave up before their first
        token, and 263 more got their whole answer. A look at every token left nothing
        unread, and a look every 64 tokens left 10,444. Without the look before the first
        token, 2,692 went unread. The gain depends on how full the slots are: with slots
        that were 60 percent busy the wait fell from 24 to 14 units, and with more
        requests than the slots could take, from 3,946 to 125. When no client left, the
        rule changed nothing. A cap of 150 tokens on every answer freed the slots even
        more, and it cut 1,337 of the 3,000 answers short, whoever was still reading.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the stretch between two looks, the requests,{' '}
        <code>connected</code>, <code>as_shipped</code>, <code>by_the_rule</code>,{' '}
        <code>unread</code>, and a demonstration. Here is its Python, construct by
        construct.
      </p>
      <ol>
        <li>
          <strong>A while loop that counts.</strong> <code>while sent &lt; length</code>{' '}
          goes on for as long as tokens are left, and <code>sent += 1</code> is one
          token.
        </li>
        <li>
          <strong>The rest of a division, for every so many rounds.</strong>{' '}
          <code>sent % every == 0</code> is true at 0, 8, 16, and so on.
        </li>
        <li>
          <strong>break.</strong> It leaves the loop at once, and the count stays where
          it was.
        </li>
        <li>
          <strong>and with not.</strong> The connection is asked only when it is time for
          a look: what stands after <code>and</code> is not run when what stands before
          it is false.
        </li>
        <li>
          <strong>None for never.</strong> <code>leaves_after is None</code> is a client
          that stays, which is not the same as one that leaves after 0 tokens.
        </li>
        <li>
          <strong>or in a return.</strong> <code>connected</code> answers with one
          line: the client stays, or it has not left yet.
        </li>
        <li>
          <strong>max with zero.</strong> <code>max(0, made - leaves_after)</code>, so
          that a client who leaves after the answer is done counts as nothing unread.
        </li>
        <li>
          <strong>A running total read before it is added to.</strong> The start of a
          request is the total of the ones before it.
        </li>
        <li>
          <strong>Two lines of column heads.</strong> Widths in a format line the
          numbers up under them.
        </li>
        <li>
          <strong>assert with a message.</strong> Six facts about the result are checked
          before <code>OK</code> is printed, one of them for every request.
        </li>
      </ol>
      <p><strong>Trace request r2</strong>: an answer of 200 tokens for a client that leaves after 30.</p>
      <table>
        <thead><tr><th>tokens out</th><th>time for a look?</th><th>client there?</th><th>what happens</th></tr></thead>
        <tbody>
          <tr><td>0, 8, 16, 24</td><td>yes</td><td>yes</td><td>one more token</td></tr>
          <tr><td>every other count up to 31</td><td>no</td><td>not asked</td><td>one more token</td></tr>
          <tr><td>32</td><td>yes</td><td>no, it left after 30</td><td>break: 32 made, 2 unread</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> A look every few tokens and not at every
        token, because a look is a question to the connection, and the tokens between
        two looks are the most that can be lost. The first look before the first token,
        because a client that left while it waited is the cheapest one to stop for. The
        function returns the tokens that were made, because that is what is paid for and
        what the next request waits for. And what shipped stays in the file, because it
        is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> In a long loop of work for someone,
        ask every so often whether they still want it. The limits: the server must be
        able to tell. In Starlette a handler can ask with{' '}
        <code>await request.is_disconnected()</code>; behind a proxy that keeps the
        connection open, the server may not learn of it at all. An answer that is cut
        cannot be kept for the next client who asks the same, so a server that caches
        whole answers may want to finish some of them. A call that several callers share
        must go on while one of them is there, which is the practice variation. And when
        the slots are not busy, the rule saves tokens and little else.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <GoneClientViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. Each row is an answer, with a mark where its client
          leaves. As shipped every bar grows to the end of its answer, and what lies
          after the mark is red: tokens made for nobody. Then the rule looks every 8
          tokens, shown on one answer look by look, and a second bar under the first
          stops where the client is found gone. One answer is never started. Two long
          bars then show the one slot with all answers end to end, both ways, and a last
          row shows one call with two callers. Step through with the buttons. The figure
          rests for two minutes before it plays again, and the motion setting in the
          site header can slow or stop it. Every result comes from the same functions in
          the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Every token of every answer, whoever is there (what shipped)',
      preferWhen: 'The whole answer is kept and used again, or no client ever leaves: then stopping saves nothing.',
      cost: 'In the measurement a quarter of all tokens were made for nobody, and a request waited eight times as long for a slot.',
    },
    {
      name: 'A look every few tokens, and one before the first (this lesson)',
      preferWhen: 'Answers are streamed to clients who can leave, and slots or tokens are paid for.',
      cost: 'Up to one stretch of tokens goes unread for each client that leaves, 1,180 in all in the measurement, and the cut answer cannot be used again.',
    },
    {
      name: 'A cap on the length of every answer',
      preferWhen: 'The server cannot tell whether a client is there: a cap needs no sign from the client and bounds the worst answer.',
      cost: 'It cuts an answer whoever is still reading: 1,337 of 3,000 answers with a cap of 150 tokens, and with a cap of 250 it still left 67,678 tokens unread.',
    },
  ],
};

import CodeBlock from '../../src/components/CodeBlock.jsx';
import IdempotentCallViz from './visuals/IdempotentCallViz.jsx';
import solutionSource from './python/src/idempotent_calls/solution.py?raw';
import starterSource from './python/src/idempotent_calls/starter.py?raw';
import answerSource from './python/src/idempotent_calls/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s assistant issues refunds through a tool, over a network. When the reply to a call was lost,
        the client sent the call again. But the server had already paid, and it paid again: of 8 refunds worth
        277.50, three went out more than once, 12 payments in all and 181.75 too much. A lost reply does not mean
        that nothing happened.
      </p>
      <p>
        <strong>The action to practice:</strong> give a retried tool call an idempotency key. The rule fits in
        three sentences:
      </p>
      <ul>
        <li>The client makes one key for each thing it wants done, and sends the same key on every attempt.</li>
        <li>The server acts the first time it sees a key, and keeps its reply under that key.</li>
        <li>A repeat of a key gets the kept reply back and nothing is done again; a key that returns with a different request is refused.</li>
      </ul>
      <p>
        <strong>Input.</strong> Eight refunds, inline, with their amounts in whole cents and, for each, the
        number of replies the network lost before one got through.
      </p>
      <table>
        <thead><tr><th>ticket</th><th>amount</th><th>replies lost</th><th>requests sent</th></tr></thead>
        <tbody>
          <tr><td>T-101</td><td>20.00</td><td>0</td><td>1</td></tr>
          <tr><td>T-102</td><td>49.50</td><td>1</td><td>2</td></tr>
          <tr><td>T-103</td><td>15.00</td><td>0</td><td>1</td></tr>
          <tr><td>T-104</td><td>80.00</td><td>0</td><td>1</td></tr>
          <tr><td>T-105</td><td>12.25</td><td>1</td><td>2</td></tr>
          <tr><td>T-106</td><td>35.00</td><td>0</td><td>1</td></tr>
          <tr><td>T-107</td><td>60.00</td><td>2</td><td>3</td></tr>
          <tr><td>T-108</td><td>5.75</td><td>0</td><td>1</td></tr>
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
        Change one behavior. The worked example leans on the client to make up a key and to send the same one
        again. A client that restarts between two attempts has forgotten its key. Make the key from the request
        itself instead. Write <code>key_of</code>: the same content gives the same key, whatever the order of its
        fields, and any other content gives another key. The file below is the worked solution&apos;s server with
        a version of that function that turns the dictionary into text as it is, and a check at the bottom; as
        shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>json.dumps(body, sort_keys=True)</code> writes a dictionary as text with its
        fields in alphabetical order, so two dictionaries with the same content give the same text.{' '}
        <code>hashlib.sha256(text.encode(&quot;utf-8&quot;)).hexdigest()</code> turns that text into 64
        hexadecimal characters, and <code>[:16]</code> keeps the first sixteen.
      </p>
      <p>
        <strong>Expected result.</strong> The refund of 49.50 on T-102 gets the key{' '}
        <code>d40ee9aa0bd47b48</code>, with its fields in either order, and the eight refunds are paid once each.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          <code>sort_keys=True</code> is what makes the text the same for the same content: without it, the text
          follows the order in which the fields were written. The hash turns a text of any length into a short
          one that is the same on every machine and in every run. Python&apos;s own <code>hash</code> would not
          do, because for text it changes from one run to the next, and a server that restarts would know none
          of its keys. The price shows in the last lines of the output: a second refund of 5.75 on T-108, meant
          as a new one, has the same content and so the same key, and it is not paid. A key made from the
          content cannot tell a new request from a retry, so use it only where two identical requests can never
          both be meant. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/idempotent_calls/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: eight refunds with their lost replies, pay (the action, recorded in a ledger), handle (what shipped: pay on every request), handle_once (pay once for each key, repeat the kept reply, refuse a key with another request), run (every request the client sent), and a demonstration that prints what each server paid, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/idempotent_calls/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s refunds, pay, and handle_once with a key_of that turns the request into text as it is, and a check for it. Prints NOT OK until the key is made from the content, whatever the order of the fields.' },
    { path: 'python/src/idempotent_calls/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks both servers against plain arithmetic on the refunds, the kept reply, the refusal of a key that comes back with another request, the copy in the record, and the practice variation, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/refunds.json', role: 'fixture', language: 'json',
      description: 'The eight refunds exactly as the lesson files define them, and the key the practice file expects for one of them; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of refunds that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of refunds; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: as shipped, 459.25 was paid where
        277.50 was owed; with keys, exactly 277.50; and with keys there is one payment for each refund, however
        often it was sent. Run your copy and compare its output with the expected output above; they must match
        line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a key that comes back with a different request: the same key, and
        another amount or another ticket. That is a bug in the client, and answering it with the kept reply
        would hide it. <code>handle_once</code> raises a <code>ValueError</code> that names the key, and pays
        nothing.
      </p>
      <p>
        <strong>What shipped, on the same refunds.</strong> Twelve payments for eight refunds: T-102 and T-105
        were paid twice and T-107 three times. Multiply each refund by the number of replies it lost and add those
        amounts. The excess comes to 181.75.
      </p>
      <p>
        <strong>How it was checked.</strong> On three hundred seeded random lists of refunds, both servers pay
        what plain arithmetic says: a server that pays on every request pays a refund once for each attempt, and
        a server with keys pays it once, whatever was lost. When no reply is lost the two pay the same. Over a
        thousand refunds on a network that loses one reply in twenty, what shipped paid 52 refunds more than
        once, 5.1% too much money; at one reply in five it was 205 refunds and 26.3%.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: eight refunds, the action that pays, the server that shipped, the server
        that remembers, a client that sends every request, and a demonstration. Here is its Python, construct by
        construct.
      </p>
      <ol>
        <li>
          <strong>Money in whole cents.</strong> The amounts are integers, so sums are exact.{' '}
          <code>cents / 100</code> with the format <code>:.2f</code> turns 4950 into 49.50 only for printing.
        </li>
        <li>
          <strong>A side effect on a list that is passed in.</strong> <code>ledger.append(...)</code> changes the
          caller&apos;s list. That is how <code>pay</code> leaves a trace that outlives the call.
        </li>
        <li>
          <strong>A dictionary as a record of work done.</strong> <code>key in done</code> asks whether this key
          was seen before, and <code>done[key] = ...</code> stores what was done for it.
        </li>
        <li>
          <strong>A tuple as a value.</strong> The record keeps two things under one key, the request and the
          reply, as a tuple. <code>first, reply = done[key]</code> takes them apart again.
        </li>
        <li>
          <strong>Comparing dictionaries.</strong> <code>first != request</code> is true when any key or any
          value differs. Two dictionaries are equal when they hold the same content, in any order.
        </li>
        <li>
          <strong>A copy with dict.</strong> <code>dict(request)</code> is a new dictionary with the same
          content. Without it, the record would be the caller&apos;s own dictionary, and would change when the
          caller changes it.
        </li>
        <li>
          <strong>A loop that only counts.</strong> <code>for _ in range(refund[&quot;lost&quot;] + 1)</code> runs
          once for each attempt. The underscore says that the number itself is not used.
        </li>
        <li>
          <strong>A flag that picks the path.</strong> <code>with_keys</code> is True or False, and the{' '}
          <code>if</code> sends each request to one server or the other, so that both are fed the same requests.
        </li>
        <li>
          <strong>A Counter over the ledger.</strong> <code>times[ticket] += 1</code> counts the payments of each
          ticket, and <code>sorted(times.items())</code> lists them in order.
        </li>
      </ol>
      <p><strong>Trace the three requests for T-107,</strong> the refund of 60.00 that lost two replies.</p>
      <table>
        <thead><tr><th>request</th><th>what shipped</th><th>with a key: is the key in the record?</th><th>with a key</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>pays 60.00</td><td>no</td><td>pays 60.00, keeps the reply</td></tr>
          <tr><td>2</td><td>pays 60.00 again</td><td>yes, with the same request</td><td>returns the kept reply</td></tr>
          <tr><td>3</td><td>pays 60.00 again</td><td>yes, with the same request</td><td>returns the kept reply</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The key comes from the client, because only the client knows
        whether two requests are one wish sent twice or two wishes. The server keeps the reply and not just the
        key, so that a retry gets the same answer as the first attempt would have given. It keeps the request
        too, so that a key used for something else is caught and not answered. And the money is in whole cents,
        because a ledger that is off by a fraction of a cent is still wrong.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Before you retry anything that has an effect, make the
        effect safe to repeat. The same pattern guards sending an email, creating a ticket, or charging a card.
        Its limits here: the record lives in memory, and a real one has to be stored where a restart does not
        lose it, and has to expire. The check and the payment are two steps, so two copies of one request that
        arrive at the same moment can both find the record empty, and a real server needs a lock or a unique
        constraint there. And if the server fails after paying and before it stores the reply, the next attempt
        pays again, so the payment and the record have to be written together.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <IdempotentCallViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own eight refunds at a reading pace: a little under half a
          minute in all. Each refund is a row with its ticket and its amount. Beside it are the requests the
          client sent: a box marked reply for the one whose reply came back, and before it a dashed red box
          marked lost for every reply the network dropped, each sliding in as the client sends it. In the
          next column what shipped pays for every one of those requests: each travels on along its row and
          becomes a box marked paid, or a filled red box marked again for each repeat. In the last column the
          server has a key for each refund: the first request travels on and becomes one green box marked
          paid, and each repeat a dashed box marked kept reply. The totals stand under the two columns, with
          the payments as bars that grow: 12 payments and 181.75 too much on one side, 8 payments and 4
          requests answered from the record on the other. The last step states the practice variation. Step
          through with the buttons. The figure rests for two minutes before it plays
          again, and the motion setting in the site header can slow or stop it. Every result comes from the same
          functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Retry the call as it is (what shipped)',
      preferWhen: 'The call only reads: a search, a lookup, a model reply. Doing it twice costs time and changes nothing.',
      cost: 'A call that acts is done again whenever a reply is lost. Here 3 of 8 refunds were paid more than once, 181.75 too much.',
    },
    {
      name: 'A key from the client, kept by the server (this lesson)',
      preferWhen: 'The call has an effect, and the client can hold on to a key between attempts.',
      cost: 'The server has to store every key with its reply, for as long as a retry may still come, and to write the record together with the effect.',
    },
    {
      name: 'Never retry a call that acts',
      preferWhen: 'The effect cannot be made safe to repeat, and a person can look into every call that timed out.',
      cost: 'A lost request is as silent as a lost reply, so some refunds are never paid, and someone has to find out which.',
    },
  ],
};

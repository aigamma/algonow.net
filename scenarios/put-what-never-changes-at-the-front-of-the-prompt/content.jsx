import CodeBlock from '../../src/components/CodeBlock.jsx';
import StableFrontViz from './visuals/StableFrontViz.jsx';
import solutionSource from './python/src/stable_front/solution.py?raw';
import starterSource from './python/src/stable_front/starter.py?raw';
import answerSource from './python/src/stable_front/practice_answer.py?raw';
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
        Orbit's support assistant sends the same rules, tools, and examples with every
        question: three thousand tokens. Its provider can keep the front of a prompt in a
        cache, and bills that front at a tenth when the same one comes again within five
        minutes. Orbit marked the end of the examples as the end of the front. But every
        prompt began with the time of day, so no two fronts were the same. Every request
        wrote the cache again, at a quarter more than the plain price, and not one read it.
      </p>
      <p>
        <strong>The action to practice:</strong> put what never changes at the front of the
        prompt. The rule fits in three sentences:
      </p>
      <ul>
        <li>The parts of a prompt that never change come first, in one fixed order, and the mark stands after the last of them.</li>
        <li>Everything that changes comes after the mark: the time, the customer, the question.</li>
        <li>The hits are counted, because a cache that is never read costs more than no cache.</li>
      </ul>
      <p>
        <strong>Input.</strong> Three parts that are the same in every request, with their
        tokens, and eight requests, each with its minute, the time of day in its prompt, the
        customer, and the tokens of the question. All of it is inline.
      </p>
      <table>
        <thead><tr><th>request</th><th>the front as shipped</th><th>billed</th><th>the front with the rule</th><th>billed</th></tr></thead>
        <tbody>
          <tr><td>minute 0</td><td>the time 14:00, rules, tools, examples</td><td>write</td><td>rules, tools, examples</td><td>write</td></tr>
          <tr><td>minute 1</td><td>the time 14:01, rules, tools, examples</td><td>write</td><td>rules, tools, examples</td><td>hit</td></tr>
          <tr><td>minute 12, after 8 minutes</td><td>the time 14:12, rules, tools, examples</td><td>write</td><td>rules, tools, examples</td><td>write: the front is gone</td></tr>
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
        Change one behavior. A small assistant has rules of 700 tokens. Its bill was worked
        out with two writes and six hits, and the real one came out twice as high: this
        provider does not cache a front of fewer than 1,024 tokens, and says nothing about
        it. Change <code>kind_of</code> so that a front under the minimum is plain: neither a
        hit nor a write. The file below has the requests, a bill that asks{' '}
        <code>kind_of</code> for every front, <code>kind_of</code> as shipped, and four
        checks at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> a front of 700 tokens: 0 hits, 0 writes, billed like 6,994
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The minimum is asked first, before the cache is looked at. There are three mistakes
          to look for. Asking first whether the front is known lets a short front be read.
          With <code>&lt;=</code> a front of exactly the minimum is left out. And without the
          line for a hit, no front is ever read. The second line of the output is the
          surprise: with 400 tokens of examples added, the front passes the minimum, and the
          longer prompt is billed like 4,804 tokens where the shorter one is billed like
          6,994. That holds while requests come close together. On the seeded traffic of the
          measurement the longer prompt costs 64 percent less at one minute between requests,
          and 21 percent more at ten. Everything outside the marked region is the practice
          file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/stable_front/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: three stable parts and eight requests, as_shipped and by_the_rule (two ways to put the same blocks in order), tokens_of, bill (a cache for fronts, request by request), plain, summary, and a demonstration that prints both bills. Runs alone.' },
    { path: 'python/src/stable_front/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the same requests, two fronts of a small assistant, kind_of as shipped, and four checks. Prints NOT OK until kind_of bills a front under the minimum at the plain price.' },
    { path: 'python/src/stable_front/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks that both ways send the same blocks, checks the bill against one made another way on 300 seeded requests and four ways of building a prompt, checks the life of a front to its edge, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The measurement on 2,000 seeded requests is in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/requests.json', role: 'fixture', language: 'json', source: requestsFixture,
      description: 'The prices, the life of the cache, the stable parts, the eight requests, and the fronts of the practice variation exactly as the files define them; the animation bills this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that both
        orders send the same tokens; that as shipped no front is ever read; that the cache
        then costs more than no cache; that with the rule six of eight fronts are read; that
        the request after eight minutes writes the front again; and that the bill is under a
        half. Run your copy and compare its output with the expected output above; they must
        match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a cache that is paid for and never used. Nothing
        fails and no reply is wrong. Only the bill shows it, and the count of hits, which
        stays at zero.
      </p>
      <p>
        <strong>What shipped, on the same requests.</strong> As shipped, 0 hits and 8 writes,
        billed like 31,410 plain tokens: 24 percent more than without a cache. With the rule,
        6 hits and 2 writes, billed like 10,694: 58 percent less.
      </p>
      <p>
        <strong>How it was checked.</strong> The bill is compared with one made another way,
        without a cache that is kept up to date. The prices and the life of the cache are the
        ones that one provider documents: a write at 1.25 times the plain price, a read at a
        tenth, and five minutes that begin again with every use. Other providers differ. The
        measurement bills 2,000 seeded requests, a minute apart in the mean, with the time of
        day to the second in every prompt. That traffic is made up. As shipped, 19 fronts are
        read, the ones of two requests in the same second, and the bill is 22.4 percent over
        no cache. With the rule, 1,985 fronts are read, and the bill is 83.4 percent under
        it. The limits are measured too. The saving falls with the time between requests:
        18.0 percent at ten minutes, nothing at twenty, and at thirty the cache costs 8.2
        percent more than no cache. The customer in front of the mark makes a front for each
        customer, and a bill 2.1 percent over no cache. And when two server processes put the
        same parts in two orders, 178 fronts are written in place of 15.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the prices, the stable parts, the requests,{' '}
        <code>as_shipped</code> and <code>by_the_rule</code>, <code>tokens_of</code>,{' '}
        <code>bill</code>, three small helpers, and a demonstration. Here is its Python,
        construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list of tuples, and four names in the line of a loop.</strong>{' '}
          <code>for minute, clock, customer, question in requests</code>.
        </li>
        <li>
          <strong>A function that returns two things.</strong> A way of building a prompt
          returns the blocks and the number of them that make up the front.
        </li>
        <li>
          <strong>Two slices.</strong> <code>blocks[:front]</code> is the front, and{' '}
          <code>blocks[front:]</code> is everything after the mark.
        </li>
        <li>
          <strong>A tuple as a key.</strong> A list cannot be the key of a dictionary, so
          the front is turned into a tuple: every text and every count, in their order.
        </li>
        <li>
          <strong>in, and then and.</strong> <code>key in last_used</code> is asked first, so
          that the dictionary is read only when the key is there.
        </li>
        <li>
          <strong>Two names in one line.</strong> <code>kind, rate = "hit", READ</code>.
        </li>
        <li>
          <strong>Whole numbers for money.</strong> The prices are percent, and the bill is
          kept in hundredths of a token, so that no rounding creeps in.
        </li>
        <li>
          <strong>A function handed over as a value.</strong>{' '}
          <code>bill(REQUESTS, as_shipped)</code> and <code>bill(REQUESTS, by_the_rule)</code>{' '}
          run the same bill over two ways of building a prompt.
        </li>
        <li>
          <strong>A comma in a format.</strong> <code>{'{front:>5,}'}</code> writes 3,008,
          and <code>{'{value:,.0f}'}</code> writes a number with commas and no decimals.
        </li>
        <li>
          <strong>assert with a message.</strong> Six facts about the result are checked
          before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace three requests</strong> with the rule.</p>
      <table>
        <thead><tr><th>minute</th><th>is the front in the cache?</th><th>the front, 3,000 tokens</th><th>after the mark</th><th>billed like</th></tr></thead>
        <tbody>
          <tr><td>0</td><td>no: it was never sent</td><td>written at 125 percent: 3,750</td><td>168</td><td>3,918</td></tr>
          <tr><td>1</td><td>yes, used 1 minute ago</td><td>read at 10 percent: 300</td><td>198</td><td>498</td></tr>
          <tr><td>12</td><td>it was used 8 minutes ago: gone</td><td>written again: 3,750</td><td>158</td><td>3,908</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The stable parts first, because a front is the
        same only when it is the same from its first token on: one changed word at the very
        front makes all that follows new. One fixed order, because the same parts in another
        order are another front. The mark after the last stable part, because whatever
        stands before the mark is part of the key. Hits that are counted, because nothing
        else shows that the cache works: the replies are the same either way. And what
        shipped stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Where a system reuses work by the
        beginning of its input, the input is put in order of how seldom its parts change.
        The limits: a real cache has more rules than this model of one, such as a least
        length, several marks, and a life that can be bought longer, so its documentation
        has to be read, and the tokens that every reply reports as written and as read have
        to be counted. A cache pays only when requests come more often than it forgets. And
        a time of day that the model needs still has to be in the prompt: after the mark.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <StableFrontViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. Two pictures stand side by side. In each, a row is the
          prompt of one request, with a box for each of its six blocks, and a mark where its
          front ends; the boxes are not to scale. As shipped, the time of day is the first
          box, and every front is filled in red: written. A frame around the eight times of
          day shows why. With the rule, the three stable blocks come first. The front is
          filled in green when it is written, at minutes 0 and 12, and drawn as an outline
          when it is read from the cache. Then three bars compare the bills, and lines at the
          bottom give both results and the result of the practice variation. In motion, the
          names of the blocks rise in as a ring closes on the three that never change in each
          picture, each request is laid from its left as its mark grows and its words rise
          in, the frame around the times of day grows down, and rings close on the first
          front that is read, on the front that is written again after the gap, and on the
          bills as shipped and with the rule as the bars grow. Step through with the buttons.
          The figure rests for two minutes before it plays again, and the motion setting in
          the site header can slow or stop it. Every result comes from the same functions in
          the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'A mark after a front that changes (what shipped)',
      preferWhen: 'Never: a front that begins with something new is written every time and read by luck alone.',
      cost: 'On 2,000 seeded requests, 22.4 percent more than no cache at all, with 19 reads: the fronts of two requests in the same second.',
    },
    {
      name: 'The stable parts first, and the mark after them (this lesson)',
      preferWhen: 'Requests come more often than the cache forgets: here, less than about twenty minutes apart in the mean.',
      cost: 'One fixed order that every process has to keep, and a bill that rises when traffic is sparse: at thirty minutes between requests, 8.2 percent more than no cache.',
    },
    {
      name: 'A longer life for the front, at a higher price for a write',
      preferWhen: 'Requests come further apart than five minutes, and closer than an hour.',
      cost: 'A write at 200 percent in place of 125. With requests ten minutes apart it saved 83.6 percent where the short life saved 18.0, and at two minutes 84.1 against 74.8.',
    },
  ],
};

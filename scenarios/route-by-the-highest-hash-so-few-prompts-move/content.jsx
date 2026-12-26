import CodeBlock from '../../src/components/CodeBlock.jsx';
import HighestHashViz from './visuals/HighestHashViz.jsx';
import solutionSource from './python/src/highest_hash/solution.py?raw';
import starterSource from './python/src/highest_hash/starter.py?raw';
import answerSource from './python/src/highest_hash/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import promptsFixture from './python/fixtures/prompts.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Each replica of Orbit's model keeps the long system prompts that it has worked on, so a
        request is fast on a replica that has seen its prompt before. The balancer that shipped
        sends a prompt to the replica at the place of its hash, divided by the number of
        replicas, with the remainder taken. Then a fifth replica was added. The remainders
        changed, most prompts went to a replica that had never seen them, and for a while every
        request was slow.
      </p>
      <p>
        <strong>The action to practice:</strong> route by the highest hash. The rule fits in
        three sentences:
      </p>
      <ul>
        <li>Give every pair of a prompt and a replica a hash, and send the prompt to the replica with the highest one.</li>
        <li>When a replica is added, a prompt moves only if the new replica has the highest hash for it, and then it moves to the new replica.</li>
        <li>When a replica is taken away, only its own prompts move, each to its next highest.</li>
      </ul>
      <p>
        <strong>Input.</strong> Twelve prompts by name, four replicas, and a fifth one that is
        added. All of it is inline.
      </p>
      <table>
        <thead><tr><th>prompt</th><th>by remainder, four replicas and then five</th><th>by highest hash, four and then five</th></tr></thead>
        <tbody>
          <tr><td>support-bot</td><td>node4, then node1</td><td>node1, then node1</td></tr>
          <tr><td>faq-bot</td><td>node1, then node5</td><td>node3, then node3</td></tr>
          <tr><td>code-review</td><td>node3, then node1</td><td>node3, then node5</td></tr>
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
        Change one behavior. A replica can stop answering. In the practice file{' '}
        <code>route</code> takes a set with the replicas that are down. As the file is written, a
        prompt whose replica is down goes to the first replica in the list that is up, so one
        replica gets every prompt of the one that failed. Change <code>route</code> so that a
        prompt goes to the replica with the highest hash among the replicas that are up. Then
        the prompts of a failed replica spread over the others, each one to its own next choice,
        and a prompt whose replica is up does not move. The file below has the prompts, the
        replicas, <code>by_highest</code>, <code>route</code> as shipped, and three checks at the
        bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Build a list of the replicas that are not in the set, and hand
        that list to <code>by_highest</code>.
      </p>
      <p>
        <strong>Expected result.</strong> With node3 down, its three prompts go to node1, node2,
        and node4, one to each, and no other prompt moves.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The rule of the worked example, on a shorter list. There are three mistakes to look
          for. The first replica that is up, which is what shipped, gives node1 six of the
          twelve prompts. The next replica in the list after the one that is down gives all
          three prompts to node4, and it depends on the order of the list. And looking at the second
          choice only fails when that one is down as well. With the highest hash among the
          replicas that are up, every prompt has its own order of replicas, so the load of a
          failed replica is shared. Everything outside the marked region is the practice file
          unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/highest_hash/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: twelve prompts, four replicas and a fifth, number_of (a text as a number, by SHA-256), by_remainder (what shipped), by_highest (the replica with the highest hash for the prompt), moved (the prompts that go elsewhere when the replicas change), and a demonstration. Runs alone.' },
    { path: 'python/src/highest_hash/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the prompts, the replicas, by_highest, route as shipped, and three checks. Prints NOT OK until a prompt goes to the highest hash among the replicas that are up.' },
    { path: 'python/src/highest_hash/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the hash against one read from the bytes of the digest, and both ways to route against ones made another way, which prompts move when a replica is added or taken away, that the order of the list does not matter, the limits of the rule, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/prompts.json', role: 'fixture', language: 'json', source: promptsFixture,
      description: 'The prompts, the replicas, and the one that is added exactly as solution.py defines them, and the replica that is down in the practice file; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: every prompt
        that moves by highest hash goes to the replica that was added; fewer prompts move by
        highest hash than by remainder; taking the replica away again moves the same prompts
        back; and the order of the list of replicas does not matter. Run your copy and compare
        its output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a prompt that changes its replica although neither
        replica changed. The hash of support-bot leaves a remainder of 3 with four replicas and
        of 0 with five, so the prompt goes from node4 to node1.
      </p>
      <p>
        <strong>What shipped, on the same prompts.</strong> By remainder, 9 of 12 prompts move
        when the fifth replica is added. By highest hash, 2 of 12 move, both of them to the new
        replica. Twelve prompts are an illustration: the shares come from the
        measurement.
      </p>
      <p>
        <strong>How it was checked.</strong> The hash is compared with one read from the bytes
        of the digest, and every choice with one made by sorting the replicas. Then 10,000
        seeded prompt names. From four replicas to five, 7,979 move by remainder, and 1,967 by
        highest hash, all of them to the new replica. From eight to nine it is 8,894 and 1,058,
        and from sixteen to seventeen 9,451 and 592. Taking one of four replicas away moves only
        its own 2,515 prompts. The prompts fall evenly: each of four replicas gets 2,435 to
        2,549. In a seeded stream of 30,000 requests, 1,984 of 2,000 reach a replica that has
        seen their prompt when nothing changes. Right after the fifth replica is added it is
        1,370 by remainder, and 1,840 by highest hash. A ring of hashes with one point for each
        replica gives one replica 553 prompts and another 4,397, and with 100 points each
        2,282 to 2,734. And the built-in hash of a text is no use here: eight Python processes
        did not agree on the place of one prompt.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the prompts and the replicas, <code>number_of</code>, the
        two ways to route, <code>moved</code>, and a demonstration. Here is its Python,
        construct by construct.
      </p>
      <ol>
        <li>
          <strong>A hash from hashlib.</strong>{' '}
          <code>hashlib.sha256(text.encode()).hexdigest()</code> turns the text into bytes,
          hashes them, and gives 64 signs in base sixteen. The same text gives the same signs on
          every machine.
        </li>
        <li>
          <strong>int with a base.</strong> <code>int(signs, 16)</code> reads those signs as one
          whole number. It can have 78 digits, and Python has no limit for whole numbers.
        </li>
        <li>
          <strong>The remainder as a place.</strong>{' '}
          <code>replicas[number_of(prompt) % len(replicas)]</code> takes the remainder, which
          runs from 0 to one less than the number of replicas, and uses it as a place in the
          list.
        </li>
        <li>
          <strong>Texts put together.</strong> <code>{'replica + ":" + prompt'}</code> makes one
          text of a replica and a prompt, so each pair has a hash of its own.
        </li>
        <li>
          <strong>max with a key.</strong>{' '}
          <code>max(replicas, key=lambda replica: ...)</code> gives the replica for which the
          key is the highest.
        </li>
        <li>
          <strong>A function handed over as a value.</strong> <code>moved</code> takes{' '}
          <code>choose</code>, and is called once with <code>by_remainder</code> and once with{' '}
          <code>by_highest</code>.
        </li>
        <li>
          <strong>A list plus a list.</strong> <code>REPLICAS + [ADDED]</code> is a new list of
          five, and the list of four stays as it is.
        </li>
        <li>
          <strong>assert inside a loop.</strong> Every prompt that moved is checked, one by one.
        </li>
        <li>
          <strong>assert with a message.</strong> Four facts about the result are checked before{' '}
          <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace one prompt</strong> both ways: code-review.</p>
      <table>
        <thead><tr><th>step</th><th>by remainder</th><th>by highest hash</th></tr></thead>
        <tbody>
          <tr><td>four replicas</td><td>the remainder is 2: node3</td><td>node3 has the highest hash of the four</td></tr>
          <tr><td>five replicas</td><td>the remainder is 0: node1</td><td>node5 has a higher hash than node3</td></tr>
          <tr><td>what happens</td><td>it moves to node1, which was there all along</td><td>it moves to node5, the new one</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> SHA-256, and not the built-in <code>hash</code>,
        because the built-in hash of a text is another number in every Python process, and two
        balancers would not agree. The name of the replica is part of what is hashed, so every
        prompt has its own order of replicas, and with it its own next choice. The highest of
        the hashes is taken, and the order of the list does not matter, where the remainder
        counts places in the list. And <code>by_remainder</code> stays in the file, because it
        is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When replicas keep something, route so
        that a change of the replicas moves as little as it can. The limits: every request costs
        one hash for each replica, which is fine for tens of replicas and slow for thousands.
        The hash does not look at load: a few very busy prompts can fall on one replica. The
        names matter: a replica that comes back under another name is a new replica, and in the
        measurement that moved 3,919 of 10,000 prompts. Every balancer has to hold the same
        list. And replicas of unequal size need weights, which this file does not have.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <HighestHashViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own prompts at a reading pace: about
          thirty-one seconds in all. Two pictures show the same twelve prompts, with a row for
          a prompt and a column for a replica. A square stands in the column of the replica
          that the prompt goes to. First the squares stand in four columns. Then a fifth column
          comes in for the new replica. In the first picture, by remainder, nine squares slide
          to another column and turn red, and a small square stays where each one was. In the
          second picture, by highest hash, two squares slide, and both go to the new column. Lines at the bottom give both results and the result of the practice
          variation. Step through with the buttons. The figure rests for two minutes before it
          plays again, and the motion setting in the site header can slow or stop it. Every
          result comes from the same functions run in the browser and is compared with the
          Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The remainder of a hash (what shipped)',
      preferWhen: 'The number of replicas never changes, or a replica keeps nothing between requests.',
      cost: 'One more replica moves almost every prompt: 7,979 of 10,000 from four replicas to five in the measurement, and more the more replicas there are.',
    },
    {
      name: 'The highest hash of prompt and replica (this lesson)',
      preferWhen: 'Replicas keep what they have worked on, and replicas are added and taken away.',
      cost: 'A hash for every replica on every request, no look at the load, and a replica is known by its name: under another name it moved 3,919 of 10,000 prompts.',
    },
    {
      name: 'A ring of hashes with many points for each replica',
      preferWhen: 'There are hundreds of replicas, and a search in a sorted ring is cheaper than a hash for each one.',
      cost: 'The ring has to be built and kept, and it is even only with many points: with one point a replica got 553 prompts and another 4,397, and with 100 points 2,282 to 2,734.',
    },
  ],
};

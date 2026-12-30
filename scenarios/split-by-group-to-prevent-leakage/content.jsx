import CodeBlock from '../../src/components/CodeBlock.jsx';
import GroupSplitViz from './visuals/GroupSplitViz.jsx';
import solutionSource from './python/src/group_split/solution.py?raw';
import starterSource from './python/src/group_split/starter.py?raw';
import answerSource from './python/src/group_split/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit holds out a quarter of its labeled support tickets to validate each fine-tune. The split shuffled the
        tickets, and a customer who writes often has tickets on both sides. One customer&apos;s tickets look alike,
        so validation rewarded remembering customers: the score looked good, and the model was no better on a
        customer it had never seen. On the sixteen tickets below, all four that were held out came from customers
        that were also in train.
      </p>
      <p>
        <strong>The action to practice:</strong> split train and validation by customer. The rule fits in three
        sentences:
      </p>
      <ul>
        <li>Decide what the two sides must not share, here the customer, and group the rows by it.</li>
        <li>Shuffle the groups, not the rows, and send each group whole to one side.</li>
        <li>Check the result with a set: the customers of train and the customers of validation have nothing in common.</li>
      </ul>
      <p>
        <strong>Input.</strong> Sixteen labeled tickets from six customers, inline, in the order they arrived; a
        share of 25% to hold out, which is 4 tickets; and a seed.
      </p>
      <table>
        <thead><tr><th>customer</th><th>tickets</th><th>ids</th></tr></thead>
        <tbody>
          <tr><td>acme</td><td>5</td><td>t01, t03, t07, t11, t16</td></tr>
          <tr><td>birch</td><td>4</td><td>t02, t06, t10, t15</td></tr>
          <tr><td>cedar</td><td>3</td><td>t04, t09, t14</td></tr>
          <tr><td>dune</td><td>2</td><td>t05, t13</td></tr>
          <tr><td>elm</td><td>1</td><td>t08</td></tr>
          <tr><td>fig</td><td>1</td><td>t12</td></tr>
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
        Change one behavior. Next week new customers arrive, and the split is made again. A seeded shuffle of the
        customers then comes out differently, and customers that were in train land in validation: the leak is
        back, one retraining later. Write <code>split_by_hash</code>, which decides each customer alone, from a
        hash of its name, so that a customer never changes sides whoever else is in the file. The file below is
        the worked solution with a version of that function that still uses the seeded shuffle, and a check at
        the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>hashlib.sha256(name.encode(&quot;utf-8&quot;)).hexdigest()</code> is a long
        hexadecimal string that is always the same for the same name, and <code>int(that, 16) % 100</code> turns
        it into a number from 0 to 99. Send a ticket to validation when its customer&apos;s number is under{' '}
        <code>round(share * 100)</code>, and to train otherwise. No shuffle and no grouping are needed.
      </p>
      <p>
        <strong>Expected result.</strong> Validation is dune and fig, 3 of the 16 tickets. When two new customers
        arrive, harbor joins validation and nobody changes sides, where the seeded shuffle of the worked example
        moves cedar and dune.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          Every ticket is decided by the name of its customer alone, so all the tickets of a customer land on the
          same side without any grouping. <code>encode</code> turns the name into bytes;{' '}
          <code>hexdigest</code> gives 64 hexadecimal digits that are the same on every machine and in every run;{' '}
          <code>int(digest, 16)</code> reads them as one very large whole number; and <code>% 100</code> keeps
          its last two decimal digits. The share is rounded because <code>0.07 * 100</code> is a little more than
          7 as a float. Python&apos;s own <code>hash</code> would not do, because for text it changes from one
          run to the next. The price is the share: a hash does not know how many tickets there are, so a quarter
          came out as 3 of 16 here. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/group_split/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: sixteen labeled tickets, split_by_row (what shipped), split_by_customer (the customers shuffled, each held out whole while it fits), customers_of and leaked (the check), and a demonstration that prints both splits with the customers on both sides, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/group_split/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s tickets, split by customer, and leak check, three tickets that arrive later, and a split_by_hash that still uses the seeded shuffle, with a check for it. Prints NOT OK until each customer is decided alone from a hash of its name.' },
    { path: 'python/src/group_split/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks both splits, the walk of the customers against an independent one, the leaked tickets against an independent count, the refusal of an empty side, and the practice variation, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/tickets.json', role: 'fixture', language: 'json',
      description: 'The sixteen tickets, the share, and the seed exactly as the lesson files define them, with the orders the seeded shuffles produce and each customer\'s number from the hash; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further files of tickets that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further file of tickets; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: in what shipped, all four
        validation tickets are from a customer that is also in train; in the split by customer, no ticket leaks
        and the two sets of customers have nothing in common; every ticket is on one side; and validation holds
        exactly the 4 tickets that were asked for. Run your copy and compare its output with the expected output
        above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a split with an empty side, and <code>split_by_customer</code>{' '}
        raises a <code>ValueError</code> for it. Two customers with five and four tickets and a share of a
        quarter give a target of 2: neither customer fits, and validation would be empty.
      </p>
      <p>
        <strong>What shipped, on the same tickets.</strong> All 4 held-out tickets leaked. A lookup table that
        stores each customer&apos;s most common label, and reads no ticket at all, gets all 4 of them right; on
        the split by customer it has no answer for any. Over a thousand seeds, the shuffle of the tickets leaks
        3.4 of its 4 validation tickets on average, and all 4 in 512 of the seeds, and the lookup table gets 3.1
        of the 4 right.
      </p>
      <p>
        <strong>How it was checked.</strong> On three hundred seeded random ticket sets, the split by customer
        equals an independent walk of the customers with running totals. It never leaks, it never holds out more
        than was asked, and the order of the file never changes it. Nine of those sets are refused for an empty
        side, and 275 of the other 291 reach the target exactly. On the same kind of sets, a shuffle of the
        tickets leaks 74.8% of its validation tickets, and the lookup table scores 59.8% on them, against none on
        the split by customer.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: sixteen tickets, the split that shipped, the split by customer, the check
        for a leak, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list of dictionaries.</strong> Each ticket is a dictionary with the same three keys, and{' '}
          <code>ticket[&quot;customer&quot;]</code> reads one of them.
        </li>
        <li>
          <strong>A copy before a shuffle.</strong> <code>list(tickets)</code> makes a new list, and{' '}
          <code>random.Random(seed).shuffle(rows)</code> shuffles that list in place. The generator is made from
          the seed, so the same seed gives the same order.
        </li>
        <li>
          <strong>Two slices, two results.</strong> <code>rows[target:]</code> is everything from the target on,
          and <code>rows[:target]</code> everything before it. The function returns both, and the caller writes{' '}
          <code>train, valid = ...</code> to name them.
        </li>
        <li>
          <strong>Grouping with setdefault.</strong> <code>groups.setdefault(key, [])</code> returns the list
          stored under the key, and stores a new empty list first if the key is new. Appending to what it returns
          builds a dictionary of lists in one line.
        </li>
        <li>
          <strong>Sorted keys before a seeded shuffle.</strong> <code>sorted(groups)</code> is the list of keys in
          alphabetical order. Starting from it, the shuffle depends on the customers and the seed alone, not on
          the order of the file.
        </li>
        <li>
          <strong>A conditional expression.</strong> <code>valid if fits else train</code> is one of the two
          lists. <code>side</code> is then a second name for that same list, so <code>side.extend(...)</code>{' '}
          adds the tickets to the list itself.
        </li>
        <li>
          <strong>Empty lists are false.</strong> <code>not train or not valid</code> is true when either side is
          empty, and <code>raise ValueError(...)</code> refuses such a split.
        </li>
        <li>
          <strong>A set.</strong> <code>set()</code> is an empty one, <code>add</code> puts a name in once however
          often it comes, and <code>in</code> asks whether a name is there. <code>&amp;</code> gives what two
          sets share, and <code>isdisjoint</code> is true when they share nothing.
        </li>
        <li>
          <strong>Rounding and percent.</strong> <code>round</code> goes to the nearest whole number, and a half
          goes to the even one: <code>round(2.5)</code> is 2. In an f-string, <code>:.0%</code> prints 0.25 as
          25%.
        </li>
      </ol>
      <p><strong>Trace the walk</strong> of the customers, in the order the seed gave them, with a target of 4.</p>
      <table>
        <thead><tr><th>customer</th><th>tickets</th><th>held so far</th><th>fits within 4?</th><th>goes to</th></tr></thead>
        <tbody>
          <tr><td>fig</td><td>1</td><td>0</td><td>yes</td><td>validation, now 1</td></tr>
          <tr><td>acme</td><td>5</td><td>1</td><td>no</td><td>train</td></tr>
          <tr><td>birch</td><td>4</td><td>1</td><td>no</td><td>train</td></tr>
          <tr><td>cedar</td><td>3</td><td>1</td><td>yes</td><td>validation, now 4</td></tr>
          <tr><td>elm</td><td>1</td><td>4</td><td>no</td><td>train</td></tr>
          <tr><td>dune</td><td>2</td><td>4</td><td>no</td><td>train</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The customers are shuffled and not the tickets, because the
        customer is what the two sides must not share. A customer that does not fit is passed over and the walk
        goes on, so validation is never larger than asked. The names are sorted before the shuffle, so that the same
        customers with the same ticket counts, target and seed give the same split. And the check with a set stays in the file
        after the split is right, because the next change to the pipeline can bring the leak back.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When rows come in groups that resemble each other, split
        the groups, never the rows. The group can be a customer, a conversation, a document cut into chunks, or
        a patient. Its limits here: a customer cannot be cut in two, so validation can come out smaller than
        asked. Customers of 5, 4, 3, 2 and 2 tickets give 3 where 4 were asked for, in 255 of a thousand seeds.
        The shuffle depends on which customers are in the file, so new customers next week move old ones across,
        which is what the practice variation is for. A leak can also run through something other than the
        customer, such as one template answer sent to many of them. And holding out a large customer holds out
        its kind of problem with it, so the labels of the two sides can differ.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <GroupSplitViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own sixteen tickets at a reading pace: about half a minute in
          all. Each ticket is a box marked with its customer. The top row is the file, in the order the tickets
          arrived. Under it, what shipped sets the shuffled tickets down one at a time, each flying from its place
          in the file, four for validation and twelve for train. Then a red outline closes in on each of the four,
          and a dashed one on the tickets of the same customer on the train side: all four are from customers that
          are also in train. In the third row the tickets of each customer fly together out of the file, the
          customers in shuffled order, and the walk marks them one by one: fig is held, acme and birch go to
          train, cedar is held and fills validation, and elm and dune go to train. The last row is the result,
          flown down from the groups: four tickets outlined in green from two customers, beside twelve from the
          other four. The last step states the practice variation. Step through with the
          buttons. The figure rests for two minutes before it plays again, and the motion setting in the site
          header can slow or stop it. Every result comes from the same functions run in the browser and is
          compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Shuffle the rows (what shipped)',
      preferWhen: 'Every row stands alone: one ticket for each customer, or rows that share nothing a model could remember.',
      cost: 'Rows that belong together land on both sides. Here all 4 validation tickets leaked, and a lookup table that reads no ticket scored 4 of 4.',
    },
    {
      name: 'Shuffle the groups and keep each one whole (this lesson)',
      preferWhen: 'Rows come in groups that resemble each other, and the split is made once for a fixed set of data.',
      cost: 'The share is only as exact as the group sizes allow, and old groups can change sides when the set of groups changes.',
    },
    {
      name: 'Decide each group by a hash of its name (the practice variation)',
      preferWhen: 'The data grows and the split is made again every week, so a customer has to stay on its side.',
      cost: 'The share is approximate: 3 of 16 here where 4 were asked for. With 40 customers and a quarter asked for, it ran from 5% to 54% over three hundred seeded sets.',
    },
  ],
};

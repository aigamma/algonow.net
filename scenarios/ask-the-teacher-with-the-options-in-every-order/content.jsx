import CodeBlock from '../../src/components/CodeBlock.jsx';
import OptionOrderViz from './visuals/OptionOrderViz.jsx';
import solutionSource from './python/src/option_order/solution.py?raw';
import starterSource from './python/src/option_order/starter.py?raw';
import answerSource from './python/src/option_order/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import ticketsFixture from './python/fixtures/tickets.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit distills a ticket classifier from a large teacher model. Every ticket goes to
        the teacher with the same four labels to choose from, always in the same order, and
        the teacher's shares for the four options become the soft label that the student
        learns from. A model that picks from a list can lean to a place in the list, and
        this teacher leaned a little to whatever it read first. Billing always stood
        first, so billing got more than its share on every ticket: for 3 of 8 tickets it
        became the teacher's top label, though the ticket was about something else.
      </p>
      <p>
        <strong>The action to practice:</strong> ask the teacher with the options in every
        order. The rule fits in three sentences:
      </p>
      <ul>
        <li>The teacher is asked once for every rotation of the options, so that each label stands at each place once.</li>
        <li>Every share goes back to the label that stood at its place, and the shares of a label are averaged.</li>
        <li>What a place adds, every label then gets once, so the place no longer decides between them.</li>
      </ul>
      <p>
        <strong>Input.</strong> Four labels, eight tickets with their gold label and with
        how much the teacher leans to each label, and what the teacher adds to the option
        it reads first. The teacher is a stand-in inside the file. All of it is inline.
      </p>
      <table>
        <thead><tr><th>ticket t2, about access</th><th>billing</th><th>access</th><th>bug</th><th>other</th></tr></thead>
        <tbody>
          <tr><td>as shipped: one ask, billing first</td><td>0.45, the top label</td><td>0.34</td><td>0.10</td><td>0.11</td></tr>
          <tr><td>with the rule: the mean of four asks</td><td>0.27</td><td>0.43, the top label</td><td>0.14</td><td>0.15</td></tr>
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
        Change one behavior. Four asks for a ticket cost four times as much as one, so
        before the rule is paid for, it is worth knowing whether the teacher leans to a
        place at all. <code>place_shares</code> is meant to measure that: the mean share
        that each place gets, from the first place to the last. As shipped it asks every
        ticket once, in the fixed order, and then the places are mixed up with the labels:
        a set with many billing tickets makes the first place look favored when it is
        not. Change <code>place_shares</code> so that it asks every ticket in every
        rotation of the labels. The file below has the labels, the tickets, the teacher,{' '}
        <code>place_shares</code> as shipped, and two checks at the bottom; as shipped it
        prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> shares by place, first to last: 0.40, 0.20, 0.20, 0.20
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One more loop, over the rotations, and a larger number to divide by. There are
          three mistakes to look for. Dividing by the tickets alone gives shares that add
          up to 4. Giving every share back to its label, as the worked example does,
          measures the labels again, and not the places. And two rotations are not all of
          them: each place must hold each label once. With every rotation, a teacher that
          favors no place gets exactly 0.25 for every place, whatever the tickets are
          about; this one gets 0.40 for the first. Everything outside the marked region is
          the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/option_order/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: four labels, eight tickets, softmax, teacher (a stand-in that leans to the first place), as_shipped (one ask in the fixed order), by_the_rule (one ask for every rotation, and the mean of the shares of a label), top, and a demonstration that prints the top label of every ticket both ways. Runs alone.' },
    { path: 'python/src/option_order/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the labels, the tickets, the teacher, place_shares as shipped, and two checks. Prints NOT OK until the share of each place is measured over every rotation.' },
    { path: 'python/src/option_order/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the teacher and both ways of asking against ones made another way on seeded tickets, counts the asks and checks that every label stands at every place once, and checks the practice variation with four wrong versions of it; it also pins the animation fixtures to the solution. The measurement on 2,000 seeded tickets is in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/tickets.json', role: 'fixture', language: 'json', source: ticketsFixture,
      description: 'The labels, the eight tickets, and the lean to the first place exactly as the files define them; the animation asks its teacher about this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: how many
        tickets each way gets right; that as shipped t2 goes to the first option and with
        the rule to its own label; that the shares of the rule add up to 1; that the first
        option had more than its share; and that a ticket which leans to no label gets
        four equal shares. Run your copy and compare its output with the expected output
        above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a soft label that looks like knowledge. Every
        ticket has four shares that add up to 1, and most of them point the right way. But
        one label is a little too large on every ticket, and the student learns that label
        too well. Nothing in a single answer shows it.
      </p>
      <p>
        <strong>What shipped, on the same tickets.</strong> As shipped: the top label is
        the gold label for 5 of 8 tickets, and billing gets 0.42 of all shares. With the
        rule: 8 of 8, and billing gets 0.27. The price is 4 asks for a ticket where what
        shipped made 1.
      </p>
      <p>
        <strong>How it was checked.</strong> The teacher and both ways of asking are
        compared with ones made another way. The measurement uses 2,000 seeded tickets and
        the stand-in teacher of the lesson, which adds 0.8 to the score of whatever stands
        first. Both are made up, and the eight tickets on this page were built so that
        three of them tip. On the seeded tickets, compared with the same teacher without a
        lean, what shipped had another top label for 444 of the 2,000, about one in five,
        and billing was the top label of 970 where it should have been 526. With the rule
        every one of the 2,000
        top labels was right, and a share was 0.0135 off in the mean where what shipped was
        0.1356 off. Cheaper ways were measured too. One ask with the labels in an order of
        chance put the count of billing right, 522, and still left 489 tickets with a wrong
        top label: it fixes the totals and not the tickets. Two orders, as given and turned
        around, left 260 wrong. The limits are measured too. The rule takes out what a
        place adds, and nothing else: a teacher that leans to the label billing wherever
        it stands got 444 top labels wrong, and the rule changed none of them. And the
        shares of the rule are a little flatter than the teacher's own.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the labels, the lean, the tickets,{' '}
        <code>softmax</code>, <code>teacher</code>, <code>as_shipped</code>,{' '}
        <code>by_the_rule</code>, <code>top</code>, and a demonstration. Here is its
        Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list turned with two slices.</strong>{' '}
          <code>LABELS[shift:] + LABELS[:shift]</code>: the labels from a place to the end,
          and then the ones before it.
        </li>
        <li>
          <strong>zip of labels with shares.</strong>{' '}
          <code>for label, share in zip(order, teacher(leans, order))</code> pairs each
          share with the label that stood at its place.
        </li>
        <li>
          <strong>A dictionary filled with zeros, and added to.</strong>{' '}
          <code>totals[label] += share</code>, once for every ask.
        </li>
        <li>
          <strong>enumerate.</strong> The place and the label together, so that the first
          place can be told apart.
        </li>
        <li>
          <strong>index.</strong> <code>LABELS.index(label)</code> finds where a label
          stands in the fixed list, to look up its lean.
        </li>
        <li>
          <strong>max before exp.</strong> <code>softmax</code> takes the largest score off
          first, so that <code>exp</code> never sees a large number.
        </li>
        <li>
          <strong>The best so far in a loop.</strong> <code>top</code> begins with the
          first label, and a label with a larger share takes its place.
        </li>
        <li>
          <strong>A dictionary used as two counters.</strong>{' '}
          <code>right[way] += 1</code>, with the two ways of asking as keys.
        </li>
        <li>
          <strong>A width in a format.</strong> <code>{'f"{gold:<9}"'}</code> fills a word
          to nine places, and <code>:.2f</code> keeps two decimals.
        </li>
        <li>
          <strong>assert with a message.</strong> Six facts about the result are checked
          before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace ticket t2</strong>, which is about access, through its four asks.</p>
      <table>
        <thead><tr><th>the order of the ask</th><th>first place</th><th>second</th><th>third</th><th>fourth</th></tr></thead>
        <tbody>
          <tr><td>as given</td><td>billing 0.45</td><td>access 0.34</td><td>bug 0.10</td><td>other 0.11</td></tr>
          <tr><td>turned by one</td><td>access 0.64</td><td>bug 0.09</td><td>other 0.10</td><td>billing 0.17</td></tr>
          <tr><td>turned by two</td><td>bug 0.26</td><td>other 0.13</td><td>billing 0.23</td><td>access 0.38</td></tr>
          <tr><td>turned by three</td><td>other 0.28</td><td>billing 0.23</td><td>access 0.38</td><td>bug 0.11</td></tr>
          <tr><td>the mean of a label</td><td colSpan="4">billing 0.27, access 0.43, bug 0.14, other 0.15</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> Every rotation and not a few, because a lean
        to one place is shared out only when each label has stood there. Rotations and not
        every order, because four rotations already put each label at each place, and
        every order would be 24 asks. The shares are averaged and not the top labels
        counted, because the student learns from the shares. The teacher is a stand-in
        with one number for its lean, so that the lean can be set to nothing and the two
        answers compared. And what shipped stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When the answer may depend on
        something that should not matter, vary that thing, and average it out. The limits:
        the rule costs as many asks as there are options. It takes out what a place adds
        and nothing else, so a teacher that leans to a label itself is not helped. Its
        shares are a little flatter than the teacher's own. And a real model's lean is not
        one number: it can depend on what the options say, which rotations share out only
        in part.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <OptionOrderViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. The grid on the left follows one ticket, t2, which is
          about access. A row is an ask and a column is a place, and each box shows the
          label that stands there with the share the teacher gives it. In the first row
          billing stands first and gets the largest share. That one ask is what shipped,
          and the red bars on the right show it at the labels, with billing on top. Then
          the other three rows appear, each with another label first. The green bars are
          the mean of the four asks for each label, and now access is on top. A table under
          both gives the top label of all eight tickets each way. Then the first column of
          the grid is framed: every label stands there once. Last come the shares of the
          places for the practice variation. Lines at the bottom give both results and the
          practice variation. Step through with the buttons. The figure rests for two
          minutes before it plays again, and the motion setting in the site header can
          slow or stop it. Every result comes from the same functions in the browser and
          is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'One ask, the options always in the same order (what shipped)',
      preferWhen: 'The teacher has been measured and leans to no place: then one ask is all the rule would give.',
      cost: 'On the seeded tickets 444 of 2,000 top labels were wrong, and the label that stood first was the top label nearly twice as often as it should be.',
    },
    {
      name: 'One ask for every rotation, and the mean of the shares of a label (this lesson)',
      preferWhen: 'The shares themselves are the training target, and a wrong top label costs more than a few more asks.',
      cost: 'As many asks as there are options: 4 for a ticket here. It takes out a lean to a place and no other lean.',
    },
    {
      name: 'One ask with the options in an order of chance for each ticket',
      preferWhen: 'Only the totals matter, such as how many tickets of each label there are, and the budget is one ask.',
      cost: 'The count of each label came out right, and 489 of 2,000 tickets still had a wrong top label: the lean is spread over the labels, and not removed.',
    },
  ],
};

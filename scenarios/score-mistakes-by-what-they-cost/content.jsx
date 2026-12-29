import CodeBlock from '../../src/components/CodeBlock.jsx';
import MistakeCostViz from './visuals/MistakeCostViz.jsx';
import solutionSource from './python/src/mistake_cost/solution.py?raw';
import starterSource from './python/src/mistake_cost/starter.py?raw';
import answerSource from './python/src/mistake_cost/practice_answer.py?raw';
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
        Orbit routes every ticket to one of three queues: outage, billing, or question. Two
        models were compared on 20 tickets. Model A was right for 18 and model B for 17, so A
        shipped. But both mistakes of A are outages that it filed as questions, where they wait
        an hour. The mistakes of B are small ones: a question that is filed as an outage costs an
        engineer fifteen minutes.
      </p>
      <p>
        <strong>The action to practice:</strong> score mistakes by what they cost. The rule fits
        in three sentences:
      </p>
      <ul>
        <li>Count every pair of a true queue and a chosen queue: the pairs of the same queue are the right answers, and every other pair is a kind of mistake.</li>
        <li>Give every kind of mistake its cost, in a unit that somebody will stand behind, such as minutes of waiting.</li>
        <li>Compare models by what their mistakes cost, and report the right answers beside it.</li>
      </ul>
      <p>
        <strong>Input.</strong> The true queue of 20 tickets, of which 6 are outages, 6 billing,
        and 8 questions, the queue that each of two models chose, and the cost of each kind of
        mistake. All of it is inline.
      </p>
      <table>
        <thead><tr><th>the ticket is</th><th>and it is filed as</th><th>cost in minutes</th></tr></thead>
        <tbody>
          <tr><td>an outage</td><td>billing, or a question</td><td>60</td></tr>
          <tr><td>billing</td><td>an outage</td><td>15</td></tr>
          <tr><td>billing</td><td>a question</td><td>10</td></tr>
          <tr><td>a question</td><td>an outage</td><td>15</td></tr>
          <tr><td>a question</td><td>billing</td><td>5</td></tr>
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
        Change one behavior. The worked example uses the costs to compare two models after they
        have decided. The costs can also decide. A model gives every queue a chance, and the
        queue that is chosen should be the one whose mistakes are the cheapest on average, which
        is not always the most probable one. In the practice file <code>decide</code> chooses
        the queue with the lowest expected cost. As the file is written,{' '}
        <code>expected_cost</code> takes every mistake to cost the same: it returns the chance
        that the queue is the wrong one, so <code>decide</code> chooses the most probable queue.
        Change <code>expected_cost</code> so that every possible mistake counts with its own
        cost. The file below has the queues, the costs, six tickets with their chances,{' '}
        <code>decide</code>, <code>expected_cost</code> as shipped, and three checks at the
        bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> If the queue is chosen, and the ticket belongs to another queue,
        the mistake costs <code>cost[(true, queue)]</code>. Add that up over the other queues,
        each time multiplied by the chance of that true queue.
      </p>
      <p>
        <strong>Expected result.</strong> A ticket that is an outage with a chance of 0.3 goes to
        the outage queue, and the six tickets cost 25.2 minutes on average in all, where the
        most probable queues cost 34.7.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          A sum over the queues that the ticket may belong to, each term a chance times a cost.
          There are three mistakes to look for. Reading <code>cost[(queue, true)]</code> prices
          the opposite mistake. Leaving the chances out adds up the costs alone, and then every
          ticket goes to the outage queue. And counting only the dearest possible mistake gives
          18.0 where the sum is 19.0. The chances have to be right on average for this to work:
          a model that says 0.3 for an outage must be right about three such tickets in ten. In
          the measurement below, deciding by expected cost is right less often, 81.1 percent
          against 84.3, and its mistakes cost 12,530 minutes against 14,155. Everything outside
          the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/mistake_cost/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: three queues, six costs, the true queue of twenty tickets and the choices of two models, right (the right answers), confusion (how often each pair of a true and a chosen queue occurs), total_cost (the count of each kind of mistake times its cost), by_accuracy (what shipped: the model with the most right answers), by_cost (the model with the cheapest mistakes), and a demonstration. Runs alone.' },
    { path: 'python/src/mistake_cost/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the queues, the costs, six tickets with a chance for each queue, decide, expected_cost as shipped, and three checks. Prints NOT OK until expected_cost counts every possible mistake with its own cost.' },
    { path: 'python/src/mistake_cost/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every table against one made another way, from a full grid of the queues, every cost against one added up ticket by ticket, that a mistake without a cost is an error, that with one cost for every mistake the two ways to compare agree, how the choice follows the costs, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/tickets.json', role: 'fixture', language: 'json', source: ticketsFixture,
      description: 'The queues, the costs, the true queues, the choices of the two models, and the six tickets of the practice file exactly as the Python files define them; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: by right answers
        model A is picked, and by cost model B; model A files two outages as questions; a model
        that is never wrong has no cost; and every ticket is in the table once. Run your copy and
        compare its output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a mistake that counts as one, and costs sixty.
        Ticket 5 and ticket 17 are outages, and model A files both as questions. In the count of
        right answers they are 2 of 20. In minutes they are 120.
      </p>
      <p>
        <strong>What shipped, on the same tickets.</strong> Model A: 18 of 20 right, 90 percent,
        and mistakes that cost 120 minutes. Model B: 17 of 20 right, 85 percent, and mistakes
        that cost 40 minutes.
      </p>
      <p>
        <strong>How it was checked.</strong> Every table is compared with one made another way,
        from a full grid of the queues, and every cost with one added up ticket by ticket. Then
        5,000 seeded tickets, 272 of them outages, each with a chance for every queue that is
        right on average. To choose the most probable queue is right for 4,214 tickets, 84.3
        percent, files 147 of the 272 outages elsewhere, and makes mistakes that cost 14,155
        minutes. To choose the queue with the lowest expected cost is right for 4,056 tickets,
        81.1 percent, files 83 outages elsewhere and 234 other tickets as outages, and makes
        mistakes that cost 12,530 minutes. Compared by right answers the first way wins, and
        compared by cost the second. When every mistake has the same cost, the two ways decide
        alike for all 5,000 tickets.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the queues, the costs, the tickets, <code>right</code>,{' '}
        <code>confusion</code>, <code>total_cost</code>, two ways to pick a model, and a
        demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A tuple as a key.</strong> <code>{'COST[("outage", "question")]'}</code> looks
          a cost up by a pair of queues.
        </li>
        <li>
          <strong>zip makes the pairs.</strong> <code>zip(truth, chosen)</code> walks two lists
          side by side, and each pair it gives is ready to be a key.
        </li>
        <li>
          <strong>Counting with get.</strong>{' '}
          <code>counts[pair] = counts.get(pair, 0) + 1</code> starts a pair at zero the first
          time it is seen.
        </li>
        <li>
          <strong>items, and a pair taken apart in the for line.</strong>{' '}
          <code>for (true, queue), count in counts.items()</code> gives each key with its count,
          and takes the key apart at once.
        </li>
        <li>
          <strong>A lookup that may fail, on purpose.</strong>{' '}
          <code>cost[(true, queue)]</code> raises a <code>KeyError</code> for a mistake that has
          no cost. <code>get</code> with a default of zero would make that mistake free.
        </li>
        <li>
          <strong>max and min over a dictionary.</strong> <code>max(models, key=...)</code>{' '}
          gives the name of the model with the highest score, and <code>min</code> the name of
          the one with the lowest.
        </li>
        <li>
          <strong>A function without a name as the key.</strong>{' '}
          <code>{'lambda name: right(truth, models[name])'}</code> says what to compare the
          names by.
        </li>
        <li>
          <strong>A percent format.</strong> <code>{'{value:.0%}'}</code> writes 0.9 as 90%.
        </li>
        <li>
          <strong>A line built in a loop.</strong> A row of the table grows by one padded number
          for each queue, and <code>rstrip</code> takes the spaces off its end.
        </li>
        <li>
          <strong>assert with a message.</strong> Four facts about the result are checked before{' '}
          <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace the two models.</strong></p>
      <table>
        <thead><tr><th>step</th><th>model A</th><th>model B</th></tr></thead>
        <tbody>
          <tr><td>pairs of the same queue</td><td>4 + 6 + 8 = 18</td><td>6 + 5 + 6 = 17</td></tr>
          <tr><td>the other pairs</td><td>outage as question, twice</td><td>billing as question, once; question as outage, twice</td></tr>
          <tr><td>their cost</td><td>2 times 60</td><td>10, and 2 times 15</td></tr>
          <tr><td>in all</td><td>120 minutes</td><td>40 minutes</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The table keeps the true queue and the chosen
        queue apart, because the cost of a mistake depends on its direction: an outage among
        the questions is not a question among the outages. A mistake without a cost raises an
        error, so that a new queue cannot slip in for free. The right answers are printed beside
        the cost, because a cost alone hides how often a model is wrong. And{' '}
        <code>by_accuracy</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Count the kinds of mistakes, and then
        weigh them. The limits: the costs are a judgment, and the result follows them. At 10
        minutes for an outage among the questions, model A would be the cheaper one. Twenty
        tickets are few: two mistakes decide this comparison, and it needs more tickets before
        it is believed. A cost says nothing about a mistake that must never happen: that is a
        rule, and not a cost. The costs can also decide which queue is chosen, and not only
        which model: that is the practice variation. And when every mistake costs the same, all
        of this is the count of right answers again.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <MistakeCostViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own tickets at a reading pace: about thirty
          seconds in all. Each model has a table: a row is the true queue, and a column is the
          queue that the model chose. First the table of model A fills in, row by row: 18
          tickets on the diagonal, and 2 outages in the column of the questions, in a red
          frame. Then the table of model B, with 3 mistakes in two cells. Under the tables stand
          the right answers, 90 and 85 percent, and model A is marked as the one that was
          picked. Then the costs come: each cell with mistakes gets the minutes that one such
          mistake costs, and under each table stands the sum, 120 minutes and 40. Model B is
          marked as the one that is picked by cost. Lines at the bottom give both ways to
          compare and the result of the practice variation. In motion, a white ring closes on
          each cell that a line counts as the line comes: the diagonal for the right answers,
          and the mistakes for each sum of costs. Step through with the buttons. The figure
          rests for two minutes before it plays again, and the motion setting in the site
          header can slow or stop it. Every result comes from the same functions run in the
          browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Compare by right answers (what shipped)',
      preferWhen: 'Every mistake costs about the same, or nobody can say what a mistake costs.',
      cost: 'It took the model whose mistakes cost 120 minutes over the one whose mistakes cost 40.',
    },
    {
      name: 'A cost for each kind of mistake, and the total (this lesson)',
      preferWhen: 'Some mistakes are far worse than others, and somebody can put a number on them.',
      cost: 'The costs are a judgment, and the result follows them: with another cost for one kind of mistake, the other model wins.',
    },
    {
      name: 'A floor under the recall of one queue',
      preferWhen: 'One kind of mistake has to stay below a limit, whatever the others cost.',
      cost: 'A limit and no order: of two models that both pass it, it does not say which is better.',
    },
  ],
};

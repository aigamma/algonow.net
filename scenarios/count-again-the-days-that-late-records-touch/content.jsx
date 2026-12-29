import CodeBlock from '../../src/components/CodeBlock.jsx';
import LateRecordsViz from './visuals/LateRecordsViz.jsx';
import solutionSource from './python/src/late_records/solution.py?raw';
import starterSource from './python/src/late_records/starter.py?raw';
import answerSource from './python/src/late_records/practice_answer.py?raw';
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
        Orbit counts its support tickets by the day they were written, for a dashboard and
        for the training set of each day. A job runs every night and counts the day that has
        just ended. But a ticket from the mobile app can arrive late: the phone was offline,
        and the ticket comes a day or three days after it was written. The job as shipped
        counted each day once, on its own night, and never looked at it again. So every late
        ticket was in the store and in no total, and the totals had fewer mobile tickets
        than there were.
      </p>
      <p>
        <strong>The action to practice:</strong> count again the days that late records
        touch. The rule fits in three sentences:
      </p>
      <ul>
        <li>A job that runs at night asks what arrived since its last run, not what happened yesterday.</li>
        <li>Every day that those arrivals touch is counted again from all of its tickets, and the new total is written over the old one.</li>
        <li>Written over, and not added: so that a night that runs twice changes nothing.</li>
      </ul>
      <p>
        <strong>Input.</strong> Twelve tickets, each with its name, the day it was written,
        the day it arrived, and its source, and the five nights on which the job runs. All
        of it is inline.
      </p>
      <table>
        <thead><tr><th>ticket</th><th>written</th><th>arrived</th><th>as shipped</th><th>with the rule</th></tr></thead>
        <tbody>
          <tr><td>t1</td><td>day 1</td><td>day 1</td><td>counted on night 1</td><td>counted on night 1</td></tr>
          <tr><td>t3</td><td>day 1</td><td>day 2</td><td>never counted</td><td>night 2 counts day 1 again</td></tr>
          <tr><td>t4</td><td>day 1</td><td>day 4</td><td>never counted</td><td>night 4 counts day 1 again</td></tr>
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
        Change one behavior. Orbit's older store does not keep the day on which a ticket
        arrived, so a job there cannot ask what arrived since its last run. The usual way
        out is to count the last few days again every night. Change <code>night_job</code>{' '}
        so that it counts the day that has just ended and the two days before it, and writes
        each total over. The file below has the tickets, the nights, the store, the count,{' '}
        <code>night_job</code> as shipped, and four checks at the bottom; as shipped it
        counts only the day that has just ended, prints <code>NOT OK</code>, and stops.
      </p>
      <p>
        <strong>Expected result.</strong> counting the last 2 days again every night: 11 of 12 tickets are in a total
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          <code>range</code> runs from two days before the night to the night itself, and{' '}
          <code>max</code> keeps it from going back before day 1. There are three mistakes
          to look for. Without <code>max</code>, night 2 counts a day 0. Adding the new
          count to the old total makes every day grow from night to night. And emptying the
          dictionary first forgets the days that lie further back. The output shows what a
          look back costs and what it misses: a day is counted 12 times where the rule
          needed 8, and t4, which came three days late, is in no total. On the seeded stream
          of the measurement a look back of 2 days misses 2.27 percent of the tickets, one
          of 3 days 1.07 percent, and only one of 14 days misses nothing. Everything outside
          the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/late_records/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: twelve tickets and five nights, arrived_by (the store of a night), count, three jobs for one night (night_as_shipped, night_by_adding, night_by_the_rule), run, and a demonstration that prints what each night counts and the totals of all three. Runs alone.' },
    { path: 'python/src/late_records/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the same tickets and nights, night_job as shipped, and four checks. Prints NOT OK until night_job counts the last two days again and writes each total over.' },
    { path: 'python/src/late_records/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the totals of the rule against totals made another way on 60 seeded streams with nights that are skipped and tickets in any order, checks that a run of any night again changes nothing, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The measurement on a seeded stream of sixty days is in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/tickets.json', role: 'fixture', language: 'json', source: ticketsFixture,
      description: 'The twelve tickets, the five nights, and the look back of the practice variation exactly as the files define them; the animation runs the jobs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that as
        shipped 8 of 12 tickets are in a total and the late ones all come from the mobile
        app; that with the rule every ticket is in the total of its day; that adding gives
        the same totals when every night runs once; that a second run of a night changes
        nothing with the rule; that adding counts the arrivals of that night twice; and that
        a night that is skipped is made up for. Run your copy and compare its output with
        the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a total that is right on the night it is made
        and wrong a day later. Nothing fails: the job runs every night and finishes. The
        late tickets are in the store, and no total holds them.
      </p>
      <p>
        <strong>What shipped, on the same tickets.</strong> As shipped, 8 of 12 tickets are
        in a total, and the 4 that are not are all from the mobile app. With the rule, 12
        of 12, with 8 counts of a day where the job as shipped made 5.
      </p>
      <p>
        <strong>How it was checked.</strong> The totals of the rule are compared with totals
        made another way, in one pass over everything that has arrived, on 60 seeded
        streams, with nights that are skipped and tickets in any order. The measurement runs
        the jobs on a seeded stream of 12,194 tickets over 60 days. Of those, 1,260 arrive
        late, all of them from the mobile app. That stream is made up. As shipped, those
        1,260 are in no total: 10.3 percent of the tickets. Mobile tickets are 35.3 percent
        of the stream and 27.8 percent of the totals, and the worst day is short by 15.1
        percent. With the rule the totals are the truth, with 4.8 counts of a day a night
        and 8 at most. Adding gives the truth too, until a night runs twice: night 30 a
        second time adds 196 tickets again. When three nights are skipped, three days have
        no total at all as shipped, and with the rule the night after makes up for each. The
        limits are measured too. The rule needs the day of arrival in the store. A total can
        still change days later: on its own night it holds 89.7 percent of its tickets in
        the mean, and three days later 98.9. And a look back, which needs no day of arrival,
        has to reach 14 days to miss nothing here, and then reads two and a half times the
        tickets that the rule reads.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the tickets, the nights, <code>arrived_by</code>,{' '}
        <code>count</code>, three jobs for one night, <code>run</code>,{' '}
        <code>named</code>, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list of tuples, and four names in the line of a loop.</strong>{' '}
          <code>for name, written, arrived, source in store</code>.
        </li>
        <li>
          <strong>A function that changes the dictionary it is handed.</strong> A job writes{' '}
          <code>totals[day] = ...</code>, and the caller's dictionary has the new total.
        </li>
        <li>
          <strong>A set.</strong> <code>touched.add(written)</code> holds each day once,
          however many tickets touch it, and <code>sorted(touched)</code> gives the days in
          order.
        </li>
        <li>
          <strong>A chained comparison.</strong> <code>last &lt; arrived &lt;= night</code>{' '}
          is true for what arrived after the last run and up to this night.
        </li>
        <li>
          <strong>Written over, or added to.</strong>{' '}
          <code>totals[day] = count(store, day)</code> against{' '}
          <code>totals[written] = totals.get(written, 0) + 1</code>.
        </li>
        <li>
          <strong>A function handed over as a value.</strong>{' '}
          <code>run(TICKETS, NIGHTS, night_by_the_rule)</code> runs the same nights with any
          of the three jobs.
        </li>
        <li>
          <strong>One of two returned values, by its place.</strong>{' '}
          <code>run(...)[0]</code> is the totals alone.
        </li>
        <li>
          <strong>A copy of a dictionary.</strong> <code>dict(ruled)</code>, so that a
          second run can be compared with the first.
        </li>
        <li>
          <strong>zip over three lists.</strong> The table of nights walks the nights and
          the work of two jobs side by side.
        </li>
        <li>
          <strong>assert with a message.</strong> Six facts about the result are checked
          before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace three nights</strong> with the rule.</p>
      <table>
        <thead><tr><th>night</th><th>arrived since the last run</th><th>days touched</th><th>totals after the night</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>t1, t2</td><td>1</td><td>day 1: 2</td></tr>
          <tr><td>2</td><td>t3, t5, t6</td><td>1, 2</td><td>day 1: 3, day 2: 2</td></tr>
          <tr><td>4</td><td>t4, t11, t12</td><td>1, 4</td><td>day 1: 4, day 2: 3, day 3: 2, day 4: 2</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> What arrived, and not what happened yesterday,
        because the day a ticket was written says nothing about when the job can see it.
        Counted again from all the tickets of a day, because then the total is right
        whatever the job did before. Written over, because a job that may run twice has to
        give the same result twice. The night of the last run, because a night that is
        skipped has to be made up for by the next one. And what shipped stays in the file,
        because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> A job that works through time follows
        the order in which things arrive, and repairs whatever those arrivals change. The
        limits: the store has to keep the day of arrival. A total is never final, so a
        report or a training set that was built from an old total is stale until it is built
        again. And the night of the last run must be saved only after the totals are
        written, or a failure in between loses a night.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <LateRecordsViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. Two grids stand side by side. In each, a square is a
          ticket: its row is the day it was written, and its column the night it arrived.
          As shipped, the nights run one after another and each counts its own day: the
          squares on the night of their day are filled, and the four that stand further
          right get a red frame, because they are in no total. With the rule, each night
          fills the squares that arrived, and the total of every day they touch is counted
          again: the number beside a row changes from night to night until it is the number
          of its tickets. A list under each grid says what each night counted. Lines below
          tell what happens when a night runs twice or not at all, and give both results
          and the result of the practice variation. In motion, each square that a night
          counts fills from its middle as the night runs, and a ring closes on each late
          ticket: red as the job as shipped passes over it, green as the rule counts it.
          Step through with the buttons. The figure rests for two minutes before it plays
          again, and the motion setting in the site header can slow or stop it. Every result
          comes from the same functions in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Count each day once, on its own night (what shipped)',
      preferWhen: 'Never, where a record can arrive after its day: nothing fails, and the totals are short.',
      cost: 'On the seeded stream 10.3 percent of the tickets were in no total, all of them mobile: 27.8 percent of the totals where 35.3 is true.',
    },
    {
      name: 'Count again the days that arrivals touch, and write over (this lesson)',
      preferWhen: 'The store keeps the day on which a record arrived.',
      cost: '4.8 counts of a day a night in place of one, and totals that can still change days later.',
    },
    {
      name: 'Count the last few days again every night (the practice variation)',
      preferWhen: 'The store does not keep the day of arrival, and no record is later than a known number of days.',
      cost: 'A look back of 3 days still missed 1.07 percent of the tickets. One of 14 days missed nothing, with 13.6 counts of a day a night.',
    },
  ],
};

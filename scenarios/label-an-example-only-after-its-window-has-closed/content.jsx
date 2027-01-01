import CodeBlock from '../../src/components/CodeBlock.jsx';
import LabelWindowViz from './visuals/LabelWindowViz.jsx';
import solutionSource from './python/src/label_window/solution.py?raw';
import starterSource from './python/src/label_window/starter.py?raw';
import answerSource from './python/src/label_window/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit trains a model that says whether a support ticket will be escalated to an
        engineer. The training set was built from a snapshot: a ticket with an escalation on
        file was a yes, and every other ticket was a no. But an escalation comes days after a
        ticket is opened. A ticket opened two days ago had no escalation yet, and it got the
        same no as a ticket that was opened a month ago and never escalated.
      </p>
      <p>
        <strong>The action to practice:</strong> label an example only after its window has
        closed. The rule fits in three sentences:
      </p>
      <ul>
        <li>Every ticket gets the same window: its first 14 days.</li>
        <li>A ticket whose window has closed is a yes if it was escalated inside the window, and a no otherwise.</li>
        <li>A ticket whose window is still open has no label yet: it waits, whether it has been escalated or not, and it is counted.</li>
      </ul>
      <p>
        <strong>Input.</strong> Eight tickets, each with a name, the day it was opened, and
        the day it was escalated or <code>None</code>; the day of the snapshot; and the one
        escalation that came in during the month after it. All of it is inline.
      </p>
      <table>
        <thead><tr><th>ticket</th><th>days on file</th><th>as shipped</th><th>with the rule</th><th>why</th></tr></thead>
        <tbody>
          <tr><td>t2</td><td>27</td><td>no</td><td>no</td><td>its window has closed, without an escalation</td></tr>
          <tr><td>t3</td><td>25</td><td>yes</td><td>no</td><td>escalated 22 days after it was opened: after its window</td></tr>
          <tr><td>t6</td><td>11</td><td>no</td><td>not yet</td><td>its window is open; it was escalated the day after the snapshot</td></tr>
          <tr><td>t7</td><td>7</td><td>yes</td><td>not yet</td><td>its window is open: a yes that comes early waits too</td></tr>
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
        Change one behavior. Three tickets wait for their label. From which day on can each
        of them be labeled? Change <code>ready_on</code> so that it returns the first day on
        which the window of a ticket has closed, as text: the day the ticket was opened plus
        the days of the window. The file below has the tickets, the functions of the worked
        example, <code>ready_on</code> as shipped, and four checks at the bottom; as shipped
        it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> t6 can be labeled from 2026-04-03.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          A date plus a <code>timedelta</code> is a date, and <code>isoformat</code> turns it
          back into text. There are four mistakes to look for. Returning the date itself, and
          not its text, gives a value that prints like the right one and is not equal to it.
          Adding the window to the number of the day gives a March 34. A table of the lengths
          of the months, written by hand, forgets February 29. And a window written into the
          function ignores the one that was handed over. The library does all of this, so no
          date is worked out by hand. Everything outside the marked region is the practice
          file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/label_window/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: eight tickets, days_between, as_shipped (what shipped), label (the rule: 1, 0, or None for not yet), tally and changed, and a demonstration that labels the tickets both ways on the day of the snapshot and again a month later. Runs alone.' },
    { path: 'python/src/label_window/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the same tickets and label, ready_on as shipped, and four checks. Prints NOT OK until ready_on returns the first day on which a ticket can be labeled.' },
    { path: 'python/src/label_window/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks days_between against days counted one at a time on a calendar written out by hand, and label against a label made from the days of the window written out as text, shows that a label of the rule never changes at a later snapshot while a label as shipped does, checks the edges of the window to the day, and the practice variation with four wrong versions of it, and pins the animation fixtures to the solution. The measurement on a seeded history of 12,000 tickets is in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/tickets.json', role: 'fixture', language: 'json',
      description: 'The tickets, the day of the snapshot, the window, and what came later, exactly as solution.py defines them; the animation labels this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that days are
        counted across a month; that as shipped every ticket has a label; that with the rule
        three tickets wait; that an escalation after the window is a no; that an open window
        is not yet, also with an escalation; and that only a label as shipped changes later.
        Run your copy and compare its output with the expected output above; they must match
        line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a no that means not yet. Nothing looks wrong in
        the snapshot: every ticket has a label. The error shows only later, when the
        escalation comes in.
      </p>
      <p>
        <strong>What shipped, on the same tickets.</strong> As shipped, 8 labels, and a month
        later 1 of them has changed: t6, from no to yes. With the rule, 5 labels, and 0 of
        them have changed; the 3 that waited are 2 yes and 1 no.
      </p>
      <p>
        <strong>How it was checked.</strong> Days are compared with days counted one at a
        time on a calendar written out by hand, and the label with one made from the days of
        the window written out as text. The measurement labels a seeded history: 12,000
        tickets over 120 days, of which 1,322 are escalated at some time, half of them within
        4 days and 1,180 inside their window. The shares are made up. As shipped, 93 labels
        change from no to yes within a month, 85 of them among the 1,300 newest tickets.
        Those 1,300 read 10.1 percent yes, where 14.6 percent is true. And an old ticket has
        had more than 14 days: of the tickets of 60 days or more, 9.7 percent are a yes as
        shipped, and 8.6 percent inside their window. With the rule, 10,700 tickets have a
        label and 1,300 wait, and no label has changed a month later or 90 days later. In that history a new product was launched 20 days before the snapshot,
        and 26.4 percent of its 609 tickets are escalated inside their window. As shipped it
        reads 20.9 percent. The rule labels the 223 whose window has closed, and reads 24.7
        percent. The limits are measured too. One escalation in ten comes after the window,
        and is a no. A window of 30 days holds 99.6 percent of them, and makes 2,900 tickets
        wait. And when the record of an escalation is entered up to 5 days late, 4 of the
        10,700 labels still change; with 5 more days of waiting none does.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the tickets, <code>days_between</code>,{' '}
        <code>as_shipped</code>, <code>label</code>, three small helpers, and a
        demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list of tuples.</strong> <code>for name, opened, escalated in TICKETS</code>{' '}
          takes each ticket apart in the line of the loop.
        </li>
        <li>
          <strong>A day from its text.</strong> <code>date.fromisoformat("2026-03-31")</code>{' '}
          makes a date. Text cannot be subtracted, and a date can.
        </li>
        <li>
          <strong>One day less another.</strong> The result is a span of time, and its{' '}
          <code>.days</code> is a whole number: 29 from March 2 to March 31.
        </li>
        <li>
          <strong>None as a third answer.</strong> The label is 1, 0, or <code>None</code> for
          not yet. <code>None</code> and 0 both count as false, so the code asks{' '}
          <code>is None</code>, and never <code>if not answer</code>.
        </li>
        <li>
          <strong>A chain of returns.</strong> The first check that applies answers, so the
          order is part of the rule: the open window is asked before the escalation.
        </li>
        <li>
          <strong>raise for a record that cannot be true.</strong> An escalation before the
          opening is refused with a <code>ValueError</code>, and does not become a yes.
        </li>
        <li>
          <strong>get with a second argument.</strong> <code>LATER.get(name, escalated)</code>{' '}
          is the later escalation of a ticket, or the one that was already on file.
        </li>
        <li>
          <strong>Three names from one return.</strong> <code>yes, no, waiting = tally(...)</code>,
          and an underscore for a value that is not used.
        </li>
        <li>
          <strong>Padding in a formatted line.</strong> <code>{'{name:<8}'}</code> pads at the
          right and <code>{'{days:>4}'}</code> at the left, so the columns line up.
        </li>
        <li>
          <strong>join, and assert with a message.</strong> The names that changed become one
          line, and six facts about the result are checked before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace four tickets</strong> through <code>label</code>, on the day of the snapshot.</p>
      <table>
        <thead><tr><th>ticket</th><th>days on file</th><th>is the window open?</th><th>escalated inside it?</th><th>label</th></tr></thead>
        <tbody>
          <tr><td>t1</td><td>29</td><td>no: 29 is not under 14</td><td>yes: after 3 days</td><td>1</td></tr>
          <tr><td>t3</td><td>25</td><td>no</td><td>no: after 22 days</td><td>0</td></tr>
          <tr><td>t4</td><td>21</td><td>no</td><td>no escalation</td><td>0</td></tr>
          <tr><td>t7</td><td>7</td><td>yes: 7 is under 14</td><td>not asked</td><td>None</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The same window for every ticket, because a
        label can only be compared when every example had the same time to earn it: as
        shipped, an old ticket has had months to become a yes, and a new one has had days.
        The open window is asked first, because a yes that is taken early comes without the
        noes of the same days. <code>None</code> and not 0 for not yet, because a no is a
        claim, and not knowing is not one. Whole days, and a snapshot that holds every day
        before its own, so that a ticket has its label when all 14 days are on file. A
        refusal for an escalation before the opening, because a wrong record must not turn
        into a yes. And what shipped stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When the answer comes later than the
        question, a label needs a deadline, and an example needs to be older than the
        deadline. The limits: the window is a choice, and what comes after it is a no. The
        newest examples always wait, so the set is behind by the length of the window, and
        sees a change late. And a record that is entered late can still change a label.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <LabelWindowViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. Days run across, and each ticket has a row: a bar for its
          window of 14 days, from the day it was opened, and a dot where it was escalated. A
          line marks the snapshot. At the right, the labels that shipped are written in red
          and the labels of the rule in green: a yes or a no where the bar ends before the
          line, and not yet where the line cuts the bar. Then the line moves on a month. One
          more dot appears, on the row of t6, and a box marks the label that shipped and has
          changed. Lines at the bottom give both results and the result of the practice
          variation, with a mark at the day from which a waiting ticket can be labeled. In
          motion, the rows rise in one after another, the line of the snapshot grows down,
          each label rises in as it comes, and each window grows from the day its ticket was
          opened; rings close on the no of the youngest and of the oldest ticket with a no,
          where the line cuts each open window, on the no of t3 and on its dot after its
          window, and on each not yet. A month later the line glides on, a ring closes on the
          new dot of t6, the box closes in, and rings close on the labels of the three
          tickets that waited; the marks of the practice variation drop into their places.
          Step through with the buttons. The figure rests for two minutes before it plays
          again, and the motion setting in the site header can slow or stop it. Every result
          comes from the same functions in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'A label from whatever is on file (what shipped)',
      preferWhen: 'The answer is on file as soon as the example is: a rating that comes with the ticket.',
      cost: 'A no that means not yet: 93 of 12,000 labels changed within a month, and the 1,300 newest tickets read 10.1 percent yes where 14.6 percent was true.',
    },
    {
      name: 'A window that must close (this lesson)',
      preferWhen: 'The answer comes days later, and a label has to mean the same for every example.',
      cost: 'The newest examples wait: 1,300 of 12,000 here, so the set is two weeks behind. And an escalation after the window is a no: one in ten of them here. A window of 7 days makes 600 wait, and holds 68.8 percent of the escalations.',
    },
    {
      name: 'The window, and the early yeses too',
      preferWhen: 'Never for a training set, though every one of those labels is true.',
      cost: 'A new ticket can then come in as a yes and never as a no: the new product read 42.9 percent yes, where 26.4 percent was true.',
    },
  ],
};

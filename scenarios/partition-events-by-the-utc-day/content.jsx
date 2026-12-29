import CodeBlock from '../../src/components/CodeBlock.jsx';
import UtcDaysViz from './visuals/UtcDaysViz.jsx';
import solutionSource from './python/src/utc_days/solution.py?raw';
import starterSource from './python/src/utc_days/starter.py?raw';
import answerSource from './python/src/utc_days/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import eventsFixture from './python/fixtures/events.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s pipeline writes one file of conversations for each day, and the day was the
        first ten characters of the timestamp. The timestamps come from servers in three regions,
        each with its own offset from UTC. An event at 23:40 in New York is 04:40 on the next day in
        UTC, and it went into the file of the day before. The files of two days overlapped in time,
        the job that closes a day missed events that were still arriving, and one timestamp in
        another format made a file of its own.
      </p>
      <p>
        <strong>The action to practice:</strong> put each event in the day of one clock. The rule
        fits in three sentences:
      </p>
      <ul>
        <li>A timestamp is read with its offset, as a moment, and not as a text.</li>
        <li>The moment is moved to UTC, and the date there is its day.</li>
        <li>A timestamp without an offset names no moment: it is set aside with its reason, and never guessed at.</li>
      </ul>
      <p>
        <strong>Input.</strong> Twelve events, each an id and a timestamp as it was written. All of
        it is inline.
      </p>
      <table>
        <thead><tr><th>timestamps</th><th>events</th><th>what they are</th></tr></thead>
        <tbody>
          <tr><td>ending in +01:00</td><td>4</td><td>a server one hour ahead of UTC</td></tr>
          <tr><td>ending in -05:00</td><td>2</td><td>a server five hours behind</td></tr>
          <tr><td>ending in +09:00</td><td>2</td><td>a server nine hours ahead</td></tr>
          <tr><td>ending in Z or +00:00</td><td>2</td><td>UTC itself, written two ways</td></tr>
          <tr><td>without an offset</td><td>1</td><td>a time, and no clock to read it on</td></tr>
          <tr><td>03/04/2026 14:00</td><td>1</td><td>another format</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Expected output.</strong> <code>python solution.py</code> prints exactly this. The file holds its own
        input, so nothing else is needed. It needs Python 3.11 or newer, which reads the Z at the
        end of a timestamp:
      </p>
      <pre className="expected-output"><code>{expectedOutput}</code></pre>
    </>
  ),

  starter: (
    <>
      <p>
        Change one behavior. The office in Tokyo reads the daily file in the morning, and for it a
        day runs from its own midnight to its own midnight, nine hours ahead of UTC. The moments
        stay as they are: only the clock on which the day is read changes. As the practice file is
        written, <code>day_at</code> gives the day in UTC, whatever the hours are. Change it so that
        it gives the day on a clock that is that many hours ahead of UTC. The file below has the
        events, <code>moment</code> from the worked example, <code>day_at</code> as shipped, a{' '}
        <code>partition_at</code> that uses it, and four checks at the bottom; as shipped it prints{' '}
        <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>timedelta(hours=9)</code> is a length of time,{' '}
        <code>timezone(...)</code> makes a clock with that offset from it, and{' '}
        <code>astimezone</code> moves a moment onto a clock.
      </p>
      <p>
        <strong>Expected result.</strong> The ten events with a moment fall into two days in Tokyo,
        six on the fourth of March and four on the fifth.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          Two lines. The first makes a clock that is so many hours ahead of UTC, and the second
          moves the moment onto it and takes the date there. The moment itself does not change:
          it is one point in time, and the two clocks give it two names. On the clock of Tokyo,
          every event of the evening of the third is already on the fourth, so the ten events fall
          into two days and not three. There are three mistakes to look for: a clock that is always
          ahead, which is wrong for an office behind UTC; zero hours taken for no value, a trap
          of <code>or</code>, since zero counts as false; and whole hours only, which is wrong
          for the clocks that are a half hour off. A fixed number of hours is right only for a
          place that keeps one offset all year. Where clocks are changed in spring and autumn, the
          offset has to come from a table of time zones for each moment. Everything outside the
          marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/utc_days/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: twelve events with their timestamps, day_shipped (what shipped: the first ten characters), moment (the time in UTC that a timestamp names, or the reason why it names none), partition (the events of each UTC day in the order of time, and the events set aside), and a demonstration that prints the day of every event both ways and the files that each way makes. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/utc_days/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the events, moment, day_at as shipped, a partition_at that uses it, and four checks. Prints NOT OK until day_at gives the day on a clock that is a number of hours ahead of UTC.' },
    { path: 'python/src/utc_days/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the day as shipped, the moment of every timestamp or the reason why it has none, each day against one found another way by counting seconds on the digits of the text, the files of each day in the order of time, the limits of the rule, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/events.json', role: 'fixture', language: 'json', source: eventsFixture,
      description: 'The twelve events exactly as solution.py defines them, with the hours of the practice variation; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: by the day in UTC
        there are three files and as shipped four; six events are in another day than as shipped,
        and the two that are set aside are the ones named, each with its reason; and in the file of
        the fourth, e05 comes before e02, whatever the texts say. Run your copy and compare its
        output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is an event near midnight on a clock that is far from UTC.
        e02 was written at 23:40 on the third, five hours behind UTC. Its moment is 04:40 on the
        fourth. As shipped it is in the file of the third, which the job for that day had closed
        hours before the event took place.
      </p>
      <p>
        <strong>What shipped, on the same events.</strong> Four files, one of them named 03/04/2026
        after a timestamp in another format. Six of the ten events with a moment are in another day
        than their moment, and the event without an offset is filed as if its clock were known. By
        the day in UTC: three files in the order of time, and two events set aside.
      </p>
      <p>
        <strong>How it was checked.</strong> Every day is compared with one found another way: the
        seconds from the start of the year are counted from the digits of the text, without any
        clock. Then a seeded month of 30,000 events from servers with six offsets. What shipped
        makes 62 files where there are 30 days, and puts 5,620 of 29,539 events, 19 percent, in
        another day than their moment: none of the events stamped in UTC, 4.2 percent of those one
        hour ahead, and 37.1 percent of those nine hours ahead. The daily counts hide it, because as
        many events leave a day as come into it: a count is off by 15 events of 987 on average. The
        order shows it: of two events that follow each other in time, the texts are in the other
        order four times in ten.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: twelve events, what shipped, the moment of a timestamp, the
        partition, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>from and import.</strong> <code>from datetime import datetime, timezone</code>{' '}
          brings in two names from a module that comes with Python.
        </li>
        <li>
          <strong>A slice of a text.</strong> <code>stamp[:10]</code> is the first ten characters:
          what shipped.
        </li>
        <li>
          <strong>fromisoformat.</strong> <code>datetime.fromisoformat(stamp)</code> reads a
          timestamp with its offset, and raises <code>ValueError</code> for a text in another
          format.
        </li>
        <li>
          <strong>try and except.</strong> The reading is tried, and the error becomes a reason
          that is returned.
        </li>
        <li>
          <strong>tzinfo is None.</strong> A time that was read without an offset has no clock, and
          this is how the file asks.
        </li>
        <li>
          <strong>astimezone.</strong> <code>parsed.astimezone(timezone.utc)</code> is the same
          moment, read on the clock of UTC.
        </li>
        <li>
          <strong>date and isoformat.</strong> <code>when.date().isoformat()</code> is the day of a
          moment as a text such as 2026-03-04.
        </li>
        <li>
          <strong>Pairs that sort themselves.</strong> <code>sorted(found[day])</code> sorts pairs
          of a moment and an id by the moment first, and by the id for two events at one moment.
        </li>
        <li>
          <strong>sorted on a dictionary.</strong> <code>sorted(found)</code> gives its keys in
          order, here the days.
        </li>
        <li>
          <strong>strftime.</strong> <code>{"when.strftime('%m-%d %H:%M')"}</code> writes a moment
          in a chosen form.
        </li>
      </ol>
      <p><strong>Trace three events</strong> through both ways.</p>
      <table>
        <thead><tr><th>event</th><th>timestamp</th><th>day as shipped</th><th>moment in UTC</th><th>day in UTC</th></tr></thead>
        <tbody>
          <tr><td>e01</td><td>2026-03-03T22:15:00+01:00</td><td>2026-03-03</td><td>03-03 21:15</td><td>2026-03-03</td></tr>
          <tr><td>e02</td><td>2026-03-03T23:40:00-05:00</td><td>2026-03-03</td><td>03-04 04:40</td><td>2026-03-04</td></tr>
          <tr><td>e04</td><td>2026-03-04T08:05:00+09:00</td><td>2026-03-04</td><td>03-03 23:05</td><td>2026-03-03</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> One clock for the day means that the file of a day is
        the same wherever it is computed, and that a day is over at one moment for everybody. UTC is
        that clock because it has no changes in spring and autumn. A time without an offset is set
        aside and not taken for UTC, because a guess would be right for some servers and wrong for
        others, and nothing would show which. The events of a day are put in the order of time,
        since the order of the texts is not that order. And <code>day_shipped</code> stays in the
        file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Turn a timestamp into a moment before
        comparing, sorting, or grouping it. The limits: the day in UTC is nobody&apos;s own day. A
        report for an office wants the day of that office, which is the practice variation, and a
        fixed number of hours is right only where the clock is never changed. Events that are set
        aside have to be looked at, or the server that writes them corrected. An event can arrive
        after the file of its day was written, so the job that closes a day needs a rule for late
        arrivals. And a clock that is wrong on a server gives a wrong moment that looks right.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <UtcDaysViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own twelve events at a reading pace: about
          thirty-one seconds in all. The events stand in rows with their timestamps as written. A
          dot is drawn for each of the ten events that have a moment, on a clock of UTC with a line
          at each of two midnights; the rows are in the order of time, so the dots run down to the
          right. Then the day as shipped is written beside each row, in the color of that day, and
          six of them get a red outline: the first ten characters name another day than the moment.
          Then the day in UTC is written, and its colors change exactly where the dots cross a
          midnight. The two events without a moment get their reason. Lines at the bottom give the
          files of each way, and the last step gives the result of the practice variation. In
          motion, each dot comes in at the time its text names and glides by its offset to its
          moment in UTC, taking the color of the day it crosses into. Step through with the buttons.
          The figure rests for two minutes before it plays again, and the motion setting in the site
          header can slow or stop it. Every result comes from the same functions run in the browser
          and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The first ten characters of the text (what shipped)',
      preferWhen: 'Every timestamp is written on one clock by one system, so that the date in the text is the day.',
      cost: 'With several clocks, events near midnight are filed a day off: 19 percent of the simulated month, and 37 percent for a server nine hours ahead; and a text in another format becomes a file.',
    },
    {
      name: 'The day of the moment in UTC (this lesson)',
      preferWhen: 'Events come from several regions, and files, counts, and jobs need one meaning of a day.',
      cost: 'The day is nobody\'s own day, timestamps without an offset are set aside and have to be dealt with, and late events still need a rule.',
    },
    {
      name: 'The day on the clock of each region',
      preferWhen: 'The readers of a report think in their own day, such as the sales of a shop by the day of its city.',
      cost: 'One event can belong to different days in two reports, the days of two regions cannot be added up, and the changes of the clock in spring and autumn need a table of time zones.',
    },
  ],
};

import CodeBlock from '../../src/components/CodeBlock.jsx';
import StampUnitsViz from './visuals/StampUnitsViz.jsx';
import solutionSource from './python/src/stamp_units/solution.py?raw';
import starterSource from './python/src/stamp_units/starter.py?raw';
import answerSource from './python/src/stamp_units/practice_answer.py?raw';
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
        Orbit files every event of its assistant under the day it
        happened, for the counts of a day and for the training set of a
        day. The events come from three places: the service writes the
        time in seconds, the web client in milliseconds, and the export of
        the warehouse in microseconds. Each stamp is a plain number,
        counted from the first moment of 1970, and nothing in a number
        says which unit it is in. The pipeline that shipped read every
        stamp as seconds. The events of the service were filed right. The
        others went under days millions of days away, in files that no
        report opens. In the measurement below, 14,351 of 20,000 events
        were filed under a day on which they did not happen.
      </p>
      <p>
        <strong>The action to practice:</strong> read a timestamp in the
        unit that fits the window. The rule fits in three sentences:
      </p>
      <ul>
        <li>A time has to lie in a window: here from the launch of the product to the end of the batch.</li>
        <li>A stamp is read in the one unit that puts it inside the window.</li>
        <li>A stamp that no unit puts there, or more than one, is set aside and not guessed.</li>
      </ul>
      <p>
        <strong>Input.</strong> Ten events, each with an id, a source and
        a stamp, and a window from the first day of 2024 to the third day
        of 2026. The batch is the last two days of the window. All of it
        is inline.
      </p>
      <table>
        <thead><tr><th>source</th><th>events</th><th>a stamp</th><th>digits before the point</th></tr></thead>
        <tbody>
          <tr><td>api</td><td>1, 4, 8</td><td>1767225600.5</td><td>10: seconds</td></tr>
          <tr><td>web</td><td>2, 5, 9</td><td>1767225660000</td><td>13: milliseconds</td></tr>
          <tr><td>export</td><td>3, 7</td><td>1767225720000000</td><td>16: microseconds</td></tr>
          <tr><td>web</td><td>6</td><td>0</td><td>a clock that was never set</td></tr>
          <tr><td>api</td><td>10</td><td>1767322800000</td><td>13: the api after an upgrade</td></tr>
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
        Change one behavior. The api wrote its stamps in seconds and,
        after an upgrade, in milliseconds. The rule reads both, since it
        reads the unit from each stamp. But somebody should hear that a
        source changed its unit. As shipped, <code>units_of</code> keeps
        one unit for each source, that of its last stamp, so the change
        does not show. Change <code>units_of</code> so that it gives, for
        each source, a list of every unit that the source wrote: each
        unit once, in the order in which the units first came.{' '}
        <code>seen.setdefault(source, [])</code> gives the list that is
        kept under a source, and puts an empty one there first when there
        is none. The file below has three checks at the bottom; as shipped
        it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> 1 source writes more than one unit: api
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          <code>seen.setdefault(source, [])</code> does two things in one
          call: it puts an empty list under a source that has none, and
          it gives back the list that is there. <code>unit not in</code>{' '}
          that list asks whether the unit came before, and{' '}
          <code>append</code> puts it at the end when it did not. So the
          list of the api reads seconds, milliseconds: the order tells
          which unit came first. A set would hold each unit once too, but
          it has no order of its own, and the names in it can print in
          another order on the next run. A stamp that is refused is
          skipped before the list is asked for, so a source without any
          unit has no entry. On two seeded days in the order of time,
          5,660 events, every source had one unit. With the 1,369 stamps
          of the api on the second day written in milliseconds, the
          answer gave the api both units, and as shipped it had only the
          last. Everything outside the marked region is the practice file
          unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/stamp_units/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own ten events and its window. Runs alone.' },
    { path: 'python/src/stamp_units/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until units_of gives each source a list of every unit that it wrote.' },
    { path: 'python/src/stamp_units/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function by hand and on stamps made for one purpose each, both ends of the window in every unit among them, holds the unit of the rule against a second way to find it, and checks the practice variation with six wrong versions of it and four right ones written another way. The same functions on a seeded week of 20,000 events are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/events.json', role: 'fixture', language: 'json', source: eventsFixture,
      description: 'The window, the units and the ten events as the file defines them, and the events of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        as shipped 3 events are filed under a day of the batch, 6 under
        later days and 1 under an earlier one; that with the rule 9 are
        filed under days 20454 and 20455, five and four, and the event
        with the zero is set aside; that as shipped no stamp is refused;
        that a stamp in milliseconds is read as a thousandth of itself;
        that the last stamp of the api is read as milliseconds; that the
        end of the window is outside it; and that the input is as it was.
        Run your copy and compare its output with the expected output
        above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> has no error in it. A number of
        milliseconds is a valid number of seconds: it only means a moment
        56,000 years from now. The event is written, to a file for that
        day, and the pipeline reports that it handled every event. The
        counts of a day are short, and nothing says so, since nobody
        opens the file of a day that far away.
      </p>
      <p>
        <strong>What shipped, on the same input.</strong> Read as
        seconds, the three stamps of the api that are in seconds land on
        days 20454 and 20455, the days of the batch. Six stamps land on
        days from 20454000 on, and the zero on day 0, the first day of
        1970. With the rule three stamps are read as seconds, four as
        milliseconds and two as microseconds: 9 of 10 events are filed
        under the days of the batch, and the zero, which no unit puts
        inside the window, is set aside.
      </p>
      <p>
        <strong>How it was checked.</strong> On a seeded week of 20,000
        events: 9,920 from the api in seconds, 6,043 from the web client
        in milliseconds and 4,037 from the export in microseconds. From
        the fifth day on the api writes milliseconds, and 168 events have
        a clock that is wrong. The events are made up. Read as seconds,
        5,649 events were filed under the day they happened and 14,351
        under another day. With the rule all 19,832 events with a right
        clock were filed under their day, and 126 were set aside: 71
        stamps that were never set, 35 from a clock twenty years behind
        and 20 from one far ahead. A second way to find the unit, by the
        number of digits, agreed on every stamp that the rule read.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the window, the units and the ten
        events, <code>as_seconds</code>, <code>in_window</code>,{' '}
        <code>filed</code>, <code>moment</code>, <code>told</code>,{' '}
        <code>counted</code>, and a demonstration. Here is its Python,
        construct by construct.
      </p>
      <ol>
        <li>
          <strong><code>for unit, per_second in UNITS</code></strong>{' '}
          walks a tuple of pairs and takes each pair apart in the line of
          the loop. The units are written once, as a table.
        </li>
        <li>
          <strong><code>stamp / per_second</code></strong>: one slash
          divides and gives a number with a point.{' '}
          <code>seconds // DAY</code>, with two slashes, divides and
          rounds down, and <code>int(...)</code> makes a whole number of
          it.
        </li>
        <li>
          <strong><code>if start &lt;= seconds &lt; end</code></strong>{' '}
          asks two things in one line: not before the start, and before
          the end.
        </li>
        <li>
          <strong><code>if len(fits) != 1: raise ValueError(...)</code></strong>{' '}
          refuses a stamp that fits in no unit, and one that fits in two.
        </li>
        <li>
          <strong><code>return fits[0]</code></strong> gives back a pair,
          and <code>seconds, unit = read(stamp)</code> takes it apart.
        </li>
        <li>
          <strong><code>def in_window(stamp, start=START, end=END)</code></strong>{' '}
          gives the window a value for when none is handed over.
        </li>
        <li>
          <strong><code>try</code> and <code>except ValueError</code></strong>{' '}
          catch a refusal, and <code>continue</code> goes on with the
          next event. Any other error still stops the file.
        </li>
        <li>
          <strong><code>days.setdefault(day, []).append(number)</code></strong>{' '}
          puts an id into the list of its day, and makes the list first
          when the day is new.
        </li>
        <li>
          <strong><code>filed(EVENTS, as_seconds)</code></strong> hands
          the function that reads a stamp over as a value. Inside,{' '}
          <code>read(stamp)</code> calls whichever one was given.
        </li>
        <li>
          <strong><code>datetime.fromtimestamp(seconds, timezone.utc)</code></strong>{' '}
          turns seconds into a date and a time in UTC, and{' '}
          <code>strftime</code> writes it in a fixed form.
        </li>
        <li>
          <strong><code>{'{source:<8}'}</code></strong> inside an
          f-string pads a text to a width of 8.
        </li>
      </ol>
      <p><strong>Trace the second event both ways.</strong> Its stamp is 1767225660000, from the web client.</p>
      <table>
        <thead><tr><th></th><th>read as</th><th>in seconds</th><th>inside the window</th><th>day</th></tr></thead>
        <tbody>
          <tr><td>as shipped</td><td>seconds</td><td>1767225660000</td><td>not asked</td><td>20454000</td></tr>
          <tr><td>with the rule</td><td>seconds</td><td>1767225660000</td><td>no, after its end</td><td></td></tr>
          <tr><td></td><td>milliseconds</td><td>1767225660</td><td>yes</td><td>20454</td></tr>
          <tr><td></td><td>microseconds</td><td>1767225.66</td><td>no, before its start</td><td></td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> A number has no unit, so
        the unit has to come from what is known about the time: it lies
        between the launch and the end of the batch. The window is two
        years wide, and its end is less than a thousand times its start,
        so no number can fit it in two units. The rule still asks for
        exactly one fit and not for the first, since a wider window would
        let a stamp fit twice, and then the rule cannot tell which unit
        it is. A stamp that fits in no unit is set aside and counted,
        since any day it could be filed under would be a guess. And the
        unit is read from each stamp, not from its source: the last stamp
        of the api came in milliseconds, and it is read as that.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When a value does
        not say what it means, let a range that it must lie in decide,
        and refuse what fits nowhere. The limit is the window itself. In
        the measurement 42 stamps came from a clock thirty days behind:
        they lie inside the window, and the rule filed them under a
        wrong day. A narrower window catches more of them and refuses
        more late events with a right clock. A fourth unit, nanoseconds,
        is one more pair in the table. The seconds are a number with a
        point, which holds a time of today to about a quarter of a
        microsecond. And a date is asked for only after the window has
        been checked: Python's documentation says that{' '}
        <code>fromtimestamp</code> can stop with an{' '}
        <code>OverflowError</code> or an <code>OSError</code> for a time
        that the platform cannot turn into a date, and that the range is
        commonly 1970 through 2038.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <StampUnitsViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. Each event has a line: its id, its
          source, and its stamp as it was written. In red, as shipped,
          every stamp is read as seconds: the column shows the day each
          event is filed under, in red with a red box when it is no day
          of the batch. Under the events stands the first moment of the
          batch in the three units, and then the window of the rule. Then
          the rule, in green: for each stamp its unit, its moment and its
          day, with a green box, and the zero is set aside. Amber shows
          the practice variation, the units that each source wrote. Three
          lines give the results. In motion, each event, its day as shipped
          and its reading of the rule rise into their lines one after
          another, each box with its line. Step through with the buttons.
          The figure rests for two minutes before it plays again, and the
          motion setting in the site header can slow or stop it. Every
          result comes from the same functions in the browser and is
          compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Every stamp as seconds (what shipped)',
      preferWhen: 'Every source writes seconds, and that is checked where the events come in and not assumed.',
      cost: 'On the seeded week 14,351 of 20,000 events were filed under a day on which they did not happen, none of them a day of the week, and no event was refused.',
    },
    {
      name: 'The unit that puts the stamp inside the window (this lesson)',
      preferWhen: 'Sources write different units or may change them: all 19,832 events with a right clock were filed under their day, and 126 stamps of a wrong clock were set aside.',
      cost: 'A clock that is wrong inside the window is not noticed: 42 stamps from a clock thirty days behind were filed under a wrong day. And the window has to be narrower than a thousand times its start.',
    },
    {
      name: 'A table that gives each source its unit',
      preferWhen: 'The sources are few and are told to say so before they change: in a week without a change the table was right for all 19,832 events with a right clock.',
      cost: 'The api changed its unit on the fifth day, and the table filed 4,187 of its events under a wrong day; and it refuses nothing, so the 168 stamps of a wrong clock were filed too.',
    },
  ],
};

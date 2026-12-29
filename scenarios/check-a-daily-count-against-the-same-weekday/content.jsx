import CodeBlock from '../../src/components/CodeBlock.jsx';
import SameWeekdayViz from './visuals/SameWeekdayViz.jsx';
import solutionSource from './python/src/same_weekday/solution.py?raw';
import starterSource from './python/src/same_weekday/starter.py?raw';
import answerSource from './python/src/same_weekday/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import countsFixture from './python/fixtures/counts.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s pipeline writes one file of support tickets a day, and
        the fine-tuning and evaluation sets are cut from those files. A
        check pages the engineer on call when a day has fewer than 70 in
        100 of the tickets of the day before. Support is quiet at the
        weekend, so the check fired every Saturday, and people stopped
        reading it. Then a Monday lost half its tickets, and no page came:
        a Monday that follows a quiet Sunday can hardly look low. In the
        measurement below the check fired on 474 plain days in ten years,
        428 of them Saturdays, and it missed every one of the 36 Mondays
        that lost records.
      </p>
      <p>
        <strong>The action to practice:</strong> hold a day against days of
        its own weekday. The rule fits in three sentences:
      </p>
      <ul>
        <li>What to expect of a day is the median of the last five days that have its weekday.</li>
        <li>A day is off when it has fewer than 70 in 100 of that.</li>
        <li>A day without five such days behind it is not judged.</li>
      </ul>
      <p>
        <strong>Input.</strong> Six weeks of counts, one a day, from Monday
        the fifth of January 2026 on. All of it is inline.
      </p>
      <table>
        <thead><tr><th>week from</th><th>Mon</th><th>Tue</th><th>Wed</th><th>Thu</th><th>Fri</th><th>Sat</th><th>Sun</th></tr></thead>
        <tbody>
          <tr><td>2026-01-05</td><td>1128</td><td>1087</td><td>1036</td><td>1000</td><td>923</td><td>386</td><td>308</td></tr>
          <tr><td>2026-01-12</td><td>1136</td><td>1100</td><td>1067</td><td>1024</td><td>950</td><td>371</td><td>306</td></tr>
          <tr><td>2026-01-19</td><td>1142</td><td>1048</td><td>1019</td><td>1015</td><td>934</td><td>382</td><td>294</td></tr>
          <tr><td>2026-01-26</td><td>1147</td><td>1065</td><td>1041</td><td>994</td><td>964</td><td>390</td><td>308</td></tr>
          <tr><td>2026-02-02</td><td>1119</td><td>1110</td><td>1026</td><td>1033</td><td>959</td><td>372</td><td>305</td></tr>
          <tr><td>2026-02-09</td><td>582</td><td>1087</td><td>1071</td><td>1031</td><td>928</td><td>380</td><td>295</td></tr>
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
        Change one behavior. A count can be wrong the other way: a file
        that is loaded twice gives a day twice its tickets, and every
        number that is made from that day is wrong. As shipped,{' '}
        <code>off</code> looks for a count that is too low, and the last
        Thursday, with 2062 tickets where 1015 are expected, goes through.
        Change <code>off</code> so that a count over 140 in 100 of what is
        expected is off as well. A day with nothing to expect is still not
        off. The file below has the counts and six checks at the bottom; as
        shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> the check fires on 2026-02-09 Mon and 2026-02-12 Thu
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The test for <code>None</code> now stands alone and comes first.
          That matters: in Python <code>and</code> binds before{' '}
          <code>or</code>, so a test for <code>None</code> that is joined
          with <code>and</code> to the first comparison alone would leave
          the second one to multiply <code>None</code> by 140, and the file
          would stop with a <code>TypeError</code>. The two comparisons are
          in whole numbers, and each is strict: 1400 where 1000 are
          expected is not off, and 1401 is. In the measurement, ten days a
          year were loaded twice. The file as shipped found none of the
          100, and the answer found all of them. The price: the answer
          also called 27 plain days in ten years too high. 26 of those
          stand after three low days of their weekday in five weeks, where
          the median itself is low. Everything outside the marked region is
          the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/same_weekday/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own six weeks of counts. Runs alone.' },
    { path: 'python/src/same_weekday/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until off calls a count that is too high off as well.' },
    { path: 'python/src/same_weekday/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function by hand and on small lists of counts made for one purpose each, holds what the rule expects against a second calculation, and checks the practice variation with seven wrong versions of it. The same checks on ten seeded years of counts are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/counts.json', role: 'fixture', language: 'json', source: countsFixture,
      description: 'The start, the names of the weekdays, the limits, the number of weeks and the counts as the files define them, with the counts of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        the rule fires on the Monday that lost half its tickets and on no
        other day, and that the check as shipped does not fire on it; that
        a day with too little history, and the first day of all, have
        nothing to go by; that what the rule expects of that Monday is the
        middle one of the five Mondays before it, 1136; that 699 where
        1000 are expected is off and 700 is not; that every seventh day
        back is taken; and that the first and the last day have the right
        date and weekday. Run your copy and compare its output with the
        expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is an alert that is right about
        the numbers and wrong about the day. A Saturday does have fewer
        than 70 in 100 of the tickets of a Friday, every week. So the check
        fired every week, and a page that comes every week is a page that
        nobody reads. And the day it was built for went through in
        silence: the Monday had 582 tickets where about 1,100 are usual,
        and 582 is 190 in 100 of the 305 tickets of the Sunday before it.
      </p>
      <p>
        <strong>What shipped, on the same counts.</strong> As shipped the
        check fires on 6 of the 42 days, every one a Saturday, and not on
        the Monday. With the rule it fires on one day, the Monday, which
        has 582 tickets where 1136 are expected: 51 in 100. The last
        Saturday has 380 where 382 are expected, and is no alert.
      </p>
      <p>
        <strong>How it was checked.</strong> The measurement judges ten
        seeded years of counts with the same functions: 3,640 days, of
        which 240 lost between 40 and 65 in 100 of their records and 80 are
        holidays with about 45 in 100 of their tickets. The counts are made
        up. Held against the day before, the check found 188 of the 240
        days that lost records, 42 of them Saturdays, where it fires
        anyway. It missed all 36 Mondays, and it fired on 474 plain days.
        Held against the same weekday, it found all 240 and fired on no
        plain day; with two other seeds it found 239 and 238 of 240, again
        with no plain day. It also fired on all 80 holidays.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the start, the limit and the
        counts, <code>yesterday</code>, <code>same_weekday</code>,{' '}
        <code>off</code>, <code>alerts</code>, <code>named</code>, and a
        demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong><code>counts[day - 7 * weeks:day:7]</code></strong> is a
          slice with a step: from the day five weeks before, up to the day
          itself and not including it, every seventh item. Seven days apart
          is the same weekday.
        </li>
        <li>
          <strong><code>if day &lt; 7 * weeks: return None</code>.</strong>{' '}
          The guard is needed. A place below zero counts from the end of a
          list in Python, so for an early day the slice would start
          somewhere near the end and give no days, or the wrong ones,
          without an error. <code>None</code> says that there is nothing to
          go by.
        </li>
        <li>
          <strong><code>statistics.median(...)</code></strong> gives the
          middle one of the sorted values. Of an even number of values it
          gives the mean of the two in the middle.
        </li>
        <li>
          <strong><code>expected is not None and count * 100 &lt; expected * LOW</code>.</strong>{' '}
          <code>and</code> stops at its first part when that is false, so
          nothing is ever multiplied by <code>None</code>. The comparison
          is in whole numbers: no division, and no rounding.
        </li>
        <li>
          <strong><code>alerts(COUNTS, yesterday)</code></strong> hands a
          function over as a value, without brackets after its name.
          Inside, <code>expect(counts, day)</code> calls whichever one was
          handed over.
        </li>
        <li>
          <strong><code>for day, count in enumerate(counts)</code></strong>{' '}
          gives the place and the item together.
        </li>
        <li>
          <strong><code>datetime.date.fromisoformat(START) + datetime.timedelta(days=day)</code></strong>{' '}
          reads a date from its text and adds days to it. <code>date.weekday()</code>{' '}
          gives 0 for a Monday and 6 for a Sunday, which is a place in{' '}
          <code>NAMES</code>.
        </li>
        <li>
          <strong><code>named(day).split()[1]</code></strong> cuts a text at
          its blanks and takes the second piece, the weekday.{' '}
          <code>if weekday not in days</code> then asks a list whether it
          holds an item.
        </li>
        <li>
          <strong><code>"ALERT" if off(count, before) else "-"</code></strong>{' '}
          is a choice between two values in one expression.
        </li>
        <li>
          <strong><code>{'{named(day):<16}'}</code>, <code>{'{count:>6}'}</code> and <code>{'{COUNTS[day] / usual:.0%}'}</code></strong>{' '}
          in an f-string put a value at the left of 16 places or at the
          right of 6, and write a share as a percentage without decimals.
        </li>
      </ol>
      <p><strong>Trace the rule on the last Monday,</strong> which is day 35 and has 582 tickets.</p>
      <table>
        <thead><tr><th>step</th><th>what it gives</th></tr></thead>
        <tbody>
          <tr><td>the slice from day 0 up to day 35, every seventh item</td><td>1128, 1136, 1142, 1147, 1119</td></tr>
          <tr><td>sorted</td><td>1119, 1128, 1136, 1142, 1147</td></tr>
          <tr><td>the middle one, which is what to expect</td><td>1136</td></tr>
          <tr><td>100 times the count, against 70 times what to expect</td><td>58,200 is less than 79,520: off</td></tr>
          <tr><td>the same against the 305 of the day before</td><td>58,200 is not less than 21,350: not off</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The median and not the mean:
        one bad Monday among the five pulls a mean down and leaves the
        median where it was. With the mean the check found 232 of the 240
        days. Five weeks: with three or four it found 234, and with eight
        it was slow when the counts grew by 0.3 in 100 a day, 231 of 240
        against 235, since what was usual two months ago is too little
        today. The same weekday of last week alone found 216: of the 24
        days it missed, 23 stand a week after a bad day or a holiday. And
        never the mean of the seven days before, which looks like the
        careful version of the day before: it is a level that no weekend
        reaches, and it fired on every one of the 963 plain Saturdays and
        Sundays. A day with too little history gets <code>None</code> and
        no verdict, since a verdict from the wrong days is worse than
        none.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Compare a day with
        the same day of earlier cycles, whatever the cycle is: a weekday, an
        hour of the day, a day of the month. The limits: a holiday is no
        weekday like the others, and the rule fired on all 80; that needs a
        calendar, or an engineer who knows. It needs five weeks before it
        can judge. A fault that comes back on one weekday for three weeks
        moves the median: the rule found 212 of 235 such days. A change
        that stays is flagged for three weeks and then taken for usual,
        which is right for a product that lost users and wrong for a
        source that broke for good. With noisier counts it found 229 of
        240 and fired on 9 plain days. The limit of 70 in 100 fits these
        counts: at 60 it found 211, and at 85 it fired on 35 plain days.
        And the counts are made up.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <SameWeekdayViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. Six weeks of counts stand as bars, a week after a week,
          with the letter of the weekday under each. In red, as shipped, a mark comes
          under every day that has fewer than 70 in 100 of the day before: six Saturdays,
          and not the Monday that lost half its tickets. Then the rule: the five Mondays
          before light up, a green line shows what they make the rule expect and a broken
          line its limit, and the Monday ends under it and gets a green mark. The last
          Saturday, held the same way, ends above its limit. Amber shows the practice
          variation, a Thursday that was loaded twice. Three lines give the results. In
          motion, each bar grows from the line it stands on as the letter of its weekday
          rises in, each red mark grows from its middle, the days that the rule looks at
          grow lit one after another, each line is drawn from its left, and rings close
          on the place under the Monday where no red mark comes, on its green mark, on
          the red mark of the last Saturday, and on the Thursday of the practice
          variation. Step through with the buttons. The figure rests for two minutes
          before it plays again, and the motion setting in the site header can slow or
          stop it. Every result comes from the same functions in the browser and is
          compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The day before (what shipped)',
      preferWhen: 'The source is as busy on a Sunday as on a Friday, and the check has to work from the second day on.',
      cost: 'With counts that have the shape of a week it fired on 474 plain days in ten years, 428 of them Saturdays, and all 36 Mondays that lost records went through.',
    },
    {
      name: 'The median of the last five days of the same weekday (this lesson)',
      preferWhen: 'The counts have the shape of a week, and a bad day is rare: all 240 days that lost records were found, and no plain day was flagged.',
      cost: 'Five weeks before it can judge a day, an alert on every holiday, and a fault that comes back on one weekday for three weeks is found 212 times of 235.',
    },
    {
      name: 'The same median, with the days on which the check fired left out of the history',
      preferWhen: 'Faults come back: it found all 235 days of a fault that returned on its weekday for three weeks, where the rule found 212.',
      cost: 'It never takes a change that stays for usual: after the counts dropped to 60 in 100 for good it fired on 967 of 2,001 plain days, where the rule fired on 152 and was quiet after three weeks.',
    },
  ],
};

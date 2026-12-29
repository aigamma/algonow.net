import CodeBlock from '../../src/components/CodeBlock.jsx';
import TwoChoicesViz from './visuals/TwoChoicesViz.jsx';
import solutionSource from './python/src/two_choices/solution.py?raw';
import starterSource from './python/src/two_choices/starter.py?raw';
import answerSource from './python/src/two_choices/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import burstFixture from './python/fixtures/burst.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit runs its model on several replicas, behind balancers that share one
        report of the loads: how many requests each replica holds. The report is
        written again every few seconds. Every balancer sent every request to the
        replica that the report called the least busy. So until the next report all
        of them sent everything to the same replica, and it drowned while the others
        stood idle. In the measurement below, requests waited 19.85 ticks in the mean
        this way, where a replica picked blindly at random made them wait 7.65.
      </p>
      <p>
        <strong>The action to practice:</strong> send a request to the less busy of
        two replicas. The rule fits in three sentences:
      </p>
      <ul>
        <li>For each request, pick two replicas at random.</li>
        <li>Send it to the one of the two that the report calls the less busy.</li>
        <li>The first of the two wins a tie, and the report is used as it is.</li>
      </ul>
      <p>
        <strong>Input.</strong> A report of four replicas, and a burst of eight
        requests that come in before the next report. All of it is inline.
      </p>
      <table>
        <thead><tr><th>replica</th><th>in the report</th><th>after the burst, as shipped</th><th>after the burst, with the rule</th></tr></thead>
        <tbody>
          <tr><td>r1</td><td>2</td><td>2</td><td>5</td></tr>
          <tr><td>r2</td><td>0</td><td>8</td><td>5</td></tr>
          <tr><td>r3</td><td>3</td><td>3</td><td>3</td></tr>
          <tr><td>r4</td><td>1</td><td>1</td><td>1</td></tr>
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
        Change one behavior. A balancer knows one thing that the report does not:
        what it has sent itself since the report was written. As the practice file
        is written, <code>less_busy</code> looks at the report alone. Change it so
        that a replica counts for what the report says plus what this balancer has
        sent it since. The first of the two still wins a tie, and the comparison
        changes neither the report nor the count of the sends. The file below has
        the report, the burst, <code>less_busy</code> as shipped, a{' '}
        <code>by_the_rule</code> that counts the sends, and four checks at the
        bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> after the burst: r1 4, r2 4, r3 4, r4 2; the busiest holds 4
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One line changes: each side of the comparison is now a sum. The same pairs
          are drawn, and the fifth and the seventh request go another way, because r1
          has got two requests by then and r2 three. The mistake to look for is to
          add the sends into the report itself: the report then says something that
          nobody wrote, and the next comparison counts the sends twice. In the
          measurement this change took the mean wait from 2.02 ticks to 1.70 with 4
          balancers, and to 1.29 with one. Everything outside the marked region is
          the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/two_choices/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own report and burst. Runs alone.' },
    { path: 'python/src/two_choices/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until a replica counts for the report and for what was sent since.' },
    { path: 'python/src/two_choices/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the report of the lesson and on small inputs made for one purpose each, and checks the practice variation with four wrong versions of it. The same functions in a seeded run of replicas behind balancers are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/burst.json', role: 'fixture', language: 'json', source: burstFixture,
      description: 'The report and the burst as the files define them, and the sixteen numbers that the seeded generator gives for the burst; the animation draws with these numbers, and a test pins them to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        the report is as it was written; that as shipped every request goes to one
        replica; that the rule leaves the busiest replica with fewer requests than
        what shipped; that no request is lost; that the same seed gives the same
        draws; that the first of two wins a tie, in both pickers; that the two
        replicas of a pair are different ones; and that a replica that is alone is
        picked twice. Run your copy and compare its output with the expected output
        above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a balancer that does what it was told
        with what it knows. The report was right when it was written, and every
        request did go to the least busy replica of that report. What went wrong is
        that every balancer asked the same old report the same question, and got the
        same answer until the next report.
      </p>
      <p>
        <strong>What shipped, on the same burst.</strong> As shipped r2 gets all 8
        requests and holds 8. With the rule it gets the 5 that drew it, and the
        busiest replica holds 5.
      </p>
      <p>
        <strong>How it was checked.</strong> The measurement is a seeded run: 8
        replicas that each work on 4 requests at a time, for 6,000 ticks, behind 4
        balancers. Nine requests in ten need 1 to 8 ticks of work and the tenth needs
        20 to 60, and the report is written every 10 ticks. All of it is made up.
        With the least busy of all, a request waited 19.85 ticks in the mean and the
        longest line was 30. With the less busy of two it waited 2.02 ticks, and the
        longest line was 9. A replica picked at random gave 7.65 and the replicas in
        turn 4.30: both are blind to the load, and both beat the least busy of all by
        an old report. With a report written every tick the least busy of all and
        the less busy of two are alike, 0.77 and 0.68; with one every 30 ticks they
        are 71.67 and 4.90. And for the burst of this page with the seeds 0 to 999,
        the busiest replica held 5 most often, 4 in 271 runs, and 8, as it did as
        shipped, in 7.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the report, the burst, a seed,{' '}
        <code>least_of_all</code>, <code>two_at_random</code>, <code>less_busy</code>,{' '}
        <code>as_shipped</code>, <code>by_the_rule</code>, <code>loads</code>,{' '}
        <code>told</code>, and a demonstration. Here is its Python, construct by
        construct.
      </p>
      <ol>
        <li>
          <strong><code>min</code> with a key.</strong>{' '}
          <code>min(report, key=report.get)</code> walks over the names of the
          dictionary and gives the one for which <code>report.get</code> is the
          smallest. The first one wins a tie.
        </li>
        <li>
          <strong>A generator with a seed.</strong> <code>random.Random(7)</code> is
          a generator of its own, and with the same seed it gives the same numbers
          again. <code>rng.random()</code> is a number from 0 up to 1, so{' '}
          <code>int(rng.random() * len(names))</code> is a place in the list.
        </li>
        <li>
          <strong>Two results from one function.</strong>{' '}
          <code>return first, second</code> gives back a pair, and{' '}
          <code>first, second = two_at_random(names, rng)</code> takes it apart.
        </li>
        <li>
          <strong>An empty list counts as false.</strong> <code>if not others</code>{' '}
          is true when no other replica is left, and then the one replica is picked
          twice.
        </li>
        <li>
          <strong><code>sorted</code> and <code>dict</code> on a dictionary.</strong>{' '}
          <code>sorted(report)</code> is its names in order.{' '}
          <code>dict(report)</code> is a copy that can be changed alone, which is
          enough here because its values are numbers.
        </li>
        <li>
          <strong><code>max</code> of the values.</strong>{' '}
          <code>max(held.values())</code> is what the busiest replica holds.
        </li>
        <li>
          <strong>A list times a number, and assert with a message.</strong>{' '}
          <code>["r2"] * BURST</code> is a list of eight times the same name.
        </li>
      </ol>
      <p><strong>Trace the burst</strong> with the rule. The report does not change.</p>
      <table>
        <thead><tr><th>request</th><th>the two that were drawn</th><th>their counts in the report</th><th>goes to</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>r2, r1</td><td>0, 2</td><td>r2</td></tr>
          <tr><td>2</td><td>r3, r1</td><td>3, 2</td><td>r1</td></tr>
          <tr><td>3</td><td>r3, r2</td><td>3, 0</td><td>r2</td></tr>
          <tr><td>4</td><td>r1, r3</td><td>2, 3</td><td>r1</td></tr>
          <tr><td>5</td><td>r1, r3</td><td>2, 3</td><td>r1</td></tr>
          <tr><td>6</td><td>r1, r2</td><td>2, 0</td><td>r2</td></tr>
          <tr><td>7</td><td>r2, r4</td><td>0, 1</td><td>r2</td></tr>
          <tr><td>8</td><td>r1, r2</td><td>2, 0</td><td>r2</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> Two, and neither one nor all. One
        replica at random uses no report. All of them lets the report decide alone,
        and an old report then decides wrongly for every balancer at once. With two
        the report still counts, and a replica gets no more than the requests that
        drew it: 2 in every n, a half with four replicas and a quarter with eight.
        The first of the two wins a tie, so that equal replicas share by the draw and
        not by their names. The file draws with <code>random()</code> and not with{' '}
        <code>random.sample</code>, because the Python documentation promises the
        same numbers for the same seed in every version for <code>random()</code>{' '}
        alone, and the output above should be the same on your machine.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> A little chance keeps many
        deciders from agreeing on one mistake. The limits: the rule does not make
        the report true. Here r3 got nothing and r2 still got the most, and with a
        report every 30 ticks the mean wait was 4.90 ticks. With two replicas the
        rule is what shipped, since both are always drawn. The draws can all fall on
        one replica, as in 7 of 1,000 seeds here. And a balancer that is alone has
        something better: it knows every send, so it can add its sends to the report
        and take the least busy of all, which waited 0.76 ticks in the measurement,
        the best of all. Among 16 balancers that each see only their own sends, the
        same waited 12.40.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <TwoChoicesViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. Each half has a column of boxes for each of the four
          replicas: a gray box is a request of the report, and a box with a number is a
          request of the burst. On the left, as shipped, the eight requests stack on r2
          one after another, until it holds 8. On the right, with the rule, a bar marks
          the two replicas that were drawn for a request, and its box goes on the less
          busy of the two. A number over every column then gives what the replica holds:
          5, 5, 3, and 1 with the rule. Three lines give the results, and a last line the
          practice variation. In motion, each request falls into its place, the two bars
          glide to the two replicas drawn for the next request, and a ring closes on r2
          in each half, on each replica that the rule sends nothing to, and on each
          request that the balancer of the practice sends elsewhere. Step through with
          the buttons. The figure rests for two minutes before it plays again, and the
          motion setting in the site header can slow or stop it. Every result comes from
          the same functions in the browser, with the numbers of the seeded generator,
          and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The least busy of all, by the shared report (what shipped)',
      preferWhen: 'The report is fresh: it is written again before many requests come in.',
      cost: 'Every balancer picks the same replica until the next report: a mean wait of 19.85 ticks with a report every 10 ticks, where a report every tick gave 0.77, and 111.22 with 32 replicas.',
    },
    {
      name: 'The less busy of two picked at random (this lesson)',
      preferWhen: 'Several balancers share a report that is seconds old, and none of them sees what the others send.',
      cost: 'It leans on the old report all the same: the least busy replica gets 2 requests in every n. A mean wait of 2.02 ticks, and 4.90 with a report every 30 ticks.',
    },
    {
      name: 'The least busy of all, with the sends of the balancer counted',
      preferWhen: 'One balancer sends everything, so that it knows every request since the report.',
      cost: 'It is blind to what the other balancers send: a mean wait of 0.76 ticks alone, 3.59 among 4 balancers, and 12.40 among 16.',
    },
  ],
};

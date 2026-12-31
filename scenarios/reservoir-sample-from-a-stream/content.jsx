import CodeBlock from '../../src/components/CodeBlock.jsx';
import ReservoirViz from './visuals/ReservoirViz.jsx';
import solutionSource from './python/src/stream_sample/solution.py?raw';
import starterSource from './python/src/stream_sample/starter.py?raw';
import answerSource from './python/src/stream_sample/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit spot-checks the labels of each day&apos;s ticket export by reading five tickets. The export arrives
        as a stream, in the order the tickets came in, and the check took its first five lines. Every sample was
        from the small hours, so the afternoon was never looked at, and the same five tickets were read whoever
        ran the check. A sample that depends on where a record sits in the file says little about the file.
      </p>
      <p>
        <strong>The action to practice:</strong> sample a stream so that every record has the same chance. The
        rule fits in three sentences:
      </p>
      <ul>
        <li>Let the first k records fill a reservoir of k slots.</li>
        <li>For record number n after that, draw a whole number from 0 to n - 1; when it is under k, the record takes that slot.</li>
        <li>Read to the end: what is in the reservoir then is the sample, and every record had a chance of k in n to be in it.</li>
      </ul>
      <p>
        <strong>Input.</strong> One day&apos;s export of twenty tickets, inline, in the order they arrived, each
        with the hour it came in and its label. Five are wanted.
      </p>
      <table>
        <thead><tr><th>tickets</th><th>hours</th><th>what shipped</th></tr></thead>
        <tbody>
          <tr><td>t01 to t05</td><td>0 to 3</td><td>always chosen</td></tr>
          <tr><td>t06 to t11</td><td>5 to 11</td><td>never read</td></tr>
          <tr><td>t12 to t20</td><td>12 to 23</td><td>never read</td></tr>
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
        Change one behavior. A sample in which every ticket has the same chance still misses a rare label most
        of the time: only two of the twenty tickets are outages. Keep a reservoir for each label instead, filled
        in the same single pass. Write <code>reservoir_by_label</code>: a dictionary from each label to a sample
        of up to k of its tickets, in which every ticket of that label has the same chance. The file below is
        the worked solution with a version of that function that draws one reservoir from the whole stream, and
        a check at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Keep two dictionaries: the samples, and how many tickets of each label have been
        seen. For each ticket, count it with <code>seen[label] = seen.get(label, 0) + 1</code>, and take the
        reservoir of its label with <code>samples.setdefault(label, [])</code>. Then apply the rule of the
        worked example, with <code>seen[label]</code> in place of <code>seen</code>.
      </p>
      <p>
        <strong>Expected result.</strong> With two for each label and seed 3, both access tickets and both
        outage tickets are kept, with two of the nine billing tickets and two of the seven bugs: eight tickets,
        and every label is there.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The rule is the one of the worked example, run once for each label. The count that matters is no
          longer the place of a ticket in the stream, but its place among the tickets of its own label, and
          that is why <code>seen</code> is a dictionary. <code>samples.setdefault(label, [])</code> returns the
          list that is stored in the dictionary, so appending to <code>sample</code> or assigning to one of its
          slots changes the stored list. A label with no more than k tickets keeps all of them. The last lines
          of the output say why it matters: one even sample of 8 misses a label in 6,044 of 10,000 seeds.
          Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/stream_sample/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: twenty tickets, stream (a generator that hands them out once), first_lines (what shipped), reservoir (k items in one pass, every item with the same chance), and a demonstration that prints both samples and how often each ticket is chosen over ten thousand seeds, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/stream_sample/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s tickets, stream, and reservoir with a reservoir_by_label that draws one reservoir from the whole stream, and a check for it. Prints NOT OK until there is a reservoir for each label.' },
    { path: 'python/src/stream_sample/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks that a stream is read once, the reservoir against a replay of its own draws, its fairness exactly over every possible sequence of draws for small streams, short streams, a refused size, and the practice variation, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/tickets.json', role: 'fixture', language: 'json',
      description: 'The twenty tickets exactly as the lesson files define them, the draws of the lesson\'s seed, the counts over ten thousand seeds, and the samples of the practice variation; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further streams that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further stream; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the reservoir holds five
        different tickets; what shipped saw nothing after 3 in the morning; and over ten thousand seeds no
        ticket is chosen fewer than 2,300 or more than 2,700 times. Run your copy and compare its output with
        the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a sample of fewer than one item, and <code>reservoir</code> raises
        a <code>ValueError</code> for it. A stream that is shorter than the sample is not a failure: the whole
        stream is returned, with fewer items than were asked for.
      </p>
      <p>
        <strong>What shipped, on the same stream.</strong> It chose t01 to t05 every time, all from hours 0 to
        3, and the other fifteen tickets could never be chosen. With the reservoir, 9,668 of 10,000 samples hold
        a ticket from noon on, and every ticket is in the sample between 2,425 and 2,597 times: 2,451 times for
        the first ticket and 2,455 for the last.
      </p>
      <p>
        <strong>How it was checked.</strong> For small streams the fairness is not estimated but counted: every
        possible sequence of draws is played once, and each item is in the sample in exactly k out of n of
        them, and every pair of items equally often. On three hundred seeded random streams the reservoir holds
        the right number of items, costs one draw for every item after the first k, and equals an independent
        replay of those draws. And it never asks for the length of the stream.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: twenty tickets, a stream that hands them out once, what shipped, the
        reservoir, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A generator function.</strong> A function with <code>yield</code> hands out one value at a
          time and waits. What it returns has no length and cannot be read a second time, like a file or a
          queue.
        </li>
        <li>
          <strong>The first items of a stream.</strong> <code>islice(items, k)</code> takes k items and reads no
          further, and <code>list(...)</code> collects them. A slice with square brackets would not work: a
          stream has no positions.
        </li>
        <li>
          <strong>Counting from 1.</strong> <code>enumerate(items, start=1)</code> pairs each item with how many
          have been seen so far, including this one.
        </li>
        <li>
          <strong>A generator of random numbers as an argument.</strong> The caller makes{' '}
          <code>random.Random(seed)</code> and passes it in. The function draws from it and never makes one of
          its own, so the caller decides whether a sample can be repeated.
        </li>
        <li>
          <strong>A whole number below a bound.</strong> <code>rng.randrange(seen)</code> is one of 0, 1, and so
          on up to <code>seen - 1</code>, each as likely as the others.
        </li>
        <li>
          <strong>Assigning to a slot.</strong> <code>sample[slot] = item</code> replaces one item of the list
          and leaves its length alone.
        </li>
        <li>
          <strong>Refusing a bad size.</strong> <code>raise ValueError(...)</code> stops a call that asks for
          fewer than one item.
        </li>
        <li>
          <strong>Sorting tuples.</strong> <code>sorted(sample)</code> orders the tickets by their first part,
          the name, and <code>for name, hour, label in ...</code> takes each tuple apart.
        </li>
        <li>
          <strong>Counting in a dictionary.</strong> <code>chosen[name] += 1</code> adds to a count that was set
          to 0 beforehand, and <code>min(chosen.values())</code> finds the smallest of the counts.
        </li>
      </ol>
      <p><strong>Trace the stream</strong> with seed 3. The first five tickets fill slots 0 to 4.</p>
      <table>
        <thead><tr><th>ticket</th><th>drawn from</th><th>draw</th><th>what happens</th></tr></thead>
        <tbody>
          <tr><td>6</td><td>0 to 5</td><td>1</td><td>takes slot 1 from t02</td></tr>
          <tr><td>7</td><td>0 to 6</td><td>4</td><td>takes slot 4 from t05</td></tr>
          <tr><td>8</td><td>0 to 7</td><td>2</td><td>takes slot 2 from t03</td></tr>
          <tr><td>9 to 13</td><td>0 to 8, up to 0 to 12</td><td>5, 9, 7, 10, 9</td><td>pass</td></tr>
          <tr><td>14</td><td>0 to 13</td><td>1</td><td>takes slot 1 from t06</td></tr>
          <tr><td>15</td><td>0 to 14</td><td>9</td><td>passes</td></tr>
          <tr><td>16</td><td>0 to 15</td><td>0</td><td>takes slot 0 from t01</td></tr>
          <tr><td>17 to 20</td><td>0 to 16, up to 0 to 19</td><td>15, 8, 17, 7</td><td>pass</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The sample is taken in one pass, because a stream cannot be read
        twice and may be too large to keep. The length is never asked for, because a stream does not know it. A
        later ticket gets in with a smaller chance, k in n, and that is fair, because an earlier ticket has had
        more draws that could throw it out. And the generator of random numbers comes from the caller, so that
        a spot check can be repeated with the same seed and varied with another.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When you cannot hold the data or count it first, keep a
        fixed number of items and let each new one compete for a place. The same pattern samples lines of a
        log, rows of a query, or requests as they arrive. Its limits here: a fair sample is fair to tickets, not
        to labels, and a rare label is often missing, which is what the practice variation is for. The whole
        stream still has to be read, to the last ticket. The sample is in no particular order. And five tickets
        are a spot check, not a measurement: they say little about a rate of errors.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ReservoirViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own twenty tickets at a reading pace: a little over half a
          minute in all. The top row is the stream, in the order the tickets arrived, each sliding in as it comes.
          What shipped walks an amber frame over its first five, outlines them in amber, and reads no further. The
          reservoir below it has five slots, and the first five tickets fly down to fill them. Then the tickets are
          read one at a time, a white frame sliding along the stream. For each one, a line says which number was
          drawn: under five, the ticket flies down into that slot and the one that was there falls out and is
          marked out; otherwise it is marked pass. Tickets in the reservoir are outlined in green, and at the end
          those are tickets 4, 7, 8, 14, and 16. The chart at the bottom then counts ten thousand samples, its bars
          growing from the baseline: an amber bar of full height under each of the first five tickets for what
          shipped, and a green bar of a quarter of that height under every ticket for the reservoir. The last step states the practice variation. Step through with
          the buttons. The figure rests for two minutes before it plays again, and the motion setting in the
          site header can slow or stop it. The reservoir is replayed in the browser from the draws of the Python
          run and compared with it.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Take the first lines (what shipped)',
      preferWhen: 'The order of the stream has nothing to do with what you want to learn: it was shuffled upstream, and you have checked that.',
      cost: 'The sample is the start of the file. Here that was the hours 0 to 3, every day, and fifteen of the twenty tickets could never be chosen.',
    },
    {
      name: 'A reservoir (this lesson)',
      preferWhen: 'The data arrives as a stream, its length is not known, or it is too large to keep.',
      cost: 'Every record has to be read, and a random number drawn for each one after the first k. A rare kind of record is often missing from a small sample.',
    },
    {
      name: 'Load everything and use random.sample',
      preferWhen: 'The data fits in memory. Then one call draws the sample, and the code is a single line.',
      cost: 'Memory in proportion to the data, and nothing at all before the last record has arrived.',
    },
  ],
};

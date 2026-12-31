import CodeBlock from '../../src/components/CodeBlock.jsx';
import ShuffleBufferViz from './visuals/ShuffleBufferViz.jsx';
import solutionSource from './python/src/shuffle_buffer/solution.py?raw';
import starterSource from './python/src/shuffle_buffer/starter.py?raw';
import answerSource from './python/src/shuffle_buffer/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit trains a ticket classifier on a dataset that is too large to hold in memory, so the loader
        reads it as a stream. The export wrote the tickets by label: a file of billing tickets, a file of
        outage tickets, a file of refund tickets. The loader read the files one after another. So the model
        saw nothing but billing tickets for batch after batch, then nothing but outage tickets, then nothing
        but refund tickets, and each time it was pulled toward the label in front of it.
      </p>
      <p>
        <strong>The action to practice:</strong> mix a stream with a buffer. The rule fits in three sentences:
      </p>
      <ul>
        <li>Hold the first few items of the stream in a buffer.</li>
        <li>For every further item, hand out one item of the buffer chosen at random, and put the new item in its place.</li>
        <li>When the stream ends, shuffle what is left and hand it out.</li>
      </ul>
      <p>
        <strong>Input.</strong> Three files of four tickets, inline. A ticket is a short text, and its first
        letter is its label. The buffer holds 4 tickets, a batch is 4 tickets, and the random generator has
        the seed 0.
      </p>
      <table>
        <thead><tr><th>file</th><th>tickets</th></tr></thead>
        <tbody>
          <tr><td>billing</td><td>b1 b2 b3 b4</td></tr>
          <tr><td>outage</td><td>o1 o2 o3 o4</td></tr>
          <tr><td>refund</td><td>r1 r2 r3 r4</td></tr>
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
        Change one behavior. A buffer can only mix the tickets that are within its reach, and each file holds
        one label. So do what the loaders of large datasets do as well: read the files in turn. Write{' '}
        <code>interleaved</code>: it hands out the first ticket of every file, then the second of every file,
        and so on, until every file is used up. The file below has the files, the settings, and the functions
        of the worked solution, a version of the new function that still reads the files one after another,
        and three checks at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Count a place from 0. For every file that is longer than the place,{' '}
        <code>yield</code> its ticket at that place, and remember that you took one. Go on while you took one.
        Do not change the files.
      </p>
      <p>
        <strong>Expected result.</strong> The tickets come as b1 o1 r1 b2 o2 r2 and so on, and through the same
        buffer of 4 every batch holds all three labels.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          <code>place</code> is a position inside every file, and the <code>while</code> loop makes one round
          over the files for each place. <code>took</code> records whether the round found a ticket: it is
          set to <code>False</code> before the round and to <code>True</code> by any file that still had one,
          so the loop ends after the first round that finds nothing. <code>if place &lt; len(file)</code>{' '}
          passes over a file that is used up, where <code>zip</code> would end everything at the shortest
          file. The second check catches that. The files are only read, with <code>file[place]</code>. A
          version that takes tickets out with <code>pop</code> empties the lists of its caller, and the third
          check catches that. Through the same buffer and the same seed, each of the three batches now holds
          all three labels. On the three files of a thousand tickets from the evidence section, files read in
          turn and a buffer of 100 give 94 of 94 batches with all three labels, for each of twenty seeds. The
          buffer is still needed: read in turn and nothing more, the tickets come in the same order in every
          epoch. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/shuffle_buffer/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: three files of four tickets, in_order (what shipped, the files read one after another), shuffled (the buffer), batches, labels_of, single_label_batches, and a demonstration that prints the batches as shipped and with the buffer, how many hold one label only, how far a ticket moved, the refusal of a buffer of 0, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/shuffle_buffer/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s files, settings, and functions, an interleaved that still reads the files one after another, and three checks for it. Prints NOT OK until the files are read in turn.' },
    { path: 'python/src/shuffle_buffer/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, replays the random draws of the seed through a buffer written another way, checks that every ticket comes out once and never more than the size of the buffer less one places early, that nothing is read before the first ticket is asked for and never more than the buffer holds, the refusal of a buffer below 1, the batches, the labels, and the practice variation with two wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/tickets.json', role: 'fixture', language: 'json',
      description: 'The three files and the settings exactly as the lesson files define them, with the random draws of the seed, which a browser cannot make; the animation runs on this copy and a test recomputes it from the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of tickets that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of tickets; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: every ticket comes out exactly
        once; none comes out more than 3 places early; the first batch holds no refund ticket; and a buffer
        of 1 hands the stream out unchanged. Run your copy and compare its output with the expected output
        above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a buffer that can hold nothing. <code>shuffled</code> raises a{' '}
        <code>ValueError</code> for a size below 1. It does so when the first ticket is asked for, and not
        when it is called: nothing inside a generator runs before that.
      </p>
      <p>
        <strong>What shipped, on a larger stream.</strong> Three files of a thousand tickets, cut into 94
        batches of 32. Read in order, 92 of the 94 batches hold one label, and the first refund ticket comes
        in batch 63. With a buffer, over twenty seeds:
      </p>
      <table>
        <thead><tr><th>buffer</th><th>batches with one label</th><th>first batch with a refund ticket</th><th>batches with all three labels</th></tr></thead>
        <tbody>
          <tr><td>10</td><td>89 to 92</td><td>63</td><td>0</td></tr>
          <tr><td>100</td><td>64 to 71</td><td>60 or 61</td><td>0 or 1</td></tr>
          <tr><td>1,000, the size of a file</td><td>0 to 2</td><td>32 to 34</td><td>59 to 63</td></tr>
          <tr><td>3,000, the whole dataset</td><td>0</td><td>1</td><td>94</td></tr>
        </tbody>
      </table>
      <p>
        A buffer much smaller than a file changes almost nothing, and even a buffer as large as a file can keep the
        last label out of the early batches. The streaming shuffle of the Hugging Face datasets library uses a
        buffer and shuffles the order of the files. To draw from several streams in turn, it also offers a separate
        interleave function.
      </p>
      <p>
        <strong>How it was checked.</strong> The random draws of a seed, written down and replayed through a
        buffer written another way, give the same order, for the lesson and for six hundred seeded random
        streams. On those streams every item comes out once, none more than the size of the buffer less one
        places early, and the buffer never holds more than its size. With a buffer as large as the stream
        the result is the list shuffled by the same seed, and over six thousand seeds each ticket within
        reach comes first about equally often. For the lesson&apos;s twelve tickets over a thousand seeds, no
        batch holds one label in 825 of them, one batch does in 168, and all three do in 7.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: three files, three settings, the stream as shipped, the buffer, the
        batches, two small measures, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A function with yield is a generator.</strong> Calling it runs nothing. It gives back an
          object that produces items when asked. <code>yield ticket</code> hands out one item, and the
          function waits at that line until the next one is asked for.
        </li>
        <li>
          <strong>Who asks.</strong> A <code>for</code> loop, <code>list(...)</code>, and{' '}
          <code>&apos; &apos;.join(...)</code> ask for items until there are no more. A generator can be read
          once: a second <code>list</code> of it is empty.
        </li>
        <li>
          <strong>A stream into a stream.</strong> <code>shuffled(in_order(FILES), ...)</code> hands one
          generator to another. The shuffler itself holds just the buffer. The demonstration collects its output in a list.
        </li>
        <li>
          <strong>continue.</strong> While the buffer fills, <code>continue</code> goes straight to the next
          item and skips the rest of the loop body.
        </li>
        <li>
          <strong>A random generator with a seed.</strong> <code>random.Random(SEED)</code> is a generator of
          random numbers of its own, and the same seed gives the same draws.{' '}
          <code>rng.randrange(size)</code> is a whole number from 0 up to, and not including,{' '}
          <code>size</code>. <code>rng.shuffle(buffer)</code> reorders the list where it is.
        </li>
        <li>
          <strong>Replacing one entry.</strong> <code>buffer[spot] = item</code> overwrites that spot. The
          ticket that stood there was handed out by the line above.
        </li>
        <li>
          <strong>A new list for every batch.</strong> After a batch is handed out, <code>batch = []</code>{' '}
          starts a new list. Emptying the old one would empty the batch that was just handed out.
        </li>
        <li>
          <strong>A set.</strong> <code>found.add(...)</code> keeps each label once, <code>len</code> of it
          is the number of different labels, and <code>sorted</code> puts them in order for printing.{' '}
          <code>ticket[0]</code> is the first character of a text.
        </li>
        <li>
          <strong>A check that waits.</strong> The <code>raise</code> in <code>shuffled</code> runs when the
          first ticket is asked for. That is why the demonstration puts <code>list(...)</code> around the
          call under <code>try</code>: without the <code>list</code>, nothing would be raised.
        </li>
        <li>
          <strong>Small tools.</strong> <code>enumerate(..., start=1)</code> numbers the batches from 1,{' '}
          <code>//</code> divides and drops the remainder, and <code>early = max(early, ...)</code> keeps
          the largest value seen so far.
        </li>
      </ol>
      <p><strong>Trace the buffer</strong> with the seed 0. It starts with the first four tickets.</p>
      <table>
        <thead><tr><th>the stream brings</th><th>spot drawn</th><th>goes out</th><th>the buffer afterwards</th></tr></thead>
        <tbody>
          <tr><td>b1 b2 b3 b4</td><td></td><td></td><td>b1 b2 b3 b4</td></tr>
          <tr><td>o1</td><td>3</td><td>b4</td><td>b1 b2 b3 o1</td></tr>
          <tr><td>o2</td><td>3</td><td>o1</td><td>b1 b2 b3 o2</td></tr>
          <tr><td>o3</td><td>0</td><td>b1</td><td>o3 b2 b3 o2</td></tr>
          <tr><td>o4</td><td>2</td><td>b3</td><td>o3 b2 o4 o2</td></tr>
          <tr><td>r1</td><td>3</td><td>o2</td><td>o3 b2 o4 r1</td></tr>
          <tr><td>r2</td><td>3</td><td>r1</td><td>o3 b2 o4 r2</td></tr>
          <tr><td>r3</td><td>2</td><td>o4</td><td>o3 b2 r3 r2</td></tr>
          <tr><td>r4</td><td>3</td><td>r2</td><td>o3 b2 r3 r4</td></tr>
          <tr><td>the end</td><td>a shuffle</td><td>b2 o3 r4 r3</td><td>empty</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The buffer is a list of a fixed size, so the memory does not
        grow with the dataset. The spot is drawn at random: taking the oldest ticket every time would hand
        the tickets out in the order they came. What is left at the end is shuffled, so that the last tickets
        do not come out in the order of their spots. The random generator is handed in, so that a run can be
        repeated with its seed. And <code>in_order</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When data cannot all be held, hold a little of it and
        choose from that. The limits: a buffer mixes only what is within its reach. An item cannot come out
        more than the size of the buffer less one places early, so data that is sorted in long runs stays
        nearly sorted. Measure the runs before you choose the size, and mix the files before the buffer, as
        in the practice below. The first ticket comes out once the buffer is full and another ticket arrives, or when the stream ends. Each epoch needs a new seed, or
        it sees the order of the last one. And a buffer holds whole examples: a buffer of ten thousand
        images is ten thousand images in memory.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ShuffleBufferViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own tickets at a reading pace: about thirty-eight
          seconds in all. The top row is the stream in the order of the files; its tickets drop in, and a ring
          marks each batch that shipped as its label appears. Each ticket has the color of its label. The
          buffer sits in the middle, with four spots. First it fills with four tickets. Then, for every
          further ticket, a frame marks the spot that was drawn, the ticket in it moves down into the row of
          what came out, and the new ticket moves into the free spot. A ticket that has left the stream stays
          there as an outline. The first two tickets go one by one, and the rest quickly. When the stream
          ends, the last four leave the buffer in a shuffled order. Then the labels of the new batches appear,
          each under a ring, and two lines give the count and what a buffer cannot do: lines are drawn from
          the stream down to where b4, o1, and r1 came out, three places early, the most a buffer of four
          allows, and a ring marks the first batch, which no refund ticket could reach. The last step adds a
          row for the practice variation, a ring on each batch as its labels appear. Step through with the
          buttons. The figure rests for two minutes before it plays again, and the motion setting in the
          site header can slow or stop it. The random draws are those of the Python run, and every result
          is compared with it.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Read the files in order (what shipped)',
      preferWhen: 'The order does not matter, as in evaluation, or the data was already mixed when it was written.',
      cost: 'Sorted data arrives sorted. Here 92 of 94 batches hold one label, and the first refund ticket comes in batch 63.',
    },
    {
      name: 'A shuffle buffer (this lesson)',
      preferWhen: 'The dataset does not fit in memory, and whatever is sorted in it comes in runs shorter than the buffer.',
      cost: 'It limits how early a ticket can come out. With a buffer of 1,000 on files of 1,000 tickets, the first refund ticket still comes only in batch 32 to 34.',
    },
    {
      name: 'Shuffle once, when the data is written',
      preferWhen: 'The dataset can be rewritten. The work is done once, and every reader afterwards gets mixed data from a plain read.',
      cost: 'It takes a pass over all the data, and every epoch then has the same order unless a buffer is put on top.',
    },
  ],
};

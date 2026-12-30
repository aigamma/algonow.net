import CodeBlock from '../../src/components/CodeBlock.jsx';
import LengthBatchViz from './visuals/LengthBatchViz.jsx';
import solutionSource from './python/src/length_batches/solution.py?raw';
import starterSource from './python/src/length_batches/starter.py?raw';
import answerSource from './python/src/length_batches/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit fine-tunes its assistant on support tickets, and the tickets run from 9 to 51 tokens. A batch has to
        be a rectangle, so every example in it is padded to the length of the longest one. What shipped took the
        batches in file order, and short and long tickets shared a batch: of the 596 token positions the model
        processed, 256 were padding. The fine-tune paid for them in time and memory, and they mean nothing.
      </p>
      <p>
        <strong>The action to practice:</strong> batch examples of similar length together. The rule fits in three
        sentences:
      </p>
      <ul>
        <li>Sort the examples by length before cutting them into batches, so that the examples of a batch are close in length.</li>
        <li>Sort their indexes, not the lengths themselves, so that every batch still says which examples to load.</li>
        <li>Count the padding both ways: a batch costs its size times the length of its longest example.</li>
      </ul>
      <p>
        <strong>Input.</strong> The token counts of twelve examples, inline and in file order, and a batch size of
        four. An example is known by its index, its place in the list, counted from 0.
      </p>
      <table>
        <thead><tr><th>examples</th><th>tokens</th></tr></thead>
        <tbody>
          <tr><td>0 to 3</td><td>12, 48, 9, 30</td></tr>
          <tr><td>4 to 7</td><td>51, 14, 27, 10</td></tr>
          <tr><td>8 to 11</td><td>45, 33, 11, 50</td></tr>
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
        Change one behavior. Sorted batches never change: every epoch sees the same examples together, and each
        batch holds tickets of similar lengths. Keep most of the saving and get the randomness back. Write{' '}
        <code>batches_in_buckets</code>: shuffle the indexes with a seed, cut them into buckets of a few batches,
        sort by length only inside each bucket, and cut each bucket into batches. The file below is the worked
        solution with a version of that function that ignores the seed and sorts everything, and a check at the
        bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>order = list(range(len(lengths)))</code> makes the indexes, and{' '}
        <code>random.Random(seed).shuffle(order)</code> shuffles that list in place. Then{' '}
        <code>cut(order, size * per_bucket)</code> gives the buckets. For each bucket,{' '}
        <code>bucket.sort(key=...)</code> sorts it in place with the key of the worked example, and{' '}
        <code>batches.extend(cut(bucket, size))</code> adds its batches to the result.
      </p>
      <p>
        <strong>Expected result.</strong> With seed 1 and buckets of 2 batches, 120 positions are padding: more
        than the 44 of the full sort, and far fewer than the 256 of file order.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          <code>cut</code> is used twice: once to cut the shuffled order into buckets, and once to cut each sorted
          bucket into batches. <code>bucket.sort</code> sorts the list itself, where <code>sorted</code> returns a
          new one. <code>extend</code> adds each batch of the bucket to the result, where <code>append</code>{' '}
          would add the whole list of batches as one item. <code>random.Random(seed)</code> is a generator of its
          own: the same seed gives the same shuffle, so an epoch can be repeated exactly, and a new seed for each
          epoch gives new batches. With these twelve examples a bucket of 2 batches holds eight, so the second
          bucket holds the four that are left. Everything outside the marked region is the practice file
          unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/length_batches/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: twelve token counts and a batch size, cut (a list of indexes in batches), batches_in_file_order (what shipped), batches_by_length (indexes sorted by length, then cut), width_of and padding_report (positions, real tokens, padding), and a demonstration that prints the batches each way with their padding, the totals, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/length_batches/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s lengths, cut, sort, and count with a batches_in_buckets that ignores the seed and sorts everything, and a check for it. Prints NOT OK until the indexes are shuffled and sorted only inside buckets.' },
    { path: 'python/src/length_batches/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the batches each way, the padding counts against rows that are really padded, the sorted batches against every other split of the twelve examples, the leftover batch, and the practice variation, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/examples.json', role: 'fixture', language: 'json',
      description: 'The twelve lengths and the batch size exactly as the lesson files define them, and the shuffled order of the practice variation; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further files of lengths that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further file of lengths; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: every example is in exactly one of
        the sorted batches; in file order the batches take 596 positions for 340 real tokens, 256 of them padding;
        sorted first they take 384, 44 of them padding; and the first sorted batch holds the four shortest
        examples, shortest first. Run your copy and compare its output with the expected output above; they must
        match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a batch size under one, and <code>cut</code> raises a{' '}
        <code>ValueError</code> for it. Without that check a size of minus one would hand back no batches at all,
        and a training run would end at once, with nothing learned and no error.
      </p>
      <p>
        <strong>What shipped, on the same twelve examples.</strong> In file order every batch held an example of
        at most 11 tokens beside one of at least 48, and 43.0% of the positions were padding. Sorted first, the
        share is 11.5%, and the model processes 212 fewer positions for the same 340 real tokens. A shuffle alone
        does not fix it: over a thousand seeded shuffles of these twelve, the batches pad 218 positions on
        average, and never fewer than 52.
      </p>
      <p>
        <strong>How it was checked.</strong> On three hundred seeded random sets, with and without a leftover
        batch, every example lands in exactly one batch, and the count agrees with an independent one that really
        builds the padded rows and counts their cells. Of all 5,775 ways to split the twelve examples into three
        batches of four, none pads less than 44. On three hundred small random sets the sorted batches match the
        least padding of any split, found by trying them all, whenever the batch size divides the count. And on
        three hundred larger sets, 64 examples with lengths like support tickets in batches of 8, file order is
        60.3% padding and the sorted batches 23.1%, in about half the positions.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: twelve lengths, a function that cuts a list into batches, the two ways to
        order the examples, the count, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>An index as an identity.</strong> <code>LENGTHS[4]</code> is the length of example 4. The
          batches are lists of indexes, never of lengths, because a trainer has to know which examples to load.
        </li>
        <li>
          <strong>range with a step.</strong> <code>range(0, len(order), size)</code> counts 0, 4, 8: the place
          where each batch starts.
        </li>
        <li>
          <strong>A slice that may run past the end.</strong> <code>order[start:start + size]</code> takes up to{' '}
          <code>size</code> items. Past the end of the list a slice is simply shorter, with no error, and that is
          how the last batch comes out short.
        </li>
        <li>
          <strong>Refusing a bad argument.</strong> <code>raise ValueError(...)</code> stops the call with a
          message. It is there because a negative step makes <code>range</code> count nothing, silently.
        </li>
        <li>
          <strong>Sorting indexes with a key.</strong> <code>sorted(range(len(lengths)), key=...)</code> sorts
          the numbers 0 to 11, but compares them by what <code>key</code> returns for each. The result is a new
          list of indexes, shortest example first. Examples of equal length keep their file order, because
          Python&apos;s sort never swaps items that compare equal.
        </li>
        <li>
          <strong>A lambda.</strong> <code>lambda index: lengths[index]</code> is a small function written in
          place: given an index, it returns the length of that example.
        </li>
        <li>
          <strong>max with the same key.</strong> <code>max(batch, key=...)</code> returns the index of the
          longest example, not its length. <code>lengths[longest]</code> is then the width of the batch.
        </li>
        <li>
          <strong>Two totals and three results.</strong> <code>positions = real = 0</code> starts both totals at
          zero. <code>return positions, real, positions - real</code> hands back three values at once, and the
          caller unpacks them into three names. An underscore is the usual name for a value the caller does not
          need.
        </li>
        <li>
          <strong>Widths in an f-string.</strong> <code>:&gt;2</code> right-aligns a value in two characters,{' '}
          <code>:&lt;16</code> left-aligns it in sixteen, and <code>.1f</code> keeps one decimal. That is what
          lines the printout up in columns.
        </li>
      </ol>
      <p><strong>Trace the batches.</strong></p>
      <table>
        <thead><tr><th>order</th><th>indexes</th><th>tokens</th><th>width</th><th>padding</th></tr></thead>
        <tbody>
          <tr><td>file</td><td>0, 1, 2, 3</td><td>12, 48, 9, 30</td><td>48</td><td>93</td></tr>
          <tr><td>file</td><td>4, 5, 6, 7</td><td>51, 14, 27, 10</td><td>51</td><td>102</td></tr>
          <tr><td>file</td><td>8, 9, 10, 11</td><td>45, 33, 11, 50</td><td>50</td><td>61</td></tr>
          <tr><td>sorted</td><td>2, 7, 10, 0</td><td>9, 10, 11, 12</td><td>12</td><td>6</td></tr>
          <tr><td>sorted</td><td>5, 6, 3, 9</td><td>14, 27, 30, 33</td><td>33</td><td>28</td></tr>
          <tr><td>sorted</td><td>8, 1, 11, 4</td><td>45, 48, 50, 51</td><td>51</td><td>10</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The indexes are sorted and not the lengths, because a batch has to
        name its examples, and a length can always be looked up again. The padding is counted and not assumed,
        because the saving depends on the data: twelve examples of one length would save nothing. Cutting is a
        function of its own, because both orders use it, and the practice variation uses it twice. And the sort
        is stable, so the same file always gives the same batches.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When rows are padded to a common width, put rows of similar
        width together. The same pattern packs texts for an embedding model, or passages for a reranker. Its
        limits here: sorted batches are the same in every epoch, and each holds examples of similar lengths, which is
        what the practice variation is for. The widest batch comes last, so a batch that does not fit in memory
        fails at the end of the epoch and not at the start. With a leftover batch the sort can even pad more than
        file order: lengths 10, 10, 1 in batches of two pad nothing as they come, and nine positions once sorted.
        And a fixed batch size still makes the last batch here cost 204 positions and the first 48, where a
        budget of positions for each batch would even that out.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <LengthBatchViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own twelve examples at a reading pace: about half a minute in
          all. Each example is a bar, as long as its number of tokens, with its index on the left and its length
          written in it. On the left, the bars grow in file order, and what shipped cuts them into three batches
          of four. Each batch is boxed out to its longest example: the box starts around that example and
          stretches over the batch, and the amber area that then grows out of the shorter bars is padding: 93,
          102, and 61 positions. On the right, the same bars are set down again one at a time, shortest first:
          each travels over from where it stands in the file, while the bar being placed is outlined on the
          left. Cut into three batches, the boxes on the right fit their bars closely, and the green area that
          is left is 6, 28, and 10 positions. The padding of each batch travels down into the line of totals
          under its panel, and the last step states the practice variation. Step through
          with the buttons. The figure rests for two minutes before it plays again, and the motion setting in the
          site header can slow or stop it. Every result comes from the same functions run in the browser and is
          compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Batches in file order (what shipped)',
      preferWhen: 'Every example has about the same length, or the examples were already padded or cut to one fixed width.',
      cost: 'Each batch is as wide as its longest example. Here that made 43.0% of the positions padding, and a shuffle alone would have saved much less: 218 positions on average, against 256.',
    },
    {
      name: 'Sort by length, then cut (this lesson)',
      preferWhen: 'Lengths vary and the order of the batches does not matter: scoring an evaluation set, embedding a corpus, labeling with a teacher.',
      cost: 'The batches are the same every time, and each holds examples of similar lengths. For training, that takes away the shuffling between epochs.',
    },
    {
      name: 'Shuffle, then sort inside buckets (the practice variation)',
      preferWhen: 'Training, where the batches should change from epoch to epoch and the padding still costs time.',
      cost: 'Part of the saving: 120 positions of padding here with seed 1, against 44. And the bucket size is one more setting: larger buckets pad less and mix less.',
    },
  ],
};

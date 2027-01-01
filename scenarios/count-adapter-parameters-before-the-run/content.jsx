import CodeBlock from '../../src/components/CodeBlock.jsx';
import AdapterCountViz from './visuals/AdapterCountViz.jsx';
import solutionSource from './python/src/adapter_count/solution.py?raw';
import starterSource from './python/src/adapter_count/starter.py?raw';
import answerSource from './python/src/adapter_count/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit fine-tunes its model with low-rank adapters. Beside a weight of rows by columns, an
        adapter of rank r adds r times rows plus columns parameters, and only those are trained. The
        plan that shipped took two times the rank times the hidden width for each layer, as if every
        weight were square. The widest layer of the model is 30,000 by 512, and the run was nearly
        five times the size that the plan had promised.
      </p>
      <p>
        <strong>The action to practice:</strong> count the parameters of every adapter from the shape
        of its own layer, before the run. The rule fits in three sentences:
      </p>
      <ul>
        <li>An adapter has the rank times the rows and the columns of its layer together.</li>
        <li>A layer gets an adapter when its kind, the last part of its name, is among the targets.</li>
        <li>The sizes are added up layer by layer, and kept by name, so that the largest one can be seen.</li>
      </ul>
      <p>
        <strong>Input.</strong> Ten layers of a small model with their shapes, inline, a rank of 16,
        and five kinds of layer that get an adapter: q, v, up, down, and head.
      </p>
      <table>
        <thead><tr><th>layers</th><th>rows x columns</th><th>gets an adapter</th></tr></thead>
        <tbody>
          <tr><td>embedding</td><td>30000 x 512</td><td>no</td></tr>
          <tr><td>q and v, in two blocks</td><td>512 x 512</td><td>yes</td></tr>
          <tr><td>up, in two blocks</td><td>2048 x 512</td><td>yes</td></tr>
          <tr><td>down, in two blocks</td><td>512 x 2048</td><td>yes</td></tr>
          <tr><td>head</td><td>30000 x 512</td><td>yes</td></tr>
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
        Change one behavior. The count showed that the adapter of the head is two thirds of all the
        parameters to train. The team gives the head a smaller rank, 4, and keeps 16 for every other
        kind of layer. As the practice file is written, <code>rank_of</code> gives every layer the
        default. Change it so that a kind of layer that has a rank of its own gets that rank. The
        file below has the layers, a dictionary of ranks by kind, <code>rank_of</code> as shipped, a{' '}
        <code>count</code> that asks it for the rank of each layer, and four checks at the bottom; as
        shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> The kind of a layer is the last part of its name, as in{' '}
        <code>targeted</code>. A dictionary gives a value for a key, or a default when the key is
        not there, with <code>get</code>.
      </p>
      <p>
        <strong>Expected result.</strong> The adapter of the head has 122,048 parameters, not 488,192,
        and all adapters together 351,424.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One line does it. <code>name.split(&quot;.&quot;)[-1]</code> is the kind of the layer, and{' '}
          <code>get</code> looks it up in the dictionary of ranks. When the kind has no rank of its
          own, <code>get</code> hands back its second value, the default. With a rank of 4 the adapter
          of the head is a quarter of what it was, 122,048 parameters, and all adapters together are
          351,424: 0.98 percent of the model. There are three mistakes to look for: looking up the
          whole name, which works for the head and for no layer inside a block; square brackets in
          place of <code>get</code>, which raise an error for every kind without a rank of its own;
          and a default of zero, which takes the adapter away from those layers. A smaller rank gives the adapter
          fewer parameters. The count alone cannot tell you how well it will work.
          Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/adapter_count/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: ten layers with their shapes, targeted (a layer gets an adapter when the last part of its name is a target), estimate_shipped (what shipped: one size for every layer), adapter_size (the rank times rows plus columns), count (the parameters of the model, of the adapters, and the size of each adapter by name), and a demonstration that prints the adapter of every layer, the estimate, the count, and the largest adapter. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/adapter_count/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the layers, a dictionary of ranks by kind of layer, rank_of as shipped, a count that uses it, and four checks. Prints NOT OK until a kind of layer that has a rank of its own gets that rank, and every other kind the default.' },
    { path: 'python/src/adapter_count/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks which layers are targets, that the estimate never looks at a shape, the size of an adapter against the cells of its two matrices built and counted, the count with its sizes by name, that the estimate is right for square layers and for nothing else, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/layers.json', role: 'fixture', language: 'json',
      description: 'The rank, the hidden width, the targets, and the ten layers exactly as solution.py defines them, with the ranks of the practice variation; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further models of ten layers, that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further model; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the count is more than
        four times the estimate; the estimate is exactly nine times the adapter of a square layer; and
        the largest adapter is that of the head. Run your copy and compare its output with the
        expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a layer that is not square. The head is 30,000 by 512.
        Its adapter has 16 times 30,512 parameters, which is 488,192, where the plan had 16,384 for it.
      </p>
      <p>
        <strong>What shipped, on the same layers.</strong> 147,456 parameters, 0.41 percent of the
        model. The count is 717,568, which is 2.00 percent and 4.87 times the estimate. At four bytes
        for a parameter that is 2.9 megabytes of adapters where the plan said 0.6, before gradients
        and the state of the optimizer are counted.
      </p>
      <p>
        <strong>How it was checked.</strong> The size of every adapter is compared with one found
        another way: its two matrices are built, and their cells are counted. They agree for the
        shapes of the lesson and for 3,000 seeded random lists of layers. Then 600 seeded models of
        several widths, depths, and vocabularies. When only the square layers get adapters, the
        estimate is exact in all 198 of them. With the wide layers of the blocks as well, the count
        is 1.75 times the estimate in all 214. With the head too, it is between 1.8 and 12.46 times
        the estimate, 2.81 in the middle model, and the head is between 5 and 88 percent of the
        adapters.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the rank, the hidden width, the targets, ten layers, the test for
        a target, what shipped, the size of one adapter, the count, and a demonstration. Here is its
        Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list of triples.</strong> Each layer is a tuple of a name, its rows, and its
          columns, and <code>for name, rows, columns in layers</code> takes it apart.
        </li>
        <li>
          <strong>split and the last part.</strong> <code>name.split(&quot;.&quot;)[-1]</code> is the
          text after the last point: the kind of the layer.
        </li>
        <li>
          <strong>in on a list.</strong> <code>... in targets</code> is true when the kind is one of
          the targets, as a whole and not as a part of one.
        </li>
        <li>
          <strong>A function of one line.</strong> <code>adapter_size</code> is one multiplication,
          and has a name so that the count reads as a sentence.
        </li>
        <li>
          <strong>Brackets in arithmetic.</strong> <code>rank * (rows + columns)</code> adds first.
          Without the brackets the rank would multiply the rows alone.
        </li>
        <li>
          <strong>A dictionary that is filled in a loop.</strong> <code>sizes[name] = ...</code>{' '}
          keeps the size of each adapter under the name of its layer.
        </li>
        <li>
          <strong>Three values returned.</strong> <code>return base, adapters, sizes</code> hands
          back two numbers and a dictionary, and one line takes them apart.
        </li>
        <li>
          <strong>max with a key.</strong> <code>max(sizes, key=sizes.get)</code> is the name whose
          size is the largest.
        </li>
        <li>
          <strong>A comma in a number.</strong> <code>{'{adapters:,}'}</code> prints 717,568, and{' '}
          <code>{'{guess:>9,}'}</code> does it in nine places.
        </li>
        <li>
          <strong>A text built for a column.</strong> The shape is made into one text first, and then
          given a width, so that it stands in a column.
        </li>
      </ol>
      <p><strong>Trace three layers</strong> through both ways.</p>
      <table>
        <thead><tr><th>layer</th><th>rows x columns</th><th>as shipped: 2 x 16 x 512</th><th>counted: 16 x (rows + columns)</th></tr></thead>
        <tbody>
          <tr><td>block0.q</td><td>512 x 512</td><td>16,384</td><td>16 x 1,024 = 16,384</td></tr>
          <tr><td>block0.up</td><td>2048 x 512</td><td>16,384</td><td>16 x 2,560 = 40,960</td></tr>
          <tr><td>head</td><td>30000 x 512</td><td>16,384</td><td>16 x 30,512 = 488,192</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The count reads the shape of every layer and never a
        width that is supposed to hold for all of them. It keeps the size of each adapter by name,
        because the total alone would not show that one layer is two thirds of it. A layer is a
        target by the last part of its name, as a whole, so that a kind named q does not match a
        layer named query. The count is plain arithmetic on shapes and needs no model in memory, so
        it can run before anything is loaded. And <code>estimate_shipped</code> stays in the file,
        because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Before a run, count what it will train from the
        shapes it will meet, and look at the largest item. The limits: the parameters are not the
        whole memory of a run. Gradients, the state of the optimizer, and the activations of every
        layer come on top, and the frozen model is still held in full. Names and shapes have to come
        from the model that will really be trained, and not from a table like this one. And a count
        says what an adapter costs, not what it is worth: whether the head needs one at all is a
        question for an experiment.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <AdapterCountViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own ten layers at a reading pace: about
          thirty-one seconds in all. The layers drop into a list with their shapes, and a ring marks
          the shapes. A thin red bar grows beside each of the nine layers that get an adapter, and it
          is the same length every time: the estimate that shipped. Then green bars grow to show the
          adapters as counted, each value dropping in as its bar arrives and a ring marking each row.
          For the four square layers the green bar is as long as the red one. For the four wider
          layers it is two and a half times as long. For the head it runs across the whole picture,
          thirty times the red one. Lines rise in at the bottom to give the two totals and the share
          of the head, with rings on the numbers they compare, and the last step gives the result of
          the practice variation, an amber ring marking how much of the head&apos;s bar a rank of four
          keeps. Step through with the buttons. The figure
          rests for two minutes before it plays again, and the motion setting in the site header can
          slow or stop it. Every result comes from the same functions run in the browser and is
          compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'One formula for every layer (what shipped)',
      preferWhen: 'Only square weights of one width get adapters, as with the attention projections of this model alone: then it is exact.',
      cost: 'Every layer of another shape is wrong, and the total with it: 147,456 here where the count is 717,568, and up to 12 times too low in the simulated models when the head is a target.',
    },
    {
      name: 'Count from the shape of each layer (this lesson)',
      preferWhen: 'The targets include layers of several shapes, or the plan decides what fits on a machine.',
      cost: 'It needs the real names and shapes of the model, and it counts parameters only: gradients, the state of the optimizer, and activations come on top.',
    },
    {
      name: 'Start the run and read the count that the library prints',
      preferWhen: 'The model is small enough to load and try, and the number is only wanted as a check.',
      cost: 'It comes after the model is loaded and the machine is paid for, and it gives one total: which layer is two thirds of it stays hidden.',
    },
  ],
};

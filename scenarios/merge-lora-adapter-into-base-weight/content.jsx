import CodeBlock from '../../src/components/CodeBlock.jsx';
import LoraViz from './visuals/LoraViz.jsx';
import solutionSource from './python/src/lora_merge/solution.py?raw';
import starterSource from './python/src/lora_merge/starter.py?raw';
import answerSource from './python/src/lora_merge/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every number on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit fine-tuned a low-rank adapter. The weight W stays frozen, and two small matrices, B and A, are trained
        so that the layer computes W x + (alpha / r) B (A x), where r is the rank. For serving, the adapter is
        merged into the weight once, so no request pays for the extra steps. The merge script that shipped added B
        A to W and left out the scale, alpha / r. The served model was not the model that had been evaluated, and
        nothing crashed to say so.
      </p>
      <p>
        <strong>The action to practice:</strong> merge a low-rank adapter into its base weight. The rule fits in
        three sentences:
      </p>
      <ul>
        <li>Multiply B by A: each cell of the product is one row of B times one column of A.</li>
        <li>Scale the product by alpha / r and add it to W, cell by cell, into a new matrix.</li>
        <li>Prove it: for the same input, the merged weight must give exactly the outputs the adapter gave during training.</li>
      </ul>
      <p>
        <strong>Input.</strong> A 3 by 3 weight, a rank 2 adapter, and one input vector, inline. With alpha 4 and
        rank 2 the scale is 2.0.
      </p>
      <table>
        <thead><tr><th>name</th><th>shape</th><th>rows</th></tr></thead>
        <tbody>
          <tr><td>W</td><td>3 by 3</td><td>[1, 0, 2], [0, 1, -1], [3, 1, 0]</td></tr>
          <tr><td>B</td><td>3 by 2</td><td>[0.5, 0], [0, 0.25], [-0.5, 0.5]</td></tr>
          <tr><td>A</td><td>2 by 3</td><td>[1, 0, 1], [0, 2, -1]</td></tr>
          <tr><td>x</td><td>3</td><td>[1, 2, 3]</td></tr>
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
        Change one behavior. One base model serves several adapters, and switching from one to another means taking
        the first adapter back out of the merged weight before merging the next: nobody wants to reload the base
        weight from disk for every switch. Write <code>unmerge</code>, which returns the weight with the adapter
        removed, merged - (alpha / r) B A. The file below is the worked solution with an empty version of that
        function and a check at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>merge</code> adds the scaled product to every cell. To take it back out,
        subtract the same thing. You can write the two loops again with a minus sign, or notice that subtracting is
        merging with <code>alpha</code> negated.
      </p>
      <p>
        <strong>Expected result.</strong> <code>unmerge(merge(W, B, A, ALPHA), B, A, ALPHA)</code> gives W back, and
        a second adapter merged into the recovered weight gives the outputs 11.0, -3.0, 8.0, the same as merging it
        into W directly.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The answer is one line because <code>merge</code> already does everything except the sign: with{' '}
          <code>-alpha</code> the scale is negative and the same loops subtract. The two loops written out with a
          minus sign print the same output, and the tests run that version too. Like <code>merge</code>, it returns
          a new matrix; a version that changes the merged weight in place passes the arithmetic and fails the
          practice file&apos;s check. One caution for real weights: here W comes back exactly because every number
          is a half or a quarter and the scale is 2. With a rank of 3 and alpha still 4 the scale is 4/3, which a float cannot
          hold exactly, and the tests show the weight coming back only to within rounding error. After many
          switches that error adds up, so keep the original weight when you can. Everything outside the marked
          region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/lora_merge/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: the weight, the adapter, and the input vector, matmul, apply, merge, adapter_forward, a printing helper, and a demonstration that prints the product, the merged weight, the outputs of the adapter, of the merged weight, and of the merge that shipped, the zero-B check, the two size comparisons, the rejected call, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/lora_merge/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution with a second adapter, an empty unmerge, and a check for it. Prints NOT OK until unmerge returns the weight with the adapter taken back out.' },
    { path: 'python/src/lora_merge/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the product, the merged weight, and the outputs against the same arithmetic over exact fractions, the shape errors, the zero-B adapter, the size counts, and the practice variation, and pins the animation fixtures to the solution. The seeded property checks and the comparison with the merge that shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/matrices.json', role: 'fixture', language: 'json',
      description: 'The weight, the two adapter matrices, alpha, and the input vector exactly as the lesson files define them; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further LoRA adapters that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further adapter; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the merged weight&apos;s outputs equal
        the adapter&apos;s outputs; the outputs of the merge that shipped do not; and W is unchanged after merging.
        Run your copy and compare its output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case.</strong> Shapes have to agree in two places, and both raise a{' '}
        <code>ValueError</code> that names the shapes. <code>matmul</code> needs as many columns on the left as rows
        on the right. <code>merge</code> needs the product to be the size of the weight: the demonstration passes a
        B with two rows where the weight has three, and prints the rejected call. A vector of the wrong length is
        caught by <code>zip</code> with <code>strict=True</code>.
      </p>
      <p>
        <strong>What shipped, on the same matrices.</strong> During training the layer gives 11.0, -0.5, 2.0 for
        this input. The merged weight gives 11.0, -0.5, 2.0. The merge that shipped gives 9.0, -0.75, 3.5: it added
        the product once where the scale is 2.0, so half of the adapter went missing. It would have been right only
        with alpha equal to the rank, where the scale is 1, and the tests check that for four values of alpha. On
        three hundred seeded random weights and adapters of rank 1 to 4, the merged weight and the adapter agree to
        nine decimal places, and both agree with the same arithmetic done in exact fractions.
      </p>
      <p>
        <strong>Two facts worth having.</strong> An adapter whose B is all zeros leaves the weight unchanged, which
        is how a low-rank adapter starts training: the model begins exactly where the base model is. And the
        adapter is small only when the layer is large: at 3 by 3 a rank 2 adapter has 12 numbers against the
        weight&apos;s 9, while at 4096 by 4096 and rank 8 it has 65,536 against 16,777,216, which is 0.39 percent.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the weight, the adapter, and an input vector, a matrix product, a matrix times
        a vector, the merge, the layer as it runs during training, a printing helper, and a demonstration. Here is
        its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A matrix as a list of rows.</strong> <code>W</code> is a list of three lists.{' '}
          <code>W[2][0]</code> reads the third row, then its first number. <code>len(W)</code> is the number of
          rows and <code>len(W[0])</code> the number of columns.
        </li>
        <li>
          <strong>A shape check that names both sides.</strong> <code>matmul</code> compares{' '}
          <code>len(left[0])</code> with <code>len(right)</code> and raises a <code>ValueError</code> whose message
          prints both shapes, so the person reading it does not have to work them out.
        </li>
        <li>
          <strong>Three nested loops.</strong> <code>i</code> walks the rows of the left matrix, <code>j</code> the
          columns of the right one, and <code>k</code> the positions they share. <code>total</code> starts at 0.0
          for every cell and adds <code>left[i][k] * right[k][j]</code>. Each finished row is appended to{' '}
          <code>product</code>.
        </li>
        <li>
          <strong>range with len.</strong> <code>range(len(left))</code> yields 0, 1, 2: the row numbers. Indexes
          are needed here because one cell reads from two matrices at different positions.
        </li>
        <li>
          <strong>zip where positions match.</strong> In <code>apply</code>, a row and the vector are walked
          together with <code>zip(row, vector, strict=True)</code>: no index is needed, and a vector of the wrong
          length is an error.
        </li>
        <li>
          <strong>The rank from the data.</strong> <code>rank = len(lora_a)</code>: A has one row per rank, so the
          scale <code>alpha / rank</code> cannot disagree with the adapter that was passed in.
        </li>
        <li>
          <strong>A new matrix.</strong> <code>merge</code> builds <code>merged</code> row by row with{' '}
          <code>append</code> and never assigns into <code>weight</code>. The caller still has the original, which
          the file checks at the end.
        </li>
        <li>
          <strong>A keyword argument at the call.</strong> <code>merge(W, B, A, alpha=rank)</code> names the last
          argument. It reproduces what shipped: with alpha equal to the rank, the scale is 1.
        </li>
        <li>
          <strong>The demonstration.</strong> <code>{'{value:7.2f}'}</code> prints a number in seven columns with
          two decimals. <code>merge(W, zeros, A, ALPHA) == W</code> compares two lists of lists, which are equal
          when every number matches. <code>B[:2]</code> is a slice: the first two rows.
        </li>
      </ol>
      <p><strong>Trace the product.</strong> Each cell of B A is one row of B times one column of A:</p>
      <table>
        <thead><tr><th>cell</th><th>row of B</th><th>column of A</th><th>sum</th><th>times 2.0</th><th>plus W</th></tr></thead>
        <tbody>
          <tr><td>row 1, column 1</td><td>0.5, 0</td><td>1, 0</td><td>0.5 + 0 = 0.5</td><td>1.0</td><td>1 + 1.0 = 2.0</td></tr>
          <tr><td>row 2, column 3</td><td>0, 0.25</td><td>1, -1</td><td>0 - 0.25 = -0.25</td><td>-0.5</td><td>-1 - 0.5 = -1.5</td></tr>
          <tr><td>row 3, column 2</td><td>-0.5, 0.5</td><td>0, 2</td><td>0 + 1.0 = 1.0</td><td>2.0</td><td>1 + 2.0 = 3.0</td></tr>
          <tr><td>row 3, column 3</td><td>-0.5, 0.5</td><td>1, -1</td><td>-0.5 - 0.5 = -1.0</td><td>-2.0</td><td>0 - 2.0 = -2.0</td></tr>
        </tbody>
      </table>
      <p>
        Then the outputs. W x is 7, -1, 5. A x is 4, 1, and B times that is 2.0, 0.25, -1.5. Scaled by 2.0 and added:
        11.0, -0.5, 2.0. The merged weight times x gives the same three numbers in one step.
      </p>
      <p>
        <strong>Why these decisions.</strong> The merge returns a new matrix because the base weight is shared: other
        adapters, and the next evaluation, still need it. The scale is computed from the rank of the matrix that
        was passed, not from a separate setting that can go stale. The proof compares outputs, not matrices,
        because outputs are what a user of the model sees, and a comparison of outputs would have caught the script
        that shipped before it reached production.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Compute a result two independent ways and require them to
        agree: the same check guards any change that is supposed to be invisible, such as a cache, a quantized
        copy, or a rewritten prompt template. Its limits here: real weights are large arrays handled by a numeric
        library, not lists of lists; real merges agree to within rounding error, not exactly, so the comparison
        needs a tolerance; some adapter variants use a different scale, so the scale has to come from the
        adapter&apos;s own configuration; and a merged weight can no longer be switched to another adapter without
        taking this one back out.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <LoraViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own matrices at a reading pace: about half a minute in all. The
          top row is the product: B, A, and B A, dropping in one after another. For the first cell, the row of B in
          hand lights blue and the column of A amber, a token from each of their numbers travels to the cell, and
          the cell is written as they arrive. The other eight follow quickly, the light sliding from cell to cell.
          The second row is the sum: the frozen weight, the product scaled by 2.0 (a copy of B A comes down to be
          scaled), and the merged weight. For each of its rows, a token from each number of W and of the scaled
          product travels across, and the row is written in green as they meet. On the right are the outputs for one
          input, three ways: the adapter as it ran during training, the merged weight, whose rows send their outputs
          across, giving the same numbers, and the merge that shipped, in red, which does not. The last steps
          add the two facts about adapters and the practice variation. Step through with the buttons. The figure
          rests for two minutes before it plays again, and the motion setting in the site header can slow or stop
          it. Every number comes from the same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Serve the adapter unmerged',
      preferWhen: 'Several adapters share one base model and requests choose between them, or the adapter is still changing. Nothing has to be merged, and switching is free.',
      cost: 'Every request pays for two more matrix products per adapted layer, and the serving stack has to carry the adapter machinery that training used.',
    },
    {
      name: 'Merge the adapter into the weight (this lesson)',
      preferWhen: 'One adapter is final and latency matters. The served layer is one matrix again, as fast as the base model, and no adapter code runs in production.',
      cost: 'The scale has to be exactly the one training used, and nothing fails loudly when it is not. The merged weight is as large as the base, so every merged adapter is a full copy, and switching means taking it back out.',
    },
    {
      name: 'Fine-tune the whole weight',
      preferWhen: 'The task is far from what the base model knows, there is enough data, and the cost of training and storing a full copy is acceptable.',
      cost: 'Every weight is trained and stored: 16,777,216 numbers for one 4096 by 4096 layer where a rank 8 adapter has 65,536. Each task then needs its own copy of the model.',
    },
  ],
};

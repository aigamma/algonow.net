import CodeBlock from '../../src/components/CodeBlock.jsx';
import DecayGroupsViz from './visuals/DecayGroupsViz.jsx';
import solutionSource from './python/src/decay_groups/solution.py?raw';
import starterSource from './python/src/decay_groups/starter.py?raw';
import answerSource from './python/src/decay_groups/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit fine-tunes a small language model. The training script came from an older project, and it holds
        a list of name pieces that get no weight decay: <code>bias</code> and <code>LayerNorm.weight</code>.
        Weight decay pulls a parameter toward zero at every step. That is wanted for the large matrices, and
        not for a bias or for the weight of a normalization layer. The new model calls its normalization
        layers <code>ln_1</code>, <code>ln_2</code>, and <code>ln_f</code>. So the second piece of the list
        matched no name, and those weights were decayed for the whole run. Nothing failed, and nothing said
        so.
      </p>
      <p>
        <strong>The action to practice:</strong> choose the group of a parameter by its shape. The rule fits
        in three sentences:
      </p>
      <ul>
        <li>A parameter with two or more dimensions gets weight decay.</li>
        <li>Every other parameter, a vector or a single number, gets none.</li>
        <li>Whatever the rule, check that every parameter is in the groups exactly once.</li>
      </ul>
      <p>
        <strong>Input.</strong> The twelve parameters of a small model, inline: the name of each, and its
        shape as a tuple.
      </p>
      <table>
        <thead><tr><th>kind</th><th>names</th><th>shapes</th></tr></thead>
        <tbody>
          <tr><td>4 matrices</td><td>embed.weight, h.0.attn.weight, h.0.mlp.weight, head.weight</td><td>(1000, 32), (96, 32), (128, 32), (1000, 32)</td></tr>
          <tr><td>5 biases</td><td>h.0.ln_1.bias, h.0.attn.bias, h.0.ln_2.bias, h.0.mlp.bias, ln_f.bias</td><td>(32,), (96,), (32,), (128,), (32,)</td></tr>
          <tr><td>3 normalization weights</td><td>h.0.ln_1.weight, h.0.ln_2.weight, ln_f.weight</td><td>(32,) each</td></tr>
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
        Change one behavior. Some training recipes keep weight decay off the embeddings as well. The shape
        rule cannot tell: a table of embeddings is a matrix like any other. Write{' '}
        <code>split_sparing_embeddings</code>: like <code>split_by_shape</code>, and a parameter whose name
        starts with <code>embed.</code> gets no decay either. The file below has the parameters,{' '}
        <code>split_by_shape</code>, and <code>check_groups</code> of the worked solution, a version of the
        new function that is still the shape rule, and three checks at the bottom; as shipped it prints{' '}
        <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>name.startswith(&quot;embed.&quot;)</code> is <code>True</code> for such a
        name. A parameter gets decay when it has two or more dimensions and is not one of those.
      </p>
      <p>
        <strong>Expected result.</strong> <code>embed.weight</code> moves to the group without decay, so 3
        parameters get decay and 9 do not. <code>head.weight</code> has the shape of the embeddings, and keeps
        its decay.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          <code>and not</code> joins the two tests: a parameter gets decay only when it has at least two dimensions and its
          name does not start with <code>embed.</code>. <code>startswith</code> looks at the beginning of a
          name and nowhere else, and the dot is part of the piece, so a parameter called{' '}
          <code>embedding.weight</code> or <code>h.0.embed.weight</code> would not be spared. The size of the
          table cannot serve here: the head has the same shape, 1000 by 32, and a version that goes by the
          size takes the decay off the head as well. The third check catches that. This is a rule by name
          again, and it has the weakness the lesson began with: on a model that calls its table{' '}
          <code>tok_emb</code>, it matches nothing. So keep the habit of the worked example, and count what a
          rule by name matched. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/decay_groups/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: the names and shapes of twelve parameters, matched (how many names contain a piece), split_by_name (what shipped), split_by_shape (decay for two or more dimensions), check_groups (every parameter in the groups exactly once), kept (what decay alone leaves of a weight), and a demonstration that prints the group of every parameter under both rules, what each piece of the old list matched, the sizes of the groups, the parameters decayed by mistake, the refusal of a grouping without the head, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/decay_groups/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s parameters, split_by_shape, and check_groups, a split_sparing_embeddings that is still the shape rule, and three checks for it. Prints NOT OK until the embeddings get no decay either.' },
    { path: 'python/src/decay_groups/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks both splits against ones written another way, that the number of dimensions decides and not the name or the size, the count of what a piece matched, the refusal of a grouping that misses or doubles a parameter, what decay alone leaves of a weight, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/parameters.json', role: 'fixture', language: 'json',
      description: 'The twelve parameters, the old list of name pieces, and the settings of the run exactly as the lesson files define them; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of parameters that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of parameters; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the group with decay is exactly
        the four matrices, in the order of the model; the two groups together hold twelve names; and the
        piece <code>LayerNorm.weight</code> is in no name. Run your copy and compare its output with the
        expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a grouping that misses a parameter, or lists one twice.{' '}
        <code>check_groups</code> raises a <code>ValueError</code> that names the parameter and says how often
        it was found, and the demonstration shows that on a grouping that forgets the head. A parameter that
        reaches the optimizer in no group is never updated, and nothing reports it.
      </p>
      <p>
        <strong>What shipped, on the same model.</strong> The old list decays seven parameters where the shape
        rule decays four. The three it gets wrong are the normalization weights: 96 numbers of 71,584, each
        of which scales a whole channel. In the AdamW optimizer, decay multiplies a weight by 1 minus the
        rate times the decay at every step. At a rate of 0.0003 and a decay of 0.1, that leaves 55% of a weight after 20,000 steps
        if nothing pushes back. The file does not train a model, so the 55% is the pull and not the outcome.
        At a rate of 0.00002 and a decay of 0.01 the same sum leaves 99.6%: how much the mistake costs
        depends on the run.
      </p>
      <p>
        <strong>How it was checked.</strong> On five hundred seeded random models, with shapes of zero to four
        dimensions, the shape rule equals a split written another way, every parameter is in the groups
        exactly once, and the check names the first parameter for which that fails. The model of the lesson
        was also named in three ways: with <code>LayerNorm</code> in the names, as the old list expects, with{' '}
        <code>ln_1</code>, and with <code>norm1</code>. The old list gives the right groups for the first
        naming only. The shape rule gives the same four and eight for all three. A longer list, with{' '}
        <code>ln_</code> added, is right for this model and wrong again for the third naming. And a list of
        names can match too much: a matrix called <code>rel_bias.weight</code> loses its decay, because its
        name contains <code>bias</code>.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: twelve parameters, the old list, a count, the rule that shipped, the
        rule by shape, a check, a small sum, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A shape is a tuple.</strong> <code>(1000, 32)</code> has two numbers. <code>(32,)</code> has
          one, and the comma is what makes it a tuple: <code>(32)</code> is the plain number 32.
        </li>
        <li>
          <strong>len counts the dimensions.</strong> <code>len(shape)</code> is 2 for a matrix and 1 for a
          vector, whatever the sizes are.
        </li>
        <li>
          <strong>A dictionary keeps its order.</strong> <code>for name in parameters</code> goes through the
          names, and <code>.items()</code> gives each name with its shape, as they were written. So the
          groups come out in the order of the model.
        </li>
        <li>
          <strong>in, for text.</strong> <code>piece in name</code> is true when the piece occurs anywhere in
          the name. It minds capital letters.
        </li>
        <li>
          <strong>A flag.</strong> <code>listed</code> starts as <code>False</code> for every name, and
          becomes <code>True</code> when a piece is found in it.
        </li>
        <li>
          <strong>Two lists from one loop, returned as a pair.</strong> <code>return decay, no_decay</code>{' '}
          returns both, and <code>decay, free = split_by_shape(PARAMETERS)</code> takes the pair apart.
        </li>
        <li>
          <strong>Counting in a list.</strong> <code>group.count(name)</code> is how often the name is in the
          list: 0, 1, or more, where <code>in</code> would only say yes or no.
        </li>
        <li>
          <strong>raise, try, and except.</strong> <code>raise ValueError(...)</code> stops the function with a
          message. The demonstration expects that once, so it puts the call under <code>try</code>, and{' '}
          <code>except ValueError as error</code> catches the error and prints its message.
        </li>
        <li>
          <strong>A slice.</strong> <code>decay[:-1]</code> is the list without its last name: the grouping
          that forgets the head.
        </li>
        <li>
          <strong>A product and a power.</strong> <code>math.prod(shape)</code> multiplies the sizes, which
          gives the number of values. <code>(1 - rate * decay) ** steps</code> is one factor applied at
          every step.
        </li>
        <li>
          <strong>One of two values in one line.</strong>{' '}
          <code>&quot;decay&quot; if name in decay else &quot;no decay&quot;</code>.
        </li>
        <li>
          <strong>Formats.</strong> <code>str(shape)</code> turns the tuple into text first, because a tuple
          cannot be padded as it is. <code>:.0%</code> prints 0.5488 as 55%. And a text in single quotes can
          hold double quotes.
        </li>
      </ol>
      <p><strong>Trace the first four parameters</strong> through both rules.</p>
      <table>
        <thead><tr><th>name</th><th>shape</th><th>len</th><th>by shape</th><th>a piece of the old list in it?</th><th>as shipped</th></tr></thead>
        <tbody>
          <tr><td>embed.weight</td><td>(1000, 32)</td><td>2</td><td>decay</td><td>none</td><td>decay</td></tr>
          <tr><td>h.0.ln_1.weight</td><td>(32,)</td><td>1</td><td>no decay</td><td>none</td><td>decay</td></tr>
          <tr><td>h.0.ln_1.bias</td><td>(32,)</td><td>1</td><td>no decay</td><td>bias</td><td>no decay</td></tr>
          <tr><td>h.0.attn.weight</td><td>(96, 32)</td><td>2</td><td>decay</td><td>none</td><td>decay</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The shape says what a parameter is, and a name only says what
        someone called it. The check is separate from the rule, so that it also guards three groups, a
        grouping written by hand, and the next rule. <code>matched</code> is there because the failure was
        silent: a rule that matches nothing should be a number on the screen. And{' '}
        <code>split_by_name</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Choose by a property of the thing and not by its label,
        when the property is what you mean, and count what every rule matched. The limits: the shape rule is
        a default. Embeddings are matrices, and sparing them takes a name after all, as in the practice
        below. A model may hold vectors that are neither biases nor normalization weights, and those need a
        look at the model. An adapter that is trained alone usually has matrices only, so its group without
        decay is empty, and that is right. This file works on names and shapes. In a training script the
        same loop runs over the named parameters of the model, skips the frozen ones, and hands the
        optimizer two groups, one of them with a decay of zero. And the 55% holds for a constant rate: a
        schedule that lowers the rate lowers the pull.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <DecayGroupsViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own parameters at a reading pace: about thirty-five
          seconds in all. Each row is a parameter, dropping in with its name, its shape, and a small picture
          of the shape that grows out: a block for a matrix, a line for a vector. First the old list is tried:
          an amber box walks down the names, and a mark grows beside each name that contains the piece bias
          as the box reaches it; walking again for the piece LayerNorm.weight, it finds none. The column that
          follows grows out row by row with the groups as shipped. A filled label means decay and an outline
          means none, and the three normalization weights that were decayed by mistake are red. Then the
          length of each shape is counted, turning its picture green, and the green column shows the groups
          by shape. A red ring closes in on the three rows where the two columns differ. Below the table a bar
          shrinks as the steps of a run go by, to show what decay alone leaves of a weight; a green box walks
          the names for the check, and a red ring marks the head, which the refused grouping forgets. The last
          step adds the groups of the practice variation. Step through with the buttons. The figure rests for
          two minutes before it plays again,
          and the motion setting in the site header can slow or stop it. Every result comes from the same
          functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'A list of name pieces (what shipped)',
      preferWhen: 'There is one model, whose names you have read, and the rule is one that a shape cannot express, such as sparing the embeddings.',
      cost: 'It is written for one way of naming. On this model one of its two pieces is in no name, and three normalization weights are decayed without a word.',
    },
    {
      name: 'By the number of dimensions (this lesson)',
      preferWhen: 'The script has to serve more than one model, or the model may change under it.',
      cost: 'It cannot tell a table of embeddings from any other matrix, nor a vector that should be decayed from one that should not.',
    },
    {
      name: 'Decay for every parameter',
      preferWhen: 'The rate, the decay, and the steps multiply to something small, so the pull is small: at a rate of 0.00002 and a decay of 0.01, 99.6% of a weight is left after 20,000 steps.',
      cost: 'The pull grows with the run. At a rate of 0.0003 and a decay of 0.1 it leaves 55%, on weights that were never meant to shrink.',
    },
  ],
};

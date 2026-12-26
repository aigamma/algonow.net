import CodeBlock from '../../src/components/CodeBlock.jsx';
import LayerRatesViz from './visuals/LayerRatesViz.jsx';
import solutionSource from './python/src/layer_rates/solution.py?raw';
import starterSource from './python/src/layer_rates/starter.py?raw';
import answerSource from './python/src/layer_rates/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import namesFixture from './python/fixtures/names.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit fine-tunes a model of twelve layers. The layers near the input hold general
        features, so they get a lower learning rate than the layers near the output: each
        layer trains at 0.8 times the rate of the layer above it. The script that shipped read
        the number of a layer from one character of its name. That was right for a model of
        six layers. In this one, layers 10 and 11 were read as layer 1, and the two layers that
        should train fastest trained at about a tenth of their rate.
      </p>
      <p>
        <strong>The action to practice:</strong> read the number of the layer from the name as
        a whole number. The rule fits in three sentences:
      </p>
      <ul>
        <li>Split the name of a parameter at its dots: for a layer of the encoder, the third part is the number of the layer, however many digits it has.</li>
        <li>The rate of a parameter is the base rate, times the decay once for every step from the top down to its layer.</li>
        <li>A name that is not known gets no rate at all: the script stops and says which name it was.</li>
      </ul>
      <p>
        <strong>Input.</strong> The names of fourteen parameters: one of the embeddings, one
        of each of twelve layers, and one of the classifier; a base rate of 100 millionths; and
        a decay of 0.8. All of it is inline.
      </p>
      <table>
        <thead><tr><th>name</th><th>as shipped: the character at place 14</th><th>by the rule: the third part</th></tr></thead>
        <tbody>
          <tr><td>encoder.layer.9.output.weight</td><td>9, so layer 9</td><td>9, so layer 9</td></tr>
          <tr><td>encoder.layer.10.output.weight</td><td>1, so layer 1</td><td>10, so layer 10</td></tr>
          <tr><td>encoder.layer.11.output.weight</td><td>1, so layer 1</td><td>11, so layer 11</td></tr>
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
        Change one behavior. Other models name their layers in other ways:{' '}
        <code>h.7.attn.weight</code> has its number in the second part, and{' '}
        <code>decoder.layers.3.fc1.weight</code> in the third. As the practice file is written,{' '}
        <code>layer_of</code> looks at the third part only, as the worked example does, so it
        finds no layer in <code>h.7.attn.weight</code>. Change <code>layer_of</code> so that it
        gives the number of the layer wherever it stands: the first part of the name that is a
        whole number. A name with no such part has no layer, and gets <code>None</code>. The
        file below has six names from three models, <code>layer_of</code> as shipped, and
        four checks at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Go through <code>name.split(".")</code>, and return{' '}
        <code>int(part)</code> for the first part for which <code>part.isdigit()</code> is
        true.
      </p>
      <p>
        <strong>Expected result.</strong> 5 of 6 names have a layer number.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          A loop over the parts, with a return at the first one that is a number. There are
          three mistakes to look for. Reading one digit is the mistake that shipped, in another
          place: layer 10 comes out as layer 1. Taking every digit of the name turns{' '}
          <code>decoder.layers.3.fc1.weight</code> into layer 31, because the 1 of fc1 is a
          digit too. And a test such as <code>if number:</code> takes layer 0 for no layer at
          all, because 0 counts as false; that is why the file asks <code>is None</code>. On
          1,000 seeded names in four ways of naming, the answer is right for all of them; the
          third part alone is right for 815, the first digit for 324, and every digit of the
          name for 557. One more thing to know: <code>isdigit</code> is also true for a few
          signs that <code>int</code> cannot read, such as a superscript two, and{' '}
          <code>isdecimal</code> is the strict test; for names in plain letters and digits the
          two agree. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/layer_rates/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: fourteen names, depth_by_character (what shipped), depth_of (the third part of the name as a whole number), rate (the base rate times the decay for every step down), and a demonstration. Runs alone.' },
    { path: 'python/src/layer_rates/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: six names from three models, layer_of as shipped, and four checks. Prints NOT OK until the number of a layer is found wherever it stands in a name.' },
    { path: 'python/src/layer_rates/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every depth against one found by a regular expression and every rate against a product made in a loop, the names that are refused, the two layers that shipped wrong, the limits of the rule, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. Models of other sizes and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/names.json', role: 'fixture', language: 'json', source: namesFixture,
      description: 'The names, the number of layers, the base rate, and the decay exactly as solution.py defines them, and the names of the practice file; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: each rate is
        0.8 times the rate above it; the classifier trains at the base rate; by the rule layer
        10 is read as ten; as shipped it is read as one; and the two layers with two digits
        are the ones that shipped wrong. Run your copy and compare its output with the
        expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a value that is taken from a place in a text.
        The character at place 14 of <code>encoder.layer.10.output.weight</code> is a 1.
      </p>
      <p>
        <strong>What shipped, on the same names.</strong> As shipped, layers 10 and 11 train
        at 8.59 millionths, the rate of layer 1, where it should be 64.00 and 80.00: 13 and 11
        in 100 of their rate. By the rule every layer has a higher rate than the layer below
        it.
      </p>
      <p>
        <strong>How it was checked.</strong> Every depth is compared with one found by a
        regular expression, and every rate with a product made in a loop. The lesson is
        arithmetic, so the rest is exact: for models of 6 and 10 layers what shipped misreads
        no layer, and for 12, 24, and 48 layers it misreads 2, 14, and 38, every layer from
        number 10 on. In the model of 24 layers the top layer trains at less than 1 in 100 of
        its rate. With a prefix in front of the names, as shipped all fourteen parameters are
        given the base rate without a word, and the rule refuses all fourteen. And the decay
        has to be chosen with the depth: 0.8 leaves the embeddings of 12 layers at 5.5 in 100
        of the base rate, and those of 24 layers at 0.4 in 100. Nothing here trains a model,
        so how much a layer learns at a rate was not measured, only the rate that it is given.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the names, <code>depth_by_character</code>,{' '}
        <code>depth_of</code>, <code>rate</code>, and a demonstration. Here is its Python,
        construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list built in a loop.</strong>{' '}
          <code>{'NAMES.append(f"encoder.layer.{number}.output.weight")'}</code> makes the
          twelve names of the layers, one for each number.
        </li>
        <li>
          <strong>A character of a text.</strong> <code>name[14]</code> is the one character
          at place 14. For layer 10 it is a 1.
        </li>
        <li>
          <strong>split.</strong> <code>name.split(".")</code> gives the parts of a name, and{' '}
          <code>parts[2]</code> is the third of them: for layer 10 it is the text 10.
        </li>
        <li>
          <strong>int.</strong> <code>int("10")</code> is the whole number ten. For a text
          that is no number it raises a <code>ValueError</code>.
        </li>
        <li>
          <strong>startswith.</strong>{' '}
          <code>name.startswith("encoder.layer.")</code> asks how a name begins, before a part
          of it is read.
        </li>
        <li>
          <strong>raise ValueError.</strong> A name that is not known stops the script, with a
          message that says which name it was.
        </li>
        <li>
          <strong>A power.</strong> <code>DECAY ** (LAYERS + 1 - depth)</code> multiplies the
          decay by itself once for every step down from the top.
        </li>
        <li>
          <strong>reversed.</strong> <code>reversed(NAMES)</code> goes through the names from
          the classifier down, without changing the list.
        </li>
        <li>
          <strong>join.</strong> <code>{'" and ".join(...)'}</code> puts the numbers of the
          wrong layers into one text.
        </li>
        <li>
          <strong>assert inside a loop, and with a message.</strong> Five facts about the
          result are checked before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace one name</strong> both ways: <code>encoder.layer.10.output.weight</code>.</p>
      <table>
        <thead><tr><th>step</th><th>as shipped</th><th>by the rule</th></tr></thead>
        <tbody>
          <tr><td>what is read</td><td>the character at place 14: a 1</td><td>the third part of the name: 10</td></tr>
          <tr><td>the layer</td><td>1</td><td>10</td></tr>
          <tr><td>steps down from the classifier</td><td>11</td><td>2</td></tr>
          <tr><td>the rate</td><td>100 times 0.8 eleven times: 8.59</td><td>100 times 0.8 twice: 64.00</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The number is a part of the name, and not a
        place in it, because a place holds one digit and a number can have two. A name that is
        not known raises an error, because a parameter that gets the rate of the classifier by
        default trains wrongly without a word. The depth counts from the input, so the
        embeddings are at 0, and the rate is a power of the decay, so that every step down
        costs the same share. And <code>depth_by_character</code> stays in the file, because
        it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Read a number as a number: split the
        text into its parts and convert the part, and never take a place in the text for a
        value. The limits: the file has to be told how many layers the model has, and with a
        number that is too small the upper layers get rates above the base rate. The names are
        those of one model; another model names its layers in another way, which is the
        practice variation. The decay has to be chosen with the depth of the model. And in a
        framework the rates go to the optimizer as groups of parameters, each group with a
        rate of its own: in PyTorch, a list of dictionaries, each with its{' '}
        <code>params</code> and its <code>lr</code>.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <LayerRatesViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own names at a reading pace: about
          thirty-one seconds in all. The fourteen names come in from the classifier at the top
          down to the embeddings. A red line appears under the character at place 14 of each
          layer name, and the bars of the rates as shipped grow: they fall to 8.59 for layers
          11 and 10, in red, and then jump up to 51.20 for layer 9. Then a green frame appears
          around the third part of each name, and the bars by the rule grow: each is 0.8 times
          the one above it. Lines at the bottom give both results and the result of the
          practice variation. Step through with the buttons. The figure rests for two minutes
          before it plays again, and the motion setting in the site header can slow or stop
          it. Every result comes from the same functions run in the browser and is compared
          with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'One character at a fixed place of the name (what shipped)',
      preferWhen: 'The model has ten layers or fewer, and its names will never change.',
      cost: 'Every layer from number 10 on is misread: 2 of 12 layers, 14 of 24, and 38 of 48, and a misread layer trains at 13 in 100 of its rate or less.',
    },
    {
      name: 'The third part of the name, read as a whole number (this lesson)',
      preferWhen: 'The names follow one known pattern, and a name outside it should stop the run.',
      cost: 'It knows one way of naming: of 1,000 seeded names in four ways of naming it refused 728, which is safe, and of no use for those models.',
    },
    {
      name: 'Groups built from the layers of the model itself',
      preferWhen: 'You hold the model and can go through its layers in order, so that no name has to be read.',
      cost: 'The code is tied to how one model is built, and it cannot be checked from a list of names, as everything on this page was.',
    },
  ],
};

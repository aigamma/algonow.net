import CodeBlock from '../../src/components/CodeBlock.jsx';
import ModelFallbackViz from './visuals/ModelFallbackViz.jsx';
import solutionSource from './python/src/model_fallback/solution.py?raw';
import starterSource from './python/src/model_fallback/starter.py?raw';
import answerSource from './python/src/model_fallback/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s assistant asks a large model, and when that fails it falls back to a medium one, and then
        to a small one. The fallback caught every error. Then a release built requests with a field missing.
        The large model refused them, the medium model refused them, and the small model, which is less
        strict, answered. For two days those users got the weakest model, at three calls for each request,
        and not one error was reported.
      </p>
      <p>
        <strong>The action to practice:</strong> fall back only on an error that another model can fix. The
        rule fits in three sentences:
      </p>
      <ul>
        <li>When a model times out or is busy, write that down and try the next model.</li>
        <li>Every other error is passed on at once: a request that is wrong is wrong for every model.</li>
        <li>The result says which model answered, and what failed before it.</li>
      </ul>
      <p>
        <strong>Input.</strong> A chain of three models, and four requests, inline. A stand-in for the model
        API says what each model does with each request.
      </p>
      <table>
        <thead><tr><th>request</th><th>large</th><th>medium</th><th>small</th></tr></thead>
        <tbody>
          <tr><td>r1, all is well</td><td>answers</td><td>answers</td><td>answers</td></tr>
          <tr><td>r2, the large model is slow</td><td>times out</td><td>answers</td><td>answers</td></tr>
          <tr><td>r3, a field is missing</td><td>refuses</td><td>refuses</td><td>answers</td></tr>
          <tr><td>r4, two models are down</td><td>is busy</td><td>times out</td><td>answers</td></tr>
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
        Change one behavior. Some requests must not go to the small model: it cannot use the tools that the
        request needs. Write <code>ask_within</code>: like <code>ask</code>, and the chain ends at the
        weakest model that may answer this request. If no model up to that one answers, nobody does. The
        file below has the models, the requests, the stand-in, and <code>ask</code> of the worked solution, a
        version of the new function in which any model may answer, and four checks at the bottom; as shipped
        it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>models.index(weakest)</code> is the place of that model in the list,
        counted from 0. A slice up to that place plus one is the part of the chain that may answer. Hand
        that part to <code>ask</code>.
      </p>
      <p>
        <strong>Expected result.</strong> With medium as the weakest model, r4 gets no answer, where the small
        model answered it before, and r2 is still answered by the medium one.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          <code>models.index(weakest)</code> is the place of that model, counted from 0: 1 for medium. A
          slice stops before its end, so <code>[:1]</code> would be the large model alone, and{' '}
          <code>+ 1</code> keeps the weakest model in. The second check catches a version without it. The
          rest is <code>ask</code>, unchanged, so the rule about errors is written once. With medium as the
          weakest model, r4 ends in a <code>RuntimeError</code> that names the two failures. That is the
          point of the variation: here no answer is better than one from a model that cannot do the job. A
          name that is not in the list makes <code>index</code> raise a <code>ValueError</code> of its own,
          which is passed on like any request that is wrong. Everything outside the marked region is the
          practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/model_fallback/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: three models, four requests, call (a stand-in for the model API), ask_shipped (what shipped: every error is a reason to fall back), ask (only a timeout or a busy model is), and a demonstration that prints who answers each request after how many calls under both, the calls in all, what failed before the answer to r4, the error that is passed on for r3, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/model_fallback/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s models, requests, stand-in, and ask, an ask_within in which any model may answer, and four checks for it. Prints NOT OK until the chain ends at the weakest model that may answer.' },
    { path: 'python/src/model_fallback/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every walk down the chain against one read off what each model does with the request, that a wrong request and an unexpected error are passed on at once, that what shipped hides both, the error when nobody answers, which kinds of error an except clause catches, and the practice variation with four wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/requests.json', role: 'fixture', language: 'json',
      description: 'The models and the four requests exactly as the lesson files define them, and the weakest model of the practice variation; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further chains of requests that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further chain; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: as shipped, the small model
        answers the request that is wrong; with the rule, r2 is answered by the medium model; and the four
        requests take nine calls as shipped and seven with the rule. Run your copy and compare its output
        with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a request that no model answers, because every model times out
        or is busy. <code>ask</code> raises a <code>RuntimeError</code> that lists what failed, model by
        model. A request that is wrong raises the <code>ValueError</code> of the model that refused it,
        after one call.
      </p>
      <p>
        <strong>What shipped, on the same requests.</strong> r3 is answered by the small model after three
        calls, and nothing is reported. A mistake in the code, a missing key for example, is tried on all
        three models and then hidden behind the words &quot;no model answered&quot;. With the rule it shows
        itself at the first call.
      </p>
      <p>
        <strong>How it was checked.</strong> Every walk down the chain equals one read off what each model
        does with the request, with no error raised or caught, for two thousand seeded random requests on
        chains of one to three models. The rule never makes a call that the shipped version did not make,
        and changes nothing when no model refuses. In a simulated run of 20,000 requests, 1,019 are wrong.
        As shipped every request gets an answer, and no error is reported. The small model answers 1,060
        requests, and 1,019 of those, 96%, are the wrong ones. With the rule those 1,019 are passed on after
        one call each, the small model answers the 41 that needed it, and 2,038 calls are saved.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: three models, four requests, a log of calls, a stand-in for the API,
        the fallback that shipped, the fallback with the rule, and a demonstration. Here is its Python,
        construct by construct.
      </p>
      <ol>
        <li>
          <strong>try and except inside a loop.</strong> <code>try</code> makes the call. If the call raises
          one of the errors that the <code>except</code> line names, that block runs, and the loop goes on
          to the next model.
        </li>
        <li>
          <strong>return inside try.</strong> When the call succeeds, <code>return</code> ends the function
          there. The first answer is the answer.
        </li>
        <li>
          <strong>A tuple of error types.</strong>{' '}
          <code>except (TimeoutError, ConnectionError) as error</code> catches those two kinds, and the
          kinds that derive from them: a reset connection is a kind of <code>ConnectionError</code>. It
          catches nothing else.
        </li>
        <li>
          <strong>An error that is not caught passes on.</strong> <code>ValueError</code> is not in the
          tuple, so it leaves <code>ask</code> at once and reaches the caller with its message. No line of
          code does that: it is what an error does when nobody catches it.
        </li>
        <li>
          <strong>except Exception.</strong> What shipped catches nearly everything: a timeout, a refusal,
          and a mistake in our own code, such as a missing key. <code>continue</code> then goes to the next
          model.
        </li>
        <li>
          <strong>The error as a value.</strong> <code>as error</code> gives the error a name, and{' '}
          <code>type(error).__name__</code> is the name of its kind, for the list of what failed.
        </li>
        <li>
          <strong>A new list for every call.</strong> <code>failed = []</code> stands inside the function.
          Written as a default value in the <code>def</code> line, it would be one list shared by every
          call.
        </li>
        <li>
          <strong>raise after the loop.</strong> The line after the loop is reached only when no model
          returned an answer.
        </li>
        <li>
          <strong>A log in a list.</strong> The stand-in appends every call to <code>CALLS</code>, and{' '}
          <code>len(CALLS) - before</code> is the number of calls since <code>before</code> was read.
        </li>
        <li>
          <strong>Functions as values.</strong> The demonstration loops over pairs of a label and a
          function, and calls whichever function it holds: <code>function(request, MODELS)</code>.
        </li>
      </ol>
      <p><strong>Trace r3</strong>, the request with a field missing, through both versions.</p>
      <table>
        <thead><tr><th>model</th><th>the call</th><th>as shipped</th><th>with the rule</th></tr></thead>
        <tbody>
          <tr><td>large</td><td>raises ValueError</td><td>caught, and on to the next</td><td>not in the tuple: passed on</td></tr>
          <tr><td>medium</td><td>raises ValueError</td><td>caught, and on to the next</td><td>not called</td></tr>
          <tr><td>small</td><td>answers</td><td>returned as the answer</td><td>not called</td></tr>
          <tr><td>in all</td><td></td><td>the small model, after 3 calls</td><td>a ValueError, after 1 call</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> For every kind of error the question is whether another model
        can fix it. A timeout or a busy model: yes. A request that is wrong: no, and its sender has to hear
        of it. A mistake in our own code: no. The <code>except</code> line names what to fall back on, and
        not what to pass on, so that an error nobody thought of lands on the safe side. The result says who
        answered and what failed, so that fallbacks can be counted. And <code>ask_shipped</code> stays in
        the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Catch what you can handle, by name, and let everything
        else pass. The limits: a real client library has error types of its own, so sort them once into the
        two groups, with its documentation open. A request can be wrong for one model only, when it is too
        long for a smaller one, and then a fallback cannot help either. A fallback moves load: when the
        large model is down, the medium one gets all of its requests. A smaller model writes other answers,
        so whoever reads an answer should be able to know which model wrote it. And three models with a
        timeout each add up, so the whole chain needs one deadline.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ModelFallbackViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own requests at a reading pace: about thirty-four
          seconds in all. The three models stand across the top, in the order of the chain. Each request has
          a row of three boxes that say what each model does with it, and under them two rows of marks: the
          calls as shipped in amber, and the calls with the rule in green. A request travels down the chain
          as a dot, and a mark appears as it reaches each model: an outline is a call that failed, after
          which the dot moves on to the next model, and a filled mark is the call that ended the walk. The
          requests are played one after another. For r3, in which a field is missing, the amber dot goes all
          the way to the small model, whose answer is drawn in red, and the green one stops at the large
          model, where the error is passed on. Then the calls are added up and grow as two bars, and in the
          last step the end of the chain of r4 grows down its row, for the practice variation. Step through
          with the buttons. The figure rests
          for two minutes before it plays again, and the motion setting in the site header can slow or stop
          it. Every result comes from the same functions run in the browser and is compared with the Python
          run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Fall back on every error (what shipped)',
      preferWhen: 'Hardly ever: perhaps for a feature where any answer is better than an error, and where a request cannot be wrong.',
      cost: 'A wrong request can cost a call to every model and is answered by the first one that accepts it: 1,019 times in the simulated run, with no error reported.',
    },
    {
      name: 'Fall back only on a timeout or a busy model (this lesson)',
      preferWhen: 'Requests can be wrong, or the code can, and somebody has to hear of it.',
      cost: 'The list of errors has to be kept right for the client library in use, and a new kind of passing failure is passed on until it is added.',
    },
    {
      name: 'No fallback: one model, and an error when it fails',
      preferWhen: 'The answer of a smaller model would be worse than no answer, as in a step whose output other steps rely on.',
      cost: 'Every timeout and every busy model reaches the user: in the simulated run, the 1,345 requests that the medium or the small model answered.',
    },
  ],
};

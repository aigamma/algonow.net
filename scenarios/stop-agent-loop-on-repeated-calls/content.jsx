import CodeBlock from '../../src/components/CodeBlock.jsx';
import AgentLoopViz from './visuals/AgentLoopViz.jsx';
import solutionSource from './python/src/agent_loop_guard/solution.py?raw';
import starterSource from './python/src/agent_loop_guard/starter.py?raw';
import answerSource from './python/src/agent_loop_guard/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s support agent answers a question by calling tools until it has an answer. One night the
        search index listed an order that was no longer in the store. The agent asked for that order, was told
        &quot;not found&quot;, and asked again: 39 times, until the gateway cut the request off after forty
        model calls. Every one of those steps was a paid model call, and each one read everything before it.
      </p>
      <p>
        <strong>The action to practice:</strong> give an agent loop two ways to stop. The rule fits in three
        sentences:
      </p>
      <ul>
        <li>Give the loop a cap on its steps, well above what a healthy request needs.</li>
        <li>Keep a set of the calls the loop has made, and stop when the model asks for one of them again: the same tool with the same arguments would return the same result.</li>
        <li>Return why the loop stopped, so that the caller can tell an answer from a stop.</li>
      </ul>
      <p>
        <strong>Input.</strong> Two tools over inline data, <code>find_orders</code> on a search index and{' '}
        <code>get_order</code> on the store, a stand-in for the model, and three questions.
      </p>
      <table>
        <thead><tr><th>question from</th><th>the index lists</th><th>in the store</th></tr></thead>
        <tbody>
          <tr><td>ana@example.com</td><td>A-17</td><td>yes</td></tr>
          <tr><td>ben@example.com</td><td>A-99</td><td>no</td></tr>
          <tr><td>cy@example.com</td><td>B-1 to B-12</td><td>none of the twelve</td></tr>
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
        Change one behavior. The worked example stops at the first repeated call, and the user gets no answer
        at all. Give the model one warning first. Write <code>run_agent_with_warning</code>: on the first
        repeat, do not run the tool again. Put a result into the history that says the call was already made
        and what it returned, and go on. Stop only at the next repeat. The file below has the tools, the model,
        and the guarded loop of the worked solution, a second stand-in model that listens to such a warning, a
        version of the new function that is still the loop of the worked example, and a check at the bottom; as
        shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Keep a dictionary from the key of a call to its result, in place of the set, and
        a flag that says whether the warning was given. When the key is in the dictionary: return{' '}
        <code>&quot;repeated call&quot;</code> if the flag is set. If it is not, set it, append the name, the
        arguments, and the text <code>already called, and the result was:</code> with the earlier result to the
        history, and <code>continue</code> with the next step.
      </p>
      <p>
        <strong>Expected result.</strong> A model that listens to the warning answers that it could not find
        the order, at its fourth call. The model of the worked example does not listen, and is stopped at its
        fourth call.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The set became a dictionary, because the loop now needs what a call returned and not only that it
          was made. <code>key in results</code> asks a dictionary whether it has that key.{' '}
          <code>warned</code> is a flag: it is False until the first repeat and True after it, so the second
          repeat finds it set and stops the loop. <code>continue</code> skips the rest of the loop body, which
          is the part that runs a tool, and goes on to the next step. The warning takes the place of a tool
          result in the history, so the model reads it the way it reads any result. What it costs: for the
          model of the worked example, which does not listen, one more model call, 15 for the three questions
          where the worked loop needs 14. What it buys: a model that listens ends with an answer the user can
          read. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/agent_loop_guard/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: a small store and a search index, two tools in a dictionary, a stand-in for the model, run_until_answer (what shipped), run_agent (the loop with a cap on its steps and a set of the calls it has made), results_read, and a demonstration that prints how each loop ends for three questions, the cost of both, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/agent_loop_guard/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s data, tools, model, and guarded loop, a stand-in model that listens to a warning, a run_agent_with_warning that is still the loop of the worked example, and a check for it. Prints NOT OK until the first repeat gets a warning and only the next one stops the loop.' },
    { path: 'python/src/agent_loop_guard/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks where the loop stops against an independent reading of the actions the model takes, that no call runs twice, that the order of the arguments does not matter, the refusal of a cap below one, and the practice variation with six wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/agent.json', role: 'fixture', language: 'json',
      description: 'The store, the search index, the three questions, and the two limits exactly as the lesson files define them; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of questions that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of questions; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: for the healthy question the
        guarded loop returns exactly what the loop that shipped returns; the stuck question ends as a repeated
        call; and the wandering question ends out of steps. Run your copy and compare its output with the
        expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a cap below one. A loop that may not take a single step can never
        answer, and <code>run_agent</code> raises a <code>ValueError</code> that says so, where it would
        otherwise report every request as out of steps.
      </p>
      <p>
        <strong>What shipped, on the same three questions.</strong> 83 model calls, and 1,563 tool results
        read, because every model call reads all the results before it. With the guards it is 14 model calls
        and 34 results read. Each guard by itself leaves one request expensive. With the cap alone the stuck
        request runs to the cap, and the three questions cost 19 model calls. With the repeat check alone the
        wandering request tries all twelve orders and is stopped at call 14, and they cost 20. The healthy
        request costs three model calls every time.
      </p>
      <p>
        <strong>How it was checked.</strong> On three hundred seeded random scripts of actions, with caps from
        1 to 12, the loop stops exactly where an independent reading of the script says: at the first answer,
        at the first call that equals an earlier one, or at the cap. On three hundred more, no call runs twice
        and the model is never called more often than the cap. A request that answers within the cap without a
        repeat ends exactly as it did when shipped. And on three hundred random calls, the same arguments in another order
        are the same call.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: a store and an index, two tools, a stand-in for the model, the loop that
        shipped, the guarded loop, a count of what the model reads, and a demonstration. Here is its Python,
        construct by construct.
      </p>
      <ol>
        <li>
          <strong>A dictionary of functions.</strong> <code>TOOLS</code> maps a name to a function. A function
          is a value like any other, so <code>tools[name]</code> picks one, and the parentheses after it call
          it.
        </li>
        <li>
          <strong>Two stars in a call.</strong> <code>tools[name](**args)</code> passes the entries of a
          dictionary as named arguments. <code>get_order(**&#123;&quot;order&quot;: &quot;A-17&quot;&#125;)</code>{' '}
          is the same call as <code>get_order(order=&quot;A-17&quot;)</code>.
        </li>
        <li>
          <strong>Tuples as small records.</strong> An action is <code>(&quot;call&quot;, name, args)</code> or{' '}
          <code>(&quot;answer&quot;, text)</code>, and <code>action[0]</code> says which. An entry of the
          history is a tuple of a name, the arguments, and the result.
        </li>
        <li>
          <strong>Unpacking, with an underscore.</strong> <code>_, name, args = action</code> gives the three
          parts their names. The underscore is the usual name for a part that is not needed.
        </li>
        <li>
          <strong>A key that can go into a set.</strong> A dictionary cannot be a member of a set, because it
          can change. <code>tuple(sorted(args.items()))</code> is a tuple of its pairs in a fixed order, which
          can. The same arguments written in another order give the same key.
        </li>
        <li>
          <strong>A set.</strong> <code>set()</code> starts it empty, <code>key in seen</code> asks whether a
          call was made before, and <code>seen.add(key)</code> remembers it.
        </li>
        <li>
          <strong>A loop with three ways out.</strong> <code>for step in range(max_steps)</code> runs at most
          that many steps. Two <code>return</code> lines inside it leave early, for an answer and for a repeat.
          The line after the loop is reached only when the loop ran to its end.
        </li>
        <li>
          <strong>A dictionary as a result.</strong> Each way out returns a dictionary with the same four
          entries, so the caller can read <code>run[&quot;stopped&quot;]</code> without asking which way it
          was.
        </li>
        <li>
          <strong>A default for a missing key.</strong> <code>ORDERS.get(order, &quot;not found&quot;)</code>{' '}
          returns the second value when the order is not in the dictionary.
        </li>
        <li>
          <strong>Division that stays whole.</strong> <code>//</code> divides and drops the remainder. A loop
          of n model calls reads n times n minus 1, over 2, tool results in all.
        </li>
      </ol>
      <p><strong>Trace the stuck question</strong> through the guarded loop.</p>
      <table>
        <thead><tr><th>model call</th><th>the model asks for</th><th>in the set</th><th>the loop</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>find_orders, email ben@example.com</td><td>no</td><td>runs it and gets A-99</td></tr>
          <tr><td>2</td><td>get_order, order A-99</td><td>no</td><td>runs it and gets not found</td></tr>
          <tr><td>3</td><td>get_order, order A-99</td><td>yes</td><td>stops, with repeated call as the reason</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The cap counts model calls, because they are what costs money
        and time, and eight is well above the three that a healthy request needs here. The key holds the name
        of the tool and all of its arguments, so that another argument is another call. A repeated call is
        refused before it runs, which saves the tool call and every model call that would have followed. The
        loop returns the reason it stopped and does not raise an error, because a stop is an outcome the
        caller has to handle: with an apology, or by handing the question to a person. And{' '}
        <code>run_until_answer</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> A loop whose next step is chosen by something you do not
        control needs an end of its own: a cap, and a memory of what it has already done. A crawler has the
        same two guards, and so does a loop that follows page after page of an API. The limits here: a call
        that is worth repeating is stopped too, such as a second look at a job that is still running, or a
        read after a write. There the key has to hold something that changes, or a write has to empty the set.
        A repeat that is not exact is not caught, such as the same order number in lower case, and only the
        cap ends that. A stop gives the user no answer, which is what the practice variation softens. The loop
        trusts the call it is given: an unknown tool or a wrong argument raises an error here, and belongs in
        a check before the tool runs. And the key needs values that cannot change: with a list among the
        arguments, make the key from the JSON text of the arguments with sorted keys.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <AgentLoopViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The two loops from the file, run on their own three questions at a reading pace: about thirty-five
          seconds in all. Every box is one model call, and the scale under the boxes counts them up to 40. A
          box with an f is a call to find_orders, a box with a g is a call to get_order, and a green box with
          an A is the answer. Each question has two rows: the loop that shipped, and the guarded loop under
          it. Each box drops into its row as its call is made. The first question is answered at call 3 in both
          rows. For the second, the upper row fills with red boxes, each of them the same call run again, until
          a red bar grows across the row at the cut at call 40; the lower row ends at call 3 with a box outlined
          in red, the repeat that the guard refused, and a red ring goes from it back to the box of the same
          call, which is in the set. For the third, an order search and twelve different order lookups come before the red boxes in the
          upper row, and the lower row ends at a red bar after 8 calls. Then four bars grow to compare the model calls and the tool results read for the three
          questions together, beside the cost of each guard by itself, and the last step states the practice
          variation. Step through with the buttons. The figure rests for two minutes before it plays again,
          and the motion setting in the site header can slow or stop it. Every result comes from the same
          functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Loop until the model answers (what shipped)',
      preferWhen: 'You are watching every step yourself, in a notebook, and can stop the loop by hand.',
      cost: 'A request that never answers runs until something outside cuts it off. Here that is 40 model calls for one stuck request, and 83 for three questions that need 14.',
    },
    {
      name: 'A cap on the steps and a set of the calls made (this lesson)',
      preferWhen: 'The tools are lookups, so the same call returns the same result, and a healthy request needs only a few steps.',
      cost: 'A call that is worth repeating is refused as well, and the user gets a stop in place of an answer. Neither guard is enough alone: 19 model calls with the cap only, 20 with the repeat check only.',
    },
    {
      name: 'A budget of tokens or seconds for the whole request',
      preferWhen: 'Steps differ widely in what they cost, or the caller has a deadline. Then the budget is the promise you can keep, whatever the steps are.',
      cost: 'A budget only bounds the damage. A stuck request still spends all of it before it stops, as the stuck request here spends all 8 steps when the cap is the only guard.',
    },
  ],
};

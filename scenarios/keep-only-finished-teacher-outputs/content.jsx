import CodeBlock from '../../src/components/CodeBlock.jsx';
import FinishedOutputsViz from './visuals/FinishedOutputsViz.jsx';
import solutionSource from './python/src/finished_outputs/solution.py?raw';
import starterSource from './python/src/finished_outputs/starter.py?raw';
import answerSource from './python/src/finished_outputs/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit distills a large model into a small one that turns a support ticket into a short JSON answer: a
        category, a summary, and the next step. To save money the teacher was run with a limit of 32 output
        tokens. For long tickets it ran into that limit, and its answer was cut off in the middle. Every
        output was written to the training file all the same. So the student was shown answers that stop in
        the middle, and it learned to write them.
      </p>
      <p>
        <strong>The action to practice:</strong> keep a teacher output as a training target only when it is a
        finished answer. The rule fits in three sentences:
      </p>
      <ul>
        <li>The teacher has to say that it was done: its reason for ending is stop.</li>
        <li>The text has to be a complete JSON object, because a reason can be wrong.</li>
        <li>Every other output is dropped, and counted by what was wrong with it.</li>
      </ul>
      <p>
        <strong>Input.</strong> Seven teacher outputs, inline. Each has an id, the reason the teacher gave for
        ending, the tokens it wrote, the words of the ticket it answers, and its text.
      </p>
      <table>
        <thead><tr><th>id</th><th>reason for ending</th><th>tokens</th><th>words of the ticket</th></tr></thead>
        <tbody>
          <tr><td>t1</td><td>stop</td><td>22</td><td>38</td></tr>
          <tr><td>t2</td><td>length</td><td>32</td><td>212</td></tr>
          <tr><td>t3</td><td>stop</td><td>23</td><td>45</td></tr>
          <tr><td>t4</td><td>stop</td><td>25</td><td>52</td></tr>
          <tr><td>t5</td><td>length</td><td>32</td><td>180</td></tr>
          <tr><td>t6</td><td>stop</td><td>12</td><td>41</td></tr>
          <tr><td>t7</td><td>filtered</td><td>0</td><td>64</td></tr>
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
        Change one behavior. Dropping an output loses its ticket, and the outputs that were cut off belong to
        the longest tickets. So do not only drop: list what is worth a second try. Write{' '}
        <code>to_send_again</code>: the ids of the outputs that the teacher should be asked for again. An
        output that ran into the limit can be asked for again with a higher limit, and one that broke off can
        be asked for again as it is. One that a filter stopped would be stopped again. The file below has the
        outputs and <code>problem</code> of the worked solution, a version of the new function that sends
        nothing again, and four checks at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>problem(output)</code> gives <code>&quot;length&quot;</code> for an output
        that ran into the limit, <code>&quot;broken&quot;</code> for one whose text is not a complete object,
        another reason for anything else that did not finish, and <code>None</code> for an output that is
        fine. Collect the id when the reason is <code>&quot;length&quot;</code> or{' '}
        <code>&quot;broken&quot;</code>.
      </p>
      <p>
        <strong>Expected result.</strong> t2, t5, and t6 are sent again, and t7 is dropped for good.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The function asks <code>problem</code> about each output, and collects the id for two of the
          reasons. It takes two comparisons joined by <code>or</code>. The shorter{' '}
          <code>why == &quot;length&quot; or &quot;broken&quot;</code> looks right and is always true,
          because a text that is not empty counts as true by itself, so every output would be collected. A
          reason that the function has not heard of, an error for example, is not sent again without a look:
          the list names what is known to be worth a second try. t7 is dropped for good, because the filter
          would stop it again. The three tickets that get a second try hold 433 of the 632 words of the
          seven tickets: the second try is where the long tickets are. In the simulated run of the evidence
          section, sending the 30 cut outputs again with a limit of 64 tokens finishes all of them, for
          1,140 tokens. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/finished_outputs/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: seven teacher outputs, problem (why an output cannot be a training target, or None), split (the kept outputs, and the others with their reasons), by_reason, mean_words, and a demonstration that prints the verdict for every output, how many were kept, the dropped ones by reason, the mean length of the tickets on each side, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/finished_outputs/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s outputs and problem, a to_send_again that sends nothing again, and four checks for it. Prints NOT OK until the outputs that are worth a second try are listed.' },
    { path: 'python/src/finished_outputs/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every verdict against a scan of brackets and quotes written for the tests, that an output the teacher did not finish is dropped whatever its text, that every cut of a finished answer is refused, the counts by reason, the mean and its refusal of an empty list, and the practice variation with four wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/outputs.json', role: 'fixture', language: 'json',
      description: 'The seven outputs, the limit, and the sentences for the reasons exactly as the lesson files define them; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further teacher runs that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further teacher run; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: every output is either kept or
        dropped; every kept text ends with a closing brace; and an output with the reason stop and the text
        of an empty object is fine. Run your copy and compare its output with the expected output above;
        they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is the output that looks finished and is not. t6 ended with the
        reason stop, and its text breaks off after a few words. <code>json.loads</code> raises{' '}
        <code>JSONDecodeError</code>, the function catches it, and the output is dropped as broken. A text
        that parses and is not an object, a bare number or a list, is dropped in the same way. And{' '}
        <code>mean_words</code> refuses an empty list with a <code>ValueError</code>, where it would
        otherwise divide by zero.
      </p>
      <p>
        <strong>What shipped, on the same outputs.</strong> All seven became training targets, and four of
        them are not finished answers: their texts end in the middle of a sentence, or are empty. The two
        that were cut off at the limit belong to tickets of 212 and 180 words, where the kept ones have 38,
        45, and 52.
      </p>
      <p>
        <strong>How it was checked.</strong> Each of the three finished answers was cut at every position,
        276 cuts, and so were three hundred seeded random answers with quotes, braces, and backslashes inside
        their texts, 32,691 cuts. Every cut is refused, and a scan of brackets and quotes written for the
        tests agrees with the parser each time. A simulated teacher run put the same rule to 2,000 tickets
        of many lengths. With the limit of 32 tokens, 30 outputs are cut off, which is 1.5%. They are 30 of
        the 100 longest tickets: 273 words on average against 68 for the rest, and above 242 words no ticket
        keeps its target. As shipped, those 30 would have been training targets. And the limit that caused
        this saved 180 of 40,733 tokens.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: a limit, seven outputs, a sentence for each reason, the check of one
        output, the split, two small measures, and a demonstration. Here is its Python, construct by
        construct.
      </p>
      <ol>
        <li>
          <strong>A list of dictionaries.</strong> Each output is a dictionary, and{' '}
          <code>output[&quot;finish&quot;]</code> reads one of its fields.
        </li>
        <li>
          <strong>A function that returns a reason, or None.</strong> <code>problem</code> returns a text that
          says what is wrong, and <code>None</code> when nothing is. <code>None</code> is the value Python
          has for &quot;nothing here&quot;.
        </li>
        <li>
          <strong>is None.</strong> <code>if why is None</code> asks for exactly that value.{' '}
          <code>if not why</code> would also be true for an empty text, and an output whose reason came back
          empty would be kept.
        </li>
        <li>
          <strong>try and except.</strong> <code>json.loads</code> raises{' '}
          <code>json.JSONDecodeError</code> for a text that is not JSON. The <code>try</code> block lets it
          try, and the <code>except</code> block turns that failure into the reason{' '}
          <code>&quot;broken&quot;</code>. The exception is named: an <code>except</code> without a name
          would also hide a mistake in the code.
        </li>
        <li>
          <strong>isinstance.</strong> <code>json.loads</code> gives a dictionary for a JSON object, a list
          for a list, and a number for a number. <code>isinstance(answer, dict)</code> is true for the first
          only.
        </li>
        <li>
          <strong>Two lists and a pair.</strong> <code>split</code> builds both lists in one loop. For a
          dropped output it appends a tuple of the id and the reason, and it returns the two lists together.
        </li>
        <li>
          <strong>A dictionary from pairs.</strong> <code>dict(dropped)</code> turns the list of pairs into a
          dictionary from id to reason. <code>reasons.get(output[&quot;id&quot;])</code> is then the reason,
          or <code>None</code> for an id that is not in it.
        </li>
        <li>
          <strong>Counting with get.</strong> <code>counts.get(why, 0) + 1</code> reads the count so far, or 0
          the first time. In the same way, <code>WHY.get(why, why)</code> is the sentence for a reason, and
          the reason itself when there is no sentence for it.
        </li>
        <li>
          <strong>A slice from the end.</strong> <code>output[&quot;text&quot;][-18:]</code> is the last 18
          characters of the text.
        </li>
        <li>
          <strong>Formats.</strong> The f-string in <code>WHY</code> puts the limit into a sentence.{' '}
          <code>:&gt;6</code> and <code>:&lt;22</code> line up the columns, and <code>:.0f</code> prints a
          number without decimals.
        </li>
      </ol>
      <p><strong>Trace four outputs</strong> through <code>problem</code>.</p>
      <table>
        <thead><tr><th>output</th><th>reason for ending</th><th>the first check</th><th>json.loads</th><th>result</th></tr></thead>
        <tbody>
          <tr><td>t1</td><td>stop</td><td>passes</td><td>a dictionary</td><td>None: kept</td></tr>
          <tr><td>t2</td><td>length</td><td>returns length</td><td>is not run</td><td>dropped</td></tr>
          <tr><td>t6</td><td>stop</td><td>passes</td><td>raises JSONDecodeError</td><td>broken: dropped</td></tr>
          <tr><td>t7</td><td>filtered</td><td>returns filtered</td><td>is not run</td><td>dropped</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The reason is checked first, and a complete text does not save
        an output whose reason is length: the teacher did not say that it was done, and might have gone on.
        The text is checked as well, because a reason can be wrong, and because parsing costs nothing next
        to a call of the teacher. A dropped output keeps its reason, so that the run can be read: thirty
        outputs cut off at the limit say that the limit is too low. What shipped has no function of its
        own, because it kept everything.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When a system tells you something about its output,
        check it against the output itself if you can. The limits: this test of completeness works because
        an answer is a JSON object, which is complete only at its last brace. Free text has no such end, and
        there the reason for ending is all you have. Complete is not correct: whether the answer has the
        right fields and the right category is another check. The names of the reasons differ from one API
        to the next, so read the documentation of yours and map them once. Dropping changes the mix of the
        training set, as the evidence shows, so count what was dropped and for which reason before you
        train. And a limit on output tokens is a cap and not a saving: an output that hits it is paid for
        and thrown away.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <FinishedOutputsViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own outputs at a reading pace: about thirty seconds in
          all. Each row drops in: an output of the teacher, with its id, its reason for ending, and a bar
          that grows to the tokens it wrote. The dashed limit of 32 tokens draws down the table, and two bars
          reach it. Then the end of each text slides into view, and an amber label for what shipped drops in
          beside it: every output was a target. The first check is a box that walks down the reasons, and
          three outputs are marked as dropped in red as it reaches them. The second check reads along the
          texts of the other four, a line growing under each: three ends turn green and are kept, and one
          turns red and is ringed, because its text breaks off although its reason is stop. Below the table
          two lines count what shipped and what is kept, while rings tally the verdicts in the same order, and
          two bars compare the tickets behind the kept outputs with those behind the outputs that were cut
          off; their labels ride the bars as rings mark the rows each one averages. The last step grows marks
          beside the outputs that the practice variation sends to the teacher again, and rings the one dropped
          for good. Step through with the buttons. The figure rests for two minutes before it plays again, and
          the motion setting in the site header can slow or stop it. Every result comes from the same
          functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Keep every output (what shipped)',
      preferWhen: 'The outputs are only read by people, as in a first look at what the teacher writes, where an answer that was cut off still tells you something.',
      cost: 'As training targets, cut answers teach the student to stop in the middle. Here 4 of 7 targets are not finished answers.',
    },
    {
      name: 'Keep only finished answers (this lesson)',
      preferWhen: 'The outputs become training targets, and what is dropped is a small share that is spread evenly.',
      cost: 'What is dropped is not a random sample. Here it is the longest tickets, and in the simulated run no ticket above 242 words keeps its target.',
    },
    {
      name: 'Send the unfinished outputs to the teacher again (the practice)',
      preferWhen: 'The dropped outputs are of one kind that the student must not lose, such as the long tickets here.',
      cost: 'A second call for each of them: in the simulated run 1,140 tokens for the 30 outputs, on top of the 960 already paid for the cut ones.',
    },
  ],
};

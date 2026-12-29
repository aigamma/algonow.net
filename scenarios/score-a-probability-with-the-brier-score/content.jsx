import CodeBlock from '../../src/components/CodeBlock.jsx';
import BrierScoreViz from './visuals/BrierScoreViz.jsx';
import solutionSource from './python/src/brier_score/solution.py?raw';
import starterSource from './python/src/brier_score/starter.py?raw';
import answerSource from './python/src/brier_score/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import ticketsFixture from './python/fixtures/tickets.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit has three candidate models that give every ticket a probability
        that it is urgent. The pager takes the tickets with the highest
        probabilities, and the staffing plan adds the probabilities up to know
        how many urgent tickets to expect, so the numbers have to be right as
        numbers. The script that picks a candidate took the one with the
        smallest calibration error. That candidate says 0.30 for every ticket.
        A third of the tickets were urgent, so it is nearly right as a number,
        and it cannot tell one ticket from another. In the measurement below,
        the calibration error picked that model in 298 of 300 evaluations.
      </p>
      <p>
        <strong>The action to practice:</strong> score a probability with the
        Brier score. The rule fits in three sentences:
      </p>
      <ul>
        <li>A probability pays the square of its distance from what happened: 1 for urgent, 0 for not.</li>
        <li>The Brier score of a model is the mean of what it pays, and lower is better.</li>
        <li>A model cannot make it smaller by saying anything but what it believes.</li>
      </ul>
      <p>
        <strong>Input.</strong> Twelve tickets, of which four were urgent, and
        what three models say about each. All of it is inline:
      </p>
      <table>
        <thead><tr><th>model</th><th>what it says</th><th>right calls at 0.50</th></tr></thead>
        <tbody>
          <tr><td>flat</td><td>0.30 for every ticket</td><td>8 of 12</td></tr>
          <tr><td>bold</td><td>0.99 for four tickets, 0.01 for the other eight</td><td>10 of 12</td></tr>
          <tr><td>careful</td><td>0.80 for the same four, 0.40 for two, 0.05 for six</td><td>10 of 12</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Expected output.</strong> <code>python solution.py</code> prints exactly this. The file holds its own
        input, so nothing else is needed.
      </p>
      <pre className="expected-output"><code>{expectedOutput}</code></pre>
    </>
  ),

  starter: (
    <>
      <p>
        Change one behavior. A Brier score of 0.163 says little alone: how good
        it is depends on the tickets. When a third of them are urgent, saying
        one third for every ticket already gets 0.222. Change{' '}
        <code>skill</code> so that it gives the share of that score which a
        model takes away: 1 minus the Brier score of the model over the Brier
        score of saying the share of urgent tickets for every ticket. A model
        that is sure and right every time has a skill of 1, saying the share has
        0, and a model that is worse than the share has less than 0. When every
        ticket came out the same there is nothing to compare with, so raise{' '}
        <code>ValueError</code>. The file below has the same tickets and
        models, <code>skill</code> as shipped, and five checks at the bottom; as
        shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> careful   Brier 0.108  skill  0.514
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          <code>sum(urgent) / len(urgent)</code> is the share of the tickets
          that <code>skill</code> was given, and <code>[share] * len(urgent)</code>{' '}
          is a model that says it for every ticket. <code>brier</code> scores
          that model like any other. The guard comes before the division: a
          score of 0 for the share means that every ticket came out the same. In
          the measurement the careful model had a skill of 0.298. The bold one
          had 0.007, and in 140 of 300 evaluations it was under 0: worse than
          saying the share. Everything outside the marked region is the practice
          file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/brier_score/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own twelve tickets and three models. Runs alone.' },
    { path: 'python/src/brier_score/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until skill is measured against saying the share.' },
    { path: 'python/src/brier_score/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the twelve tickets of the lesson and on small inputs made for one purpose each, and checks the practice variation with nine wrong versions of it. The same functions on 300 seeded evaluations of 400 tickets are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/tickets.json', role: 'fixture', language: 'json', source: ticketsFixture,
      description: 'The tickets and the models as the file defines them, and those of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        the calibration error picks the flat model; that accuracy cannot tell the
        bold model from the careful one; that the Brier score picks the careful
        one; that the score is 0 for a model that is sure and right and 1 for
        one that is sure and wrong; that saying one half for everything costs a
        quarter; one example from the documentation of scikit-learn, where the
        same score is <code>brier_score_loss</code>; that a model that
        believes 0.70 expects to pay least when it says 0.70; and that two
        scores which are equal on paper tie. Run your copy and
        compare its output with the expected output above; they must match line
        for line.
      </p>
      <p>
        <strong>The failure case</strong> is a score that a model can win
        without knowing anything. The calibration error asks whether the
        tickets that got a probability were urgent that often. One probability
        for every ticket passes that question, as long as it is near the share
        of urgent tickets. Accuracy fails the other way: it looks at the calls
        and not at the numbers, so it cannot see that the bold model is sure of
        calls that are wrong twice in twelve.
      </p>
      <p>
        <strong>What shipped, on the same tickets.</strong> The calibration
        error is 0.033 for the flat model, 0.058 for the careful one and 0.157
        for the bold one, so the flat model was picked. The Brier score is 0.223
        for the flat model, 0.163 for the bold one and 0.108 for the careful
        one. Ticket 12 was urgent and every model missed it: the flat model pays
        0.49 for it, the careful one 0.36, and the bold one 0.98.
      </p>
      <p>
        <strong>How it was checked.</strong> The measurement is 300 seeded
        evaluations of 400 tickets each, with four made-up models. A careful one
        knows the chance of each ticket up to a small error. A bold one makes
        the same calls and says 0.99 or 0.01. A shy one squeezes the careful
        numbers toward one half. A flat one says 0.30. The first three have the
        same accuracy in all 300 evaluations, 78.7 percent. The calibration
        error picked the flat model 298 times. The careful model, whose numbers
        are right by construction, showed an error of 0.066, since each of its
        19 values has about 21 tickets. The Brier score picked the careful model
        all 300 times: 0.147, against 0.184 for the shy one, 0.208 for the bold
        one and 0.210 for the flat one. The uses agree. Of 80 tickets that the
        pager takes, 57 were urgent with the careful model and 24 with the flat
        one, which is chance. The sum of the probabilities missed the number of
        urgent tickets by 7 of 400 with those two, by 15 with the bold model and
        by 50 with the shy one.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the tickets and the models,{' '}
        <code>accuracy</code>, <code>calibration_error</code>,{' '}
        <code>brier</code>, <code>expected</code>, <code>scored</code>,{' '}
        <code>best</code>, and a demonstration. Here is its Python, construct by
        construct.
      </p>
      <ol>
        <li>
          <strong><code>[0.99] * 4 + [0.01] * 8</code>.</strong> A list times a
          number repeats it, and <code>+</code> joins two lists: twelve
          probabilities in one line.
        </li>
        <li>
          <strong><code>zip(said, urgent, strict=True)</code></strong> walks two
          lists side by side and stops with an error when one is longer.
        </li>
        <li>
          <strong><code>(p &gt;= bar) == (u == 1)</code>.</strong> Two truth
          values compared: true when the call and what happened agree. Added to
          a number, true counts as 1.
        </li>
        <li>
          <strong><code>groups.setdefault(p, []).append(u)</code>.</strong> A
          dictionary of lists: the tickets that got the same probability are one
          group.
        </li>
        <li>
          <strong><code>(p - u) ** 2</code></strong> is a square, and{' '}
          <code>abs</code> is a distance without its sign.
        </li>
        <li>
          <strong><code>scored(models, urgent, score)</code>.</strong> A
          function is handed over by its name, like any value, and called
          inside. The three ways of scoring take the same two arguments, so one
          loop serves all three.
        </li>
        <li>
          <strong><code>pick=min</code>.</strong> A function as a default
          argument: <code>best(scores)</code> takes the lowest score, and{' '}
          <code>best(scores, max)</code> the highest.
        </li>
        <li>
          <strong><code>math.isclose(score, top, abs_tol=1e-12)</code></strong>{' '}
          in place of <code>==</code>. Two numbers that are equal on paper can
          differ in their last digit, and <code>isclose</code> takes them as
          equal when they are the same to about nine digits. Beside 0 that
          never holds, which is what <code>abs_tol</code> is for.
        </li>
        <li>
          <strong><code>:&gt;9.1%</code></strong> in an f-string writes a share
          as a percent with one decimal, to the right in nine places.
        </li>
      </ol>
      <p><strong>Trace the three models</strong> through the three scores.</p>
      <table>
        <thead><tr><th>model</th><th>accuracy</th><th>calibration error</th><th>Brier score</th></tr></thead>
        <tbody>
          <tr><td>flat</td><td>66.7%</td><td>0.033, the lowest</td><td>0.223</td></tr>
          <tr><td>bold</td><td>83.3%</td><td>0.157</td><td>0.163</td></tr>
          <tr><td>careful</td><td>83.3%</td><td>0.058</td><td>0.108, the lowest</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The distance is squared for one
        reason, and the last line of the output shows it. A model that believes
        0.70 expects to pay 0.210 when it says 0.70, and more for anything else.
        So the best a model can do is to say what it believes. Without the
        square that fails: by the plain distance, a model that believes 0.70
        does best by saying 1.00. Never choose a model by the plain distance.
        The square also says what a sure and wrong answer costs: 0.98, against
        0.36 for an unsure one. And <code>best</code> names every model that
        ties, so a tie is seen and not settled by the order of a dictionary or
        by the last digit of a sum.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> One number that is low
        only when the probabilities are right as numbers and tell the cases
        apart. The measurement shows both parts. The limits: the number alone
        says little, since it depends on how many tickets are urgent, which is
        the practice variation. It is a mean, so many easy tickets can hide a
        few that matter. It does not say which part is wrong, so keep the
        calibration error beside it as a second look. When only the order of
        the tickets is used, a score of the order is enough: the shy model puts
        the tickets in the same order as the careful one. And twelve tickets
        decide nothing: the lesson's numbers show how the score works, and the
        measurement shows how often it picks rightly.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <BrierScoreViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. Twelve tickets come in, with a 1 for each that
          was urgent. Three rows show what each model says, and a number in
          bright letters is a call of urgent. Accuracy comes first: the bold and
          the careful model tie. Then the calibration error, by which the flat
          model was picked as shipped, in red. Then a square under each
          probability: its side is the distance from what happened, so its area
          is what the ticket costs. The Brier score is the mean of the squares,
          and the squares of the model that it picks turn green. Amber shows the
          skill of the practice variation. Three lines give the results. In
          motion, the squares of each row grow from their foot. Step through with
          the buttons. The figure rests for two minutes before it plays again, and
          the motion setting in the site header can slow or stop it. Every result
          comes from the same functions in the browser and is compared with the
          Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The calibration error alone (what shipped)',
      preferWhen: 'As a second look beside a score that rewards telling the cases apart, to see whether the numbers run high or low. Never as the one number that picks a model.',
      cost: 'On the seeded evaluations it picked the model that says 0.30 for every ticket 298 times of 300.',
    },
    {
      name: 'The Brier score (this lesson)',
      preferWhen: 'The probability is used as a number: added up, compared with a bar that changes, or shown to a person.',
      cost: 'One number for two things, and it depends on the share of urgent tickets: the bold model, right for 78.7 percent of the tickets, scored like the flat one, and beat it in only 161 of 300 evaluations.',
    },
    {
      name: 'Log loss: the logarithm of the probability given to what happened',
      preferWhen: 'The models were trained with it, or a sure and wrong answer has to cost far more than the square charges.',
      cost: 'One probability of 0 for something that happened costs without limit, so a single ticket can decide the comparison, and probabilities have to be kept away from 0 and 1.',
    },
  ],
};

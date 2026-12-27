import CodeBlock from '../../src/components/CodeBlock.jsx';
import PairwiseFitViz from './visuals/PairwiseFitViz.jsx';
import solutionSource from './python/src/pairwise_fit/solution.py?raw';
import starterSource from './python/src/pairwise_fit/starter.py?raw';
import answerSource from './python/src/pairwise_fit/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import gamesFixture from './python/fixtures/games.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit compares four versions of a prompt in pairs: a person reads the answers of two
        of them to the same ticket and says which one is better. That is a game, and the file
        has forty. The leaderboard that shipped kept an Elo rating for each prompt and moved
        it after every game, in the order of the file: steps came first, and strict second.
        Read from its last game to its first, the same file put strict first, by 43 points.
        Not one result had changed.
      </p>
      <p>
        <strong>The action to practice:</strong> fit a pairwise leaderboard to all games at
        once. The rule fits in three sentences:
      </p>
      <ul>
        <li>A strength for each prompt is fit to all games at once, so that the order of the games cannot matter.</li>
        <li>One step is repeated until no strength moves: the new strength of a prompt is its wins, divided by the sum, over its games, of one divided by the two strengths added up.</li>
        <li>A prompt that never won, or never lost, has no strength that fits, and is refused.</li>
      </ul>
      <p>
        <strong>Input.</strong> The forty games as text with commas between them, the winner
        first, in the order of the file. All of it is inline.
      </p>
      <table>
        <thead><tr><th>prompt</th><th>games</th><th>wins</th><th>Elo, in the order of the file</th><th>Elo, turned around</th><th>fit</th></tr></thead>
        <tbody>
          <tr><td>strict</td><td>10</td><td>7</td><td>1035.2</td><td>1058.8</td><td>1.81</td></tr>
          <tr><td>steps</td><td>23</td><td>14</td><td>1055.5</td><td>1015.6</td><td>1.33</td></tr>
          <tr><td>plain</td><td>29</td><td>14</td><td>996.2</td><td>1012.3</td><td>0.93</td></tr>
          <tr><td>brief</td><td>18</td><td>5</td><td>913.1</td><td>913.3</td><td>0.45</td></tr>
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
        Change one behavior. A strength of 1.81 says little to a reader who knows Elo
        ratings. Change <code>on_the_elo_scale</code> so that it turns the strengths into
        ratings: 400 points more for ten times the strength, and a mean of 1000. The file
        below has the games, the fit of the worked example, <code>on_the_elo_scale</code> as
        shipped, and four checks at the bottom; as shipped it prints <code>NOT OK</code> and
        stops.
      </p>
      <p>
        <strong>Expected result.</strong> strict 1102.8, steps 1049.2, plain 986.9, brief 861.1
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The mean of the logs is taken first, and each rating is 1000 plus 400 times what
          the log of a strength lies over that mean. There are four mistakes to look for.
          Without the mean, two prompts of one strength are not at 1000. With{' '}
          <code>math.log</code> in place of <code>math.log10</code>, ten times the strength
          is 921 points and not 400. Centering on the mean of the strengths, and not of their
          logs, moves the mean of the ratings away from 1000. And writing the ratings into
          the dictionary that was handed over changes the strengths of the caller. On this
          scale the Elo chance of two ratings is exactly the chance that the two strengths
          give, which a test checks. Everything outside the marked region is the practice
          file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/pairwise_fit/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: forty games as text, games_of, chance and elo (what shipped: a rating moved after every game), counts, centered, fit (the rule: strengths fit to all games at once), ranked, and a demonstration that rates the file in both orders and fits it. Runs alone.' },
    { path: 'python/src/pairwise_fit/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the same games and fit, on_the_elo_scale as shipped, and four checks. Prints NOT OK until on_the_elo_scale turns strengths into ratings with a mean of 1000.' },
    { path: 'python/src/pairwise_fit/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the Elo chance against one written another way, checks that Elo gives what it takes after every game and names other first places for 200 shuffled orders of the file, checks that the fit expects exactly the wins that happened and is the same for 21 other orders, and that it refuses a prompt that never won or never lost, checks the practice variation with four wrong versions of it, and pins the animation fixtures to the solution. The measurement on 40 seeded leagues is in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/games.json', role: 'fixture', language: 'json', source: gamesFixture,
      description: 'The forty games and the settings of Elo and of the fit exactly as solution.py defines them; the animation rates and fits this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that equal
        ratings have a chance of one half and 400 points more have ten in eleven; that Elo
        gives what it takes, so the four ratings still add up to 4,000; that Elo names
        another first place for the file turned around; that the fit gives the same
        strengths for both orders; that every strength is over 0; and that the logs of the
        strengths add up to 0. Run your copy and compare its output with the expected output
        above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a leaderboard that changes when nothing has
        happened. The same forty results, in another order, and another prompt is first.
      </p>
      <p>
        <strong>What shipped, on the same games.</strong> By Elo the first place is steps in
        the order of the file, and strict with the file turned around. By the fit it is
        strict for both orders.
      </p>
      <p>
        <strong>How it was checked.</strong> The fit is checked against what defines it:
        strengths that fit expect exactly the wins that happened. The measurement uses 40
        seeded leagues of 6 models with known true strengths and 300 games each, in which
        the sixth model joins late. The strengths and the schedule are made up. In 38 of the
        40 leagues Elo puts the models in another order when the file is turned around, and
        in 14 it names another first place. Over 50 shuffled orders of one file, the rating
        of one model moves by 209.7 points in the mean. Of 600 pairs of models, Elo has 65
        in the wrong order, the mean Elo of 50 shuffled orders has 45, and the fit has 33.
        More games help the fit and hardly help Elo: with 1,000 games the fit has 8 pairs in
        the wrong order, and Elo has 56. The limits are measured too. With 50 games, 8 of
        the 40 leagues have a model without a win or without a loss, which the fit refuses.
        And the fit says who is ahead, not how sure that is: strict has played 10 games.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the games, <code>games_of</code>, <code>chance</code>{' '}
        and <code>elo</code>, <code>counts</code>, <code>centered</code>, <code>fit</code>,{' '}
        <code>ranked</code>, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A text in three quotes, replace, and split twice.</strong>{' '}
          <code>replace</code> turns the commas into spaces, <code>split()</code> cuts at
          every space and line end, and <code>split("&gt;")</code> cuts a game into its
          winner and its loser.
        </li>
        <li>
          <strong>A power.</strong> <code>10 ** x</code> is ten to the power of x: 400 points
          more are ten wins for one loss.
        </li>
        <li>
          <strong>A dictionary that grows.</strong> <code>if winner not in ratings</code>{' '}
          gives a prompt its first rating when its first game comes.
        </li>
        <li>
          <strong>get with a default, and three dictionaries from one function.</strong>{' '}
          <code>wins.get(winner, 0) + 1</code> counts without asking first whether the key is
          there.
        </li>
        <li>
          <strong>A sorted pair as a key.</strong> <code>tuple(sorted((winner, loser)))</code>{' '}
          gives steps against plain and plain against steps one key.
        </li>
        <li>
          <strong>math.log and math.exp.</strong> The mean of the logs, turned back with{' '}
          <code>exp</code>, is the number that centers the strengths.
        </li>
        <li>
          <strong>raise.</strong> A prompt that never won or never lost stops the fit with a{' '}
          <code>ValueError</code> that names it.
        </li>
        <li>
          <strong>A loop with a limit, and break.</strong> <code>for _ in range(ROUNDS)</code>{' '}
          ends by itself, and <code>break</code> ends it sooner when no strength moved.
        </li>
        <li>
          <strong>A list of pairs sorts by itself.</strong> With the score negated in front,
          the highest comes first, and equal scores come by name.
        </li>
        <li>
          <strong>A slice with a step of -1, and a format with a name for its decimals.</strong>{' '}
          <code>GAMES[::-1]</code> is the list turned around, and{' '}
          <code>{'{value:.{digits}f}'}</code> takes the number of decimals from a name.
        </li>
      </ol>
      <p><strong>Trace the fit</strong> from a strength of 1 for every prompt.</p>
      <table>
        <thead><tr><th>prompt</th><th>wins</th><th>what its games are worth at 1</th><th>wins divided by that</th><th>after round 1, centered</th><th>after round 3</th><th>at the end</th></tr></thead>
        <tbody>
          <tr><td>strict</td><td>7</td><td>10 games, each one half: 5</td><td>1.400</td><td>1.432</td><td>1.692</td><td>1.81</td></tr>
          <tr><td>steps</td><td>14</td><td>11.5</td><td>1.217</td><td>1.245</td><td>1.348</td><td>1.33</td></tr>
          <tr><td>plain</td><td>14</td><td>14.5</td><td>0.966</td><td>0.987</td><td>0.953</td><td>0.93</td></tr>
          <tr><td>brief</td><td>5</td><td>9</td><td>0.556</td><td>0.568</td><td>0.460</td><td>0.45</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> All games at once, because the fit sees only
        how often each prompt won and how often each pair met, and counts have no order. A
        step that is repeated, because the strength of a prompt depends on the strengths of
        the ones that it met, which depend on it. Centered strengths, because only the ratio
        of two strengths means anything. A refusal for a prompt that never lost, because its
        strength would grow without end, and the loop would hand back whatever it had when
        it gave up. A limit of rounds beside the small step, so that the loop ends in every
        case. And Elo stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When a result must not depend on the
        order of the records, it is made from counts, and not by a running update. The
        limits: the fit takes it that the players do not change while the games are played.
        A running rating is made for players who do. It says who is ahead, and not how sure
        that is. And a prompt has to have won and lost before it has a strength at all.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <PairwiseFitViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. Two pictures stand side by side, with the games across and
          the rating upward. In the left one the four ratings are drawn game by game in the
          order of the file, and at the end the names stand beside their lines: steps is
          first. In the right one the same games are played with the file turned around, and
          strict is first. A box marks the first place of each. Then the strengths of the fit
          are written at the right, the same for both orders. Lines at the bottom give both
          results and the result of the practice variation, the strengths as ratings, with a
          mark for each in both pictures, at the same height. Step through with the buttons.
          The figure rests for two minutes before it plays again, and the motion setting in
          the site header can slow or stop it. Every result comes from the same functions in
          the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Elo, game by game (what shipped)',
      preferWhen: 'Strength changes while the games are played, as with a player who learns, and the newest games should count the most.',
      cost: 'For prompts that do not change, the order of the file is part of the result: another first place in 14 of 40 leagues when the file was turned around, and 65 of 600 pairs in the wrong order.',
    },
    {
      name: 'A fit to all games at once (this lesson)',
      preferWhen: 'The players do not change during the games, as with fixed prompts or models.',
      cost: 'A player that never won or never lost is refused: 8 of 40 leagues at 50 games. And 33 of 600 pairs were still in the wrong order: the fit says who is ahead, not how sure that is.',
    },
    {
      name: 'The share of games won',
      preferWhen: 'Every player meets every other one equally often: then it had 39 of 600 pairs in the wrong order.',
      cost: 'It does not ask who the opponents were: when a late model played mostly weak ones, it had 50 pairs in the wrong order where the fit had 38.',
    },
  ],
};

import CodeBlock from '../../src/components/CodeBlock.jsx';
import SeedSpreadViz from './visuals/SeedSpreadViz.jsx';
import solutionSource from './python/src/seed_spread/solution.py?raw';
import starterSource from './python/src/seed_spread/starter.py?raw';
import answerSource from './python/src/seed_spread/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit fine-tunes a ticket classifier, and every training recipe was trained and evaluated
        once, with the seed 0. The new recipe got 812 of 1,000 answers right where the old one got
        798, and it shipped as the better one. Trained again with the seed 1, the new recipe got
        791 and the old one 809. Two runs of one recipe differ by more than the two recipes did.
      </p>
      <p>
        <strong>The action to practice:</strong> compare two recipes over several seeds. The rule
        fits in three sentences:
      </p>
      <ul>
        <li>Train each recipe with several seeds, and show the spread of its runs beside their mean.</li>
        <li>Pool the runs of both recipes, split them into two groups in every possible way, and count the splits in which the groups are at least as far apart as the two recipes are.</li>
        <li>If that share is large, the names on the runs explain nothing: the difference is not shown, which is not the same as no difference.</li>
      </ul>
      <p>
        <strong>Input.</strong> Three recipes with five runs each. A run is its number of right
        answers of 1,000. All of it is inline.
      </p>
      <table>
        <thead><tr><th>recipe</th><th>right answers with the seeds 0 to 4</th><th>mean, in percent</th></tr></thead>
        <tbody>
          <tr><td>old</td><td>798 809 786 803 794</td><td>79.80</td></tr>
          <tr><td>new</td><td>812 791 806 799 807</td><td>80.30</td></tr>
          <tr><td>wide</td><td>824 816 830 822 819</td><td>82.22</td></tr>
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
        Change one behavior. The worked example asks whether two recipes differ. Before it ships,
        the team asks something narrower: is the new recipe ahead? The practice file has a fourth
        recipe, thin, which is 2.2 points behind old, and behind it in every run. Asked whether
        thin differs from old, the answer is a chance of 0.008, and somebody who reads only that
        number takes thin for an improvement. As the practice file is written,{' '}
        <code>chance</code> counts the splits that are at least as far apart, in either direction.
        Change it so that it counts only the splits in which the second group is at least as far
        ahead of the first as the second recipe is ahead of the first. The file below has the
        four recipes, the functions of the worked example, <code>chance</code> as shipped, and
        three checks at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>gap</code> is above zero when the second group is ahead, and
        below zero when it is behind. Without <code>abs</code>, a gap keeps its direction.
      </p>
      <p>
        <strong>Expected result.</strong> wide is ahead in 1 split of 252, new in 48, and thin in
        all 252: a recipe that is behind is never shown to be ahead.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          Two calls of <code>abs</code> are gone, and nothing else changes. There are three
          mistakes to look for. Halving the count for both directions is right for a recipe that
          is ahead, and says that thin is ahead. Taking <code>abs</code> of what was observed, and
          not of the splits, does the same. And giving every split to any recipe that is behind
          is wrong for one that is a little behind: old is 0.5 points behind new, and 208 of the
          252 splits are at least as far ahead as that. Decide the question before the runs are
          in: asking whether a recipe is ahead after seeing that it is ahead halves the chance
          for nothing. In the measurement below, one of two equal recipes is called ahead in 39
          of 1,000 pairs. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/seed_spread/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: three recipes with five runs each, mean, shipped (what shipped: the runs of the first seed, one against the other), gap (the difference of two means as a whole number), chance (the share of all the splits of the pooled runs that are at least as far apart as the two recipes, with the two counts), percent and ahead for the output, and a demonstration. Runs alone.' },
    { path: 'python/src/seed_spread/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: four recipes, the functions of the worked example, chance as shipped, and three checks. Prints NOT OK until chance counts only the splits in which the second group is at least as far ahead.' },
    { path: 'python/src/seed_spread/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the gap as a whole number, every count of splits against one found another way, with the groups chosen by a recursion and their means as exact fractions, ties, groups of different sizes, the lowest chance that a number of seeds allows, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/runs.json', role: 'fixture', language: 'json',
      description: 'The runs of the three recipes exactly as solution.py defines them, and the runs of thin from the practice file; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: new is 14 answers
        ahead with the seed 0 and behind with the seed 1; for wide only the split as given and its
        mirror are as far apart, 2 of 252; the chance for new is above the limit; and a recipe
        against itself has a chance of 1. Run your copy and compare its output with the expected
        output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is one run of each recipe. With the seed 0, new is 1.4
        points ahead. With the seed 1 it is 1.8 points behind. The runs of old alone spread over
        2.3 points, from 78.6 to 80.9, and the run of new that shipped is the highest of its five.
      </p>
      <p>
        <strong>What shipped, on the same runs.</strong> The seed 0 alone names new the better
        recipe. Over five seeds new is 0.50 points ahead, and 96 of the 252 splits of the ten runs
        are at least as far apart: a chance of 0.381, not shown. For wide it is 2.42 points and 2
        of 252: 0.008, shown.
      </p>
      <p>
        <strong>How it was checked.</strong> Every count is compared with one found another way,
        in which the groups are chosen by a recursion and their means are exact fractions. Then
        1,000 pairs of simulated recipes with five seeds each, where a run is drawn around 800
        right answers with a spread of 9, about the spread of the runs above. For two equal
        recipes, the first seed alone names a better one in 960 pairs, and in 290 the two first
        runs are at least 1.4 points apart. Five seeds call a difference in 51, which is 5.1
        percent: about the limit, and that is what the limit means. For recipes that really
        differ by one point, the first seed alone has the worse one ahead in 216 pairs, and the
        mean of five seeds in 54. Five seeds show that difference in only 302 pairs. Three seeds
        show it in none, because with 20 splits the chance cannot be below 0.1. Four seeds show it
        in 148, six in 388, and eight in 95 of 200. A difference of two points is shown in 835 of
        1,000 pairs with five seeds. With the runs stored as rates between 0 and 1, the count
        differs in 44 of the 1,000 pairs, because floats do not see every tie: the file keeps a
        run as a whole number.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the runs, <code>mean</code>, what shipped, <code>gap</code>,{' '}
        <code>chance</code>, two small functions for the output, and a demonstration. Here is its
        Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>import itertools.</strong> A module of the standard library with tools for
          loops. <code>itertools.combinations(range(10), 5)</code> gives every way to pick five of
          ten places, each once: 252 tuples.
        </li>
        <li>
          <strong>Places, and not values.</strong> The groups are picked by place in the pooled
          list, so two runs with the same number of right answers are still two runs.
        </li>
        <li>
          <strong>A list plus a list.</strong> <code>first + second</code> builds a new list with
          the runs of both recipes, and changes neither.
        </li>
        <li>
          <strong>enumerate, and in on a tuple.</strong>{' '}
          <code>for place, value in enumerate(pooled)</code> gives each run with its place, and{' '}
          <code>place in picked</code> sends it to one group or to the other.
        </li>
        <li>
          <strong>A whole number for the gap.</strong>{' '}
          <code>sum(second) * len(first) - sum(first) * len(second)</code> is the difference of
          the two means, times both sizes. There is no division, so <code>{'>='}</code> compares
          exactly, and a tie is a tie.
        </li>
        <li>
          <strong>abs.</strong> <code>abs(gap(one, other))</code> drops the direction: a split
          counts whichever group is ahead.
        </li>
        <li>
          <strong>Three results.</strong> <code>chance</code> returns the share and the two
          counts, and <code>share, far, splits = chance(...)</code> takes all three.
        </li>
        <li>
          <strong>A pair inside the for line.</strong>{' '}
          <code>for seed, (one, other) in enumerate(zip(old, new))</code> walks two lists side by
          side, and numbers the steps.
        </li>
        <li>
          <strong>A sign in a format.</strong> <code>{'{value:+.2f}'}</code> writes the plus as
          well as the minus.
        </li>
        <li>
          <strong>assert with a message.</strong> Four facts about the result are checked before{' '}
          <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace one comparison:</strong> old against new.</p>
      <table>
        <thead><tr><th>step</th><th>result</th></tr></thead>
        <tbody>
          <tr><td>the two means</td><td>79.80 and 80.30: 0.50 points apart, a gap of 125</td></tr>
          <tr><td>the pooled list</td><td>798 809 786 803 794 812 791 806 799 807</td></tr>
          <tr><td>the first split, places 0 to 4</td><td>the recipes as given: a gap of 125, which counts</td></tr>
          <tr><td>the five lowest runs against the five highest</td><td>786 791 794 798 799 against 803 806 807 809 812: a gap of 345, the largest</td></tr>
          <tr><td>all 252 splits</td><td>96 with a gap of at least 125 in either direction: 0.381</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> Every split is counted, and none is drawn at
        random, because 252 is a small number: the answer is exact, and the same on every run of
        the file. The gap is a whole number so that the split as given counts itself, and so does
        every split that ties with it. Because it counts itself, the chance is never zero: with
        five seeds for each recipe it cannot be below 2 of 252. The function returns the two
        counts beside the share, because 2 of 252 says more than 0.008. And{' '}
        <code>shipped</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Ask how often the names alone would do as
        well. The limits: the chance is not the probability that the recipes are equal. It is how
        often equal recipes would look this far apart. A large chance says not shown, and five
        seeds show a real difference of one point less than a third of the time. The number of
        seeds sets a floor, 2 of 20 splits for three seeds, so three seeds can show nothing at
        this limit. The number of splits grows fast, 12,870 for eight seeds and 184,756 for ten,
        and beyond that a random sample of the splits is counted, or a t-test takes its place.
        Every seed is a whole training run. The runs must differ by the seed alone. And all the
        runs are graded on one evaluation set, so what is shown is a difference on these 1,000
        examples.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <SeedSpreadViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own runs at a reading pace: about thirty-one
          seconds in all. Each recipe is a row of dots on an axis of right answers, in percent,
          and the digit over a dot is its seed. First the two runs of the seed 0 stand alone, in
          red rings, 1.4 points apart: that is what shipped. Then the other four seeds come, and
          the runs of old and new lie across each other. A white mark under a row is its mean. Under the
          rows, bars give all 252 splits of the ten runs by how far the second group is ahead of
          the first, in quarter points. The white bars are the splits at least as far apart as
          the two recipes: 96 of them. Then wide comes, with every run above every run of old,
          and in its picture only the two outermost splits are white. Lines at the bottom give
          what shipped, what five seeds say, and the result of the practice variation. In motion,
          the runs rise into their rows with their seeds, the red rings of the two runs that
          shipped close in as the line between them grows, the means, the counts and the lines at
          the bottom rise in, and the bars and the lines of each recipe grow; white rings close
          around the two runs of the seed 1, on the two means, around the lowest and the highest
          run of old, around the heading and count of old and new and around the two white bars of
          wide, and at the end a white ring closes around that heading and count again and a green
          ring around those of old and wide. Step through with the buttons. The figure rests for
          two minutes before it plays again, and the motion setting in the site header can slow or
          stop it. Every result comes from the same functions run in the browser and is compared
          with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'One run of each recipe (what shipped)',
      preferWhen: 'A run costs days, and the difference you are looking for is far larger than the spread between seeds.',
      cost: 'It always names a winner: for two equal recipes in 960 of 1,000 pairs, and for recipes one point apart it has the worse one ahead in 216.',
    },
    {
      name: 'Several seeds, and every split of the runs (this lesson)',
      preferWhen: 'The spread between seeds is of the size of the difference, and a handful of runs can be paid for.',
      cost: 'Every seed is a whole training run, three seeds for each recipe can show nothing at this limit, and five show a real difference of one point in 302 of 1,000 pairs.',
    },
    {
      name: 'A bootstrap over the evaluation examples, with one run of each recipe',
      preferWhen: 'The question is which of two trained models to deploy. Never for a claim about a recipe.',
      cost: 'It holds the seed fixed: it cannot see that the same recipe with another seed gives a model that is up to 2.3 points away.',
    },
  ],
};

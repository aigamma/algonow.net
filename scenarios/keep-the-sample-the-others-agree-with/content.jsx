import CodeBlock from '../../src/components/CodeBlock.jsx';
import AgreedSampleViz from './visuals/AgreedSampleViz.jsx';
import solutionSource from './python/src/agreed_sample/solution.py?raw';
import starterSource from './python/src/agreed_sample/starter.py?raw';
import answerSource from './python/src/agreed_sample/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import samplesFixture from './python/fixtures/samples.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit distills a support model. For each prompt the teacher is asked three times, so
        that the answers vary in their wording. The job that shipped kept the first of the
        three as the target for the student. Now and then a sample goes off: it answers another
        question, or it refuses. When that sample came first, it was kept, and the student
        learned it.
      </p>
      <p>
        <strong>The action to practice:</strong> keep the sample that the others agree with.
        The rule fits in three sentences:
      </p>
      <ul>
        <li>The overlap of two samples is the share of their words that both have.</li>
        <li>The agreement of a sample is its mean overlap with the other samples of its prompt.</li>
        <li>Keep the sample with the highest agreement, and of equal ones the earliest.</li>
      </ul>
      <p>
        <strong>Input.</strong> Four prompts with three samples each, and the three samples
        that a person who read all twelve marked as off. All of it is inline.
      </p>
      <table>
        <thead><tr><th>sample for "How long does a refund take?"</th><th>overlap with the other two</th><th>agreement</th></tr></thead>
        <tbody>
          <tr><td>Please contact your bank about this charge.</td><td>0.00 and 0.00</td><td>0.00</td></tr>
          <tr><td>A refund takes 5 business days.</td><td>0.00 and 0.86</td><td>0.43</td></tr>
          <tr><td>A refund usually takes 5 business days.</td><td>0.00 and 0.86</td><td>0.43</td></tr>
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
        Change one behavior. A sample can go off by one word: 30 days where the others say 5.
        It shares nearly all its words with the others, so the overlap does not see it, and as
        the practice file is written such a sample is kept for the first prompt. Change{' '}
        <code>overlap</code> so that two texts which state different numbers do not agree at
        all: their overlap is 0.0. Two texts with the same numbers, or with no numbers, are
        compared as before. The file below has four prompts, a function <code>numbers</code>{' '}
        that gives the numbers of a text, <code>overlap</code> as shipped, and three checks at
        the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>numbers(text)</code> gives the numbers of a text as a
        set. Compare the two sets with <code>!=</code> before anything else.
      </p>
      <p>
        <strong>Expected result.</strong> 0 of 4 kept samples were marked as off.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          Two lines in front of the comparison. There are three mistakes to look for. Asking
          only whether both texts have a number lets 5 and 30 agree. Asking for a number in
          common gives 0.0 to two texts that have no number at all. And taking one number in
          common for enough lets "5 to 7 days" agree with "5 days". The change has a price,
          and the measurement shows it. With three samples, fewer kept samples had a wrong
          number, 181 against 265, but more were off, 180 against 101. A right sample and one
          with a wrong number no longer agree, so with a third sample that is off nobody agrees
          with anybody, and the first one is kept. With five samples both fall: 27 kept samples
          were not right, against 83. A stricter test of agreement needs more samples.
          Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/agreed_sample/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: four prompts with three samples each, words (a text as a set of words), overlap (the share of words that two texts have in common), agreement (the mean overlap of each sample with the others), first (what shipped), agreed (the sample with the highest agreement), and a demonstration. Runs alone.' },
    { path: 'python/src/agreed_sample/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: four prompts in which a sample has a wrong number, numbers, overlap as shipped, and three checks. Prints NOT OK until two texts with different numbers have an overlap of 0.0.' },
    { path: 'python/src/agreed_sample/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every overlap against an exact fraction and every choice against the earliest of the samples whose agreement is exactly the highest, for every order of the samples, the words of a text with signs and capitals, one sample and no sample, the limits of the rule, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded stand-in for a teacher and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/samples.json', role: 'fixture', language: 'json', source: samplesFixture,
      description: 'The prompts, their samples, and the samples marked as off exactly as solution.py defines them, and those of the practice file; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: no sample that
        was marked as off is kept by agreement; every agreement is a share between 0 and 1; an
        overlap is the same both ways round; the same words in another order and in other
        letters give 1.0; no word in common gives 0.0, and so do two empty texts; and one
        sample alone has nothing to agree with. Run your copy and compare its output with the
        expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a choice that does not look at the samples. The
        first sample for the refund prompt talks about a bank. It shares no word with the other
        two, and it was kept because it came first.
      </p>
      <p>
        <strong>What shipped, on the same samples.</strong> As shipped, 2 of the 4 kept samples
        were marked as off. By agreement it is 0 of 4. Four prompts are an illustration: the
        shares come from the measurement.
      </p>
      <p>
        <strong>How it was checked.</strong> Every overlap is compared with an exact fraction,
        and every choice with the earliest of the samples whose agreement is exactly the
        highest, for every order of the samples. Then a seeded stand-in for a teacher: 5,000
        prompts with five samples each. A right sample states the seven words and the number
        of its prompt in its own wording; with a chance of 10 in 100 a sample is off, and with
        a chance of 10 in 100 it states a wrong number. Those chances are made up, and a bag of
        made-up words is not a teacher: what carries over is the arithmetic of agreement. Of
        the 5,000 first samples, 526 are off and 484 state a wrong number: 1,010 that are not
        right. By agreement of three samples it is 101 and 265: 366. By agreement of five it is
        3 and 80: 83. With two right samples of three the kept one is right in 1,917 of 1,964
        prompts, and with one right sample in 170 of 440. No two samples of a prompt were the
        same text, so a vote on whole texts keeps the first sample. And where the teacher makes
        the same mistake in 7 of 10 samples, the first sample is wrong for 364 of 500 prompts,
        and the agreed one for 390.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the prompts with their samples, <code>words</code>,{' '}
        <code>overlap</code>, <code>agreement</code>, <code>first</code>, <code>agreed</code>,
        and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A dictionary from a prompt to a list.</strong> <code>SAMPLES.items()</code>{' '}
          gives each prompt with its samples, and <code>SAMPLES.values()</code> the lists
          alone.
        </li>
        <li>
          <strong>A set of words.</strong> <code>words</code> builds it in a loop:{' '}
          <code>lower</code>, <code>split</code>, and <code>strip(".,?!")</code> for the signs
          at the ends of a word.
        </li>
        <li>
          <strong>The words in common, and all words.</strong> <code>{'&'}</code> gives the
          words that both sets have, and <code>|</code> the words that either has.
        </li>
        <li>
          <strong>A conditional expression against dividing by zero.</strong>{' '}
          <code>len(both) / len(either) if either else 0.0</code>: an empty set counts as
          false.
        </li>
        <li>
          <strong>A nested loop with enumerate.</strong> For each sample the overlaps with the
          other samples are added up, and <code>there != place</code> leaves the sample itself
          out.
        </li>
        <li>
          <strong>A maximum with room for a rounding error.</strong>{' '}
          <code>{'score > scores[best] + 1e-9'}</code>: two sums that should be equal can
          differ in their last digit, so a later sample has to be really higher.
        </li>
        <li>
          <strong>A dictionary of marks.</strong> <code>marks.get(place, "")</code> gives the
          mark of a place, or an empty text where there is none.
        </li>
        <li>
          <strong>A function handed over as a value.</strong> The last loop calls{' '}
          <code>first</code> and <code>agreed</code> through one name, <code>keep</code>.
        </li>
        <li>
          <strong>in with a set.</strong> <code>keep(samples) in OFF</code> asks whether the
          kept sample is one that was marked.
        </li>
        <li>
          <strong>assert inside a loop, and with a message.</strong> Six facts about the
          result are checked before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace one prompt:</strong> "How long does a refund take?"</p>
      <table>
        <thead><tr><th>pair</th><th>words in common</th><th>all words</th><th>overlap</th></tr></thead>
        <tbody>
          <tr><td>samples 1 and 2</td><td>0</td><td>13</td><td>0.00</td></tr>
          <tr><td>samples 1 and 3</td><td>0</td><td>14</td><td>0.00</td></tr>
          <tr><td>samples 2 and 3</td><td>6</td><td>7</td><td>0.86</td></tr>
        </tbody>
      </table>
      <p>
        So sample 1 has an agreement of 0.00, and samples 2 and 3 have 0.43 each. The earlier
        of the two, sample 2, is kept.
      </p>
      <p>
        <strong>Why these decisions.</strong> The words are a set, because the wording varies
        from sample to sample, and a set does not care about order. The overlap is a share of
        all words, and not a number of words, so that a long sample does not win by its length.
        The agreement is a mean, so that it reads the same for three samples and for five. Of
        equal samples the earliest is kept, so that the result is the same on every run, and
        the room for a rounding error makes that hold for floats. And <code>first</code> stays
        in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When several tries should say the same
        thing, keep the one that the others agree with: a try that went off stands alone. The
        limits: every sample is a call of the teacher. The rule needs a majority: with three
        samples, two that went off leave nothing to agree on, and the first one is kept. Words
        are a crude measure: a wrong number is one word, and a sample that repeats itself looks
        like one that does not. And agreement is not truth: a mistake that most samples share
        is kept, and in the measurement it was kept more often than by taking the first sample.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <AgreedSampleViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own samples at a reading pace: about
          thirty-one seconds in all. Four prompts come in, each with three samples, one line
          for a sample; a sample that a person marked as off is violet. A red square marks the
          first sample of each prompt, which is what shipped, and for two prompts it is a
          violet one. Then the overlaps of the first prompt are written out pair by pair, and
          a bar grows on every line to the agreement of its sample: a sample that went off has
          none. A green square marks the sample with the highest agreement. Lines at the
          bottom give both results and the result of the practice variation. In motion, each
          line, square, and text rises into its place as it fades in, and the bars grow;
          violet rings close on the samples that a person marked as off and on their
          agreement, a red ring on each first sample that went off, a green ring on each kept
          sample, white rings on the pair that shares words and on the mean, and a ring on
          each result. Step through with the buttons. The figure rests for two minutes before
          it plays again, and the motion setting in the site header can slow or stop it. Every
          result comes from the same functions run in the browser and is compared with the
          Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The first sample (what shipped)',
      preferWhen: 'One call of the teacher for each prompt is all that the budget allows.',
      cost: 'It keeps whatever came first: 1,010 of 5,000 kept samples were not right in the measurement.',
    },
    {
      name: 'The sample that the others agree with (this lesson)',
      preferWhen: 'You sample several times anyway, and a sample that goes off does so in its own way.',
      cost: 'Every sample is a call of the teacher, and agreement is not truth: 366 of 5,000 kept samples were not right with three samples and 83 with five, and a mistake that most samples share was kept more often than before.',
    },
    {
      name: 'A vote on the whole answer',
      preferWhen: 'The answer is a label or a short value, so that two samples can be the same text.',
      cost: 'Free text does not match word for word: in the measurement no two samples of a prompt were the same text, and the vote fell back to the first sample.',
    },
  ],
};

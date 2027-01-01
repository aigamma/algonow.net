import CodeBlock from '../../src/components/CodeBlock.jsx';
import SeenUnseenViz from './visuals/SeenUnseenViz.jsx';
import solutionSource from './python/src/seen_unseen/solution.py?raw';
import starterSource from './python/src/seen_unseen/starter.py?raw';
import answerSource from './python/src/seen_unseen/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit fine-tuned a support model and scored it on twelve test questions: nine right, 75%.
        Then somebody noticed that five of the twelve questions are also in the training data,
        two of them with other capitals or spacing. A model that has seen a question together
        with its answer can repeat that answer without any skill, so the one score says little
        about a question that is new.
      </p>
      <p>
        <strong>The action to practice:</strong> score the test questions that the model has
        seen apart from the ones it has not. The rule fits in three sentences:
      </p>
      <ul>
        <li>Turn each question into a key: small letters, with only letters, digits, and single spaces left.</li>
        <li>A test question whose key is the key of a training question has been seen, and every other test question has not.</li>
        <li>Report the two scores apart, each with its number of questions. The score on the unseen side is the one that says what the model can do.</li>
      </ul>
      <p>
        <strong>Input.</strong> Eight training questions, and twelve test questions with whether
        the model answered each one right. All of it is inline.
      </p>
      <table>
        <thead><tr><th>test question</th><th>in the training data</th><th>answer</th></tr></thead>
        <tbody>
          <tr><td>What is the refund window for annual plans?</td><td>word for word</td><td>right</td></tr>
          <tr><td>how do I rotate an API key</td><td>with capitals and a question mark</td><td>right</td></tr>
          <tr><td>Which regions can store my data?</td><td>no</td><td>wrong</td></tr>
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
        Change one behavior. A key finds a question that is written with other capitals. It does
        not find one that is worded a little differently: What happens when my trial ends? is
        not the key of What happens when a trial ends?, and the model has seen that answer all
        the same. In the practice file a test question counts as seen when it has enough words
        in common with a training question, and <code>overlap</code> says how many. As the file
        is written, <code>overlap</code> gives 1 for two questions with one key and 0 for any
        others. Change it so that it gives the share of the words of the two questions that both
        have: the number of different words that are in both, divided by the number of different
        words that are in either. The file below has the questions, <code>key</code>,{' '}
        <code>overlap</code> as shipped, the split, and three checks at the bottom; as shipped
        it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>set(key(text).split())</code> holds the words of a question,
        each one once. For two sets, <code>&amp;</code> gives the members of both, and{' '}
        <code>|</code> the members of either.
      </p>
      <p>
        <strong>Expected result.</strong> Two more test questions count as seen, and the score on
        the questions that the model has not seen is 2 of 5.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          Two sets and one division. There are three mistakes to look for. Lists in place of sets
          count a repeated word twice, and the share can pass 1. Dividing by the words of one
          question alone gives 1 whenever that question lies inside a longer one. And dividing by
          the larger of the two sets is not the same as dividing by the words of either. The
          overlap is a blunt tool: How do I delete a workspace? and How do I add a workspace?
          have five of seven words in common, and count as one question at a limit of 0.7. In
          the measurement that limit found every copy, and it moved half of the new questions to
          the seen side as well. Everything outside the marked region is the practice file
          unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/seen_unseen/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: eight training questions, twelve test questions with whether each was answered right, key (a question in small letters with single spaces), keys_of, split (the test items that are in the training data, and the others), count_right and told for the scores, and a demonstration. Runs alone.' },
    { path: 'python/src/seen_unseen/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the questions, key, overlap as shipped, a split by overlap, and three checks. Prints NOT OK until overlap gives the share of the words that two questions have in common.' },
    { path: 'python/src/seen_unseen/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every key against one made with patterns, and the split against one made with a dictionary and two filters, the one score that shipped, the two scores apart, what a comparison of the texts as they are would miss, the limits of the rule, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/questions.json', role: 'fixture', language: 'json',
      description: 'The training questions and the test questions with their answers exactly as solution.py defines them, and the test questions and the limit of the practice file; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: five of the
        twelve test questions are in the training data; the model answers all five right; it
        answers four of the other seven right; other capitals and a missing question mark do not
        make another question; and no share is given for no questions at all. Run your copy and
        compare its output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a test question that the model was trained on. The
        second test question, how do I rotate an API key, stands in the training data with
        capitals and a question mark, and the model answers it right, as it answers all five.
      </p>
      <p>
        <strong>What shipped, on the same questions.</strong> One score: 9 of 12 right, 75%.
        Apart: 5 of 5 on the questions that are in the training data, and 4 of 7, 57%, on the
        ones that are not. A comparison of the texts as they are, without the key, finds three
        of the five, and gives 67% for the rest.
      </p>
      <p>
        <strong>How it was checked.</strong> Every key is compared with one made with patterns,
        and the split with one made with a dictionary and two filters. Then seeded sets: 1,200
        training questions and 600 test questions, of which a share are copies of training
        questions. Half of the copies are word for word, three in ten have other capitals and
        spacing, and two in ten have one word changed. A copy is answered right 97 times in 100,
        and a new question 70 times. With no copy in the test set the one score is 72%. With
        one copy in ten it is 73%, with three in ten 75%, and with five in ten 82%, while the
        new questions alone stay between 66% and 72%. At three in ten, the new questions alone
        have 284 of 428 right, 66%. The texts as they are leave 92 copies on the unseen side,
        and give 72%. The key leaves 30, the ones with a word changed, and gives 313 of 458,
        68%. An overlap of 0.7 finds every copy, and also counts 221 of the 428 new questions as
        seen. And a few questions are a rough measure: 4 of 7 leaves anything from 25% to 84%
        at the usual 95%, where 313 of 458 leaves 64% to 72%.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the training questions, the test questions with their
        answers, <code>key</code>, <code>keys_of</code>, <code>split</code>, two small functions
        for the score, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list of pairs with True and False.</strong> Each test item is a question and
          whether the model answered it right.
        </li>
        <li>
          <strong>casefold.</strong> <code>text.casefold()</code> makes every letter small. It
          is <code>lower</code> for comparing, and it also turns the German sharp s into ss.
        </li>
        <li>
          <strong>Questions to a single sign.</strong> <code>sign.isalnum()</code> is true for a
          letter or a digit, and <code>sign.isspace()</code> for a space, a tab, or a line end.
          Every other sign is left out.
        </li>
        <li>
          <strong>join, split, join.</strong> <code>{'"".join(kept)'}</code> puts the signs back
          into one text, <code>split()</code> cuts it at every run of spaces, and{' '}
          <code>{'" ".join(...)'}</code> puts one space between the words.
        </li>
        <li>
          <strong>A set for looking up.</strong> <code>keys.add(key(question))</code> collects
          the keys of the training questions, and <code>key(question) in known</code> asks
          whether a key is among them. A set answers that without going through a list.
        </li>
        <li>
          <strong>Two lists from one loop.</strong> <code>split</code> puts each test item on the
          seen side or on the unseen side, and returns both lists.
        </li>
        <li>
          <strong>True and False as a condition.</strong> <code>if right:</code> needs no
          comparison.
        </li>
        <li>
          <strong>An empty list as a condition.</strong> <code>if not items:</code> is true for
          no questions, and then no share is worked out, because that would divide by 0.
        </li>
        <li>
          <strong>A percent format.</strong> <code>{'f"{4 / 7:.0%}"'}</code> prints 57%.
        </li>
        <li>
          <strong>assert with a message.</strong> Five facts about the result are checked before{' '}
          <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace three test questions</strong> through the key.</p>
      <table>
        <thead><tr><th>test question</th><th>its key</th><th>a training question with that key</th><th>side</th></tr></thead>
        <tbody>
          <tr><td>how do I rotate an API key</td><td>how do i rotate an api key</td><td>How do I rotate an API key?</td><td>seen</td></tr>
          <tr><td>Where do I change the billing email? (with two spaces)</td><td>where do i change the billing email</td><td>Where do I change the billing email?</td><td>seen</td></tr>
          <tr><td>How do I delete a workspace?</td><td>how do i delete a workspace</td><td>none</td><td>not seen</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> A key, and not the text as it is, because a copy
        rarely keeps its capitals and its spacing. The comparison is exact on the key, so that a
        different question is never counted as seen. The test items are split and not thrown
        away: the seen side shows what the model does with what it was taught, and that is worth
        a look too. Each score carries its number of questions, because 4 of 7 and 400 of 700
        are both 57% and do not weigh the same. And the one score stays in the output, because
        it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Before a score is believed, ask what the
        model has already seen. The limits: a question with one word changed has another key,
        which is the practice variation. A hyphen that becomes a space makes another key. The
        key compares questions only: the same answer under a new question is not found. The
        training data has to be at hand, which it is not for a model that someone else trained.
        And the unseen side is smaller than the test set, so its score is rougher: 4 of 7 leaves
        anything from 25% to 84%. When too few unseen questions are left, the test set needs new
        questions, written after the training data was closed.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <SeenUnseenViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own questions at a reading pace: about
          thirty-one seconds in all. The twelve test questions come in as rows, each with the
          answer of the model, right or wrong. Beside them a bar grows for the one score that
          shipped: 9 of 12 right. Then three questions are marked as word for word in the
          training data, and two more as having the same key. A second bar gives the score on
          those five, 5 of 5, and a third the score on the other seven, 4 of 7. Lines at the
          bottom give both results and the result of the practice variation. In motion, the
          rows rise into their places one after another, the marks, the scores and the lines
          rise in, and the bars grow; red rings close on the three wrong answers and on the
          score as shipped, violet rings on the marks word for word, around the questions 2
          and 6 and on the seen score, and green rings on the unseen score. Step through with
          the buttons. The figure rests for two minutes before it plays again, and the motion
          setting in the site header can slow or stop it. Every result comes from the same
          functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'One score for the whole test set (what shipped)',
      preferWhen: 'The test questions were written after the training data was closed, so none of them can be in it.',
      cost: 'A copy counts as skill: in the measurement the one score rose from 72% to 82% as the copies went from none to half of the test set, while the new questions alone stayed near 70%.',
    },
    {
      name: 'Seen and unseen apart, by a key (this lesson)',
      preferWhen: 'The training data is at hand, and the test set may hold questions from it.',
      cost: 'A copy with one word changed passes as unseen, 30 of 172 in the measurement, and the unseen side is smaller, so its score is rougher.',
    },
    {
      name: 'Seen by an overlap of words',
      preferWhen: 'Copies are reworded, and it is worse to count a copy as unseen than to lose some new questions.',
      cost: 'It takes different questions with shared words for one: at a limit of 0.7 it counted 221 of 428 new questions as seen in the measurement, and it compares every test question with every training question.',
    },
  ],
};

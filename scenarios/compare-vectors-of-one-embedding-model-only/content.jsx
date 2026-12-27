import CodeBlock from '../../src/components/CodeBlock.jsx';
import OneModelViz from './visuals/OneModelViz.jsx';
import solutionSource from './python/src/one_model/solution.py?raw';
import starterSource from './python/src/one_model/starter.py?raw';
import answerSource from './python/src/one_model/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import pagesFixture from './python/fixtures/pages.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit moved its help search to a new embedding model. The job that embeds pages
        only embeds a page when its text has changed, so after the move only the pages
        that were edited since had a vector of the new model. Questions were embedded
        with the new model and compared with every vector in the index. The vectors of
        both models have the same length, so nothing failed. The pages with old vectors
        just scored like noise, and dropped out of the results.
      </p>
      <p>
        <strong>The action to practice:</strong> compare a query only with vectors of the
        same embedding model. The rule fits in three sentences:
      </p>
      <ul>
        <li>Every vector is stored with the name of the model that made it.</li>
        <li>A search compares a question only with vectors of its own model, and it refuses an index that holds another.</li>
        <li>A change of model is finished when every chunk has been embedded again, and not before.</li>
      </ul>
      <p>
        <strong>Input.</strong> Eight help pages and five questions. The two models are
        stand-ins inside the file: every word adds one to one of 256 places of a vector,
        and the two models give a word different places. That is all that makes them two
        models here, and it is the part that matters: a place means one thing in one
        model and another thing in the other. Two pages were edited after the move. The
        eight pages were written for this example. All of it is inline.
      </p>
      <table>
        <thead><tr><th>a question about</th><th>the model of its vector</th><th>as shipped</th><th>with one model</th></tr></thead>
        <tbody>
          <tr><td>p1, how to reset a password</td><td>old</td><td>place 5</td><td>first</td></tr>
          <tr><td>p4, how to export data</td><td>new</td><td>first</td><td>first</td></tr>
          <tr><td>p5, two factor codes</td><td>old</td><td>place 5</td><td>first</td></tr>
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
        Change one behavior. A change of model takes time, because every page has to be
        embedded again. So that the search can go on meanwhile, the practice file writes
        the new vectors beside the old ones, and the search asks <code>current</code>{' '}
        which model to use. As the file is written, <code>current</code> answers with
        the newest model that any page has a vector of. So from the first page that is
        embedded again, questions are embedded with the new model, and every other page
        is out of reach. Change <code>current</code> so that it answers with the newest
        model that every page has a vector of. The file below has the eight pages, an
        index with three pages done, <code>current</code> as shipped, the search, and
        two checks at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> 3 of 8 pages done: the search uses old, and 5 of 5 questions find their page
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          For each model in turn, the oldest first, the answer looks at every page, and
          keeps the model when no page lacks its vector. The last model that it keeps is
          the newest one that is whole. One mistake to look for is to stop at the first
          model that is whole: that is the oldest, and the search never moves. And a
          page that is added during a change needs a vector of both models. With a new
          vector alone no model covers every page, and the search refuses. Everything
          outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/one_model/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own eight pages and two stand-in embedding models. Runs alone.' },
    { path: 'python/src/one_model/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until the search stays with the old model while a change is in progress.' },
    { path: 'python/src/one_model/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the eight pages and on small inputs made for one purpose each, and checks the practice variation with a wrong version of it. The same functions on 240 seeded chunks are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/pages.json', role: 'fixture', language: 'json', source: pagesFixture,
      description: 'The eight pages, the five questions, and the two stand-in models as the files define them; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that as
        shipped 2 of 5 questions find their page and with one model 5 of 5; that six
        pages were embedded again and none was lost; that the rule refuses the index as
        it was built, and says how many chunks are of another model; that one text under
        the two models gives two vectors with almost nothing in common; that both models
        give vectors of the same length; and that with one model the page about the
        password is found. Run your copy and compare its output with the expected output
        above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is quiet twice over. Nothing is raised, because
        the lengths agree. And the search still works for every page that was edited
        lately, which are the pages that people try after a change.
      </p>
      <p>
        <strong>What shipped, on the same pages.</strong> As shipped: 2 of 5 questions
        find their page first. The rule refuses that index. After 6 pages are embedded
        again: 5 of 5.
      </p>
      <p>
        <strong>How it was checked.</strong> The stand-in model and the cosine are
        compared with ones made another way. The measurement uses 240 seeded chunks of
        made-up words and 120 questions; 44 of the chunks were edited after the move.
        All of it is made up, and a stand-in that counts words is no embedding model.
        Before the move 114 of 120 questions found their chunk first. As shipped after
        the move 16 did, and of the 103 questions whose chunk still had an old vector
        not one. After the other 196 chunks were embedded again, 113 did. The two
        vectors of one chunk under the two models had a cosine of 0.06 in the mean. A
        search that compares only the vectors of the question's own model found the
        same 16: it can say that it did not see 196 chunks, and it is no more useful.
        And part of the way through a change, a search that moves to the new model at
        once found 10, 47, and 99 of 120 with a tenth, a half, and nine tenths of the
        chunks done, where one that stays with the old model until the end found 114
        throughout.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the two stand-in models, the pages, the questions,{' '}
        <code>embed</code>, <code>cosine</code>, <code>as_built</code>,{' '}
        <code>ranked</code>, <code>as_shipped</code>, <code>by_the_rule</code>,{' '}
        <code>embedded_again</code>, and a demonstration. Here is its Python, construct
        by construct.
      </p>
      <ol>
        <li>
          <strong>A list of zeros.</strong> <code>[0.0] * DIMS</code> is a list of 256
          zeros.
        </li>
        <li>
          <strong>A number built up letter by letter.</strong>{' '}
          <code>ord(letter)</code> is the number of a letter, and each round multiplies
          what is there by the number of the model and adds the next.
        </li>
        <li>
          <strong>The remainder as a place.</strong>{' '}
          <code>vector[total % DIMS] += 1.0</code> turns any number into one of 256
          places.
        </li>
        <li>
          <strong>zip with strict=True.</strong> Two vectors are walked together, and{' '}
          <code>ValueError</code> is raised when their lengths differ.
        </li>
        <li>
          <strong>Three running sums, and a guard before a division.</strong> A vector
          of zeros gives 0.0 and not an error.
        </li>
        <li>
          <strong>A list of dictionaries.</strong> Every record of the index has a name,
          a text, a model, and a vector.
        </li>
        <li>
          <strong>A minus sign to sort the best first.</strong> Pairs sort by their first
          part and then by their second, so <code>scored.sort()</code> puts the highest
          match first, and of two equal ones the first name.
        </li>
        <li>
          <strong>A count in a loop, and raise ValueError.</strong> The message carries
          the count.
        </li>
        <li>
          <strong>A new list that keeps some records.</strong>{' '}
          <code>embedded_again</code> does not change the index that it was given.
        </li>
        <li>
          <strong>try and except, and assert with a message.</strong> Six facts are
          checked before <code>OK</code>.
        </li>
      </ol>
      <p><strong>Trace the first question</strong> through both rankings.</p>
      <table>
        <thead><tr><th></th><th>first</th><th>second</th><th>p1, the page about the password</th></tr></thead>
        <tbody>
          <tr><td>as shipped</td><td>p5, 0.13</td><td>p2, 0.12</td><td>place 5, 0.10</td></tr>
          <tr><td>with one model</td><td>p1, 0.20</td><td>every other page, 0.00</td><td>first</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The name of the model stands beside the
        vector, because the numbers themselves do not say who made them. The rule
        refuses and does not skip, because a search that leaves pages out gives results
        that look complete. The refusal says how many chunks are of another model, so
        that the size of the work is known. <code>embedded_again</code> makes the new
        vectors from the text, so the text has to be kept. And what shipped stays in
        the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Numbers from two models are not on
        one scale, even when they have the same shape. The limits: the stand-ins here
        count words, and say nothing about how well a real model searches. A refusal
        takes the search down until the work is done; the practice variation keeps it
        up. Embedding everything again costs a call for every chunk. A job that embeds
        only what changed has to treat a change of model as a change of every page.
        And a new version of a model is another model as well, unless its maker says
        otherwise. Voyage does say so of its 4 series: the embeddings of those models
        are compatible with each other. Without such a statement, assume that they
        are not.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <OneModelViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. The eight pages stand in rows, each with the model that
          made its vector. A question is asked, and a bar shows the match of every page.
          The page about the password has an old vector: its bar is short, and another
          page comes first by chance. A question about an edited page finds it. Then
          the rule refuses the index, six pages are embedded again, and the first
          question is asked once more: now its page comes first. A table gives all five
          questions both ways, and a last line shows the practice variation. Step
          through with the buttons. The figure rests for two minutes before it plays
          again, and the motion setting in the site header can slow or stop it. Every
          result comes from the same functions in the browser and is compared with the
          Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Compare a question with every vector in the index (what shipped)',
      preferWhen: 'The index has one model and always will: the model is pinned, and a change of model builds a new index.',
      cost: 'After a change of model nothing fails and most pages vanish: 16 of 120 questions found their chunk in the measurement, where 114 did before.',
    },
    {
      name: 'The name of the model beside every vector, and a search that refuses a mix (this lesson)',
      preferWhen: 'Vectors are written over time by a job, and the model may change under it.',
      cost: 'The search is down until every chunk is embedded again, 196 of 240 here, unless the new vectors are written beside the old ones, as in the practice variation.',
    },
    {
      name: 'Compare only the vectors of the question\'s own model, and leave the others out',
      preferWhen: 'A partial answer is better than none, and the caller is told how much of the index was left out.',
      cost: 'It found no more than what shipped did, 16 of 120, and its results look complete though 196 chunks could not be seen.',
    },
  ],
};

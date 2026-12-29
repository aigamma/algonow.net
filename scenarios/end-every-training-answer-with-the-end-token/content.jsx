import CodeBlock from '../../src/components/CodeBlock.jsx';
import EndTokenViz from './visuals/EndTokenViz.jsx';
import solutionSource from './python/src/end_token/solution.py?raw';
import starterSource from './python/src/end_token/starter.py?raw';
import answerSource from './python/src/end_token/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import answersFixture from './python/fixtures/answers.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit fine-tuned its assistant on answers from the support team. The fine-tuned
        model answered, and then it went on: more steps, the same steps again, until the
        limit on the length of a reply cut it off. The script that prepared the data had
        written every answer as its words and nothing after them. A model learns what
        follows what. If nothing ever follows the last word of an answer, it never learns
        to stop.
      </p>
      <p>
        <strong>The action to practice:</strong> end every training answer with the end
        token. The rule fits in three sentences:
      </p>
      <ul>
        <li>Every answer in the training data ends with the end token.</li>
        <li>A check before training refuses a set in which one row does not.</li>
        <li>Then stopping is something the model has seen: after the last word of an answer comes the end token.</li>
      </ul>
      <p>
        <strong>Input.</strong> Six answers of one or two sentences. The model is a
        stand-in inside the file: a table of which token follows which. It is far too
        small to be a language model, and it is enough to show what the end token does.
        All of it is inline.
      </p>
      <table>
        <thead><tr><th>what follows a period in the training rows</th><th>the end token</th><th>another step</th></tr></thead>
        <tbody>
          <tr><td>as shipped</td><td>never</td><td>2 times</td></tr>
          <tr><td>with the rule</td><td>6 times</td><td>2 times</td></tr>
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
        Change one behavior. Orbit also trains on whole conversations: one row for a
        conversation, each turn with its role in front. As the practice file is written,{' '}
        <code>row_of</code> puts the end token after the last turn only. So the model
        sees an answer followed by the next question far more often than by the end
        token, and after its own answer it goes on and writes the question of the user.
        Change <code>row_of</code> so that the end token comes after every turn of the
        assistant, and after no turn of the user. The file below has two conversations,
        the model of the worked example, <code>row_of</code> as shipped, and two checks
        at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> a reply: assistant: open the sign in page . (7 tokens, stops)
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The end token is added inside the loop, right after a turn of the assistant.
          Two other versions look right and fail a check. One puts the end token after
          every turn. Some chat templates do close every turn with one token, the turns
          of the user too; the template shown in the Transformers documentation does.
          That is another format, in which the token means the end of a turn. Here it
          means that the assistant has finished, and the first check holds you to that.
          The other version makes sure that every row ends with the end token: a
          conversation that ends with a question of the user has no answer to end.
          Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/end_token/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own six answers and a small table for a model. Runs alone.' },
    { path: 'python/src/end_token/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until the end token comes after every turn of the assistant.' },
    { path: 'python/src/end_token/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the six answers and on small sets made for one purpose each, and checks the practice variation with two wrong versions of it. The same model on 2,000 seeded answers is measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/answers.json', role: 'fixture', language: 'json', source: answersFixture,
      description: 'The six answers, the end token, and the limit as the files define them, with the conversations of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: how many
        replies stop each way; that the check refuses what shipped; that with the rule the
        end token is the most likely token after a period; that as shipped only another
        step follows a period, and the model has never seen an answer end; and that the
        reply with the rule is the answer and no more. Run your copy and compare its
        output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> looks like a model that talks too much. Nothing
        in training shows it: the loss falls as it should, because every token that is
        in the rows is learned. It shows only when the model writes, and then the limit
        on length hides most of it.
      </p>
      <p>
        <strong>What shipped, on the same answers.</strong> As shipped: 0 of 5 replies
        stop by themselves, and each is cut off at the limit of 16 tokens. With the rule:
        5 of 5 stop, after 5 to 9 tokens.
      </p>
      <p>
        <strong>How it was checked.</strong> The table and the reply are compared with
        ones made another way. The measurement uses 2,000 seeded answers of one to four
        sentences and the same table of pairs, with 1,000 replies drawn from it by
        chance. All of it is made up, and a table of pairs is no language model. As
        shipped, not one reply of 1,000 stopped by itself: each ran to the limit of 60
        tokens, and 857 were cut in the middle of a sentence. With the rule 995 stopped,
        and a reply had 14.6 tokens in the mean, where the answers it learned from have
        13.7. A set that is partly wrong is harder to see. With 212 of the 2,000 rows
        without the end token, replies were 5 percent longer and nothing else showed;
        with 1,030 rows without it, 39 percent longer. The check refused every one of
        these sets. A higher limit does not help what shipped: a reply is as long as the
        limit allows, 200 tokens with a limit of 200. A lower one cuts honest replies as
        well: with the rule, a limit of 20 tokens cut 239 of 1,000.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the end token, the limit, the answers,{' '}
        <code>as_shipped</code>, <code>by_the_rule</code>, <code>check</code>,{' '}
        <code>learn</code>, <code>follow</code>, <code>reply</code>, and a
        demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>split with nothing in the brackets.</strong>{' '}
          <code>answer.split()</code> cuts a text into its tokens at the spaces.
        </li>
        <li>
          <strong>A list plus a list.</strong> <code>answer.split() + [END]</code> is a
          new list, one item longer.
        </li>
        <li>
          <strong>The last item, and all but the last.</strong> <code>row[-1]</code> and{' '}
          <code>row[:-1]</code>, and <code>in</code> to look through the second.
        </li>
        <li>
          <strong>enumerate.</strong> The number of a row goes into the message, so that
          the wrong row can be found.
        </li>
        <li>
          <strong>raise ValueError.</strong> One wrong row stops the run before
          training.
        </li>
        <li>
          <strong>zip of a list with itself, one place on.</strong>{' '}
          <code>zip([START] + row, row)</code> gives every token with the one before it.
        </li>
        <li>
          <strong>A dictionary of dictionaries, made as it is needed.</strong>{' '}
          <code>if before not in table</code> makes the inner one, and{' '}
          <code>get(after, 0) + 1</code> counts.
        </li>
        <li>
          <strong>A pair as the best so far.</strong> <code>best, most = after, count</code>{' '}
          keeps a follower with its count.
        </li>
        <li>
          <strong>try and except.</strong> The demonstration catches the error of the
          check, prints what it says, and goes on.
        </li>
        <li>
          <strong>assert with a message.</strong> Six facts about the result are checked
          before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace the reply</strong> that begins with reset.</p>
      <table>
        <thead><tr><th></th><th>after the first period the table has</th><th>the reply</th></tr></thead>
        <tbody>
          <tr><td>as shipped</td><td>choose, 2 times</td><td>reset your password on the sign in page . choose update card . choose update card, cut off at 16 tokens</td></tr>
          <tr><td>with the rule</td><td>the end token 6 times, choose 2 times</td><td>reset your password on the sign in page . and it stops, after 9 tokens</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The end token is a token like any other, so
        that the model learns it the way it learns words. The check refuses the whole
        set for one wrong row, because a set that is partly wrong fails quietly, with
        replies that are a little too long. It also refuses an end token in the middle of
        a row, which would teach the model to stop there. The model is a table of pairs,
        so that every count in it can be read. And what shipped stays in the file,
        because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> If a model must do something at the
        end, the end must be in what it learns from. The limits: a table of pairs is not
        a language model, and the numbers here say nothing about how a real one writes.
        The worked example takes the most frequent token every time, so its replies stop
        only because most rows end after their first period; the measurement draws
        tokens by chance.
        Whether a tokenizer or a chat template adds the end token is a property of that
        tokenizer and that template, so run the check on the final rows, after every
        template and every cut. The Transformers documentation warns of the opposite
        fault as well: a chat template writes its own special tokens, and a tokenizer
        that adds them again writes them twice. The check refuses that too, because the
        first of the two stands before the end of its row. An answer that was cut in
        the middle of a sentence to fit a length must not get an end token there, or
        the model learns to stop in the middle: cut it at the end of a sentence, or
        leave it out. That follows from the rule and is not measured here. And the end
        token must also be among the positions that the loss is taken over.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <EndTokenViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. The six training rows stand on the left, token by token,
          and a bar marks every period. To the right, a note says what follows a period
          in the rows: as shipped one word, twice, and nothing else. Then a reply is
          written token by token. It gives an answer, goes on with a step of another
          answer, and goes round that step until it is cut off. Then the rule writes the
          end token after every row, in green, and the same reply stops by itself. A
          table gives all five replies both ways, and a last line shows the practice
          variation. In motion, each row, token, and cell drops into its place as it
          fades in, the bars under the periods grow from their left, and every line of
          results rises in. Red rings close on the two places where a period is followed
          by another step and what that comes to, on the last token of every row, on all
          the reply says after its period, on what the check refuses, and on the replies
          cut off at the limit. Green rings close on how often the end token now follows
          a period, on the end token of the reply and the note that it stopped, and on
          the replies that stop by themselves. In the practice a red ring closes on the
          question the model wrote for the user, and an amber ring on where the reply
          stops with an end token after every answer. Step through with the buttons. The figure rests for two minutes
          before it plays again, and the motion setting in the site header can slow or
          stop it. Every result comes from the same functions in the browser and is
          compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Rows without an end token, and a limit on the length (what shipped)',
      preferWhen: 'A reply is one label or one short line, and the server reads no further.',
      cost: 'In the measurement every reply was as long as the limit allowed, 60,000 tokens for 1,000 replies, and 857 were cut in the middle of a sentence.',
    },
    {
      name: 'An end token after every answer, and a check that refuses a set without it (this lesson)',
      preferWhen: 'The model writes answers of free length.',
      cost: 'The check must run on the final rows, after every template and every cut, since that is where an end token gets lost; 5 of 1,000 replies still ran to the limit.',
    },
    {
      name: 'A stop sequence at serving time',
      preferWhen: 'The model cannot be trained again: the server cuts the reply when a chosen text appears.',
      cost: 'It cuts by a fixed sign. A stop at the first period gave replies of 7.1 tokens, one sentence, where 978 of the 2,000 answers have more.',
    },
  ],
};

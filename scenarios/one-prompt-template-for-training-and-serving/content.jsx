import CodeBlock from '../../src/components/CodeBlock.jsx';
import OneTemplateViz from './visuals/OneTemplateViz.jsx';
import solutionSource from './python/src/one_template/solution.py?raw';
import starterSource from './python/src/one_template/starter.py?raw';
import answerSource from './python/src/one_template/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import chatsFixture from './python/fixtures/chats.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit fine-tuned its assistant on support chats. The training script wrote
        every chat as one text. Months later the serving code built its prompt in its
        own way: an empty line between the messages, a space after the last colon, and
        no end token after an earlier answer. Both look like a chat. But a model
        continues the text that it is given, and this one had never seen a text that
        begins as the serving prompt does.
      </p>
      <p>
        <strong>The action to practice:</strong> write the prompt with one function, for
        training and for serving. The rule fits in three sentences:
      </p>
      <ul>
        <li>One function writes a chat as text, and training and serving both call it.</li>
        <li>Serving stops where the answer begins: after the name of the role, with nothing behind it.</li>
        <li>A check holds the two together: every training text must be the prompt that serving builds for its last answer, followed by that answer.</li>
      </ul>
      <p>
        <strong>Input.</strong> Four chats, each a list of messages, one of them with an
        earlier question and answer. All of it is inline.
      </p>
      <table>
        <thead><tr><th></th><th>chats that pass the check</th><th>first difference in chat 1</th></tr></thead>
        <tbody>
          <tr><td>as shipped</td><td>0 of 4</td><td>at character 25: an empty line</td></tr>
          <tr><td>with the rule</td><td>4 of 4</td><td>none</td></tr>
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
        Change one behavior. A customer's message can come with a space or a line break
        at its end. Orbit's training script cleaned every message before it wrote the
        texts, and the serving code hands a message over as it came. So for such a
        message the two differ, although both call <code>render</code>. Change{' '}
        <code>render</code> so that it takes the spaces and line breaks off both ends
        of every message itself. Then it does not matter what a caller did before. The
        file below has the four chats, two of them with such a message,{' '}
        <code>render</code> as shipped, and two checks at the bottom; as shipped it
        prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> the check passes for 4 of 4 chats
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One line, <code>words = words.strip()</code>, at the top of the loop. There
          are three mistakes to look for. One is <code>rstrip</code>, which leaves a
          space at the beginning of a message. Another is to clean in the caller and
          not in <code>render</code>: the next caller that forgets has the same
          trouble. The third is to take every space out, also those inside a message.
          In the seeded measurement 28 of 300 chats and 21 of 200 questions had such a
          message: as the practice file shipped, the check passed for 272 chats and the
          stand-in answered 185 questions; with the answer, 300 and 200. Everything
          outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/one_template/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own four chats. Runs alone.' },
    { path: 'python/src/one_template/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until render cleans both ends of every message.' },
    { path: 'python/src/one_template/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the four chats and on small inputs made for one purpose each, and checks the practice variation with four wrong versions of it. The same functions on 300 seeded chats, with a stand-in for a fine-tuned model, are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/chats.json', role: 'fixture', language: 'json', source: chatsFixture,
      description: 'The four chats as the files define them, and those of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that as
        shipped no chat passes; that with the rule every chat does, with no note; that
        a text which ends early differs at its end; that the same text gives{' '}
        <code>None</code>; that the chat with two answers has two end tokens; and that
        the prompt is a beginning of the training text. Run your copy and compare its
        output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> looks like two pieces of code that do the same
        thing. Printed, the two prompts look alike. A space at the end of a line is
        not seen until <code>repr</code> shows it.
      </p>
      <p>
        <strong>What shipped, on the same chats.</strong> As shipped: the check passes
        for 0 of 4 chats. With the rule: for 4 of 4.
      </p>
      <p>
        <strong>How it was checked.</strong> The first difference is compared with the
        length of the common beginning of two texts. The measurement has 300 seeded
        chats, 200 questions that are not in them word for word, and a stand-in for a
        fine-tuned model. The stand-in knows no language: it continues a text from the
        longest ending, up to 12 tokens, that it saw in the training texts, and a
        token of it carries the space before a word, as in many tokenizers of
        language models. All of it is made up. With the prompt of the rule the stand-in
        answered 200 of 200 questions. With the prompt that shipped it wrote the same
        thing after all 200: a line break, the name of its role, and one answer,
        whatever the question. One difference alone was enough: with only the empty line it was
        right once, and with only the space after the last colon never. Without the
        opening of the answer it wrote the name of the role first, 200 times, with the
        answer behind it. The limits were measured as well. The check is stricter
        than the stand-in: it refused a missing end token after an earlier answer, and
        a system line in front, though the stand-in answered all 200 questions with
        either. And the stand-in is weak: with endings of 8 tokens it answered 145 of
        200 with the right prompt.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the end token, the chats, <code>render</code>, the
        two ways to build a prompt, <code>first_difference</code>,{' '}
        <code>check</code>, and a demonstration. Here is its Python, construct by
        construct.
      </p>
      <ol>
        <li>
          <strong>A list of lists of pairs.</strong> A chat is a list of messages, and
          a message is a pair: who speaks, and the words.
        </li>
        <li>
          <strong>A text built in a loop.</strong> <code>text += f"..."</code> adds a
          line for each message; <code>\n</code> is one character, a line break.
        </li>
        <li>
          <strong>A function that calls another.</strong>{' '}
          <code>prompt_by_the_rule</code> is <code>render</code> with the answer left
          open, and nothing else.
        </li>
        <li>
          <strong>All but the last, and the last.</strong> <code>chat[:-1]</code> is
          the chat without its last message, and <code>chat[-1][1]</code> the words of
          that message.
        </li>
        <li>
          <strong>A slice of one character.</strong>{' '}
          <code>one[place:place + 1]</code> is empty past the end of a text, where{' '}
          <code>one[place]</code> would raise an error.
        </li>
        <li>
          <strong>return inside a loop, and None.</strong> The first place that
          differs ends the function; <code>None</code> says that none did.
        </li>
        <li>
          <strong>enumerate from 1.</strong> <code>enumerate(chats, start=1)</code>{' '}
          gives each chat its number.
        </li>
        <li>
          <strong>A function handed in.</strong> <code>check</code> is given the way
          to build a prompt as <code>serve</code>.
        </li>
        <li>
          <strong>repr inside an f-string.</strong> <code>!r</code> writes a text as
          Python would: in quotes, with a line break as <code>\n</code>.
        </li>
        <li>
          <strong>assert with a message.</strong> Six facts are checked before{' '}
          <code>OK</code>.
        </li>
      </ol>
      <p><strong>Trace chat 1</strong> through <code>first_difference</code>, as shipped.</p>
      <table>
        <thead><tr><th>place</th><th>the training text</th><th>the prompt as shipped</th></tr></thead>
        <tbody>
          <tr><td>0 to 23</td><td>user: where is my refund</td><td>the same</td></tr>
          <tr><td>24</td><td>a line break</td><td>a line break</td></tr>
          <tr><td>25</td><td>a, the first letter of assistant</td><td>a second line break</td></tr>
        </tbody>
      </table>
      <p>
        So the function returns 25, and the note names both characters.
      </p>
      <p>
        <strong>Why these decisions.</strong> One function with a switch, and not two
        functions that are kept alike by hand. Serving stops right after the colon,
        because the space belongs to the answer: the model learned to write a space
        and then the first word. The check compares the whole text, and not only a
        beginning: a prompt that leaves out the later messages of a chat can still be
        followed by the right answer. The note shows its characters with{' '}
        <code>repr</code>, because white space is what goes wrong. And the check stops
        at the first difference of a chat: take that one out, and the next shows.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> What a model saw in training and
        what it is given in use must come from one function: a prompt template, the
        cleaning of a text, the inputs of a classifier. The Transformers documentation
        says the same of its chat templates: the template is applied when the training
        data is prepared, and the tokens that open an answer are added only at
        serving. The limits: the check compares characters, and a model sees tokens,
        so a tokenizer that adds a start token of its own can still double one. The
        check is strict: it refuses a system line in front, which the stand-in did not
        mind, and so it forces the decision whether to train with that line. It covers
        only the chats that it is run on. And it says nothing about a model that was
        trained by someone else: there the template has to come from its maker.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <OneTemplateViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. The first chat stands in three rows of cells, one
          character in a cell, with a dot for a space and a hook for a line break: the
          training text, the prompt that shipped, and the prompt of the rule. The
          prompt that shipped is the same as the text for 25 characters, and the cell
          of its first difference is red. The prompt of the rule is the first 35
          characters of the text, and what follows them is the answer and the end
          token. Then a line for every chat, and the next difference of the prompt
          that shipped: the space at its end. A last line gives the practice variation.
          Step through with the buttons. The figure rests for two minutes before it
          plays again, and the motion setting in the site header can slow or stop it.
          Every result comes from the same functions in the browser and is compared
          with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'One function for both, and a check on the stored texts (this lesson)',
      preferWhen: 'You prepare the training texts and you build the prompt at serving: then both can call one function, and the check can run before every training run and every release.',
      cost: 'The check is strict. It refused a system line in front and a missing end token in the history, though the stand-in answered all 200 questions with either. And it compares characters, where a model sees tokens.',
    },
    {
      name: 'Train on every way in which the prompt may be written',
      preferWhen: 'The prompts are built by clients that you do not control, and you know the ways in which they write them.',
      cost: 'Twice the tokens for two ways: 13,449 for 6,548. And it cannot cover a prompt that ends with a space: trained on both ways, the stand-in answered 191 of 200 questions after the empty line alone, and still none after the prompt that shipped.',
    },
    {
      name: 'Keep the template with the model, and let the library apply it',
      preferWhen: 'The model is trained and served with one library that stores a chat template beside the tokenizer.',
      cost: 'Not measured here. Formatting by hand beside the template brings the difference back, and the Transformers documentation warns that a text which already has its special tokens gets them twice when it is tokenized with special tokens switched on.',
    },
  ],
};

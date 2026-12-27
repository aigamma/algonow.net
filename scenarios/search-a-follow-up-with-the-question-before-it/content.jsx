import CodeBlock from '../../src/components/CodeBlock.jsx';
import FollowUpViz from './visuals/FollowUpViz.jsx';
import solutionSource from './python/src/follow_up/solution.py?raw';
import starterSource from './python/src/follow_up/starter.py?raw';
import answerSource from './python/src/follow_up/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import conversationFixture from './python/fixtures/conversation.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit's help chat looks up pages for every question that a user asks. The
        search that shipped saw the last question alone. But the second question of a
        conversation often leans on the first. "Can I get them every month?" has no
        word about invoices, and the search brought back a usage report and a
        calendar: pages that say every month, and nothing about invoices.
      </p>
      <p>
        <strong>The action to practice:</strong> give the search the question before
        as well, at half the weight. The rule fits in three sentences:
      </p>
      <ul>
        <li>Search with the last question and the one before it.</li>
        <li>Let a word of the earlier question count half as much as a word of the last one.</li>
        <li>Do that for every question: a follow-up cannot be told from the others, and at half the weight the earlier question rarely costs a question its page.</li>
      </ul>
      <p>
        <strong>Input.</strong> Eight pages of a help center, one conversation of four
        questions with the page that answers each, and the 2 best pages for a
        question. All of it is inline.
      </p>
      <table>
        <thead><tr><th>question</th><th>as shipped</th><th>with the rule</th></tr></thead>
        <tbody>
          <tr><td>How do I export my invoices to a file?</td><td>schedule, export</td><td>schedule, export</td></tr>
          <tr><td>Can I get them every month?</td><td>report, calendar: not found</td><td>schedule, report</td></tr>
          <tr><td>What is the cost of the annual plan?</td><td>plans, students</td><td>plans, students</td></tr>
          <tr><td>Is there a cheaper way to pay?</td><td>card, archive: not found</td><td>students, card</td></tr>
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
        Change one behavior. A third question in a row leans on the first: "What day
        do they arrive?" comes after "Can I get them every month?", and neither has a
        word about invoices. With the rule of the worked example the search sees the
        last two questions, so the topic is lost again. Change <code>search</code> so
        that every question of the conversation counts, each one half as much as the
        one after it: 1 for the last question, then a half, then a quarter. The file
        below has the pages of the worked example and three more, three questions,{' '}
        <code>search</code> as shipped, and four checks at the bottom; as shipped it
        prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> 3 of 3 questions find their page; the third one finds arrival, guests
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The questions are split once, newest first, each with its weight, and the
          weight is halved after every question. <code>reversed</code> gives the items
          in the other order and leaves the list alone, where{' '}
          <code>conversation.reverse()</code> would change the list of the caller.
          There are two mistakes to look for. One is to let every question count
          fully: then an old topic never fades, and a question on a new topic loses
          its page. The other is to halve in the wrong direction. In the seeded
          measurement this found 41 of 186 follow-ups that came after a follow-up,
          where the rule of the worked example found 24. Most of them still lose
          their topic: after two steps a topic counts a quarter. Everything outside
          the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/follow_up/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own eight pages and four questions. Runs alone.' },
    { path: 'python/src/follow_up/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until every question of the conversation counts.' },
    { path: 'python/src/follow_up/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the conversation of the lesson and on small inputs made for one purpose each, and checks the practice variation with six wrong versions of it. The same functions on 400 seeded conversations are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/conversation.json', role: 'fixture', language: 'json', source: conversationFixture,
      description: 'The pages, the questions, and the stop words as the files define them, with the three pages and the questions of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that as
        shipped the two follow-ups miss their page; that with the rule all four
        questions find it; that a first question is searched the same way by both;
        that nothing stands before the first question; which words of a question
        count; and that a tie keeps the order of the pages. Run your copy and compare
        its output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is silent. The chat answered the follow-up
        from a usage report and a calendar, pages that share its words and not its
        topic. Nothing failed, and no one saw which pages the search had brought
        back.
      </p>
      <p>
        <strong>What shipped, on the same conversation.</strong> As shipped: 2 of 4
        questions find their page. With the rule: 4 of 4.
      </p>
      <p>
        <strong>How it was checked.</strong> The rule is compared with a count made
        another way on 200 seeded conversations. The measurement has 400 seeded
        conversations with 1,431 questions over 200 seeded pages, and the 3 best
        pages for a question. A question that stands alone has words of its topic; a
        follow-up has only the words of what it asks about, which every topic
        shares. All of it is made up. As shipped, 43 of 340 follow-ups after a
        question that stands alone found their page, by the luck of the order. With
        the rule 186 did, and of the 905 questions that stand alone 2 lost their
        page. The weight is a dial: at a quarter, a half, three quarters, and the
        full weight, 94, 186, 251, and 247 of those follow-ups found their page, and
        301, 300, 288, and 196 of the 301 questions on a new topic. A follow-up
        after a follow-up is hardly helped: 24 of 186 with the rule, and 19 as
        shipped.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the stop words, the pages, the questions,{' '}
        <code>words</code>, <code>shared</code>, <code>best</code>,{' '}
        <code>as_shipped</code>, <code>by_the_rule</code>, and a demonstration. Here is
        its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A set, and <code>not in</code>.</strong> The stop words are a set, and
          a word is kept when it is not in it.
        </li>
        <li>
          <strong>Three methods of a text.</strong> <code>lower</code>,{' '}
          <code>split</code>, and <code>strip("?:.,")</code>, which takes those marks
          from both ends of a word.
        </li>
        <li>
          <strong>A list that keeps each word once.</strong>{' '}
          <code>word not in out</code> before <code>append</code>.
        </li>
        <li>
          <strong>A negative index.</strong> <code>conversation[-1]</code> is the last
          question.
        </li>
        <li>
          <strong>A slice that cannot fail.</strong> <code>conversation[-2:-1]</code>{' '}
          is a list with the question before, and an empty list when there is none.
        </li>
        <li>
          <strong><code>join</code>.</strong> Joining an empty list gives an empty
          text, which has no words.
        </li>
        <li>
          <strong>A division.</strong> <code>shared(before, on_page) / 2</code> is a
          number with a fraction: 3 words give 1.5.
        </li>
        <li>
          <strong>Tuples that sort.</strong> A list of{' '}
          <code>(-score, place, name)</code> sorts by its first part and then by its
          second: the highest score first, and of two pages with one score the earlier
          one.
        </li>
        <li>
          <strong><code>enumerate</code>.</strong> It gives the place of a page with
          the page.
        </li>
        <li>
          <strong>A width in an f-string, and assert with a message.</strong>{' '}
          <code>{'{question:40}'}</code> fills a column with spaces.
        </li>
      </ol>
      <p><strong>Trace the rule</strong> through the second question, "Can I get them every month?".</p>
      <table>
        <thead><tr><th>page</th><th>words of the question</th><th>words of the question before</th><th>score</th><th>place</th></tr></thead>
        <tbody>
          <tr><td>schedule</td><td>2</td><td>3</td><td>3.5</td><td>first</td></tr>
          <tr><td>export</td><td>0</td><td>3</td><td>1.5</td><td></td></tr>
          <tr><td>report</td><td>3</td><td>0</td><td>3</td><td>second</td></tr>
          <tr><td>calendar</td><td>3</td><td>0</td><td>3</td><td></td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The question before, and not the whole
        conversation, because an old topic has to fade: with the whole conversation as
        one text, 172 of 301 questions on a new topic lost their page. Half, and not
        the full weight, because at the full weight the earlier question ties with
        the last one: with the two questions as one text, 90 of those 301 lost their
        page. Every question, and not only the follow-ups, because nothing in the
        words says which question leans. And the pages are split once, before the
        first question.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> A search can use only what it is
        given, so the conversation has to be handed over. The limits: a word still
        has to match, and monthly is not month. The answers of the chat are left out
        here; they hold the topic too, and more words that mislead. One weight has to
        serve every conversation. And a weight cannot read: "the second one" needs a
        model that writes the search text from the conversation, which is what an
        agent does when it decides what to search for, at the price of a model call
        before every search.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <FollowUpViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. A row for each of the eight pages, and one question
          at a time over the rows. A bar shows how many words a page shares with the
          question. The second question is first searched alone: the report and the
          calendar are the two best pages, and the page that answers it is marked as
          not found. Then the rule adds a green part to each bar, half of the words
          that the page shares with the question before, and the page about a
          schedule comes first. The third question, on a new topic, keeps its pages.
          The fourth finds its page only with the rule. A last line gives the practice
          variation. Step through with the buttons. The figure rests for two minutes
          before it plays again, and the motion setting in the site header can slow or
          stop it. Every result comes from the same functions in the browser and is
          compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The last question alone (what shipped)',
      preferWhen: 'Each question stands alone: a search box, a form, the first message of a conversation.',
      cost: 'A follow-up finds its page by luck: 43 of 340 in the measurement, and neither of the two in the lesson.',
    },
    {
      name: 'The last two questions as one text',
      preferWhen: 'The search takes one text and its scores cannot be added, and follow-ups matter more than changes of topic.',
      cost: 'It found 272 of 340 follow-ups, the most of the three, and cost 90 of 301 questions on a new topic their page.',
    },
    {
      name: 'The question before at half the weight (this lesson)',
      preferWhen: 'Most questions stand alone and must not get worse.',
      cost: 'It found 186 of 340 follow-ups, and 2 of 905 questions that stand alone lost their page. It needs scores that can be added, and a follow-up after a follow-up still loses its topic: 24 of 186.',
    },
  ],
};

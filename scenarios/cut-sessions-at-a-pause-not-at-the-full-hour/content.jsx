import CodeBlock from '../../src/components/CodeBlock.jsx';
import PauseSessionsViz from './visuals/PauseSessionsViz.jsx';
import solutionSource from './python/src/pause_sessions/solution.py?raw';
import starterSource from './python/src/pause_sessions/starter.py?raw';
import answerSource from './python/src/pause_sessions/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import messagesFixture from './python/fixtures/messages.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit builds fine-tuning conversations from its chat log. A message has a user and a
        time, and no conversation number. The job that shipped put the messages of one user in
        one clock hour into one session. So a chat that ran from 09:50 to 10:06 was cut in two
        at ten o'clock, and two chats in the same hour were glued together. Half a conversation
        is a bad training example: the answer is there, and the question is not.
      </p>
      <p>
        <strong>The action to practice:</strong> start a new session where the user paused.
        The rule fits in three sentences:
      </p>
      <ul>
        <li>Put the messages of each user in the order of their times.</li>
        <li>A message starts a new session when it is the first of its user, or when the gap to the message before is over the pause.</li>
        <li>Check the pause against conversations that a person has read, because it makes two kinds of mistakes: too short, and it cuts a chat in two; too long, and it glues two together.</li>
      </ul>
      <p>
        <strong>Input.</strong> Twelve messages, each with its user, its time, and the
        conversation that a person who read the log put it in. All of it is inline.
      </p>
      <table>
        <thead><tr><th>message</th><th>after the one before</th><th>by clock hour</th><th>by pause</th></tr></thead>
        <tbody>
          <tr><td>ana, 09:57, refund</td><td>7 minutes</td><td>hour 09: the same session</td><td>the same session</td></tr>
          <tr><td>ana, 10:03, refund</td><td>6 minutes</td><td>hour 10: a new session</td><td>the same session</td></tr>
          <tr><td>ana, 14:02, login</td><td>236 minutes</td><td>hour 14: a new session</td><td>a new session</td></tr>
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
        Change one behavior. The chat window has a button, New chat, and the log says for each
        message whether the user pressed it just before. As the practice file is written,{' '}
        <code>by_pause</code> does not look at that, so two chats twelve minutes apart stay one
        session. Change <code>by_pause</code> so that a message with <code>"new"</code> starts a
        session as well, however short the gap is. A pause still starts one, and no session may
        be empty. The file below has the twelve messages with the button,{' '}
        <code>by_pause</code> as shipped, and three checks at the bottom; as shipped it prints{' '}
        <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> The fourth part of a message is <code>message[3]</code>. Add one
        more <code>or</code> to the condition that starts a session.
      </p>
      <p>
        <strong>Expected result.</strong> 5 sessions, with 5 of 5 conversations whole.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One more condition, between the two that were there. There are three mistakes to look
          for. Looking at the button of the message before starts the session one message late.
          A second <code>if</code> that appends another list makes an empty session when the
          first message of a user has the button. And letting the button take the place of the
          pause glues the chats of every user who never presses it. The check for a new user
          stays first, so that the message before is never asked for when there is none.
          Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/pause_sessions/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: twelve messages, gap (the minutes between two times), ordered (by user and time), by_hour (what shipped), by_pause (a new session where the gap is over the pause), names and whole (to show and to score the sessions), and a demonstration. Runs alone.' },
    { path: 'python/src/pause_sessions/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the twelve messages with the New chat button, by_pause as shipped, and three checks. Prints NOT OK until a message with the button starts a session too.' },
    { path: 'python/src/pause_sessions/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every gap against one counted with the calendar and every list of sessions against one made another way, a gap of exactly the pause, a chat over midnight, the count of whole conversations, the limits of the rule, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded log and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/messages.json', role: 'fixture', language: 'json', source: messagesFixture,
      description: 'The messages and the pause exactly as solution.py defines them, and the messages of the practice file with the button; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: inside a
        session by pause no gap is over the pause; every message is in one session, both ways;
        more conversations come out whole by pause than by clock hour; the order of the log
        does not matter; and with a pause of a day there is one session for each user. Run your
        copy and compare its output with the expected output above; they must match line for
        line.
      </p>
      <p>
        <strong>The failure case</strong> is a fixed line that falls inside a conversation.
        The messages of 09:57 and 10:03 are six minutes apart and in two clock hours, so the
        key of the hour puts them in two sessions.
      </p>
      <p>
        <strong>What shipped, on the same messages.</strong> By clock hour there are 6
        sessions, and 1 of the 5 conversations is whole. By pause there are 4 sessions, and 3
        of 5 are whole: login and invoice are twelve minutes apart, and no pause tells them
        apart. Twelve messages are an illustration: the shares come from the measurement.
      </p>
      <p>
        <strong>How it was checked.</strong> Every gap is compared with one counted with the
        calendar, and every list of sessions with one made another way. Then a seeded log of
        9,966 messages from 400 users, in which the generator knows the 1,426 conversations.
        Its gaps are made up: mostly minutes inside a conversation and hours between two, with
        a long gap inside one now and then, and a short break between two now and then. By
        clock hour 733 conversations are whole; each of the 588 that run over a full hour is
        cut, and 105 sessions hold more than one conversation. With a pause of 30 minutes 948
        are whole; 234 are cut and 140 sessions are glued. From a pause of 5 minutes to one of
        4 hours the cut conversations fall from 909 to 0, and the glued sessions rise from 23
        to 323. The most whole conversations, 1,020, are at 15 minutes. Chosen on the 135
        conversations of 40 users that a person read, the pause is 15 minutes as well, and for
        the other 360 users it gives 916 of 1,291 whole, where the best pause tried gives 920.
        One session for a user and a calendar day leaves 197 whole.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the messages, <code>gap</code>, <code>ordered</code>,{' '}
        <code>by_hour</code>, <code>by_pause</code>, <code>names</code>, <code>whole</code>, and
        a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A time from a text.</strong>{' '}
          <code>datetime.fromisoformat("2026-03-02T09:50")</code> reads a time that is written
          with its date first.
        </li>
        <li>
          <strong>A difference of two times.</strong> One time minus another is a span of
          time, and <code>.total_seconds() / 60</code> gives it in minutes, also over midnight.
        </li>
        <li>
          <strong>A slice of a text.</strong> <code>when[:13]</code> is the date and the hour,
          and <code>when[11:]</code> is the clock time.
        </li>
        <li>
          <strong>sorted with a tuple as its key.</strong>{' '}
          <code>(message[0], message[1])</code> sorts by user, and by time for each user. Times
          that are written the same way sort as text.
        </li>
        <li>
          <strong>setdefault.</strong> <code>sessions.setdefault(key, []).append(message)</code>{' '}
          puts a message in the list of its key, and makes the list the first time.
        </li>
        <li>
          <strong>A tuple as a dictionary key.</strong> <code>(user, hour)</code> in{' '}
          <code>by_hour</code>, and a whole message in <code>names</code>.
        </li>
        <li>
          <strong>A value carried through a loop.</strong> <code>previous</code> holds the
          message before. It is <code>None</code> at the start, and <code>or</code> stops
          before the gap is asked for.
        </li>
        <li>
          <strong>The last list.</strong> <code>sessions[-1].append(message)</code> adds to the
          session that is open.
        </li>
        <li>
          <strong>Two values returned together.</strong> <code>whole</code> returns the count
          and the number of conversations, and the caller takes them apart.
        </li>
        <li>
          <strong>zip over neighbors.</strong> <code>zip(session, session[1:])</code> gives
          each message with the next one.
        </li>
        <li>
          <strong>assert inside a loop, and with a message.</strong> Five facts about the
          result are checked before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace three messages</strong> of ana both ways.</p>
      <table>
        <thead><tr><th>message</th><th>by clock hour</th><th>by pause</th></tr></thead>
        <tbody>
          <tr><td>09:57</td><td>hour 09, as 09:50: the same session</td><td>7 minutes after 09:50: the same session</td></tr>
          <tr><td>10:03</td><td>hour 10: a new session</td><td>6 minutes after 09:57: the same session</td></tr>
          <tr><td>14:02</td><td>hour 14: a new session</td><td>236 minutes after 10:06: a new session</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The gap is measured on real times, and not on
        the digits of a clock, so a chat over midnight stays whole. The log is put in order
        first, because logs arrive out of order, and the result must not depend on that. The
        gap is compared with <code>{'>'}</code>, so a gap of exactly the pause stays inside the
        session. The conversation that a person wrote down is never used to cut: it is only
        there to score the result. And <code>by_hour</code> stays in the file, because it is
        what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When things belong together because they
        are close, cut where they are far apart, and not where a fixed line happens to fall.
        The limits: the pause is a guess. Here two chats twelve minutes apart stay one session,
        and a user who comes back after forty minutes is cut in two. In the measurement no
        pause tried got more than 72 in 100 conversations whole. So choose the pause on a
        sample that a person has read, and report both kinds of mistakes. The times must be in
        one zone and written the same way. Two messages in the same minute keep the order in
        which they came. And a conversation is about a topic, which a gap does not see: a
        change of topic with no pause needs the text.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <PauseSessionsViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own messages at a reading pace: about
          thirty-one seconds in all. Two rows of boxes show the messages of the two users,
          each box with its time, and under it the conversation that a person put it in. Then
          the minutes between two messages appear between the boxes. Red lines over the boxes
          mark the sessions by clock hour: the full hour cuts refund and export in two, and
          login and invoice share one session. Green lines under the boxes mark the sessions by
          pause, which end where the gap is over thirty minutes. Lines at the bottom give both
          results and the result of the practice variation, with its sessions in amber. In
          motion, the boxes drop into their rows one after another, rings close on the minutes
          between two conversations, every session line grows from its first box to its last,
          rings close on the messages that the full hour parts and on login and invoice in one
          session, on the minutes over the pause as they turn green and on the twelve minutes no
          pause tells apart, on the conversations each way keeps whole as its result rises in,
          and on the New chat that parts login and invoice. Step through with the buttons. The figure rests for two minutes before it plays again, and
          the motion setting in the site header can slow or stop it. Every result comes from
          the same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'A fixed window: one clock hour (what shipped)',
      preferWhen: 'You count traffic for each hour, and a line at the full hour is what you want.',
      cost: 'A conversation is not a clock hour: each of the 588 conversations that ran over a full hour was cut in the measurement, and 733 of 1,426 came out whole.',
    },
    {
      name: 'A pause between two messages (this lesson)',
      preferWhen: 'The log has times and no conversation number, and the messages of one chat come close together.',
      cost: 'The pause is a guess with two kinds of mistakes: at 30 minutes 234 conversations were cut and 140 sessions glued, and no pause tried got more than 72 in 100 whole.',
    },
    {
      name: 'A boundary that the chat window writes into the log',
      preferWhen: 'You can change the chat window: a mark that is written when a chat is opened is exact, and needs no guess.',
      cost: 'Old logs do not have it, and it helps only where people open a new chat: with 168 of 400 users pressing New chat, 1,049 of 1,426 conversations were whole, and 948 without it.',
    },
  ],
};

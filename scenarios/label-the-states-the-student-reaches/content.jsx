import CodeBlock from '../../src/components/CodeBlock.jsx';
import StudentStatesViz from './visuals/StudentStatesViz.jsx';
import solutionSource from './python/src/student_states/solution.py?raw';
import starterSource from './python/src/student_states/starter.py?raw';
import answerSource from './python/src/student_states/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import tasksFixture from './python/fixtures/tasks.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit distills a refund assistant. The teacher works through a refund in four
        moves, and its transcripts are the training set: for every state in them, the
        move that the teacher made. The student copies them well, but now and then it
        slips, and then it is in a state that no transcript shows, because the teacher
        never slips. There it has nothing to copy, so it does something it knows,
        which does not help, and the task is never done. More transcripts of the
        teacher add nothing: in the measurement below, 2,000 runs showed the same 12
        states as 20, and the student did 613 of 1,000 tasks.
      </p>
      <p>
        <strong>The action to practice:</strong> label the states the student
        reaches. The rule fits in three sentences:
      </p>
      <ul>
        <li>Run the student, and collect the states that it reached and the training set does not have.</li>
        <li>Ask the teacher for its move in each of those states, and add them to the training set.</li>
        <li>Train again, and do the same once more: a better student gets further, and slips in new places.</li>
      </ul>
      <p>
        <strong>Input.</strong> A refund of four stages, ten tasks, and five slips of
        the student, each with the wrong move it makes. The student is a table of
        moves, and the slips stand in for the mistakes of a model. All of it is
        inline.
      </p>
      <table>
        <thead><tr><th></th><th>rows of the student</th><th>tasks done</th><th>moves</th></tr></thead>
        <tbody>
          <tr><td>as shipped: the runs of the teacher alone</td><td>4</td><td>5 of 10</td><td>60</td></tr>
          <tr><td>with the rule: 3 states more, asked of the teacher</td><td>7</td><td>10 of 10</td><td>50</td></tr>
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
        Change one behavior. The teacher is a person's time or a model's bill, and
        this week it can be asked about two states and no more. As the practice file
        is written, <code>to_ask</code> gives the states that the table has no row for
        in the order of their names, and stops at the budget. So a state in which one
        task was lost is asked about, and one in which two were lost is not. Change{' '}
        <code>to_ask</code> so that the states in which the most tasks were lost come
        first. A task counts once for a state, however many moves it stayed there. The
        file below has twelve tasks with six slips, <code>to_ask</code> as shipped, and
        four checks at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> room for 2: policy_checked after ask_reason and start after refund; 11 of 12 tasks done
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          A dictionary counts, for each new state, the tasks in which the student
          was there. <code>set(states)</code> makes a task count once. Then a list
          of pairs is sorted: the count with a minus sign in front, so that the
          largest comes first, and the state itself, so that equal counts come in a
          steady order. The mistake to look for is to count moves: a task that
          slips at its first move stays lost for eight moves, and one that slips at
          its fourth for five, so the count of moves puts the wrong state first. In
          the seeded world 200 runs of the student reached 32 new states; with room
          for 5 of them, the ones in which the most tasks were lost got 679 of
          1,000 tasks done, and the first 5 in the order of their names 652.
          Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/student_states/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own ten tasks, the teacher, and a student that is a table of moves. Runs alone.' },
    { path: 'python/src/student_states/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until the states in which the most tasks were lost come first.' },
    { path: 'python/src/student_states/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the ten tasks of the lesson and on small inputs made for one purpose each, and checks the practice variation with six wrong versions of it. The same functions on a seeded world of longer tasks are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/tasks.json', role: 'fixture', language: 'json', source: tasksFixture,
      description: 'The stages, the tasks, and the slips as the files define them, with those of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that as
        shipped every slip ends a task; that ten times the runs of the teacher show
        nothing new; that after the labels no state of these runs is new; that a slip
        then costs two moves; that the table grows from four rows to seven; and that
        the table that shipped is not changed. Run your copy and compare its output
        with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> looks like too little data, and the first
        answer to that is more of the same data. But the teacher is too good to show
        what is missing. Its runs hold no wrong move, so no number of them holds the
        state after one.
      </p>
      <p>
        <strong>What shipped, on the same tasks.</strong> As shipped: 5 of 10 tasks
        done. With the rule: 3 states asked of the teacher, and 10 of 10 done.
      </p>
      <p>
        <strong>How it was checked.</strong> The measurement is a seeded world: tasks
        of 12 stages that may take 30 moves, and a student that slips at 4 moves in
        100, mostly with one of two wrong moves that are its habits. All of it is
        made up, and the student is a table with slips, which stand in for the
        mistakes of a model. Every table was scored on the same 1,000 tasks that no
        round had used. As shipped, the student did 613 of them, the share of tasks
        with no slip on the way. Six rounds, each a run of the student on 20 new
        tasks, asked the teacher about 7, 5, 6, 2, 1, and 3 states, and the tasks done
        rose to 695, 765, 859, 890, 901, and 919. The same 120 tasks in one round
        found 22 states and not 24, and got 886 tasks done: two states were reached
        only by a student that already had rows for earlier slips. After six rounds 81
        tasks still ended in a state that no round had shown.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the stages, the tasks, the slips,{' '}
        <code>teacher</code>, <code>step</code>, <code>shown_by_teacher</code>,{' '}
        <code>run</code>, <code>reached</code>, <code>with_labels</code>,{' '}
        <code>summed</code>, and a demonstration. Here is its Python, construct by
        construct.
      </p>
      <ol>
        <li>
          <strong>A pair as a state.</strong> A state is a stage and the wrong move
          that was made there, and <code>stage, wrong = state</code> takes it apart.
        </li>
        <li>
          <strong>An empty string counts as false.</strong> On the way of the teacher
          the second part is <code>""</code>, so <code>if wrong:</code> is true only
          after a wrong move.
        </li>
        <li>
          <strong>A pair as a key of a dictionary.</strong> The student is the
          dictionary <code>table</code>, and <code>table.get(state, FALLBACK)</code>{' '}
          gives its move, or the fallback for a state with no row.
        </li>
        <li>
          <strong><code>in</code> on a dictionary.</strong>{' '}
          <code>(task, count) in SLIPS</code> asks whether the student slips at this
          move of this task.
        </li>
        <li>
          <strong>A loop with a limit.</strong> <code>for count in range(LIMIT)</code>{' '}
          gives a task eight moves, and a <code>return</code> inside the loop ends it
          when the task is done.
        </li>
        <li>
          <strong>Three results from one function.</strong> <code>run</code> returns
          whether the task was done, its moves, and its states, and the caller takes
          them apart.
        </li>
        <li>
          <strong>A set, then <code>sorted</code>.</strong> <code>new.add(state)</code>{' '}
          keeps each state once, and <code>sorted(new)</code> puts the pairs in a
          steady order.
        </li>
        <li>
          <strong><code>dict(table)</code> makes a copy.</strong> The labels go into
          the copy, and the table that shipped stays as it was.
        </li>
      </ol>
      <p><strong>Trace task 2</strong>, in which the student slips at its second move.</p>
      <table>
        <thead><tr><th>move</th><th>as shipped: state, and move</th><th>with the rule: state, and move</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>start: ask_order</td><td>start: ask_order</td></tr>
          <tr><td>2</td><td>has_order: refund, the slip</td><td>has_order: refund, the slip</td></tr>
          <tr><td>3</td><td>has_order after refund: no row, so ask_order</td><td>has_order after refund: recap</td></tr>
          <tr><td>4</td><td>has_order after refund: ask_order</td><td>has_order: ask_reason</td></tr>
          <tr><td>5</td><td>has_order after refund: ask_order</td><td>has_reason: check_policy</td></tr>
          <tr><td>6</td><td>has_order after refund: ask_order</td><td>policy_checked: refund, and done</td></tr>
          <tr><td>7 and 8</td><td>the same, and the moves are used up</td><td></td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The states come from runs of the student
        and are not thought up, because only the student shows where it goes. In the
        seeded world, runs of the teacher with wrong moves put in got 870 of 1,000
        tasks done with 308 moves of the teacher, where the six rounds got 919 with
        24 answers; and with only the wrong moves that are not this student's habits,
        2,012 moves got 647 tasks done. Only states with no row are asked about, because the teacher has
        answered the others. And the rule is a round, not one step: with the new rows
        the student gets further and can slip where it has not been before.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> A student is trained on the
        teacher's states and then lives in its own. This is the idea of the method
        that Ross, Gordon and Bagnell named DAgger, for dataset aggregation: the answers
        of the teacher at the student's states are added to the training set, round after
        round. The limits: the student
        here is a table, so a state has a row or has none. A real student has no
        rows, and whether it copes with a state near one it has seen is found by
        running it; so the teacher is asked about the states of a round, or a sample
        of them, and not only the ones that are new. The teacher must be able to
        answer in a state that it would never have reached itself. The tasks of a
        round are done by a student that still fails some of them, 29 of the 120
        here, so they are best run where a failure costs little. And states that are seldom reached stay for
        later rounds: 2,012 moves of the teacher with every kind of wrong move put in
        got all 1,000 tasks done, which the six rounds did not.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <StudentStatesViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. Two grids have a row for each of the ten tasks and a
          box for each move of the student. In the left grid the student has the four
          rows that the runs of the teacher gave it: a task with no slip is four dark
          boxes and a green one, and after a slip every box is red, to the last move.
          Marks show the three states that the teacher is asked about. In the right
          grid the student has those three rows more: after a slip one light box
          follows, then dark boxes again, and the task is done. Three lines give the
          results, and a last line the practice variation. In motion, each task comes
          in turn: its number drops into place and its boxes grow in from the left,
          one move after another. After a slip each red box grows in as the move is
          counted, and the tasks come once more in the right grid. The marks grow in
          under the boxes, and the lines rise in. Rings close on what each step points
          at: white on the moves of the first task and on the states asked about, red
          on the red boxes of each task that slipped and on the tasks done as shipped,
          green on each light box and on the tasks done with the rule, and amber on
          the practice variation. Step through with the buttons. The figure rests for two minutes before it plays again, and the
          motion setting in the site header can slow or stop it. Every result comes
          from the same functions in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'More runs of the teacher (what shipped)',
      preferWhen: 'A task is one move, so that a slip is a wrong answer and nothing follows from it.',
      cost: 'Nothing new for a task of many moves: 2,000 runs of the teacher showed the same 12 states as 20, and the student did 613 of 1,000 tasks.',
    },
    {
      name: 'Ask the teacher at the states that the student reached (this lesson)',
      preferWhen: 'The teacher can be asked about one state on its own, and the student can be run where a failure costs little.',
      cost: 'A round for each step: 24 answers of the teacher in six rounds took the student from 613 to 919 of 1,000 tasks, and states that are seldom reached were left for later rounds.',
    },
    {
      name: 'Runs of the teacher with wrong moves put in',
      preferWhen: 'There is no student yet, or it cannot be run safely, and its mistakes can be guessed.',
      cost: 'Many more moves of the teacher: 308 for 870 of the 1,000 tasks and 2,012 for all of them. With only the wrong moves that are not the habits of this student, 2,012 moves gave 647.',
    },
  ],
};

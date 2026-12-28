import random, sys
root = 'repo/scenarios/label-the-states-the-student-reaches/python'
sys.path.insert(0, root + '/src'); sys.path.insert(0, root + '/tests')
from student_states import solution, practice_answer, starter
from lesson_support import RUN, world, in_world, round_tasks

for seed in (14301, 14302, 14303):
    with in_world(solution, seed) as scored:
        table = solution.shown_by_teacher(round_tasks(1))
        print('seed', seed, 'states shown by 20 teacher runs', len(table), 'and by 2000:', len(solution.shown_by_teacher(list(range(2000)))), '| slips', len(world(seed)[2]))
        print('   as shipped', solution.summed(table, scored), 'new states met on the 1000:', len(solution.reached(table, scored)))
        calls = 0
        for number in range(1, 7):
            new = solution.reached(table, round_tasks(number))
            calls += len(new)
            table = solution.with_labels(table, new)
            again = solution.reached(table, round_tasks(number))
            print('   round', number, 'asked', len(new), '| table', len(table), '| done', solution.summed(table, scored), '| the same 20 tasks again show', len(again), 'new | teacher calls so far', calls)
        # one round on 120 tasks at once (the same tasks as the six rounds)
        table2 = solution.shown_by_teacher(round_tasks(1))
        big = [task for number in range(1, 7) for task in round_tasks(number)]
        new = solution.reached(table2, big)
        print('   one round on the same 120 tasks at once: asked', len(new), 'done', solution.summed(solution.with_labels(table2, new), scored))
        # planted slips: the teacher plays, with wrong moves of any kind put in
        right, after, slips = world(seed)
        rng = random.Random(seed + 77)
        planted, spent, runs = dict(solution.shown_by_teacher(round_tasks(1))), 0, 0
        marks = {}
        while spent < 2000:
            state, runs = ("start", ""), runs + 1
            while state[0] != "done":
                if state not in planted:
                    planted[state] = solution.teacher(state)
                move = solution.teacher(state)
                spent += 1
                if not state[1] and rng.random() < 0.25:
                    move = f"w{int(rng.random() * RUN['wrong'])}"
                state = solution.step(state, move)
            if spent >= calls and 'same' not in marks:
                marks['same'] = (runs, spent, len(planted), solution.summed(planted, scored))
            for cut in (100, 300, 1000, 2000):
                if spent >= cut and cut not in marks:
                    marks[cut] = (runs, spent, len(planted), solution.summed(planted, scored))
        print('   planted slips (teacher runs, teacher calls, table, done):', marks)
    with in_world(practice_answer, seed) as scored, in_world(starter, seed), in_world(solution, seed):
        table = practice_answer.shown_by_teacher(round_tasks(1))
        for budget in (3, 6):
            a = practice_answer.to_ask(table, round_tasks(1), budget); b = starter.to_ask(table, round_tasks(1), budget)
            print('   budget', budget, 'most tasks first', a, solution.summed(solution.with_labels(table, a), scored), '| by name', b, solution.summed(solution.with_labels(table, b), scored))

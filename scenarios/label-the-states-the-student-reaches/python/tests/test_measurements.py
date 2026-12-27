"""The measurement of the rule, in a seeded world of longer tasks.

A task has 12 stages and may take 30 moves; the student slips at 4 moves in
100, mostly with one of two wrong moves that are its habits; a labeling
round runs the student on 20 new tasks, and every table is scored on the
same 1,000 tasks that no round has used (lesson_support.py). All of it is
made up. The student is a table with slips that stand in for the mistakes
of a model, so the numbers show how the rule works in one small world, and
not how many rounds any real student needs. Every run, every table, and
every state asked about comes from the lesson's own functions, which are
given the seeded world in place of their own ten tasks."""
import random
import unittest

from lesson_support import RUN, in_world, round_tasks, world
from student_states import practice_answer, solution, starter

# Measured. A table is told by the tasks that are done of the 1,000 scored ones.
PINS = {
    # the slips of the student on all tasks, and how many of them are each of its six wrong moves
    "world": [2248, [1360, 661, 56, 60, 50, 61]],
    # the states that 20 runs of the teacher show, whether 2,000 runs show the same, the tasks done as shipped and
    # their moves, the states that the student reaches and has no row for, and the share of tasks with no slip on
    # the way
    "shipped": [12, True, 613, 18966, 53, 0.613],
    # six rounds: the states asked about, the rows of the table, the tasks done, and the states that the same 20
    # tasks show once more after the labels
    "rounds": [[7, 19, 695, 0], [5, 24, 765, 1], [6, 30, 859, 0], [2, 32, 890, 0], [1, 33, 901, 0], [3, 36, 919, 0]],
    # after six rounds: the tasks that are not done, those of them in a state with no row, the states of the 1,000
    # tasks that still have no row, and the tasks of each round that the student of that round did not finish
    "left": [81, 81, 30, [10, 7, 6, 2, 1, 3], 29],
    # the 120 tasks of the six rounds in one round: states asked about and tasks done; the same for the six rounds;
    # and the states that only the six rounds found
    "once": [22, 886, 24, 919, [("s06", "w0"), ("s11", "w1")]],
    # runs of the teacher with wrong moves of all six kinds put in: runs, moves of the teacher, rows, tasks done
    "planted": [[1, 28, 19, 632], [5, 114, 33, 707], [14, 308, 56, 870], [50, 1014, 81, 969], [100, 2012, 84, 1000]],
    # the same with only the four wrong moves that are not the habits of the student
    "kinds": [[14, 308, 48, 636], [100, 2012, 60, 647]],
    # 200 runs of the student: the new states they reach; with room for 5, the states in which the most tasks were
    # lost and the tasks done with them; and the first 5 in the order of their names, and the tasks done with them
    "budget": [32, [("start", "w0"), ("s03", "w0"), ("s10", "w0"), ("s05", "w1"), ("s01", "w0")], 679, [("s01", "w0"), ("s01", "w1"), ("s01", "w4"), ("s02", "w0"), ("s02", "w1")], 652],
    # two other seeds: states shown by the teacher, tasks done as shipped, states asked about in six rounds, tasks done
    "seeds": [[12, 640, 32, 935], [12, 592, 24, 898]],
}


def after_rounds(count, seed=RUN["seed"]):
    """The table after `count` labeling rounds, with what each round asked and what it left on its own 20 tasks."""
    table = solution.shown_by_teacher(round_tasks(1))
    asked, again = [], []
    for number in range(1, count + 1):
        new = solution.reached(table, round_tasks(number))
        table = solution.with_labels(table, new)
        asked.append(len(new))
        again.append(len(solution.reached(table, round_tasks(number))))
    return table, asked, again


def planted(calls, seed, kinds, scored):
    """Not the lesson's rule: the teacher does whole tasks, and at one move in four on the way a wrong move of one
    of `kinds` is put in. Every state of these runs gets the move of the teacher. Runs are added until the teacher
    has made `calls` moves; returns the runs, the moves, the rows of the table, and the scored tasks that are done."""
    rng = random.Random(seed)
    table, spent, runs = {}, 0, 0
    while spent < calls:
        state, runs = ("start", ""), runs + 1
        for count in range(10 * RUN["limit"]):
            if state[0] == "done":
                break
            table[state] = solution.teacher(state)
            move, spent = solution.teacher(state), spent + 1
            if not state[1] and rng.random() < 0.25:
                move = kinds[int(rng.random() * len(kinds))]
            state = solution.step(state, move)
    return [runs, spent, len(table), solution.summed(table, scored)[0]]


class Measurements(unittest.TestCase):
    def test_the_world_is_tasks_of_twelve_stages_and_a_student_with_two_habits(self):
        right, after, slips = world()
        kinds = [sum(1 for wrong in slips.values() if wrong == f"w{kind}") for kind in range(RUN["wrong"])]
        self.assertEqual([RUN, len(right), list(right)[:2], right["start"], after["s11"], len(slips), kinds, round_tasks(1)[0], round_tasks(2)[0], len(round_tasks(3))],
                         [{"seed": 14301, "stages": 12, "limit": 30, "slip": 0.04, "wrong": 6, "round": 20, "tasks": 1000}, 12, ["start", "s01"], "go00", "done"] + PINS["world"] + [1000, 1020, 20])
        self.assertTrue(world() is world() and world(RUN["seed"] + 1)[2] != slips, "the same seed gives the same world")

    def test_two_thousand_runs_of_the_teacher_show_what_twenty_show_and_the_student_does_613_of_1000_tasks(self):
        with in_world(solution) as scored:
            table = solution.shown_by_teacher(round_tasks(1))
            more = solution.shown_by_teacher(list(range(2000)))
            done, moves = solution.summed(table, scored)
            self.assertEqual([len(table), more == table, done, moves, len(solution.reached(table, scored)), round(0.96 ** 12, 3)], PINS["shipped"],
                             "20 runs of the teacher show 12 states and 2,000 runs show the same 12; as shipped the student does 613 of the 1,000 tasks, which is the share of tasks with no slip on the way, and it reaches 53 states that it has no row for")

    def test_six_rounds_of_twenty_tasks_ask_about_24_states_and_919_tasks_are_done(self):
        with in_world(solution) as scored:
            got = []
            for count in range(1, 7):
                table, asked, again = after_rounds(count)
                got.append([asked[-1], len(table), solution.summed(table, scored)[0], again[-1]])
            self.assertEqual(got, PINS["rounds"], "for each round: the states asked about, the rows of the table, the tasks done of 1,000, and the states that the same 20 tasks show once more after the labels")

    def test_after_six_rounds_81_tasks_still_end_in_a_state_with_no_row_and_29_tasks_of_the_rounds_failed(self):
        with in_world(solution) as scored:
            table = after_rounds(6)[0]
            undone = [task for task in scored if not solution.run(table, task)[0]]
            bare = [task for task in undone if any(state not in table for state in solution.run(table, task)[2])]
            failed = [sum(1 for task in round_tasks(number) if not solution.run(after_rounds(number - 1)[0], task)[0]) for number in range(1, 7)]
            self.assertEqual([len(undone), len(bare), len(solution.reached(table, scored)), failed, sum(failed)], PINS["left"],
                             "after six rounds 81 of the 1,000 tasks are not done, each of them in a state that no round has shown, and 30 such states are left; "
                             "the students that did the 120 tasks of the rounds did not finish 29 of them")

    def test_one_round_on_all_120_tasks_at_once_asks_about_fewer_states_and_leaves_more_tasks_undone(self):
        with in_world(solution) as scored:
            table = solution.shown_by_teacher(round_tasks(1))
            every = [task for number in range(1, 7) for task in round_tasks(number)]
            new = solution.reached(table, every)
            rounds = after_rounds(6)
            self.assertEqual([len(new), solution.summed(solution.with_labels(table, new), scored)[0], sum(rounds[1]), solution.summed(rounds[0], scored)[0], sorted(set(rounds[0]) - set(solution.with_labels(table, new)))], PINS["once"],
                             "the same 120 tasks in one round: 22 states and 886 tasks done, against 24 states and 919 in six rounds. The two states more are ones that the student reached only after it had rows for earlier slips")

    def test_runs_of_the_teacher_with_wrong_moves_put_in_need_many_more_moves_of_the_teacher(self):
        with in_world(solution) as scored:
            kinds = [f"w{kind}" for kind in range(RUN["wrong"])]
            self.assertEqual([planted(calls, RUN["seed"] + 77, kinds, scored) for calls in (24, 100, 300, 1000, 2000)], PINS["planted"],
                             "runs of the teacher, its moves, the rows they give, and the tasks done: with about as many moves of the teacher as the six rounds used, which is 1 run, 632 tasks are done; 308 moves give 870; and 2,012 moves give every "
                             "task, also the ones that end in a state the student seldom reaches")

    def test_wrong_moves_that_are_not_the_ones_the_student_makes_help_little(self):
        with in_world(solution) as scored:
            self.assertEqual([planted(calls, RUN["seed"] + 77, ["w2", "w3", "w4", "w5"], scored) for calls in (300, 2000)], PINS["kinds"],
                             "with only the four wrong moves put in that are not the habits of the student, 2,012 moves of the teacher give 647 tasks done: fewer than the 695 after one round of 7 labels at the states of the student itself")

    def test_with_room_for_five_states_the_ones_where_the_most_tasks_were_lost_do_more(self):
        with in_world(solution) as scored, in_world(practice_answer), in_world(starter):
            table = solution.shown_by_teacher(round_tasks(1))
            many = [task for number in range(1, 11) for task in round_tasks(number)]
            most, by_name = practice_answer.to_ask(table, many, 5), starter.to_ask(table, many, 5)
            self.assertEqual([len(solution.reached(table, many)), most, solution.summed(solution.with_labels(table, most), scored)[0], by_name, solution.summed(solution.with_labels(table, by_name), scored)[0]], PINS["budget"],
                             "200 runs of the student reach 32 new states; with room for 5, the ones in which the most tasks were lost give 679 tasks done, and the first 5 in the order of their names 652")

    def test_other_seeded_worlds_tell_the_same_story(self):
        got = []
        for seed in (RUN["seed"] + 1, RUN["seed"] + 2):
            with in_world(solution, seed) as scored:
                first = solution.shown_by_teacher(round_tasks(1))
                table, asked, again = after_rounds(6, seed)
                got.append([len(first), solution.summed(first, scored)[0], sum(asked), solution.summed(table, scored)[0]])
        self.assertEqual(got, PINS["seeds"], "two other seeded worlds: 12 states shown by the teacher, and the tasks done as shipped and after six rounds")
        for shown, shipped, asked, done in got:
            self.assertTrue(shown == 12 and done > shipped + 250)


class SeededProperties(unittest.TestCase):
    """The functions of the lesson against what must hold for any table, on the seeded world."""

    def test_what_reached_gives_is_what_the_runs_show_and_the_table_lacks(self):
        with in_world(solution) as scored:
            rng = random.Random(1431)
            full = after_rounds(6)[0]
            for round_ in range(60):
                table = {state: move for state, move in full.items() if rng.random() < 0.7}
                tasks = [int(rng.random() * 1200) for _ in range(15)]
                seen = {state for task in tasks for state in solution.run(table, task)[2]}
                self.assertEqual(solution.reached(table, tasks), sorted(seen - set(table)), f"round {round_}")
                larger = solution.with_labels(table, solution.reached(table, tasks))
                self.assertTrue(set(table) <= set(larger) and all(larger[state] == solution.teacher(state) for state in larger if state not in table) and all(larger[state] == table[state] for state in table))

    def test_a_table_with_a_row_for_every_state_does_every_task_and_summed_adds_up_the_runs(self):
        with in_world(solution) as scored:
            right, after, slips = world()
            every = {(stage, wrong): solution.teacher((stage, wrong)) for stage in right for wrong in [""] + [f"w{kind}" for kind in range(RUN["wrong"])]}
            done, moves = solution.summed(every, scored)
            runs = [solution.run(every, task) for task in scored]
            self.assertEqual([done, moves, len(every), all(len(states) == count for finished, count, states in runs)], [sum(1 for run in runs if run[0]), sum(run[1] for run in runs), 84, True])
            self.assertTrue(done >= 998, "a student with every row is stopped only by the limit of 30 moves")
            self.assertEqual(solution.reached(every, scored), [])

    def test_more_rows_never_leave_fewer_tasks_done_and_rounds_come_to_an_end(self):
        with in_world(solution) as scored:
            before = solution.summed(solution.shown_by_teacher(round_tasks(1)), scored)[0]
            tables = [after_rounds(count)[0] for count in range(1, 13)]
            done = [solution.summed(table, scored)[0] for table in tables]
            self.assertTrue(all(two >= one for one, two in zip([before] + done, done)), done)
            self.assertTrue(all(len(two) >= len(one) for one, two in zip(tables, tables[1:])) and len(tables[-1]) <= 84)


if __name__ == "__main__":
    unittest.main()

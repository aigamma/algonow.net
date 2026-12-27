"""The measurement of the rule, on seeded tasks.

200 seeded tasks (lesson_support.py). Each has 30 rows to train on and 30
to validate on, of two numbers and a label; the numbers of one task are
up to four times as large as those of another, so that the best learning
rate differs from task to task; the starting weights are near zero; and
the five rates of the lesson are tried in an order of the task's own. A
sweep trains for 20 steps at each rate and picks the lowest validation
loss. The tasks are made up: their rows, their sizes, their orders. So
the numbers below show how often a sweep that shares its weights between
trials picks the right rate here, and not what it will do on any real
model. Every number was produced by running the lesson's own functions."""
import functools
import statistics
import unittest

from lesson_support import RUN, chained_another_way, sweep_another_way, tasks
from fresh_trials.solution import sweep, sweep_as_shipped

STEPS, RATES = RUN["steps"], RUN["rates"]


@functools.lru_cache(maxsize=None)
def swept(steps=STEPS):
    """For every task: what shipped reports, what the rule reports, and whether the list that shipped was handed
    came out changed."""
    out = []
    for rows, held_out, start, order in tasks():
        mine = list(start)
        shipped = sweep_as_shipped(mine, list(order), list(rows), list(held_out), steps)
        ruled = sweep(list(start), list(order), list(rows), list(held_out), steps)
        out.append((shipped, ruled, mine != list(start)))
    return out


def turned_around():
    """For every task: both picks when the rates are tried in the opposite order."""
    out = []
    for rows, held_out, start, order in tasks():
        back = list(reversed(order))
        out.append((min(sweep_as_shipped(list(start), back, list(rows), list(held_out), STEPS))[1], min(sweep(list(start), back, list(rows), list(held_out), STEPS))[1]))
    return out


class Measurements(unittest.TestCase):
    def test_the_tasks_are_200_seeded_ones_with_rates_in_orders_of_their_own(self):
        all_tasks = tasks()
        rows, held_out, start, order = all_tasks[0]
        self.assertEqual([RUN, len(all_tasks), rows[:2], len(rows), len(held_out), start, order, all(sorted(task[3]) == sorted(RATES) for task in all_tasks), len(set(task[3] for task in all_tasks))],
                         [{"seed": 12301, "tasks": 200, "rows": 30, "steps": 20, "rates": [3.0, 1.0, 0.3, 0.1, 0.03], "low": 3, "high": 12}, 200, ((-2.0, -2.49, 0), (-4.73, -4.03, 0)), 30, 30, (-0.1, -0.1, 0.18), (0.1, 3.0, 0.3, 1.0, 0.03), True, 92],
                         "every task tries the same five rates, in 92 different orders")
        self.assertTrue(tasks() is all_tasks and tasks(RUN["seed"] + 1, 3)[0][2] != start, "the same seed gives the same tasks")

    def test_from_a_fresh_copy_the_best_rate_differs_from_task_to_task(self):
        picks = {}
        for shipped, ruled, moved in swept():
            picks[min(ruled)[1]] = picks.get(min(ruled)[1], 0) + 1
        self.assertEqual(picks, {3.0: 55, 1.0: 68, 0.3: 49, 0.1: 21, 0.03: 7}, "every one of the five rates is the best for some task, so a sweep has something to find")

    def test_as_shipped_the_truly_best_rate_is_picked_in_66_of_200_tasks(self):
        right = last = 0
        by_place = [0, 0, 0, 0, 0]
        for (shipped, ruled, moved), task in zip(swept(), tasks()):
            pick = min(shipped)[1]
            right += pick == min(ruled)[1]
            last += pick == task[3][-1]
            by_place[task[3].index(pick)] += 1
        self.assertEqual([right, last, by_place], [66, 64, [45, 31, 39, 21, 64]], "66 of 200; the rate that was tried last is picked 64 times, where 40 would be its share")

    def test_turned_around_as_shipped_keeps_its_pick_in_23_of_200_tasks(self):
        shipped_same = ruled_same = 0
        for (shipped, ruled, moved), (back_shipped, back_ruled) in zip(swept(), turned_around()):
            shipped_same += min(shipped)[1] == back_shipped
            ruled_same += min(ruled)[1] == back_ruled
        self.assertEqual([shipped_same, ruled_same], [23, 200], "the same rates in the opposite order: what shipped picks the same rate in 23 tasks, and the rule in all 200")

    def test_the_rate_that_shipped_is_worse_from_the_start_in_134_of_200_tasks(self):
        at_shipped, at_ruled, worse = [], [], 0
        for shipped, ruled, moved in swept():
            fresh = dict((rate, value) for value, rate in ruled)
            at_shipped.append(fresh[min(shipped)[1]])
            at_ruled.append(min(ruled)[0])
            worse += fresh[min(shipped)[1]] > min(ruled)[0] + 1e-12
        self.assertEqual([round(statistics.mean(at_shipped), 4), round(statistics.mean(at_ruled), 4), worse], [0.3577, 0.2525, 134], "trained from the start, the rate that shipped picks reaches a loss of 0.3577 in the mean, and the rate of the rule 0.2525")

    def test_as_shipped_a_reported_loss_is_0_31_away_from_what_the_rate_reaches(self):
        gaps, first_same, moved_count = [], 0, 0
        for shipped, ruled, moved in swept():
            fresh = dict((rate, value) for value, rate in ruled)
            gaps += [abs(value - fresh[rate]) for value, rate in shipped[1:]]
            first_same += shipped[0] == ruled[0]
            moved_count += moved
        self.assertEqual([round(statistics.mean(gaps), 2), round(max(gaps), 2), first_same, moved_count, len(gaps)], [0.31, 9.76, 200, 200, 800],
                         "only the first trial of a sweep is what it says: over the 800 later trials the reported loss is 0.31 away in the mean, and the list of starting weights came out changed in all 200 tasks")

    def test_both_sweeps_are_what_sweeps_made_another_way_give(self):
        for number, ((shipped, ruled, moved), (rows, held_out, start, order)) in enumerate(zip(swept()[:80], tasks()[:80])):
            other_ruled, other_shipped = sweep_another_way(start, order, rows, held_out, STEPS), chained_another_way(start, order, rows, held_out, STEPS)
            self.assertEqual([min(ruled)[1], min(shipped)[1]], [min(other_ruled)[1], min(other_shipped)[1]], f"task {number}: the picks")
            for mine, other in zip(ruled + shipped, other_ruled + other_shipped):
                self.assertAlmostEqual(mine[0], other[0], delta=0.002, msg=f"task {number}: where a trial overshoots, the loss of the lesson is a little rough, since it takes a logarithm of 1 minus a chance")

    def test_a_short_sweep_is_not_a_long_run(self):
        longer, shorter = swept(100), swept(5)
        stays = sum(1 for (shipped, ruled, moved), (shipped_long, ruled_long, moved_long) in zip(swept(), longer) if min(ruled)[1] == min(ruled_long)[1])
        was = sum(1 for (shipped, ruled, moved), (shipped_short, ruled_short, moved_short) in zip(swept(), shorter) if min(ruled)[1] == min(ruled_short)[1])
        self.assertEqual([stays, was], [86, 82], "from a fresh copy, the rate that is best after 20 steps is the best after 100 steps in 86 of 200 tasks, and the best after 5 steps in 82")


if __name__ == "__main__":
    unittest.main()

"""The measurement of the rule, on 2,000 seeded runs of each of two made-up agents.

Each task has a world of 12 orders and 2 to 4 jobs on it. The careful agent
looks an order up before 8 jobs in 10, does the jobs in another order in
half of its runs, and slips in 1 run in 10. The terse agent makes the
reference calls, and slips in 3 runs in 10 (lesson_support.py). All of it
is made up. So the numbers below show how graders differ on runs like
these, and not how any real agent behaves. The state that a run leaves is
taken as what the task asked for, and every other grader is counted
against it. Every replay is the lesson's own replay."""
import copy
import unittest

from lesson_support import RUN, WORLD_TOOLS, runs
from end_state.solution import by_state, by_steps, replay

# Measured.
PINS = {
    # for each agent: its runs, those that are right by the state, those that pass by their steps, its calls, the
    # calls of the references, and its reads
    "agents": {"careful": [2000, 1826, 16, 15161, 10343, 4848], "terse": [2000, 1487, 1410, 10125, 10228, 0]},
    # the runs by the kind of their slip, and those of each kind that are right by the state
    "kinds": {"careful": {"extra": [52, 20], "forgot": [82, 0], "none": [1806, 1806], "swapped": [16, 0], "wrong order": [44, 0]},
              "terse": {"extra": [145, 77], "forgot": [248, 0], "none": [1410, 1410], "swapped": [57, 0], "wrong order": [140, 0]}},
    # by their steps: right runs that fail, wrong runs that pass, and of the right runs that fail those with a read
    "steps": {"careful": [1810, 0, 1798], "terse": [77, 0, 0]},
    # a checklist (every reference call is made): runs that pass, right runs that fail, wrong runs that pass
    "checklist": {"careful": [1874, 0, 48], "terse": [1612, 0, 125]},
    # the reference calls in their order, with other calls between them: the same three numbers
    "in order": {"careful": [1170, 675, 19], "terse": [1555, 0, 68]},
    # the same calls that write, in any order: the same three numbers
    "same writes": {"careful": [1822, 20, 16], "terse": [1467, 77, 57]},
    # the right runs with a cancel that nobody asked for: those in which the tool refused the call, and those in
    # which the task cancels that order anyway
    "refused": {"careful": [19, 1], "terse": [67, 10]},
    # with a copy made by dict in place of deepcopy: the runs of the terse agent that pass, and the starts that
    # are changed
    "shallow": [2000, 2000],
    # another seed: for the careful and then the terse agent, the runs right by the state and those that pass by
    # their steps
    "seeds": [1850, 24, 1498, 1420],
}


def checklist(calls, reference):
    """Every reference call is among the calls of the run."""
    return all(call in calls for call in reference)


def in_order(calls, reference):
    """The reference calls are among the calls of the run in their order, with other calls between them."""
    place = 0
    for call in calls:
        if place < len(reference) and call == reference[place]:
            place += 1
    return place == len(reference)


def same_writes(calls, reference):
    """The calls of the run that are not reads are the reference calls, in any order."""
    return sorted(call for call in calls if call[0] != "lookup") == sorted(reference)


def right(agent, seed=RUN["seed"]):
    """For every run of an agent, whether it leaves the state that the reference leaves."""
    return [by_state(start, calls, reference, WORLD_TOOLS) for start, reference, calls, kind in runs(agent, seed)]


def against_the_state(agent, grader):
    """A grader of calls against the state: the runs it passes, the right runs it fails, and the wrong runs it passes."""
    verdicts = [grader(calls, reference) for start, reference, calls, kind in runs(agent)]
    truth = right(agent)
    return [sum(verdicts), sum(1 for place in range(len(truth)) if truth[place] and not verdicts[place]), sum(1 for place in range(len(truth)) if verdicts[place] and not truth[place])]


class Measurements(unittest.TestCase):
    def test_the_seeded_world_is_2000_tasks_and_two_made_up_agents(self):
        told, kinds = {}, {}
        for agent in ("careful", "terse"):
            every = runs(agent)
            truth = right(agent)
            told[agent] = [len(every), sum(truth), sum(1 for start, reference, calls, kind in every if by_steps(calls, reference)), sum(len(calls) for start, reference, calls, kind in every),
                           sum(len(reference) for start, reference, calls, kind in every), sum(1 for start, reference, calls, kind in every for call in calls if call[0] == "lookup")]
            kinds[agent] = {}
            for place, (start, reference, calls, kind) in enumerate(every):
                entry = kinds[agent].setdefault(kind, [0, 0])
                entry[0] += 1
                entry[1] += 1 if truth[place] else 0
            self.assertTrue(all(len(start["orders"]) == 12 and set(start["orders"].values()) <= {"paid", "shipped"} and 2 <= len(reference) <= 8 for start, reference, calls, kind in every), agent)
        self.assertEqual([RUN, told, {agent: dict(sorted(kinds[agent].items())) for agent in kinds}],
                         [{"seed": 14501, "tasks": 2000, "orders": 12, "careful": [0.8, 0.5, 0.10], "terse": [0.0, 0.0, 0.30]}, PINS["agents"], PINS["kinds"]])
        self.assertTrue(runs("careful") is runs("careful") and runs("careful", RUN["seed"] + 1) != runs("careful"), "the same seed gives the same runs")

    def test_by_their_steps_the_terse_agent_wins_and_by_the_state_the_careful_one_does(self):
        careful, terse = PINS["agents"]["careful"], PINS["agents"]["terse"]
        self.assertEqual([careful[2] < terse[2], careful[1] > terse[1], careful[0] - careful[1], terse[0] - terse[1], round(careful[3] / careful[0], 2), round(careful[4] / careful[0], 2), round(terse[3] / terse[0], 2)],
                         [True, True, 174, 513, 7.58, 5.17, 5.06],
                         "by their steps the terse agent passes 1,410 runs of 2,000 and the careful one 16; by the state they leave the careful one is right in 1,826 and the terse one in 1,487. "
                         "The grader that shipped ranks the two agents the wrong way round. The state does not see that the careful agent makes 7.58 calls a run where the reference has 5.17")

    def test_the_step_grader_fails_1810_right_runs_of_the_careful_agent_and_passes_no_wrong_one(self):
        told = {}
        for agent in ("careful", "terse"):
            truth = right(agent)
            failed = [calls for place, (start, reference, calls, kind) in enumerate(runs(agent)) if truth[place] and not by_steps(calls, reference)]
            told[agent] = against_the_state(agent, by_steps)[1:] + [sum(1 for calls in failed if any(call[0] == "lookup" for call in calls))]
        self.assertEqual(told, PINS["steps"],
                         "the same calls leave the same state, so a run that passes by its steps is right; but 1,810 of the 1,826 right runs of the careful agent fail, 1,798 of them with a read among their calls")

    def test_a_checklist_of_the_reference_calls_passes_48_and_125_wrong_runs(self):
        self.assertEqual({agent: against_the_state(agent, checklist) for agent in ("careful", "terse")}, PINS["checklist"],
                         "a grader that asks only whether every reference call was made fails no right run, and passes 48 of the 174 wrong runs of the careful agent and 125 of the 513 of the terse one")
        for agent in ("careful", "terse"):
            truth = right(agent)
            passed = [kind for place, (start, reference, calls, kind) in enumerate(runs(agent)) if checklist(calls, reference) and not truth[place]]
            self.assertEqual(sorted(set(passed)), ["extra", "swapped"], "the wrong runs that it passes made a call too many that did harm, or made the right calls in an order that matters")

    def test_the_reference_calls_in_their_order_fail_675_right_runs(self):
        self.assertEqual({agent: against_the_state(agent, in_order) for agent in ("careful", "terse")}, PINS["in order"],
                         "a grader that wants the reference calls in their order, and allows other calls between them, takes the reads but fails 675 right runs of the careful agent, which did the jobs in another order; "
                         "it passes 19 and 68 wrong runs")

    def test_the_same_writes_in_any_order_pass_the_runs_that_shipped_to_the_old_address(self):
        self.assertEqual({agent: against_the_state(agent, same_writes) for agent in ("careful", "terse")}, PINS["same writes"],
                         "a grader that drops the reads and compares the other calls in any order fails 20 and 77 right runs and passes 16 and 57 wrong ones")
        for agent in ("careful", "terse"):
            truth = right(agent)
            passed = {kind for place, (start, reference, calls, kind) in enumerate(runs(agent)) if same_writes(calls, reference) and not truth[place]}
            failed = {kind for place, (start, reference, calls, kind) in enumerate(runs(agent)) if truth[place] and not same_writes(calls, reference)}
            self.assertEqual([passed, failed], [{"swapped"}, {"extra"}],
                             "it passes the runs that shipped before the address was changed, where the order matters, and fails the runs with a call more that the tool refused")

    def test_a_call_that_a_tool_refused_leaves_no_trace_in_the_state(self):
        for agent in ("careful", "terse"):
            truth = right(agent)
            extra = [place for place, (start, reference, calls, kind) in enumerate(runs(agent)) if kind == "extra"]
            passing = [place for place in extra if truth[place]]
            self.assertEqual([len(extra), len(passing)], PINS["kinds"][agent]["extra"], agent)
            refused = covered = 0
            for place in passing:
                start, reference, calls, kind = runs(agent)[place]
                more = [call for call in calls if call[0] != "lookup"]
                for call in reference:
                    more.remove(call)
                self.assertEqual([len(more), more[0][0]], [1, "cancel"], "a right run with a slip of this kind made every reference call and one cancel more, and the state at the end is as if it had not")
                if more[0] in reference:
                    covered += 1
                else:
                    before = replay(start, calls[:calls.index(more[0])], WORLD_TOOLS)
                    self.assertNotEqual(before["orders"][more[0][1]], "paid", "the order was not a paid one when the cancel came, so the tool refused it")
                    refused += 1
            self.assertEqual([refused, covered], PINS["refused"][agent], f"{agent}: the tool refused the call, or the task cancels that order anyway")

    def test_with_a_copy_made_by_dict_every_run_passes(self):
        def shallow(start, calls, tools):
            state = dict(start)
            for call in calls:
                tools[call[0]](state, *call[1:])
            return state

        passed = changed = 0
        for start, reference, calls, kind in runs("terse"):
            kept = copy.deepcopy(start)
            passed += 1 if shallow(kept, calls, WORLD_TOOLS) == shallow(kept, reference, WORLD_TOOLS) else 0
            changed += 1 if kept != start else 0
        self.assertEqual([passed, changed, sum(right("terse"))], PINS["shallow"] + [PINS["agents"]["terse"][1]],
                         "a copy made by dict shares its inner dictionaries with the start: the run and the reference write into the same ones, so the two states are always equal. "
                         "All 2,000 runs pass, where 1,487 are right, and every start is changed")

    def test_another_seed_tells_the_same_story(self):
        seed = RUN["seed"] + 1
        told = []
        for agent in ("careful", "terse"):
            told += [sum(right(agent, seed)), sum(1 for start, reference, calls, kind in runs(agent, seed) if by_steps(calls, reference))]
        self.assertEqual(told, PINS["seeds"], "with another seed: the careful agent is right in 1,850 runs and passes 24 by its steps; the terse one is right in 1,498 and passes 1,420")

    def test_a_read_never_changes_the_verdict_and_the_start_is_never_changed(self):
        for agent in ("careful", "terse"):
            for place, (start, reference, calls, kind) in enumerate(runs(agent)[:500]):
                kept = copy.deepcopy(start)
                verdict = by_state(start, calls, reference, WORLD_TOOLS)
                plain = [call for call in calls if call[0] != "lookup"]
                self.assertEqual([by_state(start, plain, reference, WORLD_TOOLS), start, by_state(start, reference, reference, WORLD_TOOLS), replay(start, calls, WORLD_TOOLS) == replay(start, calls, WORLD_TOOLS)],
                                 [verdict, kept, True, True], f"{agent} {place}")
                if by_steps(calls, reference):
                    self.assertTrue(verdict, f"{agent} {place}: the same calls leave the same state")


if __name__ == "__main__":
    unittest.main()

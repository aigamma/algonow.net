"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the ten tasks of the lesson and on small inputs made for one
purpose each. The same functions on a seeded world of longer tasks are
measured in test_measurements.py."""
import json
import unittest
from unittest import mock

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone
from trace_support import derive_trace
from student_states import practice_answer, solution, starter
from student_states.solution import FALLBACK, LIMIT, NEXT, RIGHT, SLIPS, TASKS, reached, run, shown_by_teacher, step, summed, teacher, with_labels

SHIPPED = {("start", ""): "ask_order", ("has_order", ""): "ask_reason", ("has_reason", ""): "check_policy", ("policy_checked", ""): "refund"}
ASKED = [("has_order", "refund"), ("has_reason", "ask_order"), ("policy_checked", "ask_reason")]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_ten_tasks_of_four_moves_and_five_slips(self):
        chain, stage = [], "start"
        while stage != "done":
            chain.append(stage)
            stage = NEXT[stage]
        self.assertEqual([chain, [RIGHT[stage] for stage in chain], TASKS, LIMIT, FALLBACK, sorted(SLIPS.items()), sorted(RIGHT) == sorted(NEXT), all(wrong != RIGHT[chain[move]] for (task, move), wrong in SLIPS.items()),
                          all(task in TASKS and move < len(chain) for task, move in SLIPS), len({task for task, move in SLIPS})],
                         [["start", "has_order", "has_reason", "policy_checked"], ["ask_order", "ask_reason", "check_policy", "refund"], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 8, "ask_order",
                          [((2, 1), "refund"), ((4, 2), "ask_order"), ((5, 3), "ask_reason"), ((7, 1), "refund"), ((9, 2), "ask_order")], True, True, True, 5],
                         "a refund takes four moves through four stages; five of the ten tasks have one slip each, and every slip is a move that is wrong at its stage; a task may take 8 moves")

    def test_the_python_constructs_do_what_the_page_says(self):
        table = {("a", ""): "go"}
        copy = dict(table)
        copy[("b", "")] = "on"
        stage, wrong = ("has_order", "refund")
        seen = set()
        seen.add(("b", "x"))
        seen.add(("a", "y"))
        seen.add(("b", "x"))
        self.assertEqual([table[("a", "")], table.get(("z", ""), "fallback"), ("a", "") in table, ("a", "x") in table, len(table), len(copy), stage, wrong, bool(""), bool("refund"), sorted(seen), [1, 2] * 3, (2, 1) in {(2, 1): "refund"},
                          ("start", "") < ("start", "refund")],
                         ["go", "fallback", True, False, 1, 2, "has_order", "refund", False, True, [("a", "y"), ("b", "x")], [1, 2, 1, 2, 1, 2], True, True],
                         "a pair can be a key of a dictionary; get gives a fallback for a key that is not there; dict() makes a copy that can grow alone; an empty string counts as false; a set keeps each pair once and sorted puts pairs in a steady order; "
                         "a list times a number repeats it; in on a dictionary asks for a key")

    def test_teacher_gives_the_right_move_of_a_stage_and_a_recap_after_any_wrong_move(self):
        self.assertEqual([[teacher((stage, "")) for stage in RIGHT], [teacher((stage, wrong)) for stage in RIGHT for wrong in ("refund", "ask_order", "anything")]],
                         [["ask_order", "ask_reason", "check_policy", "refund"], ["recap"] * 12])

    def test_step_goes_one_stage_on_for_the_right_move_and_remembers_a_wrong_one_until_a_recap(self):
        self.assertEqual([step(("start", ""), "ask_order"), step(("policy_checked", ""), "refund"), step(("has_order", ""), "refund"), step(("has_order", ""), "recap"), step(("has_order", "refund"), "recap"), step(("has_order", "refund"), "ask_reason"),
                          step(("has_order", "refund"), "ask_order"), step(("has_order", "refund"), "refund")],
                         [("has_order", ""), ("done", ""), ("has_order", "refund"), ("has_order", "recap"), ("has_order", ""), ("has_order", "refund"), ("has_order", "refund"), ("has_order", "refund")],
                         "the right move leads one stage on; any other move, a recap too, leaves the wrong move in the state; from there only a recap leads back, and the right move of the stage does not")

    def test_the_runs_of_the_teacher_show_four_states_however_many_there_are(self):
        self.assertEqual([shown_by_teacher(TASKS), shown_by_teacher([1]), shown_by_teacher(TASKS * 10), shown_by_teacher([]), [wrong for stage, wrong in shown_by_teacher(TASKS)]], [SHIPPED, SHIPPED, SHIPPED, {}, ["", "", "", ""]],
                         "one run of the teacher shows the four states of the way through, and a hundred runs show the same four: the teacher never makes a wrong move, so no run shows the state after one")

    def test_as_shipped_a_task_with_a_slip_is_never_done(self):
        self.assertEqual([run(SHIPPED, 1), run(SHIPPED, 2), run(SHIPPED, 5), [run(SHIPPED, task)[:2] for task in TASKS]],
                         [(True, 4, [("start", ""), ("has_order", ""), ("has_reason", ""), ("policy_checked", "")]),
                          (False, 8, [("start", ""), ("has_order", "")] + [("has_order", "refund")] * 6),
                          (False, 8, [("start", ""), ("has_order", ""), ("has_reason", ""), ("policy_checked", "")] + [("policy_checked", "ask_reason")] * 4),
                          [(True, 4), (False, 8), (True, 4), (False, 8), (False, 8), (True, 4), (False, 8), (True, 4), (False, 8), (True, 4)]],
                         "a task with no slip is done in four moves; after a slip the student is in a state it has no row for, does what it knows, and stays there until its moves are used up")

    def test_reached_gives_the_states_that_the_student_was_in_and_the_table_has_no_row_for(self):
        self.assertEqual([reached(SHIPPED, TASKS), reached(SHIPPED, [1, 3, 6, 8, 10]), reached(SHIPPED, [2, 7]), reached(SHIPPED, []), reached({}, [1]), reached(with_labels(SHIPPED, ASKED), TASKS)],
                         [ASKED, [], [("has_order", "refund")], [], [("has_order", ""), ("has_order", "ask_order"), ("start", "")], []],
                         "three states in a steady order, each once though two tasks reached the first two; tasks with no slip reach nothing new; an empty table has no row for the states of the way through either")

    def test_with_labels_gives_a_larger_copy_with_the_moves_of_the_teacher(self):
        larger = with_labels(SHIPPED, ASKED)
        self.assertEqual([len(SHIPPED), len(larger), [larger[state] for state in ASKED], {state: move for state, move in larger.items() if state in SHIPPED} == SHIPPED, with_labels(SHIPPED, []) == SHIPPED, with_labels(SHIPPED, []) is SHIPPED,
                          with_labels({}, [("start", "")])],
                         [4, 7, ["recap", "recap", "recap"], True, True, False, {("start", ""): "ask_order"}], "the table that shipped keeps its four rows, and the copy has three more with a recap in each")

    def test_with_the_rule_every_task_is_done_and_a_slip_costs_two_moves(self):
        ruled = with_labels(SHIPPED, reached(SHIPPED, TASKS))
        self.assertEqual([summed(SHIPPED, TASKS), summed(ruled, TASKS), len(TASKS) * len(RIGHT), run(ruled, 2), summed(SHIPPED, []), summed(ruled, [2])],
                         [(5, 60), (10, 50), 40, (True, 6, [("start", ""), ("has_order", ""), ("has_order", "refund"), ("has_order", ""), ("has_reason", ""), ("policy_checked", "")]), (0, 0), (1, 6)],
                         "as shipped 5 of 10 tasks are done in 60 moves; with the rule all 10 in 50, where the teacher needs 40: a slip and the recap after it are two moves more")

    def test_a_table_with_more_rows_takes_the_student_further_where_it_can_slip_again(self):
        with mock.patch.dict(solution.SLIPS, {(1, 1): "refund", (1, 4): "ask_order"}, clear=True):
            first = reached(SHIPPED, [1])
            larger = with_labels(SHIPPED, first)
            second = reached(larger, [1])
            self.assertEqual([first, run(SHIPPED, 1)[:2], second, run(larger, 1)[:2], run(with_labels(larger, second), 1)[:2], reached(with_labels(larger, second), [1])],
                             [[("has_order", "refund")], (False, 8), [("has_reason", "ask_order")], (False, 8), (True, 8), []],
                             "one task with two slips: the first round finds the state after the first slip; with that row the student goes on, slips again, and a second round finds a state that the first could not show")
        self.assertEqual(sorted(SLIPS.items())[0], ((2, 1), "refund"), "the slips of the lesson are back in place")

    def test_a_slip_during_a_recap_costs_one_more_move_and_the_limit_ends_a_task(self):
        ruled = with_labels(SHIPPED, ASKED)
        with mock.patch.dict(solution.SLIPS, {(1, 1): "refund", (1, 2): "refund"}, clear=True):
            self.assertEqual(run(ruled, 1), (True, 7, [("start", ""), ("has_order", ""), ("has_order", "refund"), ("has_order", "refund"), ("has_order", ""), ("has_reason", ""), ("policy_checked", "")]))
        with mock.patch.object(solution, "LIMIT", 4):
            self.assertEqual([run(SHIPPED, 1)[:2], run(ruled, 2)[:2], summed(ruled, TASKS)], [(True, 4), (False, 4), (5, 40)], "a task that is done with its last move counts as done, and one that needs two more does not")
        with mock.patch.object(solution, "FALLBACK", "recap"):
            self.assertEqual(summed(SHIPPED, TASKS), (10, 50), "a student whose habit in a new state happened to be a recap would need no labels: the harm lies in what it does where it has no row")

    def test_inputs_are_not_modified(self):
        table, tasks, slips = dict(SHIPPED), list(TASKS), dict(SLIPS)
        reached(table, tasks)
        with_labels(table, ASKED)
        summed(table, tasks)
        run(table, 2)
        self.assertEqual([table, tasks, SLIPS, TASKS], [SHIPPED, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], slips, tasks])


class PracticeVariation(unittest.TestCase):
    # The answer of the practice variation, as text: each wrong version below is this text with one part changed.
    ANSWER = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8").split("# --- answer begins ---\n")[1].split("# --- answer ends ---")[0].rstrip()
    FIRST = "NOT OK: with room for 2 states they are the two where 3 and 2 tasks were lost, at policy_checked and at start; this gives "

    def edited_starter(self, body):
        """The starter with its to_ask replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def to_ask(table, tasks, budget):")
        end = source.index('if __name__ == "__main__":')
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        self.assertNotEqual(body, self.ANSWER)
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), self.FIRST + "has_reason after ask_order and policy_checked after ask_reason\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        table = starter.shown_by_teacher(starter.TASKS)
        self.assertEqual([starter.to_ask(table, starter.TASKS, 2), starter.to_ask(table, starter.TASKS, 9), starter.done_with(table, starter.to_ask(table, starter.TASKS, 2), starter.TASKS), starter.done_with(table, [], starter.TASKS)],
                         [[("has_reason", "ask_order"), ("policy_checked", "ask_reason")], [("has_reason", "ask_order"), ("policy_checked", "ask_reason"), ("start", "refund")], 10, 6],
                         "as shipped the states come in the order of their names: a state in which one task was lost is asked about, and one in which two were lost is not")

    def test_starter_check_catches_a_version_that_counts_moves_and_not_tasks(self):
        self.assertEqual(self.first_line_of(self.ANSWER.replace("        for state in set(states):", "        for state in states:")),
                         "NOT OK: with room for 1 state it is the one at policy_checked, where 3 tasks were lost; a task counts once, however long it stayed; this gives start after refund",
                         "two tasks that slipped at their first move stayed lost for 8 moves each, and three that slipped at their fourth for 5 each")

    def test_starter_check_catches_a_version_that_puts_the_fewest_first(self):
        self.assertEqual(self.first_line_of(self.ANSWER.replace("        ranked.append((-lost[state], state))", "        ranked.append((lost[state], state))")), self.FIRST + "has_reason after ask_order and start after refund")

    def test_starter_check_catches_a_version_that_does_not_stop_at_the_budget(self):
        self.assertEqual(self.first_line_of(self.ANSWER.replace("    for count, state in ranked[:budget]:", "    for count, state in ranked:")), self.FIRST + "policy_checked after ask_reason and start after refund and has_reason after ask_order")

    def test_starter_check_catches_a_version_that_counts_the_states_that_have_a_row(self):
        body = self.ANSWER.replace("            if state not in table:\n                lost[state] = lost.get(state, 0) + 1", "            lost[state] = lost.get(state, 0) + 1")
        self.assertEqual(self.first_line_of(body), self.FIRST + "start and has_order", "the states of the way through are the ones in which the most tasks were, and the teacher has answered there already")

    def test_starter_check_catches_a_version_that_puts_its_choice_in_the_order_of_names(self):
        self.assertEqual(self.first_line_of(self.ANSWER.replace("    return chosen", "    return sorted(chosen)")),
                         "NOT OK: with room for 3 states the one where the most tasks were lost comes first, and the one with the fewest last; this gives has_reason after ask_order and policy_checked after ask_reason and start after refund")

    def test_starter_check_catches_a_version_that_asks_about_all_when_there_is_room_for_none(self):
        self.assertEqual(self.first_line_of(self.ANSWER.replace("    for count, state in ranked[:budget]:", "    for count, state in ranked[:budget or None]:")), "NOT OK: with room for no state, none is asked about")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def to_ask(table, tasks, budget):
    counts = {}
    for task in tasks:
        seen = []
        for state in run(table, task)[2]:
            if state not in table and state not in seen:
                seen.append(state)
        for state in seen:
            if state in counts:
                counts[state] = counts[state] + 1
            else:
                counts[state] = 1
    chosen = []
    left = dict(counts)
    while left and len(chosen) < budget:
        best = None
        for state in sorted(left):
            if best is None or left[state] > left[best]:
                best = state
        chosen.append(best)
        del left[best]
    return chosen'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"), "a count for each state kept in a dictionary, and the state with the largest count taken out again and again")

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_asks_first_about_the_states_in_which_the_most_tasks_were_lost(self):
        module = practice_answer
        table = module.shown_by_teacher(module.TASKS)
        most = [("policy_checked", "ask_reason"), ("start", "refund"), ("has_reason", "ask_order")]
        self.assertEqual([[module.to_ask(table, module.TASKS, budget) for budget in (0, 1, 2, 3, 9)], [module.done_with(table, most[:count], module.TASKS) for count in (0, 1, 2, 3)], module.to_ask(table, [4, 5, 7], 5), module.to_ask(table, [], 5),
                          module.to_ask(table, [2, 9], 5), module.to_ask(table, [9, 2], 5), module.to_ask({}, [4], 5), module.named(most), module.named([("start", "")]), module.named([])],
                         [[[], most[:1], most[:2], most, most], [6, 9, 11, 12], [], [], [("has_reason", "ask_order"), ("start", "refund")], [("has_reason", "ask_order"), ("start", "refund")],
                          [("has_order", ""), ("has_order", "ask_order"), ("start", "")], "policy_checked after ask_reason and start after refund and has_reason after ask_order", "start", ""],
                         "with room for 1, 2, and 3 states 9, 11, and 12 of the 12 tasks are done; states in which as many tasks were lost come in the order of their names, whatever the order of the tasks")
        tasks, slips = list(module.TASKS), dict(module.SLIPS)
        module.to_ask(table, module.TASKS, 2)
        self.assertEqual([module.TASKS, module.SLIPS, len(table)], [tasks, slips, 4])

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        self.assertEqual([answer.count("# --- answer begins ---"), answer.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer, "import sys", "# --- answer begins ---"), segment(source, "import sys", "def to_ask(table, tasks, budget):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        for module in (starter, practice_answer):
            self.assertEqual([module.RIGHT, module.NEXT, module.LIMIT, module.FALLBACK, len(module.TASKS), sorted(module.SLIPS.items()), module.shown_by_teacher(module.TASKS), [module.teacher(state) for state in ASKED],
                              [module.step(("has_order", ""), move) for move in ("ask_reason", "refund")], module.step(("has_order", "refund"), "recap")],
                             [RIGHT, NEXT, LIMIT, FALLBACK, 12, [((1, 3), "ask_reason"), ((2, 2), "ask_order"), ((3, 3), "ask_reason"), ((6, 3), "ask_reason"), ((9, 0), "refund"), ((10, 0), "refund")], SHIPPED, ["recap"] * 3,
                              [("has_reason", ""), ("has_order", "refund")], ("has_order", "")], "the practice file has the teacher, the steps, and the student of the worked example, and twelve tasks with six slips")
        with mock.patch.dict(solution.SLIPS, starter.SLIPS, clear=True):
            self.assertEqual([starter.run(SHIPPED, task) for task in starter.TASKS], [run(SHIPPED, task) for task in starter.TASKS], "run of the practice file is run of the worked example")


class AnimationFixtures(unittest.TestCase):
    def test_tasks_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "tasks.json").read_text(encoding="utf-8"))

        def given(module):
            return {"right": module.RIGHT, "next": module.NEXT, "tasks": module.TASKS, "limit": module.LIMIT, "fallback": module.FALLBACK, "slips": [[task, move, wrong] for (task, move), wrong in sorted(module.SLIPS.items())]}

        want = given(solution)
        want["practice"] = given(starter)
        self.assertEqual(data, want)

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), json.loads(json.dumps(trace)))
        self.assertEqual([trace["shown"], trace["teacher"], trace["asked"], trace["next"], [trace[part][key] for part in ("shipped", "rule") for key in ("done", "moves", "table")], trace["shipped"]["rows"][1], trace["rule"]["rows"][1]["states"], trace["practice"]],
                         [[["has_order", ""], ["has_reason", ""], ["policy_checked", ""], ["start", ""]], 40, [["has_order", "refund"], ["has_reason", "ask_order"], ["policy_checked", "ask_reason"]], [], [5, 60, 4, 10, 50, 7],
                          {"task": 2, "done": False, "moves": 8, "states": [["start", ""], ["has_order", ""]] + [["has_order", "refund"]] * 6},
                          [["start", ""], ["has_order", ""], ["has_order", "refund"], ["has_order", ""], ["has_reason", ""], ["policy_checked", ""]],
                          {"shipped": {"asked": [["has_reason", "ask_order"], ["policy_checked", "ask_reason"]], "done": 10, "tasks": 12}, "answer": {"asked": [["policy_checked", "ask_reason"], ["start", "refund"]], "done": 11, "tasks": 12}}])


if __name__ == "__main__":
    unittest.main()

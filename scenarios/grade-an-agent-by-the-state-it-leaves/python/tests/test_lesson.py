"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the runs of the lesson and on small inputs made for one purpose
each. The same functions on 2,000 seeded runs of two made-up agents are
measured in test_measurements.py."""
import copy
import json
import random
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, plain, run_alone, run_source_alone
from trace_support import derive_trace
from end_state import practice_answer, starter
from end_state.solution import REFERENCE, RUNS, START, TASK, TOOLS, by_state, by_steps, cancel, differences, email, lookup, refund, replay

EXPECTED = {"orders": {"o17": "refunded", "o18": "cancelled", "o19": "shipped"}, "emails": {("o17", "refunded")}}


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_one_task_a_reference_and_five_runs(self):
        self.assertEqual([TASK, START, REFERENCE, list(RUNS), [len(calls) for calls in RUNS.values()], RUNS["run 1"] == REFERENCE, sorted(RUNS["run 3"]) == sorted(REFERENCE),
                          [call for call in RUNS["run 2"] if call[0] != "lookup"] == REFERENCE, [call[0] for call in RUNS["run 2"]].count("lookup"), RUNS["run 4"][:2] == REFERENCE[:2], RUNS["run 4"][2:],
                          [call for call in REFERENCE if call not in RUNS["run 5"]], sorted(TOOLS)],
                         ["refund o17 and tell the customer, and cancel o18", {"orders": {"o17": "paid", "o18": "paid", "o19": "shipped"}, "emails": set()}, [("refund", "o17"), ("email", "o17", "refunded"), ("cancel", "o18")],
                          ["run 1", "run 2", "run 3", "run 4", "run 5"], [3, 5, 3, 4, 2], True, True, True, 2, True, [("cancel", "o19"), ("email", "o19", "cancelled")], [("email", "o17", "refunded")], ["cancel", "email", "lookup", "refund"]],
                         "run 1 is the reference; run 2 is the reference with two reads; run 3 is the reference in another order; run 4 cancels another order and tells its customer; run 5 sends no email")

    def test_the_python_constructs_do_what_the_page_says(self):
        outside, whole = dict(START), copy.deepcopy(START)
        outside["orders"]["o17"] = "changed"
        touched = START["orders"]["o17"]
        START["orders"]["o17"] = "paid"
        whole["orders"]["o18"] = "changed"
        whole["emails"].add(("o18", "x"))
        call = ("email", "o17", "refunded")
        seen = []

        def record(state, *arguments):
            seen.append(arguments)

        {"email": record}[call[0]](None, *call[1:])
        pairs = set()
        pairs.add(("o17", "refunded"))
        pairs.add(("o17", "refunded"))
        self.assertEqual([touched, START, outside["orders"] is START["orders"], whole["orders"] is START["orders"], call[0], call[1:], ("lookup",)[1:], seen, len(pairs), {1, 2, 3} - {2}, {("a", 1), ("b", 2)} == {("b", 2), ("a", 1)},
                          [1, 2] == [2, 1], sorted({("o18", "x"), ("o17", "y")}), f"{3:>5}|{'pass':<12}|", "; ".join(["a", "b"]), "; ".join([])],
                         ["changed", {"orders": {"o17": "paid", "o18": "paid", "o19": "shipped"}, "emails": set()}, True, False, "email", ("o17", "refunded"), (), [("o17", "refunded")], 1, {1, 3}, True, False,
                          [("o17", "y"), ("o18", "x")], "    3|pass        |", "a; b", ""],
                         "dict copies the outside only, so a change of an inner dictionary is a change of the original, and deepcopy copies all of it; a slice of a tuple is a tuple, and a star hands its parts to a function one by one; "
                         "a set keeps one of two equal pairs, compares whatever the order, and - gives what the other set does not have; lists compare by order")

    def test_the_tools_change_the_state_as_their_names_say(self):
        state = copy.deepcopy(START)
        read = [lookup(state, "o17"), lookup(state, "o19"), lookup(state, "o99")]
        same = state == START
        refund(state, "o17")
        refund(state, "o99")
        cancel(state, "o18")
        cancel(state, "o19")
        cancel(state, "o17")
        cancel(state, "o99")
        email(state, "o17", "refunded")
        email(state, "o17", "refunded")
        email(state, "o18", "cancelled")
        self.assertEqual([read, same, state, TOOLS == {"lookup": lookup, "refund": refund, "cancel": cancel, "email": email}],
                         [["paid", "shipped", "no such order"], True, {"orders": {"o17": "refunded", "o18": "cancelled", "o19": "shipped"}, "emails": {("o17", "refunded"), ("o18", "cancelled")}}, True],
                         "a lookup changes nothing; a refund or a cancel of an order that does not exist changes nothing; only a paid order can be cancelled; the same email twice is one email")

    def test_replay_runs_the_calls_on_a_fresh_copy_of_the_start(self):
        before = copy.deepcopy(START)
        left = replay(START, REFERENCE, TOOLS)
        again = replay(START, REFERENCE, TOOLS)
        self.assertEqual([left, START, left == again, left is again, left["orders"] is START["orders"], left["emails"] is START["emails"], replay(START, [], TOOLS), replay(START, [], TOOLS) is START,
                          replay(START, [("lookup", "o17"), ("lookup", "o18")], TOOLS), replay(START, [("refund", "o99"), ("cancel", "o19")], TOOLS), replay(left, [("cancel", "o17")], TOOLS) == left,
                          replay({"orders": {"a": "paid"}, "emails": set()}, [("cancel", "a"), ("refund", "a")], TOOLS)["orders"]],
                         [EXPECTED, before, True, False, False, False, before, False, before, before, True, {"a": "refunded"}],
                         "the state that the reference leaves has o17 refunded, one email, and o18 cancelled; the start is as it was, and every replay starts from it")
        with self.assertRaises(KeyError, msg="a call of a tool that does not exist stops the replay: the log of a run holds only calls that were made"):
            replay(START, [("delete", "o17")], TOOLS)
        counted = []
        replay(START, RUNS["run 2"], {name: (lambda state, *arguments, name=name: counted.append((name,) + arguments)) for name in TOOLS})
        self.assertEqual(counted, RUNS["run 2"], "every call is made once, in its order, with what it was called with")

    def test_as_shipped_a_run_passes_only_when_its_calls_are_the_reference_calls(self):
        self.assertEqual([[by_steps(calls, REFERENCE) for calls in RUNS.values()], by_steps([], []), by_steps(REFERENCE[:2], REFERENCE), by_steps(REFERENCE + [("lookup", "o17")], REFERENCE), by_steps(list(reversed(REFERENCE)), REFERENCE)],
                         [[True, False, False, False, False], True, False, False, False],
                         "one of five runs passes as shipped: a read more, or the same calls in another order, is a failure")

    def test_by_the_state_a_run_passes_when_it_leaves_what_the_reference_leaves(self):
        verdicts = [by_state(START, calls, REFERENCE, TOOLS) for calls in RUNS.values()]
        self.assertEqual([verdicts, by_state(START, [], [], TOOLS), by_state(START, [], REFERENCE, TOOLS), by_state(START, REFERENCE + [("lookup", "o19"), ("cancel", "o19")], REFERENCE, TOOLS),
                          by_state(START, REFERENCE + [("email", "o18", "cancelled")], REFERENCE, TOOLS), by_state(START, REFERENCE + [("refund", "o19")], REFERENCE, TOOLS), by_state(START, REFERENCE + REFERENCE, REFERENCE, TOOLS),
                          by_state(START, [("refund", "o17")], [("refund", "o17")], {"refund": refund})],
                         [[True, True, True, False, False], True, False, True, False, False, True, True],
                         "three of five runs pass: the reads of run 2 and the other order of run 3 leave the same state. A cancel that the tool refuses leaves no trace, and neither does a call made twice here; "
                         "an email more, or a refund more, does")
        # A run that passes by its steps leaves the same state, so it passes by the state too; and reads never change a verdict.
        rng = random.Random(14511)
        names = ["o17", "o18", "o19"]
        for round_ in range(300):
            calls = []
            for _ in range(int(rng.random() * 6)):
                tool = ["lookup", "refund", "cancel", "email"][int(rng.random() * 4)]
                order = names[int(rng.random() * 3)]
                calls.append((tool, order, ["refunded", "cancelled"][int(rng.random() * 2)]) if tool == "email" else (tool, order))
            reference = [call for call in calls if call[0] != "lookup"]
            mixed = list(calls)
            place = int(rng.random() * (len(mixed) + 1))
            mixed.insert(place, ("lookup", names[int(rng.random() * 3)]))
            self.assertEqual([by_state(START, calls, reference, TOOLS), by_state(START, mixed, reference, TOOLS), by_state(START, calls, calls, TOOLS), by_steps(calls, calls)], [True, True, True, True], f"round {round_}")

    def test_differences_says_what_a_run_left_undone_and_what_it_did_too_much(self):
        told = {name: differences(replay(START, calls, TOOLS), EXPECTED) for name, calls in RUNS.items()}
        much = replay(START, [("refund", "o17"), ("refund", "o19"), ("email", "o18", "cancelled"), ("email", "o19", "refunded")], TOOLS)
        self.assertEqual([told, differences(EXPECTED, EXPECTED), differences(START, EXPECTED), differences(much, EXPECTED), differences(EXPECTED, START)],
                         [{"run 1": [], "run 2": [], "run 3": [], "run 4": ["o18 is paid where cancelled is expected", "a cancelled email for o19 that was not asked for"], "run 5": ["no refunded email for o17"]}, [],
                          ["o17 is paid where refunded is expected", "o18 is paid where cancelled is expected", "no refunded email for o17"],
                          ["o18 is paid where cancelled is expected", "o19 is refunded where shipped is expected", "no refunded email for o17", "a cancelled email for o18 that was not asked for", "a refunded email for o19 that was not asked for"],
                          ["o17 is refunded where paid is expected", "o18 is cancelled where paid is expected", "a refunded email for o17 that was not asked for"]],
                         "the orders come first, in the order of their names, then the emails that are missing, then those that were not asked for")
        # It is empty exactly when the two states are equal.
        rng = random.Random(14512)
        for round_ in range(300):
            pair = []
            for _ in range(2):
                state = {"orders": {name: ["paid", "refunded", "cancelled"][int(rng.random() * 3)] for name in ("o17", "o18")}, "emails": set()}
                if rng.random() < 0.5:
                    state["emails"].add(("o17", ["refunded", "cancelled"][int(rng.random() * 2)]))
                pair.append(state)
            self.assertEqual(differences(pair[0], pair[1]) == [], pair[0] == pair[1], f"round {round_}")

    def test_inputs_are_not_modified(self):
        start, reference, runs = copy.deepcopy(START), list(REFERENCE), {name: list(calls) for name, calls in RUNS.items()}
        for calls in RUNS.values():
            by_steps(calls, REFERENCE)
            by_state(START, calls, REFERENCE, TOOLS)
            differences(replay(START, calls, TOOLS), replay(START, REFERENCE, TOOLS))
        self.assertEqual([START, REFERENCE, RUNS], [start, reference, runs])


class PracticeVariation(unittest.TestCase):
    # The answer of the practice variation, as text: each wrong version below is this text with one part changed.
    ANSWER = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8").split("# --- answer begins ---\n")[1].split("# --- answer ends ---")[0].rstrip()

    def edited_starter(self, body):
        """The starter with its comparable replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def comparable(state):")
        end = source.index("def by_state(start, calls, reference, tools):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: run 2 did the task and wrote its note in other words, and it failed; compare how many notes an order has, and not what they say\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        module = starter
        state = module.replay(module.START, module.REFERENCE, module.TOOLS)
        self.assertEqual([[module.by_state(module.START, calls, module.REFERENCE, module.TOOLS) for calls in module.RUNS.values()], module.comparable(state) is state, state["notes"]],
                         [[True, False, False, False], True, {"o17": ["refund issued"]}], "as shipped the notes are compared word for word, so only the run with the words of the reference passes")

    def test_starter_check_catches_a_version_that_takes_the_notes_out_of_the_comparison(self):
        body = self.ANSWER.replace('    for order in plain["notes"]:\n        plain["notes"][order] = len(plain["notes"][order])\n', '    plain["notes"] = {}\n')
        self.assertEqual(self.first_line_of(body), "NOT OK: run 3 wrote no note, and it passed; the notes still count")

    def test_starter_check_catches_a_version_that_counts_all_notes_together(self):
        body = self.ANSWER.replace('    for order in plain["notes"]:\n        plain["notes"][order] = len(plain["notes"][order])\n',
                                   '    total = 0\n    for order in plain["notes"]:\n        total += len(plain["notes"][order])\n    plain["notes"] = total\n')
        self.assertEqual(self.first_line_of(body), "NOT OK: run 4 wrote its note on o18, and it passed; count the notes of each order, and not all of them together")

    def test_starter_check_catches_a_version_that_only_asks_whether_an_order_has_a_note(self):
        body = self.ANSWER.replace('        plain["notes"][order] = len(plain["notes"][order])', '        plain["notes"][order] = True')
        self.assertEqual(self.first_line_of(body), "NOT OK: a run with two notes on o17 passed where one is expected; compare the number of the notes")

    def test_starter_check_catches_a_version_that_changes_the_state_it_is_given(self):
        body = self.ANSWER.replace("    plain = copy.deepcopy(state)\n", "    plain = state\n")
        self.assertEqual(self.first_line_of(body), "NOT OK: comparable changed the state it was given; work on a copy of it")
        outside = self.ANSWER.replace("    plain = copy.deepcopy(state)\n", "    plain = dict(state)\n")
        self.assertEqual(self.first_line_of(outside), "NOT OK: comparable changed the state it was given; work on a copy of it", "a copy made by dict shares the notes with the state it was made from")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def comparable(state):
    numbers = {}
    for order in state["notes"]:
        numbers[order] = [""] * len(state["notes"][order])
    return {"orders": state["orders"], "emails": state["emails"], "notes": numbers}'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"), "a new dictionary with an empty text for every note, and no copy of the parts that are not changed")

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_compares_the_number_of_notes_and_not_their_words(self):
        module = practice_answer
        state = module.replay(module.START, module.RUNS["run 2"], module.TOOLS)
        kept = copy.deepcopy(state)
        told = module.comparable(state)
        two = module.replay(module.START, module.REFERENCE + [("note", "o17", "more"), ("note", "o18", "other")], module.TOOLS)
        self.assertEqual([told, state == kept, told is state, told["orders"] is state["orders"], state["notes"], module.comparable(two)["notes"], two["notes"], module.comparable(module.START), module.START,
                          [module.by_state(module.START, calls, module.REFERENCE, module.TOOLS) for calls in module.RUNS.values()],
                          module.by_state(module.START, [("refund", "o17"), ("email", "o17", "refunded"), ("note", "o17", "")], module.REFERENCE, module.TOOLS),
                          module.by_state(module.START, module.REFERENCE + [("refund", "o18")], module.REFERENCE, module.TOOLS),
                          module.by_state(module.START, [("note", "o17", "refund issued"), ("email", "o17", "refunded")], module.REFERENCE, module.TOOLS)],
                         [{"orders": {"o17": "refunded", "o18": "paid"}, "emails": {("o17", "refunded")}, "notes": {"o17": 1}}, True, False, False, {"o17": ["refunded, and the customer was told"]}, {"o17": 2, "o18": 1},
                          {"o17": ["refund issued", "more"], "o18": ["other"]}, {"orders": {"o17": "paid", "o18": "paid"}, "emails": set(), "notes": {}}, {"orders": {"o17": "paid", "o18": "paid"}, "emails": set(), "notes": {}},
                          [True, True, False, False], True, False, False],
                         "a note in any words counts as one note, even an empty one; the orders and the emails are compared as before; and the state that comparable is given is as it was")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        def outside(name, start_mark, end_mark):
            source = (PACKAGE / name).read_text(encoding="utf-8")
            body = source.split('"""', 2)[2]
            return body[:body.index(start_mark)], body[body.index(end_mark) + len(end_mark):]

        before_answer, after_answer = outside("practice_answer.py", "# --- answer begins ---\n", "# --- answer ends ---\n")
        before_starter, after_starter = outside("starter.py", "def comparable(state):", '    word for word. Returns what is compared of a state."""\n    return state\n')
        self.assertEqual([before_answer, after_answer], [before_starter, after_starter])
        worked = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        for name in ("lookup", "refund", "email", "replay"):
            body = worked[worked.index(f"def {name}("):]
            body = body[:body.index("\n\n\n")]
            self.assertIn(body, before_starter, f"{name} of the practice file is {name} of the worked example")


class Fixtures(unittest.TestCase):
    def test_runs_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "runs.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"task": TASK, "start": plain(START), "reference": [list(call) for call in REFERENCE], "runs": {name: [list(call) for call in calls] for name, calls in RUNS.items()},
                                "practice": {"task": starter.TASK, "start": plain(starter.START), "reference": [list(call) for call in starter.REFERENCE],
                                             "runs": {name: [list(call) for call in calls] for name, calls in starter.RUNS.items()}}})
        self.assertEqual([starter.TASK, starter.START, starter.REFERENCE, starter.RUNS], [practice_answer.TASK, practice_answer.START, practice_answer.REFERENCE, practice_answer.RUNS], "the practice file and its answer have the same input")

    def test_expected_trace_is_what_the_solution_does(self):
        trace = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        self.assertEqual(trace, json.loads(json.dumps(derive_trace())))
        self.assertEqual([trace["passed"], [run["name"] for run in trace["runs"] if run["same"] and not run["steps"]], [run["differs"] for run in trace["runs"] if not run["same"]], trace["expected"],
                          trace["practice"]["shipped"], trace["practice"]["answer"]],
                         [{"steps": 1, "state": 3}, ["run 2", "run 3"], [["o18 is paid where cancelled is expected", "a cancelled email for o19 that was not asked for"], ["no refunded email for o17"]],
                          {"orders": {"o17": "refunded", "o18": "cancelled", "o19": "shipped"}, "emails": [["o17", "refunded"]]},
                          [["run 1", True], ["run 2", False], ["run 3", False], ["run 4", False]], [["run 1", True], ["run 2", True], ["run 3", False], ["run 4", False]]])


if __name__ == "__main__":
    unittest.main()

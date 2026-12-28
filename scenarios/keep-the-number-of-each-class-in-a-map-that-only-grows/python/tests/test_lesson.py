"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the twelve tickets of the lesson and on small inputs made for one
purpose each. The same functions on two hundred seeded histories are
measured in test_measurements.py."""
import json
import random
import unittest

from lesson_support import FIXTURES, NAMES, PACKAGE, expected, run_alone, run_source_alone
from trace_support import derive_trace
from class_numbers import practice_answer, starter
from class_numbers.solution import WEEK_ONE, WEEK_TWO, listed, misread, names_of, numbers_as_shipped, numbers_with, spaced

STUB = (PACKAGE / "starter.py").read_text(encoding="utf-8")
SHIPPED_BODY = "    del number_of[label]\n"


def edited(body):
    """The starter with another body of retire."""
    assert STUB.count(SHIPPED_BODY) == 1
    return STUB.replace(SHIPPED_BODY, body)


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_two_weeks_of_six_tickets_and_one_class_that_is_new_in_the_second(self):
        self.assertEqual([len(WEEK_ONE), len(WEEK_TWO), sorted(set(WEEK_ONE)), sorted(set(WEEK_TWO)), sorted(set(WEEK_TWO) - set(WEEK_ONE)), sorted(set(WEEK_ONE) - set(WEEK_TWO)), min(set(WEEK_ONE) | set(WEEK_TWO)),
                          [WEEK_ONE.count(label) for label in sorted(set(WEEK_ONE))], [WEEK_TWO.count(label) for label in sorted(set(WEEK_TWO))]],
                         [6, 6, ["billing", "bug", "shipping"], ["account", "billing", "bug", "shipping"], ["account"], [], "account", [2, 2, 2], [2, 1, 2, 1]],
                         "three classes in the first week, and in the second the same three and account, which comes first in the alphabet; no class is missing from a week")

    def test_the_python_constructs_do_what_the_page_says(self):
        number_of = {}
        number_of["billing"] = len(number_of)
        number_of["bug"] = len(number_of)
        saved = json.dumps({"billing": 0, "bug": 1, "account": 2})
        self.assertEqual([sorted({"bug", "billing", "bug"}), sorted(set(["b", "a", "b"])), ["a", "b", "c"].index("c"), number_of, "bug" in number_of, "account" not in number_of, [None] * 3, list(enumerate(["x", "y"])),
                          list(zip([1, 2], ["a", "b"], strict=True)), saved, json.loads(saved), list(json.loads(saved)), ", ".join(["a", "b"]), " ".join([str(3), str(1)]), list({"z": 0, "a": 1})],
                         [["billing", "bug"], ["a", "b"], 2, {"billing": 0, "bug": 1}, True, True, [None, None, None], [(0, "x"), (1, "y")], [(1, "a"), (2, "b")], '{"billing": 0, "bug": 1, "account": 2}',
                          {"billing": 0, "bug": 1, "account": 2}, ["billing", "bug", "account"], "a, b", "3 1", ["z", "a"]],
                         "a set has each class once and sorted puts them in the order of the alphabet; the size of a dictionary is the next free number; a dictionary keeps the order in which its keys came, also through json")
        with self.assertRaises(ValueError):
            list(zip([1, 2], ["a"], strict=True))
        with self.assertRaises(ValueError):
            ["a", "b"].index("c")

    def test_numbers_as_shipped_makes_the_numbers_from_the_classes_of_one_batch(self):
        self.assertEqual([numbers_as_shipped(WEEK_ONE), numbers_as_shipped(WEEK_TWO), numbers_as_shipped([]), numbers_as_shipped(["shipping"]), numbers_as_shipped(["billing", "shipping", "billing"]),
                          numbers_as_shipped(["bug", "Bug", "bug"]), numbers_as_shipped(["b", "a", "c"])[0], numbers_as_shipped(["c", "b", "a"])[0]],
                         [([0, 1, 2, 1, 0, 2], ["billing", "bug", "shipping"]), ([0, 2, 1, 0, 3, 2], ["account", "billing", "bug", "shipping"]), ([], []), ([0], ["shipping"]), ([0, 1, 0], ["billing", "shipping"]),
                          ([1, 0, 1], ["Bug", "bug"]), [1, 0, 2], [2, 1, 0]],
                         "the number of a class is its place among the classes of the batch: bug is 1 in the first week and 2 in the second, and in a week without bug tickets shipping would be 1")

    def test_numbers_with_gives_a_new_class_the_next_number_and_leaves_every_other_number_alone(self):
        number_of = {}
        first = numbers_with(number_of, WEEK_ONE)
        after_one = dict(number_of)
        second = numbers_with(number_of, WEEK_TWO)
        self.assertEqual([first, after_one, second, dict(number_of), list(number_of), numbers_with(number_of, []), numbers_with(number_of, ["bug", "bug", "account"]), len(number_of), numbers_with(number_of, ["returns", "billing", "returns", "export"]),
                          number_of, numbers_with({}, ["c", "b", "a", "c"]), numbers_with({"x": 0, "y": 1}, ["z", "x"])],
                         [[0, 1, 2, 1, 0, 2], {"billing": 0, "bug": 1, "shipping": 2}, [3, 1, 0, 3, 2, 1], {"billing": 0, "bug": 1, "shipping": 2, "account": 3}, ["billing", "bug", "shipping", "account"],
                          [], [1, 1, 3], 4, [4, 0, 4, 5], {"billing": 0, "bug": 1, "shipping": 2, "account": 3, "returns": 4, "export": 5}, [0, 1, 2, 0], [2, 0]],
                         "the numbers follow the order in which the classes first came, and not the alphabet; the map that is given grows, and a class that it knows gets the number it has")

    def test_names_of_turns_the_map_around_and_misread_counts_the_numbers_that_read_as_another_class(self):
        self.assertEqual([names_of({}), names_of({"billing": 0, "bug": 1, "shipping": 2, "account": 3}), names_of({"b": 1, "a": 0}), misread([], [], []), misread([0, 1, 1], ["a", "b"], ["a", "b", "a"]), misread([0, 0], ["a"], ["a", "a"]),
                          misread([1, 0], ["a", "b"], ["a", "b"]), listed(["billing", "bug"]), listed([]), listed(["x"]), spaced([0, 1, 12]), spaced([])],
                         [[], ["billing", "bug", "shipping", "account"], ["a", "b"], 0, 1, 0, 2, "billing 0, bug 1", "", "x 0", "0 1 12", ""])
        with self.assertRaises(ValueError):
            misread([0, 1], ["a", "b"], ["a"])
        with self.assertRaises(IndexError):
            misread([2], ["a", "b"], ["a"])

    def test_as_shipped_every_example_of_the_first_week_reads_as_another_class(self):
        first, classes_one = numbers_as_shipped(WEEK_ONE)
        second, classes_two = numbers_as_shipped(WEEK_TWO)
        stored = first + second
        self.assertEqual([stored, [classes_two[number] for number in stored[:6]], misread(stored, classes_two, WEEK_ONE + WEEK_TWO), misread(first, classes_two, WEEK_ONE), misread(second, classes_two, WEEK_TWO), misread(first, classes_one, WEEK_ONE)],
                         [[0, 1, 2, 1, 0, 2, 0, 2, 1, 0, 3, 2], ["account", "billing", "bug", "billing", "account", "bug"], 6, 6, 0, 0],
                         "a billing ticket of the first week reads as account, a bug as billing, and a shipping ticket as a bug; the second week reads rightly, and so did the first with its own classes")

    def test_with_the_rule_no_example_reads_as_another_class_whenever_it_is_read(self):
        number_of = {}
        kept = numbers_with(number_of, WEEK_ONE)
        early = names_of(number_of)
        kept += numbers_with(number_of, WEEK_TWO)
        self.assertEqual([kept, misread(kept, names_of(number_of), WEEK_ONE + WEEK_TWO), misread(kept[:6], early, WEEK_ONE), names_of(number_of)[:3] == early, json.dumps(number_of)],
                         [[0, 1, 2, 1, 0, 2, 3, 1, 0, 3, 2, 1], 0, 0, True, '{"billing": 0, "bug": 1, "shipping": 2, "account": 3}'])
        rng = random.Random(1541)
        for round_ in range(200):
            weeks = [[rng.choice(NAMES[:rng.randrange(2, 14)]) for _ in range(rng.randrange(0, 9))] for _ in range(rng.randrange(1, 6))]
            number_of, stored, truth, before = {}, [], [], {}
            for week in weeks:
                stored += numbers_with(number_of, week)
                truth += week
                self.assertEqual([misread(stored, names_of(number_of), truth), {label: number_of[label] for label in before}, sorted(number_of.values())], [0, before, list(range(len(number_of)))], round_)
                before = dict(number_of)
            first_seen = list(dict.fromkeys(truth))
            self.assertEqual(names_of(number_of), first_seen, round_)

    def test_inputs_are_not_modified(self):
        one, two = list(WEEK_ONE), list(WEEK_TWO)
        number_of = {}
        numbers = numbers_with(number_of, WEEK_ONE)
        names = names_of(number_of)
        numbers_as_shipped(WEEK_TWO)
        misread(numbers, names, WEEK_ONE)
        listed(names)
        spaced(numbers)
        self.assertEqual([WEEK_ONE, WEEK_TWO, numbers, names, number_of], [one, two, [0, 1, 2, 1, 0, 2], ["billing", "bug", "shipping"], {"billing": 0, "bug": 1, "shipping": 2}])


class PracticeStarter(unittest.TestCase):
    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: account and returns both have the number 3; a number that was given once stays taken\n")

    def test_starter_check_catches_a_version_that_gives_the_highest_number_plus_one(self):
        source = STUB.replace("            number_of[label] = len(number_of)\n", "            number_of[label] = max(number_of.values()) + 1\n")
        self.assertNotEqual(source, STUB)
        result = run_source_alone(source)
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")], [1, "NOT OK: returns has the number 3, which account had; an old example of account would read as returns\n"],
                         "with the class taken out of the map, the highest number plus one is right until the class with the highest number is the one that is retired")

    def test_starter_check_catches_a_version_that_keeps_the_number_under_another_name(self):
        result = run_source_alone(edited('    number_of[f"{label}, retired"] = number_of.pop(label)\n    retired.add(label)\n'))
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")],
                         [1, "NOT OK: bug has no number in the map any more, so the old examples with the number 1 cannot be read; a retired class stays in the map\n"])

    def test_starter_check_catches_a_version_that_keeps_the_class_and_does_not_mark_it(self):
        result = run_source_alone(edited("    return\n"))
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")],
                         [1, "NOT OK: a new ticket of the retired class bug was given the number 1; retire puts the name into the set of retired classes\n"])

    def test_starter_check_catches_a_version_that_marks_the_class_and_takes_it_out_as_well(self):
        result = run_source_alone(edited("    retired.add(label)\n    del number_of[label]\n"))
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")], [1, "NOT OK: account and returns both have the number 3; a number that was given once stays taken\n"])

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        for body in ("    retired.update([label])\n", "    retired |= {label}\n", "    if label in number_of:\n        retired.add(label)\n"):
            result = run_source_alone(edited(body))
            self.assertEqual([result.returncode, result.stderr, result.stdout.replace("\r\n", "\n")], [0, "", expected("expected-practice-output.txt")], body)


class PracticeAnswer(unittest.TestCase):
    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_keeps_a_retired_class_in_the_map_and_refuses_new_examples_of_it(self):
        number_of, retired = dict(practice_answer.NUMBER_OF), set()
        self.assertEqual([practice_answer.retire(number_of, retired, "bug"), dict(number_of), set(retired), practice_answer.numbers_with(number_of, retired, ["returns", "billing", "returns"]), number_of["returns"], len(number_of)],
                         [None, {"billing": 0, "bug": 1, "shipping": 2, "account": 3}, {"bug"}, [4, 0, 4], 4, 5], "the map is as it was, bug is in the set, and the new class gets the number 4")
        with self.assertRaisesRegex(ValueError, "^bug is retired, and no new example may carry it$"):
            practice_answer.numbers_with(number_of, retired, ["billing", "bug"])
        practice_answer.retire(number_of, retired, "account")
        practice_answer.retire(number_of, retired, "account")
        self.assertEqual([sorted(retired), practice_answer.numbers_with(number_of, retired, ["export"]), sorted(number_of.values()), practice_answer.numbers_with({}, set(), ["a", "b", "a"]), practice_answer.NUMBER_OF],
                         [["account", "bug"], [5], [0, 1, 2, 3, 4, 5], [0, 1, 0], {"billing": 0, "bug": 1, "shipping": 2, "account": 3}], "a class that is retired twice is retired; no number is given twice")
        shipped, gone = dict(starter.NUMBER_OF), set()
        starter.retire(shipped, gone, "bug")
        self.assertEqual([dict(shipped), gone, starter.numbers_with(shipped, gone, ["returns", "bug"]), shipped], [{"billing": 0, "shipping": 2, "account": 3}, set(), [3, 4],
                         {"billing": 0, "shipping": 2, "account": 3, "returns": 3, "bug": 4}], "as the starter ships, returns gets the number of account, and a new ticket of bug gets a number as if the class were new")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer_text = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        begin, end = answer_text.index("# --- answer begins ---\n"), answer_text.index("# --- answer ends ---\n") + len("# --- answer ends ---\n")
        stub_begin, stub_end = STUB.index("def retire("), STUB.index('if __name__ == "__main__":')
        self.assertEqual(answer_text[answer_text.index("import json"):begin], STUB[STUB.index("import json"):stub_begin])
        self.assertEqual(answer_text[end:].lstrip("\n"), STUB[stub_end:])
        self.assertIn("Your change goes here", STUB[stub_begin:stub_end])
        lesson = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        for line in ("        if label not in number_of:\n            number_of[label] = len(number_of)\n        numbers.append(number_of[label])\n    return numbers\n",):
            self.assertIn(line, lesson)
            self.assertIn(line, STUB, "numbers_with of the practice file gives numbers as the worked example does")


class Fixtures(unittest.TestCase):
    def test_weeks_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "weeks.json").read_text(encoding="utf-8"))
        number_of = {}
        numbers_with(number_of, WEEK_ONE + WEEK_TWO)
        self.assertEqual([data["weeks"], data["kept"], list(data["kept"]), data["retire"], data["new"], starter.NUMBER_OF], [[WEEK_ONE, WEEK_TWO], number_of, list(number_of), "bug", "returns", practice_answer.NUMBER_OF],
                         "the map of the practice file is the map that the worked example saves")

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([trace["labels"], trace["weeks"], trace["shipped"]["one"], trace["shipped"]["two"], trace["shipped"]["stored"], trace["shipped"]["read"][:6], trace["shipped"]["wrong"], trace["rule"]["one"], trace["rule"]["two"],
                          trace["rule"]["stored"], trace["rule"]["read"] == trace["labels"], trace["rule"]["wrong"], list(trace["rule"]["map"].items()), trace["practice"]["retire"], trace["practice"]["added"], trace["practice"]["shipped"], trace["practice"]["answer"]],
                         [WEEK_ONE + WEEK_TWO, [6, 6], ["billing", "bug", "shipping"], ["account", "billing", "bug", "shipping"], [0, 1, 2, 1, 0, 2, 0, 2, 1, 0, 3, 2], ["account", "billing", "bug", "billing", "account", "bug"], 6,
                          ["billing", "bug", "shipping"], ["billing", "bug", "shipping", "account"], [0, 1, 2, 1, 0, 2, 3, 1, 0, 3, 2, 1], True, 0, [("billing", 0), ("bug", 1), ("shipping", 2), ("account", 3)], "bug", "returns",
                          {"map": {"billing": 0, "shipping": 2, "account": 3, "returns": 3}, "order": ["billing", "shipping", "account", "returns"], "retired": [], "new": 3, "shared": [["account", "returns"]]},
                          {"map": {"billing": 0, "bug": 1, "shipping": 2, "account": 3, "returns": 4}, "order": ["billing", "bug", "shipping", "account", "returns"], "retired": ["bug"], "new": 4, "shared": []}])


if __name__ == "__main__":
    unittest.main()

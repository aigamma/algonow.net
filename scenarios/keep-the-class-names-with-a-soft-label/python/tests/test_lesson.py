"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the four rows of the lesson, by hand, and on small rows made for
one purpose each. The same functions under a small student that is trained on
seeded soft labels are measured in test_measurements.py."""
import random
import unittest

from lesson_support import PACKAGE, expected, run_alone, run_source_alone
from class_names import practice_answer, starter
from class_names.solution import CLASSES, ROWS, by_name, by_place, top

STUB = (PACKAGE / "starter.py").read_text(encoding="utf-8")
SHIPPED = STUB[STUB.index("def by_name(row, classes):"):STUB.index("def top(shares, classes):")]
FIRST = "NOT OK: the row that still says misc is refused; RENAMED says that misc is the class other now, so read the share of misc as that of other\n"
SECOND = "NOT OK: by_name stopped with a KeyError; most names are not in RENAMED, and RENAMED.get(name, name) gives such a name back as it is\n"
THIRD = "NOT OK: the row that still says misc gives the class other 0.00; the share of misc, 0.70, belongs to other\n"
FOURTH = "NOT OK: by_name changed the row that it read; give the new name to a variable of your own, and leave the list of the row as it is\n"
FIFTH = "NOT OK: a row that names the class spam went through; a name that is neither a class nor an old name is still refused\n"
SIXTH = "NOT OK: a row with a share for misc and one for other went through; the two are one class, so the row names it twice, and one of the shares would be lost\n"
LACKS = '            raise ValueError(f"the row names the class {name}, which the training code lacks")\n'
TWICE = '            raise ValueError(f"the row names the class {name} twice")\n'
TAIL = "    target = []\n    for name in classes:\n        target.append(said.get(name, 0.0))\n    return target"
LOOP = '    said = {}\n    for name, share in zip(row["classes"], row["shares"], strict=True):\n'


def edited(body):
    """The starter with another body of by_name."""
    assert STUB.count(SHIPPED) == 1
    return STUB.replace(SHIPPED, f"def by_name(row, classes):\n{body}\n\n\n")


def searched(names, shares, classes):
    """The second calculation of a target: for each class of the training code, walk through the row and look for its name."""
    target = []
    for wanted in classes:
        found = 0.0
        for place in range(len(names)):
            if names[place] == wanted:
                found = shares[place]
        target.append(found)
    return target


def row_of(names, shares):
    return {"classes": names, "shares": shares}


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_four_rows_two_from_before_a_class_was_added_and_one_in_another_order(self):
        self.assertEqual([CLASSES, sorted(CLASSES) == CLASSES, [row["text"] for row in ROWS], [len(row["classes"]) for row in ROWS], [len(row["shares"]) for row in ROWS], [round(sum(row["shares"]), 9) for row in ROWS], [sorted(row["classes"]) == row["classes"] for row in ROWS],
                          [sorted(row["classes"]) for row in ROWS[2:]], ROWS[0]["classes"] == ROWS[1]["classes"] == [name for name in CLASSES if name != "returns"], [sorted(row) for row in ROWS], [top(row["shares"], row["classes"]) for row in ROWS]],
                         [["account", "billing", "other", "returns", "shipping"], True, ["where is my parcel", "I was charged twice", "I want to send the shoes back", "I cannot log in"], [4, 4, 5, 5], [4, 4, 5, 5], [1.0] * 4, [True, True, True, False], [CLASSES, CLASSES], True,
                          [["classes", "shares", "text"]] * 4, [("shipping", 0.9), ("billing", 0.9), ("returns", 0.8), ("account", 0.85)]],
                         "five classes in sorted order; two rows written before the class returns was added, with four names; one row in the order of the training code; and one with the five names in another order. The shares of every row add up to one")

    def test_the_python_constructs_do_what_the_page_says(self):
        paired = dict(zip(["a", "b", "c"], [1, 2]))
        pairs = []
        for name, share in zip(["a", "b"], [1, 2], strict=True):
            pairs.append((name, share))
        with self.assertRaises(ValueError):
            list(zip(["a", "b", "c"], [1, 2], strict=True))
        with self.assertRaises(ValueError):
            [1, 2].index(3)
        with self.assertRaises(ValueError):
            max([])
        wrong = 0
        wrong += "a" != "b"
        wrong += ("a", 1) == ("a", 1)
        self.assertEqual([paired, list(zip(["a", "b", "c"], [1, 2])), paired.get("c", 0.0), paired.get("a", 0.0), pairs, "a" in paired, "c" in paired, "a" not in ["a", "b"], [3, 9, 9, 1].index(max([3, 9, 9, 1])), wrong, f"{'returns 0.90':<16}|", f"{0.9:.2f}", f"{0.85:.2f}",
                          repr([{"a": [0.5]}]) == repr([{"a": [0.5]}]), repr([{"a": [0.5]}]) == repr([{"a": [0.25]}]), list(dict(zip(["b", "a"], [1, 2]))), sorted({"b", "a", "c"}), min(1.0, 0.5), sum([0.25, 0.25, 0.5])],
                         [{"a": 1, "b": 2}, [("a", 1), ("b", 2)], 0.0, 1, [("a", 1), ("b", 2)], True, False, False, 1, 2, "returns 0.90    |", "0.90", "0.85", True, False, ["b", "a"], ["a", "b", "c"], 0.5, 1.0],
                         "zip stops at the shorter list without a word, and with strict it refuses lists of unequal length; a dictionary made from pairs gives each name its share, and get gives a default for a name that it lacks; index gives the first place "
                         "of the largest share; and a truth value adds one or nothing")

    def test_by_place_pairs_the_shares_with_the_classes_of_the_training_code(self):
        self.assertEqual([[by_place(row, CLASSES) for row in ROWS], by_place(row_of(["shipping"], [1.0]), CLASSES), by_place(row_of([], []), CLASSES), by_place(row_of(["x"], [0.1, 0.2, 0.3, 0.4, 0.5, 0.6]), CLASSES), by_place(row_of(["billing"], [1.0]), []),
                          by_place(row_of(["a", "b"], [0.25, 0.75]), ["billing", "account", "billing"]), by_place(row_of(["spam"], [0.4, 0.6]), ["b", "a"]), type(by_place(ROWS[0], CLASSES)[4])],
                         [[[0.02, 0.03, 0.05, 0.9, 0.0], [0.04, 0.9, 0.04, 0.02, 0.0], [0.02, 0.03, 0.05, 0.8, 0.1], [0.02, 0.85, 0.01, 0.08, 0.04]], [1.0, 0.0, 0.0, 0.0, 0.0], [0.0] * 5, [0.1, 0.2, 0.3, 0.4, 0.5], [], [0.25, 0.75, 0.25], [0.4, 0.6], float],
                         "by place the names of the row are not looked at: the first share goes to the first class of the training code, whatever it was a share of; a class past the last share gets nothing, and a share past the last class is dropped")

    def test_by_name_takes_each_share_by_its_name(self):
        self.assertEqual([[by_name(row, CLASSES) for row in ROWS], by_name(row_of(["shipping"], [1.0]), CLASSES), by_name(row_of([], []), CLASSES), by_name(row_of(["shipping", "returns"], [0.25, 0.75]), CLASSES), by_name(row_of(["b"], [1.0]), ["a", "b", "c"]),
                          by_name(row_of([], []), []), type(by_name(ROWS[0], CLASSES)[3])],
                         [[[0.02, 0.03, 0.05, 0.0, 0.9], [0.04, 0.9, 0.04, 0.0, 0.02], [0.02, 0.03, 0.05, 0.8, 0.1], [0.85, 0.04, 0.08, 0.01, 0.02]], [0.0, 0.0, 0.0, 0.0, 1.0], [0.0] * 5, [0.0, 0.0, 0.0, 0.75, 0.25], [0.0, 1.0, 0.0], [], float],
                         "by name the 0.90 of the parcel goes to shipping and returns gets nothing, and the 0.85 of the login goes to account, in whatever order the row was written")
        rng = random.Random(1672)
        same, first = 0, 0
        for _ in range(200):
            names = rng.sample(CLASSES, rng.randint(1, 5))
            raw = [rng.randint(1, 20) for _ in names]
            shares = [value / sum(raw) for value in raw]
            target = by_name(row_of(names, shares), CLASSES)
            order = list(range(len(names)))
            rng.shuffle(order)
            self.assertEqual([target, by_name(row_of([names[place] for place in order], [shares[place] for place in order]), CLASSES), abs(sum(target) - 1) < 1e-9], [searched(names, shares, CLASSES), target, True], (names, shares))
            first += sorted(names) == names and set(names) == set(CLASSES[:len(names)])
            if names == CLASSES[:len(names)]:
                same += 1
                self.assertEqual(by_place(row_of(names, shares), CLASSES), target, "a row whose names are the first classes of the training code, in their order, is read the same both ways")
        self.assertEqual([same, first], [10, 10], "of the 200 seeded rows, ten have their names in the places of the training code")

    def test_by_name_refuses_a_name_that_the_training_code_lacks_a_name_twice_and_a_name_or_a_share_too_many(self):
        for names, shares, classes, message in ((["billing", "spam"], [0.6, 0.4], CLASSES, "the row names the class spam, which the training code lacks"), (["spam", "billing", "eggs"], [0.2, 0.5, 0.3], CLASSES, "the row names the class spam, which the training code lacks"),
                                                (["billing", "billing"], [0.6, 0.4], CLASSES, "the row names the class billing twice"), (["billing"], [1.0], [], "the row names the class billing, which the training code lacks"),
                                                (["account", "misc"], [0.5, 0.5], CLASSES, "the row names the class misc, which the training code lacks"), (["account", "billing", "account", "spam"], [0.25] * 4, CLASSES, "the row names the class account twice"),
                                                (["Billing"], [1.0], CLASSES, "the row names the class Billing, which the training code lacks"), (["spam", "spam"], [0.5, 0.5], CLASSES, "the row names the class spam, which the training code lacks")):
            with self.assertRaises(ValueError) as caught:
                by_name(row_of(names, shares), classes)
            self.assertEqual(str(caught.exception), message, names)
        for names, shares in ((["billing"], [0.6, 0.4]), (["account", "billing", "other"], [0.4, 0.6]), ([], [0.5]), (["other"], [])):
            with self.assertRaises(ValueError):
                by_name(row_of(names, shares), CLASSES)

    def test_top_gives_the_class_with_the_largest_share(self):
        self.assertEqual([top([0.2, 0.5, 0.3], ["a", "b", "c"]), top([0.5, 0.5], ["a", "b"]), top([1.0], ["a"]), top([0.0, 0.0, 0.0], ["a", "b", "c"]), top([0.3, 0.1, 0.6], ["a", "b", "c", "d"]), type(top([1.0], ["a"]))],
                         [("b", 0.5), ("a", 0.5), ("a", 1.0), ("a", 0.0), ("c", 0.6), tuple], "of two equal shares the first is named")
        with self.assertRaises(ValueError):
            top([], [])
        with self.assertRaises(IndexError):
            top([0.2, 0.9], ["a"])

    def test_as_shipped_two_of_four_rows_teach_another_class_and_every_row_still_adds_up_to_one(self):
        old = [top(by_place(row, CLASSES), CLASSES) for row in ROWS]
        told = [top(row["shares"], row["classes"]) for row in ROWS]
        self.assertEqual([old, sum(1 for one, other in zip(old, told) if one[0] != other[0]), [round(sum(by_place(row, CLASSES)), 9) for row in ROWS], by_place(ROWS[0], CLASSES)[4], by_place(ROWS[3], CLASSES) == ROWS[3]["shares"],
                          [CLASSES[place] for place, name in enumerate(ROWS[3]["classes"]) if name == "account"]],
                         [[("returns", 0.9), ("billing", 0.9), ("returns", 0.8), ("billing", 0.85)], 2, [1.0] * 4, 0.0, True, ["billing"]],
                         "by place the parcel teaches returns with 0.90 and the login teaches billing with 0.85; the two other rows teach what the teacher named, and all four still add up to one, so no check of a sum finds it")

    def test_with_the_rule_every_row_teaches_the_class_that_the_teacher_named(self):
        new = [top(by_name(row, CLASSES), CLASSES) for row in ROWS]
        self.assertEqual([new, new == [top(row["shares"], row["classes"]) for row in ROWS], [round(sum(by_name(row, CLASSES)), 9) for row in ROWS], by_name(ROWS[2], CLASSES) == by_place(ROWS[2], CLASSES), by_name(ROWS[0], CLASSES)[3]],
                         [[("shipping", 0.9), ("billing", 0.9), ("returns", 0.8), ("account", 0.85)], True, [1.0] * 4, True, 0.0], "by name every row teaches what the teacher named, and the row in the order of the training code is read as it was by place")

    def test_inputs_are_not_modified(self):
        before = repr([ROWS, CLASSES])
        for row in ROWS:
            first, second = by_name(row, CLASSES), by_name(row, CLASSES)
            first[0] = 9.0
            self.assertEqual([second == by_name(row, CLASSES), by_place(row, CLASSES) is not row["shares"]], [True, True], "every call gives a list of its own")
            by_place(row, CLASSES)[0] = 9.0
        self.assertEqual(repr([ROWS, CLASSES]), before)


class PracticeVariation(unittest.TestCase):
    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), FIRST)

    def test_starter_as_shipped_reads_as_the_worked_example_and_refuses_the_row_that_still_says_misc(self):
        self.assertEqual([starter.ROWS[:4], starter.CLASSES, starter.RENAMED, starter.ROWS[4], round(sum(starter.ROWS[4]["shares"]), 9), practice_answer.ROWS, practice_answer.RENAMED, practice_answer.CLASSES],
                         [ROWS, CLASSES, {"misc": "other"}, {"text": "the app keeps crashing", "classes": ["account", "billing", "misc", "shipping"], "shares": [0.10, 0.05, 0.70, 0.15]}, 1.0, starter.ROWS, starter.RENAMED, CLASSES],
                         "the practice file has the four rows of the worked example and a fifth that was written when the class other was still called misc")
        with self.assertRaises(ValueError) as caught:
            starter.by_name(starter.ROWS[4], CLASSES)
        self.assertEqual(str(caught.exception), "the row names the class misc, which the training code lacks")
        rng = random.Random(1673)
        compared = 0
        for module in (starter, practice_answer):
            for _ in range(150):
                names = rng.sample(CLASSES + ["spam"], rng.randint(0, 5)) + rng.choice([[], [], ["billing"]])
                raw = [rng.randint(1, 20) for _ in range(len(names) + rng.choice([0, 0, 0, 1]))]
                outcomes = []
                for function in (module.by_name, by_name):
                    try:
                        outcomes.append(function(row_of(names, [value / sum(raw) for value in raw]), CLASSES))
                    except ValueError as error:
                        outcomes.append(str(error))
                self.assertEqual(outcomes[0], outcomes[1], (module.__name__, names))
                self.assertEqual(module.top(raw, list(range(len(raw)))) if raw else None, top(raw, list(range(len(raw)))) if raw else None)
                compared += 1
        self.assertEqual(compared, 300, "for rows without an old name both practice files read as the worked example reads, and refuse what it refuses, in the same words")

    def test_starter_check_catches_a_version_that_looks_an_old_name_up_without_a_default(self):
        result = run_source_alone(edited(f"{LOOP}        name = RENAMED[name]\n        if name not in classes:\n{LACKS}        if name in said:\n{TWICE}        said[name] = share\n{TAIL}"))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", SECOND])

    def test_starter_check_catches_a_version_that_lets_the_old_name_through_and_does_not_read_it_as_the_new_one(self):
        result = run_source_alone(edited(f"{LOOP}        if name not in classes and name not in RENAMED:\n{LACKS}        if name in said:\n{TWICE}        said[name] = share\n{TAIL}"))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", THIRD])

    def test_starter_check_catches_a_version_that_writes_the_new_name_into_the_row(self):
        body = '    for place, name in enumerate(row["classes"]):\n        row["classes"][place] = RENAMED.get(name, name)\n' + f"{LOOP}        if name not in classes:\n{LACKS}        if name in said:\n{TWICE}        said[name] = share\n{TAIL}"
        result = run_source_alone(edited(body))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", FOURTH])

    def test_starter_check_catches_a_version_that_no_longer_refuses_a_name_that_is_no_class(self):
        result = run_source_alone(edited(f"{LOOP}        name = RENAMED.get(name, name)\n        if name in said:\n{TWICE}        said[name] = share\n{TAIL}"))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", FIFTH])

    def test_starter_check_catches_a_version_that_reads_the_old_name_only_when_it_builds_the_target(self):
        body = (f"{LOOP}        if name not in classes and name not in RENAMED:\n{LACKS}        if name in said:\n{TWICE}        said[name] = share\n    target = []\n    for name in classes:\n        share = said.get(name, 0.0)\n        for old in RENAMED:\n"
                "            if RENAMED[old] == name and old in said:\n                share = said[old]\n        target.append(share)\n    return target")
        result = run_source_alone(edited(body))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", SIXTH])

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        first = ('    names = []\n    for name in row["classes"]:\n        names.append(RENAMED.get(name, name))\n    said = {}\n    for name, share in zip(names, row["shares"], strict=True):\n'
                 f"        if name not in classes:\n{LACKS}        if name in said:\n{TWICE}        said[name] = share\n{TAIL}")
        second = f"{LOOP}        if name in RENAMED:\n            name = RENAMED[name]\n        if name not in classes:\n{LACKS}        if name in said:\n{TWICE}        said[name] = share\n{TAIL}"
        for source in (edited(first), edited(second)):
            result = run_source_alone(source)
            self.assertEqual([result.returncode, result.stderr], [0, ""], result.stdout)
            self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))
        self.assertEqual(expected("expected-practice-output.txt").splitlines()[-2:], ["the row that still says misc teaches other 0.70", "OK"])
        self.assertIn("Expected:   the row that still says misc teaches other 0.70\n", STUB)

    def test_answer_reads_an_old_name_under_its_new_name(self):
        answer = practice_answer.by_name
        before = repr(practice_answer.ROWS)
        self.assertEqual([answer(practice_answer.ROWS[4], CLASSES), [answer(row, CLASSES) for row in ROWS] == [by_name(row, CLASSES) for row in ROWS], answer(row_of(["misc"], [1.0]), CLASSES), answer(row_of(["shipping", "misc"], [0.25, 0.75]), CLASSES),
                          answer(row_of(["misc"], [1.0]), ["other"]), repr(practice_answer.ROWS) == before, practice_answer.top(answer(practice_answer.ROWS[4], CLASSES), CLASSES)],
                         [[0.10, 0.05, 0.70, 0.0, 0.15], True, [0.0, 0.0, 1.0, 0.0, 0.0], [0.0, 0.0, 0.75, 0.0, 0.25], [1.0], True, ("other", 0.70)], "the 0.70 of misc is read as the share of other, and the rows without an old name are read as before")
        for names, shares, classes, message in ((["misc", "other", "billing"], [0.3, 0.4, 0.3], CLASSES, "the row names the class other twice"), (["other", "misc"], [0.5, 0.5], CLASSES, "the row names the class other twice"),
                                                (["misc", "misc"], [0.5, 0.5], CLASSES, "the row names the class other twice"), (["billing", "spam"], [0.6, 0.4], CLASSES, "the row names the class spam, which the training code lacks"),
                                                (["misc"], [1.0], ["account", "billing"], "the row names the class other, which the training code lacks"), (["billing", "billing"], [0.6, 0.4], CLASSES, "the row names the class billing twice")):
            with self.assertRaises(ValueError) as caught:
                answer(row_of(names, shares), classes)
            self.assertEqual(str(caught.exception), message, names)
        with self.assertRaises(ValueError):
            answer(row_of(["misc"], [0.5, 0.5]), CLASSES)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        head, rest = answer.split("# --- answer begins ---\n")
        region, tail = rest.split("# --- answer ends ---\n")
        stub_head, stub_rest = STUB.split("def by_name(row, classes):")
        stub_tail = stub_rest[stub_rest.index("def top(shares, classes):"):]
        self.assertEqual(head.split('"""', 2)[2], stub_head.split('"""', 2)[2])
        self.assertEqual(tail.lstrip("\n"), stub_tail)
        self.assertEqual([region.count("def "), starter.ROWS, starter.RENAMED, starter.CLASSES], [1, practice_answer.ROWS, practice_answer.RENAMED, practice_answer.CLASSES])


if __name__ == "__main__":
    unittest.main()

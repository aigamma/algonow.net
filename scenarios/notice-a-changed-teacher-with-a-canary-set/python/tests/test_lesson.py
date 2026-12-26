"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every count of same labels is
compared with one made another way, by the place in the lists
(lesson_support.py). The measurement of what shipped on seeded canary checks
lives beside this file in test_measurements.py."""
import collections
import json
import unittest

from lesson_support import CLASSES, FIXTURES, PACKAGE, expected, run_alone, run_source_alone, same_another_way
from canary_set import practice_answer, starter
from canary_set.solution import CANARY, LIMIT, NAME, PARTS, goes_on, same, same_name

DAYS = [day for day, name, labels in PARTS]
LABELS = [labels for day, name, labels in PARTS]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_ten_canary_labels_and_four_parts_with_one_name(self):
        self.assertEqual([NAME, len(CANARY), [CANARY.count(kind) for kind in CLASSES], DAYS, [name for day, name, labels in PARTS], [len(labels) for labels in LABELS], LIMIT],
                         ["teacher-large", 10, [4, 2, 2, 2], ["monday", "tuesday", "wednesday", "thursday"], ["teacher-large"] * 4, [10, 10, 10, 10], 0.8])
        self.assertTrue(all(label in CLASSES for labels in LABELS + [CANARY] for label in labels), "every label is one of the four kinds")
        self.assertEqual(LABELS[0], CANARY, "on monday the teacher gives every canary ticket the label of the start")

    def test_zip_stops_at_the_shorter_list_unless_it_is_strict(self):
        self.assertEqual([list(zip([1, 2, 3], [1, 2])), list(zip([1, 2], [1, 2], strict=True)), list(zip([], []))], [[(1, 1), (2, 2)], [(1, 1), (2, 2)], []], "without strict, the third item is left out without a word")
        with self.assertRaises(ValueError):
            list(zip([1, 2, 3], [1, 2], strict=True))
        seen = []
        for day, name, labels in [("monday", "teacher-large", ["refund"])]:
            seen.append([day, name, labels])
        nothing = None
        self.assertEqual([seen, 8 / 10 >= 0.8, 7 / 10 >= 0.8, 4 / 5 == 0.8, not [], nothing is None, f"{'go':<12}|", f"{9} of {10}", {("a", "b"): 1}[("a", "b")], {}.get(("a", "b"), 0), sorted({"x": 1, "y": 3}.items(), key=lambda item: -item[1])],
                         [[["monday", "teacher-large", ["refund"]]], True, False, True, True, True, "go          |", "9 of 10", 1, 0, [("y", 3), ("x", 1)]], "a triple gives three names in the line of the loop, and a pair can be the key of a dictionary")

    def test_what_shipped_checks_the_name_and_the_name_never_changed(self):
        self.assertEqual([same_name(name) for day, name, labels in PARTS], [True, True, True, True], "the name is the same on all four days, so as shipped every part runs")
        self.assertEqual([same_name("teacher-large"), same_name("teacher-large-2"), same_name("Teacher-large"), same_name("")], [True, False, False, False])

    def test_same_counts_the_places_where_both_lists_have_the_same_label(self):
        self.assertEqual([same(CANARY, labels) for labels in LABELS], [10, 9, 6, 6])
        self.assertEqual([same([], []), same(["refund"], ["billing"]), same(["refund", "billing"], ["billing", "refund"]), same(["refund", "billing"], ["refund", "billing"]), same(CANARY, CANARY), same(("a", "b"), ["a", "c"])],
                         [0, 0, 0, 2, 10, 1], "the labels are compared place by place: the same labels in another order are not the same")
        for labels in LABELS + [CANARY, list(reversed(CANARY))]:
            self.assertEqual([same(CANARY, labels), same(labels, CANARY)], [same_another_way(CANARY, labels)] * 2)

    def test_same_refuses_two_lists_of_different_lengths(self):
        for before, now in ((CANARY, CANARY[:9]), (CANARY[:9], CANARY), (["refund"], []), ([], ["refund"])):
            with self.assertRaises(ValueError):
                same(before, now)
        self.assertEqual(sum(1 for old, new in zip(CANARY, CANARY[:9]) if old == new), 9, "without strict the nine places that both lists have would count as 9 same labels, and the missing label would not show")

    def test_goes_on_from_the_limit_and_refuses_an_empty_canary(self):
        self.assertEqual([goes_on(CANARY, labels, LIMIT) for labels in LABELS], [True, True, False, False])
        eight = CANARY[:8] + ["other", "other"]
        seven = CANARY[:7] + ["other", "other", "other"]
        self.assertEqual([goes_on(CANARY, eight, LIMIT), goes_on(CANARY, seven, LIMIT), goes_on(CANARY, LABELS[1], 1.0), goes_on(CANARY, CANARY, 1.0), goes_on(CANARY, LABELS[2], 0.0), goes_on(CANARY, LABELS[2], 0.6), goes_on(["a", "b", "c", "d", "e"], ["a", "b", "c", "d", "x"], 0.8)],
                         [True, False, False, True, True, True, True], "exactly at the limit the run goes on: 8 of 10, and 4 of 5")
        with self.assertRaises(ValueError) as caught:
            goes_on([], [], LIMIT)
        self.assertEqual(str(caught.exception), "the canary set is empty")
        with self.assertRaises(ValueError):
            goes_on(CANARY, CANARY[:5], LIMIT)

    def test_as_shipped_all_four_parts_run_and_by_the_rule_the_run_stops_before_wednesday(self):
        shipped = [same_name(name) for day, name, labels in PARTS]
        ruled = [goes_on(CANARY, labels, LIMIT) for labels in LABELS]
        self.assertEqual([shipped, ruled, DAYS[ruled.index(False)], ruled.index(False), sum(1 for was, now in zip(shipped, ruled) if was and not now)], [[True] * 4, [True, True, False, False], "wednesday", 2, 2],
                         "as shipped two parts run after the canary fell under the limit; by the rule the run stops before the third part, after two")

    def test_the_labels_that_changed_on_wednesday_are_the_four_refund_tickets(self):
        differs = [[place for place in range(10) if CANARY[place] != labels[place]] for labels in LABELS]
        self.assertEqual(differs, [[], [5], [0, 3, 6, 9], [0, 2, 3, 6]])
        self.assertEqual([[CANARY[place] for place in differs[2]], [LABELS[2][place] for place in differs[2]], [(CANARY[place], LABELS[1][place]) for place in differs[1]], [(CANARY[place], LABELS[3][place]) for place in differs[3]]],
                         [["refund"] * 4, ["billing"] * 4, [("login", "billing")], [("refund", "billing"), ("login", "order"), ("refund", "billing"), ("refund", "billing")]],
                         "on tuesday one label differs, as a teacher that is not perfectly repeatable gives now and then; on wednesday every refund ticket is filed under billing")

    def test_the_table_in_the_output_is_the_one_made_another_way(self):
        lines = expected("expected-output.txt").splitlines()
        self.assertEqual([lines[0], lines[2].split(), len(lines), lines[-1]], ["10 canary tickets, labeled again before each part of the run; the run goes on when at least 0.8 of the labels are the same", ["part", "teacher", "as", "shipped", "same", "labels", "by", "the", "rule"], 12, "OK"])
        for row, (day, name, labels) in zip(lines[3:7], PARTS):
            count = same_another_way(CANARY, labels)
            self.assertEqual(row.split(), [day, name, "go" if name == "teacher-large" else "stop", str(count), "of", "10", "go" if count * 10 >= 8 * len(CANARY) else "stop"])
        self.assertEqual(lines[8:10], ["as shipped: 4 of 4 parts run, 2 of them after the canary fell under the limit", "by the rule: the run stops before wednesday, after 2 of 4 parts"])

    def test_the_rule_has_its_limits(self):
        two = list(CANARY)
        two[0] = two[3] = "billing"
        self.assertEqual([same(CANARY, two), goes_on(CANARY, two, LIMIT)], [8, True], "a change that touches two tickets in ten passes under this limit")
        self.assertEqual([goes_on(CANARY, CANARY, LIMIT), same_name("teacher-large-2")], [True, False], "the canary says whether the labels changed, and not which model answers: another model that gives the same labels goes on")
        self.assertEqual([goes_on(CANARY, LABELS[1], LIMIT), goes_on(CANARY[:5], CANARY[:4] + ["billing"], LIMIT)], [True, True], "one label that differs now and then passes, with ten tickets and with five")
        self.assertEqual(goes_on(["login"] * 4, ["login", "login", "login", "billing"], LIMIT), False, "with four tickets one label that differs stops the run: 3 of 4 is under 0.8")

    def test_inputs_are_not_modified(self):
        before = (list(CANARY), [(day, name, list(labels)) for day, name, labels in PARTS])
        for day, name, labels in PARTS:
            same(CANARY, labels)
            goes_on(CANARY, labels, LIMIT)
            same_name(name)
        self.assertEqual([(CANARY, PARTS), len(before[1])], [before, 4])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its moved replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def moved(before, now):")
        end = source.index('if __name__ == "__main__":')
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: a label that became two other labels makes two entries: 2; got 1\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual(starter.moved(starter.CANARY, starter.TODAY), {"refund": 3, "login": 1}, "as shipped the count says which labels changed, and not what they became")

    def test_starter_check_catches_a_version_that_counts_the_labels_that_stayed(self):
        body = '''def moved(before, now):
    counts = {}
    for old, new in zip(before, now, strict=True):
        counts[(old, new)] = counts.get((old, new), 0) + 1
    return counts'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a label that stayed is not counted: 1 entry; got 2")

    def test_starter_check_catches_a_version_that_puts_the_new_label_first(self):
        body = '''def moved(before, now):
    counts = {}
    for old, new in zip(before, now, strict=True):
        if old != new:
            counts[(new, old)] = counts.get((new, old), 0) + 1
    return counts'''
        self.assertEqual(self.first_line_of(body), "NOT OK: the key is what the label was, and then what it became; got {('billing', 'refund'): 1}")

    def test_starter_check_catches_a_version_that_joins_the_two_labels_into_one_text(self):
        body = '''def moved(before, now):
    counts = {}
    for old, new in zip(before, now, strict=True):
        if old != new:
            key = f"{old} to {new}"
            counts[key] = counts.get(key, 0) + 1
    return counts'''
        self.assertEqual(self.first_line_of(body), "NOT OK: the key is what the label was, and then what it became; got {'refund to billing': 1}")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def moved(before, now):
    counts = {}
    for old, new in zip(before, now, strict=True):
        if old == new:
            continue
        pair = (old, new)
        if pair not in counts:
            counts[pair] = 0
        counts[pair] += 1
    return counts'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_counts_the_changed_labels_by_what_they_were_and_what_they_became(self):
        moved = practice_answer.moved
        self.assertEqual([moved(practice_answer.CANARY, practice_answer.TODAY), [moved(CANARY, labels) for labels in LABELS]],
                         [{("refund", "billing"): 3, ("login", "order"): 1}, [{}, {("login", "billing"): 1}, {("refund", "billing"): 4}, {("refund", "billing"): 3, ("login", "order"): 1}]])
        self.assertEqual([moved([], []), moved(["refund", "refund"], ["billing", "order"]), moved(["refund", "login"], ["refund", "order"]), moved(["a", "b"], ["b", "a"])],
                         [{}, {("refund", "billing"): 1, ("refund", "order"): 1}, {("login", "order"): 1}, {("a", "b"): 1, ("b", "a"): 1}])
        for labels in LABELS + [list(reversed(CANARY))]:
            counts = moved(CANARY, labels)
            self.assertEqual([counts, sum(counts.values())], [dict(collections.Counter((old, new) for old, new in zip(CANARY, labels) if old != new)), len(CANARY) - same(CANARY, labels)], "every label is either the same or in one pair")
        with self.assertRaises(ValueError):
            moved(CANARY, CANARY[:9])

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def moved(before, now):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        self.assertIn("            counts[old] = counts.get(old, 0) + 1\n", source)
        self.assertEqual([practice_answer.CANARY, practice_answer.TODAY, starter.CANARY, starter.TODAY], [CANARY, LABELS[3], CANARY, LABELS[3]], "the practice has the canary of the worked example and its labels of thursday")


def derive_trace():
    """Everything the animation shows, from the real functions: each part
    with the name of the teacher, its labels for the canary tickets, the
    places that differ, the count of same labels, and both decisions; where
    the run stops; and the practice variation."""
    rows = []
    for day, name, labels in PARTS:
        rows.append({"day": day, "name": name, "labels": labels, "differs": [place for place in range(len(CANARY)) if CANARY[place] != labels[place]],
                     "same": same(CANARY, labels), "shipped": same_name(name), "goes": goes_on(CANARY, labels, LIMIT)})
    stopped = [row["day"] for row in rows if not row["goes"]][0]
    ran = [row["goes"] for row in rows].index(False)
    moved = practice_answer.moved(practice_answer.CANARY, practice_answer.TODAY)
    as_shipped = starter.moved(starter.CANARY, starter.TODAY)
    return {"canary": CANARY, "limit": LIMIT, "name": NAME, "rows": rows, "stopped": stopped, "ran": ran, "late": sum(1 for row in rows if row["shipped"] and not row["goes"]),
            "practice": {"changed": sum(moved.values()), "moved": [[old, new, count] for (old, new), count in sorted(moved.items(), key=lambda item: -item[1])],
                         "shipped": [[old, count] for old, count in sorted(as_shipped.items(), key=lambda item: -item[1])]}}


class AnimationFixtures(unittest.TestCase):
    def test_canary_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "canary.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"name": NAME, "canary": CANARY, "parts": [[day, name, labels] for day, name, labels in PARTS], "limit": LIMIT, "practice": {"today": practice_answer.TODAY}})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        rows = trace["rows"]
        self.assertEqual([[row["day"] for row in rows], [row["same"] for row in rows], [row["shipped"] for row in rows], [row["goes"] for row in rows], [row["differs"] for row in rows], trace["stopped"], trace["ran"], trace["late"]],
                         [DAYS, [10, 9, 6, 6], [True] * 4, [True, True, False, False], [[], [5], [0, 3, 6, 9], [0, 2, 3, 6]], "wednesday", 2, 2])
        self.assertEqual(trace["practice"], {"changed": 4, "moved": [["refund", "billing", 3], ["login", "order", 1]], "shipped": [["refund", 3], ["login", 1]]})


if __name__ == "__main__":
    unittest.main()

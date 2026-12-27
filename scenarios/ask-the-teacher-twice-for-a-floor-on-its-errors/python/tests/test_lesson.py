"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the twenty tickets of the lesson and on small inputs made for
one purpose each. The same functions on a seeded teacher that is asked
nine times about 6,000 tickets are measured in test_measurements.py."""
import collections
import json
import random
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone
from trace_support import derive_trace
from ask_twice import practice_answer, starter
from ask_twice.solution import BY_HAND, FIRST, SECOND, by_count, differing, hidden, right_as_shipped, told, wavering, wrong, wrong_at_least


def refused(function, *lists):
    """The message of the ValueError that a function raises, and an empty text when it raises none."""
    try:
        function(*lists)
    except ValueError as error:
        return str(error)
    return ""


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twenty_tickets_with_two_askings_and_a_label_by_hand(self):
        places = [place for place in range(len(FIRST)) if FIRST[place] != SECOND[place]]
        twice_wrong = [place for place in range(len(FIRST)) if FIRST[place] == SECOND[place] and FIRST[place] != BY_HAND[place]]
        self.assertEqual([len(FIRST), len(SECOND), len(BY_HAND), sorted(set(FIRST + SECOND + BY_HAND)), places, [(FIRST[place], SECOND[place], BY_HAND[place]) for place in places], twice_wrong,
                          [(FIRST[place], BY_HAND[place]) for place in twice_wrong]],
                         [20, 20, 20, ["access", "billing", "bug", "refund"], [5, 7, 17], [("billing", "refund", "refund"), ("access", "bug", "access"), ("refund", "billing", "billing")], [2, 9, 13, 15],
                          [("billing", "refund"), ("billing", "refund"), ("access", "bug"), ("billing", "refund")]],
                         "three tickets got two labels, and for each of them one of the two is the label by hand; four tickets got the same wrong label twice, three of them a refund that was filed under billing")

    def test_the_python_constructs_do_what_the_page_says(self):
        seen = []
        for one, two in zip(["a", "b"], ["a", "c"], strict=True):
            seen.append((one, two, one != two))
        counts = {}
        for key in ["x", "y", "x"]:
            counts[key] = counts.get(key, 0) + 1
        inner = []
        for (one, two), count in [(("a", "b"), 2)]:
            inner.append((one, two, count))
        self.assertEqual([seen, list(zip(["a", "b"], ["c"])), refused(lambda: list(zip(["a", "b"], ["c"], strict=True))) != "", tuple(sorted(("refund", "billing"))), tuple(sorted(("billing", "refund"))),
                          {("a", "b"): 1}[("a", "b")], counts, sorted([(("c", "d"), 1), (("a", "b"), 1), (("e", "f"), 3)], key=by_count), by_count((("a", "b"), 2)), inner, f"{0.075:.1%}", f"{17 / 20:.1%}", f"{5 / 60:.1%}",
                          ("a", "b", "a").count("a"), list(zip(*[["a", "b"], ["c", "d"], ["e", "f"]])), 17 / 20 == 0.85, 3 / 40 == 0.075],
                         [[("a", "a", False), ("b", "c", True)], [("a", "c")], True, ("billing", "refund"), ("billing", "refund"), 1, {"x": 2, "y": 1}, [(("e", "f"), 3), (("a", "b"), 1), (("c", "d"), 1)], (-2, ("a", "b")),
                          [("a", "b", 2)], "7.5%", "85.0%", "8.3%", 2, [("a", "c", "e"), ("b", "d", "f")], True, True],
                         "zip walks two lists together, and with strict=True it refuses lists of two lengths where plain zip stops at the shorter one; a sorted pair is the same key whichever label came first; "
                         "a key with a minus sign puts the largest count first; .1% prints a share as a percentage; zip with a star gives the labels of one ticket at a time")

    def test_as_shipped_the_tickets_with_the_same_label_twice_are_taken_for_right(self):
        self.assertEqual([right_as_shipped(FIRST, SECOND), right_as_shipped(FIRST, FIRST), right_as_shipped(["a", "b"], ["b", "a"]), right_as_shipped(["a", "b", "c", "d"], ["a", "b", "c", "x"]), right_as_shipped(BY_HAND, BY_HAND),
                          (len(FIRST) - wrong(FIRST, BY_HAND)) / len(FIRST), right_as_shipped(["wrong", "wrong"], ["wrong", "wrong"])],
                         [0.85, 1.0, 0.0, 0.75, 1.0, 0.7, 1.0],
                         "17 of 20 tickets got the same label twice, and the plan called that 85 percent right; by hand the first asking is right for 70 percent. A teacher that gives the same wrong label twice is right all the time, as shipped")
        with self.assertRaises(ZeroDivisionError):
            right_as_shipped([], [])

    def test_the_tickets_that_differ_are_a_floor_under_the_wrong_labels(self):
        self.assertEqual([differing(FIRST, SECOND), wrong_at_least(FIRST, SECOND), differing(FIRST, FIRST), wrong_at_least(FIRST, FIRST), differing(["a", "b"], ["b", "a"]), wrong_at_least(["a", "b"], ["b", "a"]), differing([], []),
                          differing(["a"], ["a"]), differing(["a"], ["b"]), wrong_at_least(["a", "b", "c", "d"], ["a", "b", "c", "x"]), differing(SECOND, FIRST), wrong(FIRST, BY_HAND) + wrong(SECOND, BY_HAND),
                          differing(["Billing", "bug"], ["billing", "bug"]), wavering(["Billing"], ["billing"]), wrong(["Billing"], ["billing"])],
                         [3, 0.075, 0, 0.0, 2, 0.5, 0, 0, 1, 0.125, 3, 11, 1, [(("Billing", "billing"), 1)], 1],
                         "three tickets differ, so at least 3 of the 40 labels are wrong; by hand 11 are. Two askings that differ everywhere are wrong for half of their labels at the least, and no more is known. "
                         "Labels are compared as they are: a capital letter makes another label")
        with self.assertRaises(ZeroDivisionError):
            wrong_at_least([], [])
        # On seeded askings the floor never fails: no fewer labels are wrong than tickets differ, whatever the right labels are.
        rng = random.Random(1491)
        labels = ["billing", "refund", "access", "bug"]
        for round_ in range(500):
            size = 1 + int(rng.random() * 12)
            true = [labels[int(rng.random() * 4)] for _ in range(size)]
            first = [label if rng.random() < 0.6 else labels[int(rng.random() * 4)] for label in true]
            second = [label if rng.random() < 0.6 else labels[int(rng.random() * 4)] for label in true]
            count = differing(first, second)
            self.assertEqual([count, count <= wrong(first, true) + wrong(second, true), wrong_at_least(first, second)], [sum(1 for place in range(size) if first[place] != second[place]), True, count / (2 * size)], f"round {round_}")
        # And it is the best that two askings can say: with the first asking as the right labels, as many labels are wrong as tickets differ.
        self.assertEqual(wrong(FIRST, FIRST) + wrong(SECOND, FIRST), differing(FIRST, SECOND))

    def test_wavering_names_the_pairs_of_labels_the_most_frequent_first(self):
        self.assertEqual([wavering(FIRST, SECOND), wavering(SECOND, FIRST), wavering(FIRST, FIRST), wavering(["b", "a", "b", "c"], ["a", "b", "c", "b"]), wavering(["x", "a"], ["y", "b"]), wavering(["b", "b", "x"], ["a", "a", "y"]),
                          told(wavering(FIRST, SECOND)), told([]), told([(("a", "b"), 1)]), sum(count for pair, count in wavering(FIRST, SECOND))],
                         [[(("billing", "refund"), 2), (("access", "bug"), 1)], [(("billing", "refund"), 2), (("access", "bug"), 1)], [], [(("a", "b"), 2), (("b", "c"), 2)], [(("a", "b"), 1), (("x", "y"), 1)],
                          [(("a", "b"), 2), (("x", "y"), 1)], "billing and refund (2), access and bug (1)", "", "a and b (1)", 3],
                         "a pair is the same pair whichever label came first, the pair with the most tickets comes first, and pairs with as many tickets come by name; the counts add up to the tickets that differ")

    def test_wrong_and_hidden_count_against_the_labels_by_hand(self):
        self.assertEqual([wrong(FIRST, BY_HAND), wrong(SECOND, BY_HAND), wrong(BY_HAND, BY_HAND), wrong([], []), wrong(["a", "b"], ["b", "a"]), hidden(FIRST, SECOND, BY_HAND), hidden(FIRST, FIRST, BY_HAND), hidden(BY_HAND, BY_HAND, BY_HAND),
                          hidden(["a", "a", "a"], ["a", "b", "a"], ["b", "b", "a"]), hidden([], [], []),
                          2 * hidden(FIRST, SECOND, BY_HAND) + sum((FIRST[place] != BY_HAND[place]) + (SECOND[place] != BY_HAND[place]) for place in range(20) if FIRST[place] != SECOND[place])],
                         [6, 5, 0, 0, 2, 4, 6, 0, 1, 0, 11],
                         "by hand the first asking is wrong six times and the second five times; four tickets got the same wrong label twice, which is 8 of the 11 wrong labels, and the other 3 are in the tickets that differ")

    def test_two_askings_of_different_lengths_are_refused(self):
        self.assertTrue(all(refused(function, ["a", "b"], ["a"]) != "" for function in (differing, right_as_shipped, wrong_at_least, wavering, wrong)))
        self.assertNotEqual(refused(hidden, ["a", "b"], ["a", "b"], ["a"]), "")
        self.assertNotEqual(refused(hidden, ["a"], ["a", "b"], ["a", "b"]), "")
        self.assertEqual([refused(differing, ["a"], ["a"]), refused(wavering, ["a"], ["b"]), refused(hidden, ["a"], ["a"], ["a"])], ["", "", ""], "a label that is missing would move every later label to another ticket, so it stops the count")

    def test_inputs_are_not_modified(self):
        first, second, by_hand = list(FIRST), list(SECOND), list(BY_HAND)
        differing(FIRST, SECOND)
        right_as_shipped(FIRST, SECOND)
        wrong_at_least(FIRST, SECOND)
        wavering(FIRST, SECOND)
        wrong(FIRST, BY_HAND)
        hidden(FIRST, SECOND, BY_HAND)
        self.assertEqual([FIRST, SECOND, BY_HAND], [first, second, by_hand])


class PracticeVariation(unittest.TestCase):
    # The answer of the practice variation, as text: each wrong version below is this text with one part changed.
    ANSWER = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8").split("# --- answer begins ---\n")[1].split("# --- answer ends ---")[0].rstrip()
    LINE = "        count += len(labels) - most"

    def edited_starter(self, body):
        """The starter with its at_least_wrong replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def at_least_wrong(askings):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: the function says that at least 3 of the 60 labels are wrong; all labels of a ticket but the most frequent one are wrong, which makes 5\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.at_least_wrong([list(starter.FIRST), list(starter.SECOND), list(starter.THIRD)]), starter.at_least_wrong([["a"], ["a"], ["b"]]), starter.at_least_wrong([["a"], ["b"]])], [3, 0, 1],
                         "as shipped the practice file looks at the first two askings and at nothing else")

    def test_starter_check_catches_a_version_that_counts_the_neighbors_that_differ(self):
        body = '''def at_least_wrong(askings):
    count = 0
    for labels in zip(*askings, strict=True):
        for place in range(1, len(labels)):
            if labels[place] != labels[place - 1]:
                count += 1
    return count'''
        self.assertEqual(self.first_line_of(body), "NOT OK: the function says that at least 6 of the 60 labels are wrong; all labels of a ticket but the most frequent one are wrong, which makes 5")

    def test_starter_check_catches_a_version_written_for_three_askings_alone(self):
        self.assertEqual(self.first_line_of(self.ANSWER.replace(self.LINE, "        count += 3 - most")), "NOT OK: for two askings the function says 23, and 3 tickets differ; it has to count for any number of askings")

    def test_starter_check_catches_a_version_that_counts_one_for_every_ticket_that_is_not_of_one_mind(self):
        self.assertEqual(self.first_line_of(self.ANSWER.replace(self.LINE, "        if most < len(labels):\n            count += 1")),
                         "NOT OK: a ticket with three different labels counts 1; at most one of the three is right, so two are wrong")

    def test_starter_check_catches_a_version_that_counts_the_different_labels(self):
        self.assertEqual(self.first_line_of(self.ANSWER.replace(self.LINE, "        count += len(set(labels)) - 1")),
                         "NOT OK: a ticket with two labels twice each counts 1; at most one of the two labels is right, so two of the four are wrong")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def at_least_wrong(askings):
    count = 0
    for place in range(len(askings[0])):
        seen = {}
        for asking in askings:
            seen[asking[place]] = seen.get(asking[place], 0) + 1
        count += len(askings) - max(seen.values())
    return count'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"), "a dictionary of counts for every ticket, and its largest value")
        short = run_source_alone(self.edited_starter("def at_least_wrong(askings):\n    return sum(len(labels) - max(labels.count(label) for label in labels) for labels in zip(*askings))"))
        self.assertEqual([short.returncode, short.stdout.replace("\r\n", "\n")], [0, expected("expected-practice-output.txt")], "the same in one line")

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_counts_all_labels_of_a_ticket_but_the_most_frequent_one(self):
        count = practice_answer.at_least_wrong
        three = [list(practice_answer.FIRST), list(practice_answer.SECOND), list(practice_answer.THIRD)]
        kept = [list(asking) for asking in three]
        self.assertEqual([count(three), count(three[:2]), count(three[:1]), count([]), count([["a"], ["b"], ["c"]]), count([["a"], ["a"], ["b"], ["b"]]), count([["a", "x"], ["a", "y"], ["b", "x"]]), count([["a"], ["a"], ["a"]]),
                          count([["a"], ["b"], ["b"], ["b"], ["c"]]), three, refused(count, [["a", "b"], ["a"]]) != "", practice_answer.differing(practice_answer.FIRST, practice_answer.SECOND)],
                         [5, 3, 0, 0, 2, 2, 2, 0, 2, kept, True, 3],
                         "five of the sixty labels of three askings, three of the forty of two, and none of one asking: of the labels of a ticket only the most frequent one can be right")
        # On seeded askings the floor is the fewest wrong labels that any choice of right labels leaves, and so it never fails.
        rng = random.Random(1492)
        labels = ["billing", "refund", "access", "bug"]
        for round_ in range(300):
            size, askings_ = 1 + int(rng.random() * 8), 1 + int(rng.random() * 5)
            true = [labels[int(rng.random() * 4)] for _ in range(size)]
            askings = [[label if rng.random() < 0.6 else labels[int(rng.random() * 4)] for label in true] for _ in range(askings_)]
            least = sum(min(sum(1 for asking in askings if asking[place] != guess) for guess in labels) for place in range(size))
            wrong_ = sum(1 for asking in askings for place in range(size) if asking[place] != true[place])
            self.assertEqual([count(askings), count(askings) <= wrong_, count(askings)], [least, True, sum(askings_ - collections.Counter(asking[place] for asking in askings).most_common(1)[0][1] for place in range(size))], f"round {round_}")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        def outside(name, start_mark, end_mark):
            source = (PACKAGE / name).read_text(encoding="utf-8")
            body = source.split('"""', 2)[2]
            return body[:body.index(start_mark)], body[body.index(end_mark) + len(end_mark):]

        before_answer, after_answer = outside("practice_answer.py", "# --- answer begins ---\n", "# --- answer ends ---\n")
        before_starter, after_starter = outside("starter.py", "def at_least_wrong(askings):", "    return differing(askings[0], askings[1])\n")
        self.assertEqual([before_answer, after_answer], [before_starter, after_starter])
        worked = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        body = worked[worked.index("def differing("):]
        self.assertIn(body[:body.index("\n\n\n")], before_starter, "differing of the practice file is differing of the worked example")
        self.assertEqual([starter.FIRST, starter.SECOND, practice_answer.THIRD, [place for place in range(20) if starter.THIRD[place] != starter.FIRST[place]]], [FIRST, SECOND, starter.THIRD, [4, 5, 12, 17]],
                         "the practice file has the two askings of the worked example and a third one, which differs from the first for four tickets")


class Fixtures(unittest.TestCase):
    def test_askings_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "askings.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"first": FIRST, "second": SECOND, "byHand": BY_HAND, "third": starter.THIRD})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        self.assertEqual(trace, json.loads(json.dumps(derive_trace())))
        self.assertEqual([trace["tickets"], trace["differing"], trace["shipped"], trace["floor"], trace["pairs"], trace["wrong"], trace["practice"]["shipped"], trace["practice"]["answer"]],
                         [20, 3, 0.85, 0.075, [[["billing", "refund"], 2], [["access", "bug"], 1]], {"first": 6, "second": 5, "hidden": 4}, {"count": 3, "two": 3}, {"count": 5, "two": 3}])


if __name__ == "__main__":
    unittest.main()

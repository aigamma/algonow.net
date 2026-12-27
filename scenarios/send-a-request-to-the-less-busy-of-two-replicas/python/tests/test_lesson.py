"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the report of the lesson and on small inputs made for one
purpose each. The same functions in a seeded run of replicas behind
balancers are measured in test_measurements.py."""
import json
import random
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone
from trace_support import derive_trace, draws
from two_choices import practice_answer, starter
from two_choices.solution import BURST, REPORT, SEED, as_shipped, by_the_rule, least_of_all, less_busy, loads, told, two_at_random

DRAWN = [("r2", "r1"), ("r3", "r1"), ("r3", "r2"), ("r1", "r3"), ("r1", "r3"), ("r1", "r2"), ("r2", "r4"), ("r1", "r2")]


class Scripted:
    """A generator that gives the numbers it was handed, one after another, and counts how many were asked for."""

    def __init__(self, numbers):
        self.numbers = list(numbers)
        self.asked = 0

    def random(self):
        self.asked += 1
        return self.numbers[self.asked - 1]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_a_report_of_four_replicas_and_a_burst_of_eight(self):
        self.assertEqual([REPORT, list(REPORT), BURST, SEED, sum(REPORT.values()), min(REPORT.values()), sorted(REPORT.values())], [{"r1": 2, "r2": 0, "r3": 3, "r4": 1}, ["r1", "r2", "r3", "r4"], 8, 7, 6, 0, [0, 1, 2, 3]],
                         "four replicas that hold 2, 0, 3, and 1 requests by the report, no two the same, and eight requests before the next report")

    def test_the_python_constructs_do_what_the_page_says(self):
        one, two = random.Random(7), random.Random(7)
        first = [one.random() for _ in range(5)]
        copy = dict(REPORT)
        copy["r1"] += 5
        pair = ("r3", "r1")
        left, right = pair
        self.assertEqual([min({"a": 2, "b": 0, "c": 0}, key={"a": 2, "b": 0, "c": 0}.get), min(["pear", "fig", "plum"], key=len), min({"a": 2, "b": 0}), first == [two.random() for _ in range(5)], all(0 <= number < 1 for number in first),
                          first[:2] == draws(2), random.Random(8).random() == first[0], [int(number * 4) for number in (0.0, 0.24, 0.25, 0.5, 0.999)], REPORT["r1"], copy["r1"], max(REPORT.values()), sorted({"b": 1, "a": 2}), left, right,
                          f"{'r1'} {2}", ", ".join(["r1 2", "r2 0"]), ["r2"] * 3],
                         ["b", "fig", "a", True, True, True, False, [0, 0, 1, 2, 3], 2, 7, 3, ["a", "b"], "r3", "r1", "r1 2", "r1 2, r2 0", ["r2", "r2", "r2"]],
                         "min with a key gives the first item whose key is the smallest, and without a key it compares the names; a generator with the same seed gives the same numbers again, each from 0 up to 1; "
                         "int of a number times 4 is a place from 0 to 3; dict makes a copy of a dictionary of numbers that can be changed alone")

    def test_as_shipped_every_request_of_a_burst_goes_to_the_same_replica(self):
        sends = as_shipped(REPORT, BURST)
        self.assertEqual([sends, loads(REPORT, sends), least_of_all(REPORT), least_of_all({"a": 1, "b": 0, "c": 0}), least_of_all({"c": 0, "b": 0}), least_of_all({"a": 5}), as_shipped(REPORT, 0), as_shipped({"x": 9, "y": 4}, 3)],
                         [["r2"] * 8, {"r1": 2, "r2": 8, "r3": 3, "r4": 1}, "r2", "b", "c", "a", [], ["y", "y", "y"]],
                         "the report does not change while the burst comes in, so the least busy replica of the report gets all eight requests and ends with 8, where the others hold 2, 3, and 1")

    def test_two_at_random_gives_two_different_replicas_from_two_numbers(self):
        names = ["r1", "r2", "r3", "r4"]
        script = Scripted([0.0, 0.0, 0.0, 0.99, 0.3, 0.0, 0.3, 0.34, 0.99, 0.0, 0.99, 0.99, 0.5, 0.5])
        pairs = [two_at_random(names, script) for _ in range(7)]
        lone = Scripted([0.7, 0.2])
        self.assertEqual([pairs, script.asked, two_at_random(["a", "b"], Scripted([0.9, 0.9])), two_at_random(["a", "b"], Scripted([0.1, 0.1])), names, two_at_random(["a"], lone), lone.asked,
                          by_the_rule({"a": 4}, 3, random.Random(SEED)), loads({"a": 4}, by_the_rule({"a": 4}, 3, random.Random(SEED))[1])],
                         [[("r1", "r2"), ("r1", "r4"), ("r2", "r1"), ("r2", "r3"), ("r4", "r1"), ("r4", "r3"), ("r3", "r2")], 14, ("b", "a"), ("a", "b"), ["r1", "r2", "r3", "r4"], ("a", "a"), 1,
                          ([("a", "a")] * 3, ["a", "a", "a"]), {"a": 7}],
                         "the first number picks one of the four, and the second picks one of the three others in their order; two numbers are drawn for a pair, and the list of names is left as it was. "
                         "A replica that is alone is picked twice, with one number, so a fleet of one still gets its requests")
        # Over many draws every ordered pair comes about as often, and the two are never the same.
        rng = random.Random(1461)
        counts = {}
        for _ in range(12000):
            pair = two_at_random(names, rng)
            self.assertNotEqual(pair[0], pair[1])
            counts[pair] = counts.get(pair, 0) + 1
        self.assertEqual([len(counts), all(880 < count < 1120 for count in counts.values())], [12, True], f"{sorted(counts.values())}")

    def test_less_busy_is_the_one_with_fewer_requests_in_the_report(self):
        self.assertEqual([less_busy(REPORT, "r1", "r2"), less_busy(REPORT, "r2", "r1"), less_busy(REPORT, "r3", "r4"), less_busy(REPORT, "r4", "r3"), less_busy({"a": 1, "b": 1}, "a", "b"), less_busy({"a": 1, "b": 1}, "b", "a"),
                          less_busy({"a": 0, "b": 7, "c": 0}, "b", "c"), [less_busy(REPORT, first, second) for first, second in DRAWN]],
                         ["r2", "r2", "r4", "r4", "a", "b", "c", ["r2", "r1", "r2", "r1", "r1", "r2", "r2", "r2"]],
                         "of two replicas the one with fewer requests in the report, whichever was drawn first; when both have as many, the first of the two")

    def test_by_the_rule_a_burst_goes_to_the_replicas_that_were_drawn_and_no_other(self):
        drawn, sends = by_the_rule(REPORT, BURST, random.Random(SEED))
        again = by_the_rule(REPORT, BURST, random.Random(SEED))
        other = by_the_rule(REPORT, BURST, random.Random(SEED + 1))
        held = loads(REPORT, sends)
        self.assertEqual([drawn, sends, held, max(held.values()), again == (drawn, sends), other == (drawn, sends), sum(1 for pair in drawn if "r2" in pair), sends.count("r2"), sends.count("r3"), sum(1 for pair in drawn if "r3" in pair),
                          by_the_rule(REPORT, 0, random.Random(SEED)), by_the_rule({"b": 5, "a": 1}, 2, Scripted([0.9, 0.0, 0.0, 0.0])), by_the_rule({"a": 1, "b": 1}, 2, Scripted([0.0, 0.0, 0.9, 0.0]))],
                         [DRAWN, ["r2", "r1", "r2", "r1", "r1", "r2", "r2", "r2"], {"r1": 5, "r2": 5, "r3": 3, "r4": 1}, 5, True, False, 5, 5, 0, 4, ([], []), ([("b", "a"), ("a", "b")], ["a", "a"]),
                          ([("a", "b"), ("b", "a")], ["a", "b"])],
                         "r2, with no request in the report, is drawn for five of the eight requests and gets those five; r3, with the most, is drawn four times and gets none. The busiest replica holds 5 after the burst, where it held 8 as shipped")
        # With two replicas both are drawn for every request, so the rule sends what shipped sends.
        for seed in range(100):
            self.assertEqual(by_the_rule({"r1": 1, "r2": 0}, 8, random.Random(seed))[1], as_shipped({"r1": 1, "r2": 0}, 8), f"seed {seed}")
        # Every request goes to one of the two replicas that were drawn for it, and to the one that the report calls the less busy.
        rng = random.Random(1462)
        for round_ in range(200):
            report = {f"r{place}": int(rng.random() * 6) for place in range(2 + int(rng.random() * 6))}
            burst = int(rng.random() * 12)
            pairs, went = by_the_rule(report, burst, random.Random(round_))
            self.assertEqual([len(pairs), len(went)], [burst, burst], f"round {round_}")
            for (first, second), target in zip(pairs, went):
                self.assertTrue(target in (first, second) and report[target] == min(report[first], report[second]) and first != second, f"round {round_}")

    def test_loads_adds_the_sends_to_the_report_and_told_writes_them_in_one_line(self):
        self.assertEqual([loads(REPORT, []), loads(REPORT, ["r4", "r4", "r1"]), loads(REPORT, []) is REPORT, told(REPORT), told({"b": 1, "a": 12}), told({}), sum(loads(REPORT, ["r1"] * 5).values())],
                         [REPORT, {"r1": 3, "r2": 0, "r3": 3, "r4": 3}, False, "r1 2, r2 0, r3 3, r4 1", "a 12, b 1", "", 11])

    def test_inputs_are_not_modified(self):
        report = dict(REPORT)
        sends = as_shipped(REPORT, BURST)
        by_the_rule(REPORT, BURST, random.Random(SEED))
        loads(REPORT, sends)
        least_of_all(REPORT)
        less_busy(REPORT, "r1", "r2")
        told(REPORT)
        self.assertEqual([REPORT, sends], [report, ["r2"] * 8])


class PracticeVariation(unittest.TestCase):
    # The answer of the practice variation, as text: each wrong version below is this text with one part changed.
    ANSWER = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8").split("# --- answer begins ---\n")[1].split("# --- answer ends ---")[0].rstrip()

    def edited_starter(self, body):
        """The starter with its less_busy replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def less_busy(report, sent, first, second):")
        end = source.index("def by_the_rule(report, burst, rng):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: the report gives r2 no request, and this balancer has sent it 2 since; with them r2 holds 2, more than the 1 of r1\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        drawn, sends = starter.by_the_rule(starter.REPORT, starter.BURST, random.Random(starter.SEED))
        nothing = {"a": 0, "b": 0}
        self.assertEqual([drawn, sends, starter.loads(starter.REPORT, sends), starter.less_busy({"a": 1, "b": 1}, nothing, "b", "a"), starter.less_busy({"a": 1, "b": 1}, nothing, "a", "b"), starter.less_busy({"a": 1, "b": 0}, {"a": 0, "b": 9}, "a", "b")],
                         [DRAWN, ["r2", "r1", "r2", "r1", "r1", "r2", "r2", "r2"], {"r1": 5, "r2": 5, "r3": 3, "r4": 1}, "b", "a", "b"],
                         "as shipped the practice file sends the burst where the worked example sends it: what was sent since the report does not count, and the first of the two wins a tie")

    def test_starter_check_catches_a_version_that_counts_only_what_was_sent(self):
        body = self.ANSWER.replace("    if report[second] + sent[second] < report[first] + sent[first]:", "    if sent[second] < sent[first]:")
        self.assertEqual(self.first_line_of(body), "NOT OK: r1 holds 3 by the report, and r2 holds 1 with what was sent; the report still counts")

    def test_starter_check_catches_a_version_that_changes_what_it_is_given(self):
        body = self.ANSWER.replace("    if report[second] + sent[second] < report[first] + sent[first]:",
                                   "    report[first] += sent[first]\n    report[second] += sent[second]\n    if report[second] < report[first]:")
        self.assertEqual(self.first_line_of(body), "NOT OK: the comparison changed the report or the count of the sends")
        counting = self.ANSWER.replace("        return second\n    return first", "        sent[second] += 1\n        return second\n    sent[first] += 1\n    return first")
        self.assertEqual(self.first_line_of(counting), "NOT OK: the comparison changed the report or the count of the sends", "a comparison that counts the send itself counts it twice")

    def test_starter_check_catches_a_version_in_which_the_second_wins_a_tie(self):
        body = self.ANSWER.replace("    if report[second] + sent[second] < report[first] + sent[first]:", "    if report[second] + sent[second] <= report[first] + sent[first]:")
        self.assertEqual(self.first_line_of(body), "NOT OK: with what was sent both hold 1; the first of the two wins a tie")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def less_busy(report, sent, first, second):
    held = {}
    for name in (first, second):
        held[name] = report[name] + sent[name]
    if held[first] <= held[second]:
        return first
    return second'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"), "a dictionary of what the two hold, and the first returned unless the second holds fewer")

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_counts_what_was_sent_on_top_of_the_report(self):
        module = practice_answer
        drawn, sends = module.by_the_rule(module.REPORT, module.BURST, random.Random(module.SEED))
        held = module.loads(module.REPORT, sends)
        none = {"r1": 0, "r2": 0, "r3": 0, "r4": 0}
        self.assertEqual([drawn, sends, held, max(held.values()), module.less_busy(REPORT, none, "r1", "r2"), module.less_busy(REPORT, {"r1": 0, "r2": 2, "r3": 0, "r4": 0}, "r1", "r2"),
                          module.less_busy(REPORT, {"r1": 0, "r2": 3, "r3": 0, "r4": 0}, "r1", "r2"), module.less_busy(REPORT, {"r1": 0, "r2": 3, "r3": 0, "r4": 0}, "r2", "r1"), [module.less_busy(REPORT, none, first, second) for first, second in DRAWN],
                          module.REPORT, module.told(held), module.by_the_rule({"a": 0, "b": 0}, 4, Scripted([0.0, 0.0] * 4))[1]],
                         [DRAWN, ["r2", "r1", "r2", "r1", "r3", "r2", "r4", "r2"], {"r1": 4, "r2": 4, "r3": 4, "r4": 2}, 4, "r2", "r1", "r1", "r1", ["r2", "r1", "r2", "r1", "r1", "r2", "r2", "r2"], REPORT, "r1 4, r2 4, r3 4, r4 2",
                          ["a", "b", "a", "b"]],
                         "the same pairs are drawn, and the fifth and the seventh request go another way: r1 has got two requests by then, and r2 three. With nothing sent yet the comparison is that of the worked example. "
                         "Two replicas with nothing in the report take turns")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        def outside(name, start_mark, end_mark):
            source = (PACKAGE / name).read_text(encoding="utf-8")
            body = source.split('"""', 2)[2]
            return body[:body.index(start_mark)], body[body.index(end_mark) + len(end_mark):]

        before_answer, after_answer = outside("practice_answer.py", "# --- answer begins ---\n", "# --- answer ends ---\n")
        before_starter, after_starter = outside("starter.py", "def less_busy(report, sent, first, second):", "    if report[second] < report[first]:\n        return second\n    return first\n")
        self.assertEqual([before_answer, after_answer], [before_starter, after_starter])
        worked = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        for name in ("two_at_random", "loads", "told"):
            body = worked[worked.index(f"def {name}("):]
            body = body[:body.index("\n\n\n")]
            self.assertIn(body, before_starter + after_starter, f"{name} of the practice file is {name} of the worked example")


class Fixtures(unittest.TestCase):
    def test_burst_fixture_is_the_lesson_input_and_the_numbers_of_its_seed(self):
        data = json.loads((FIXTURES / "burst.json").read_text(encoding="utf-8"))
        rng = random.Random(SEED)
        self.assertEqual(data, {"report": REPORT, "burst": BURST, "seed": SEED, "draws": [rng.random() for _ in range(2 * BURST)]})
        self.assertEqual([starter.REPORT, starter.BURST, starter.SEED, practice_answer.REPORT, practice_answer.BURST, practice_answer.SEED], [REPORT, BURST, SEED] * 2, "the practice file and its answer have the input of the worked example")
        self.assertEqual(by_the_rule(REPORT, BURST, Scripted(data["draws"])), by_the_rule(REPORT, BURST, random.Random(SEED)), "the numbers of the fixture give the pairs that the seeded generator gives")

    def test_expected_trace_is_what_the_solution_does(self):
        trace = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        self.assertEqual(trace, json.loads(json.dumps(derive_trace())))
        self.assertEqual([trace["shipped"]["busiest"], trace["rule"]["busiest"], trace["practice"]["shipped"]["busiest"], trace["practice"]["answer"]["busiest"], trace["rule"]["drawn"][0], trace["shipped"]["loads"], trace["rule"]["loads"],
                          trace["practice"]["answer"]["loads"], trace["practice"]["shipped"]["sends"] == trace["rule"]["sends"]],
                         [8, 5, 5, 4, ["r2", "r1"], {"r1": 2, "r2": 8, "r3": 3, "r4": 1}, {"r1": 5, "r2": 5, "r3": 3, "r4": 1}, {"r1": 4, "r2": 4, "r3": 4, "r4": 2}, True])


if __name__ == "__main__":
    unittest.main()

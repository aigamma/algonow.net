"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: everything here is whole
numbers and ticket ids, so every comparison is exact, and the allocation is
compared with the same rule written over fractions (lesson_support.py). The
exhaustive and seeded property checks and the comparison with a plain random
draw live beside this file in test_measurements.py."""
import copy
import json
import math
import unittest

from lesson_support import FIXTURES, PACKAGE, exact_allocation, expected, run_alone, run_source_alone
from stratified_sample import practice_answer
from stratified_sample.solution import SAMPLE_SIZE, SEED, TICKETS, allocate, group_by_label, mix, plain_sample, stratified_sample

SIZES = {"account": 5, "billing": 11, "outage": 3, "security": 1}


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twenty_tickets_in_four_classes(self):
        self.assertEqual(len(TICKETS), 20)
        self.assertEqual(len({ticket_id for ticket_id, label in TICKETS}), 20, "every id is different")
        groups = group_by_label(TICKETS)
        self.assertEqual({label: len(ids) for label, ids in groups.items()}, SIZES)
        self.assertEqual(list(groups), ["billing", "account", "outage", "security"], "in the order the labels first appear")
        self.assertEqual(groups["outage"], ["t05", "t13", "t18"])
        self.assertEqual((SAMPLE_SIZE, SEED), (6, 5))

    def test_the_allocation_of_the_lesson(self):
        counts = allocate(SIZES, SAMPLE_SIZE)
        self.assertEqual(counts, {"account": 2, "billing": 3, "outage": 1, "security": 0})
        self.assertEqual([divmod(size * SAMPLE_SIZE, 20) for size in SIZES.values()], [(1, 10), (3, 6), (0, 18), (0, 6)])
        for total in range(0, 21):
            counts = allocate(SIZES, total)
            self.assertEqual(counts, exact_allocation(SIZES, total)[0], f"total {total}")
            self.assertEqual(sum(counts.values()), total)
            for label, count in counts.items():
                self.assertLessEqual(count, SIZES[label])
        self.assertEqual(allocate(SIZES, 20), SIZES, "a sample of everything takes everything")
        self.assertEqual(allocate(SIZES, 0), {"account": 0, "billing": 0, "outage": 0, "security": 0})

    def test_equal_remainders_go_to_the_earlier_name(self):
        self.assertEqual(allocate({"b": 1, "a": 1}, 1), {"b": 0, "a": 1})
        self.assertEqual(allocate({"c": 1, "b": 1, "a": 1}, 2), {"c": 0, "b": 1, "a": 1})
        self.assertEqual(allocate({"big": 3, "small": 1}, 2), {"big": 2, "small": 0}, "equal remainders of a half: the earlier name gets the unit")

    def test_the_stratified_sample_of_the_lesson(self):
        sample, counts = stratified_sample(TICKETS, SAMPLE_SIZE, SEED)
        self.assertEqual(sample, ["t01", "t09", "t12", "t13", "t16", "t19"])
        self.assertEqual(counts, {"billing": 3, "account": 2, "outage": 1, "security": 0})
        self.assertEqual(mix(sample, TICKETS), "account 2, billing 3, outage 1, security 0")
        self.assertEqual(stratified_sample(TICKETS, SAMPLE_SIZE, SEED), (sample, counts), "the same seed draws the same sample")
        other, other_counts = stratified_sample(TICKETS, SAMPLE_SIZE, SEED + 1)
        self.assertNotEqual(other, sample)
        self.assertEqual(other_counts, counts, "another seed draws other tickets with the same mix")
        self.assertEqual(stratified_sample(TICKETS, 20, SEED)[0], sorted(ticket_id for ticket_id, label in TICKETS))

    def test_the_plain_draw_that_shipped(self):
        plain = plain_sample(TICKETS, SAMPLE_SIZE, SEED)
        self.assertEqual(plain, ["t01", "t09", "t12", "t14", "t17", "t20"])
        self.assertEqual(mix(plain, TICKETS), "account 1, billing 5, outage 0, security 0")
        self.assertEqual(math.comb(17, 6) / math.comb(20, 6), 12376 / 38760)
        self.assertEqual(f"{12376 / 38760:.1%}", "31.9%")

    def test_mix_counts_the_labels_of_the_given_ids(self):
        self.assertEqual(mix([], TICKETS), "account 0, billing 0, outage 0, security 0")
        self.assertEqual(mix(["t10", "t05", "t13"], TICKETS), "account 0, billing 0, outage 2, security 1")

    def test_invalid_inputs_are_rejected(self):
        for total in (21, -1):
            with self.assertRaises(ValueError) as caught:
                allocate(SIZES, total)
            self.assertEqual(str(caught.exception), f"cannot draw {total} from 20")
        with self.assertRaises(ValueError):
            allocate({}, 0)
        with self.assertRaises(ValueError):
            stratified_sample(TICKETS, 21, SEED)

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(TICKETS)
        sizes = dict(SIZES)
        stratified_sample(TICKETS, SAMPLE_SIZE, SEED)
        plain_sample(TICKETS, SAMPLE_SIZE, SEED)
        allocate(sizes, SAMPLE_SIZE)
        self.assertEqual((TICKETS, sizes), (before, SIZES))


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its allocate_at_least_one replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def allocate_at_least_one(sizes, total):")
        end = starter.index("def mix(")
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: expected account 2, billing 2, outage 1, security 1; got {'account': 2, 'billing': 3, 'outage': 1, 'security': 0}"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_share_that_asks_a_class_for_more_than_it_has(self):
        naive = '''def allocate_at_least_one(sizes, total):
    extra = allocate(sizes, total - len(sizes))
    counts = {}
    for label in sizes:
        counts[label] = 1 + extra[label]
    return counts'''
        result = run_source_alone(self.edited_starter(naive))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: a class of one ticket cannot give two; for sizes 1 and 3 and a sample of 4 expected 1 and 3, got {'a': 2, 'b': 2}"), result.stdout)
        self.assertEqual(result.stderr, "")

    def test_following_the_hint_in_the_starter_prints_the_expected_output(self):
        hinted = '''def allocate_at_least_one(sizes, total):
    left_in_class = {}
    counts = {}
    for label in sizes:
        left_in_class[label] = sizes[label] - 1
        counts[label] = 1
    rest = total - len(sizes)
    if rest > 0:
        extra = allocate(left_in_class, rest)
        for label in sizes:
            counts[label] += extra[label]
    return counts'''
        result = run_source_alone(self.edited_starter(hinted))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_every_class_one_and_shares_the_rest(self):
        choose = practice_answer.allocate_at_least_one
        self.assertEqual(choose(SIZES, 6), {"account": 2, "billing": 2, "outage": 1, "security": 1})
        self.assertEqual(choose(SIZES, 4), {"account": 1, "billing": 1, "outage": 1, "security": 1})
        self.assertEqual(choose(SIZES, 20), SIZES)
        self.assertEqual(choose({"a": 1, "b": 3}, 4), {"a": 1, "b": 3})
        for total in range(4, 21):
            counts = choose(SIZES, total)
            self.assertEqual(sum(counts.values()), total)
            for label, count in counts.items():
                self.assertTrue(1 <= count <= SIZES[label], f"total {total}: {label} {count}")
        with self.assertRaises(ValueError) as caught:
            choose(SIZES, 3)
        self.assertEqual(str(caught.exception), "cannot give each of 4 classes one from a sample of 3")
        with self.assertRaises(ValueError):
            choose(SIZES, 21)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        self.assertEqual(segment(answer, "TICKETS = [", "# --- answer begins ---"), segment(starter, "TICKETS = [", "def allocate_at_least_one"))
        self.assertEqual(segment(answer, "def mix("), segment(starter, "def mix("))
        self.assertEqual(segment(starter, "TICKETS = [", "def allocate_at_least_one"), segment(solution, "TICKETS = [", "def stratified_sample"),
                         "the practice runs on the same tickets with the same group_by_label and allocate")
        self.assertEqual(segment(starter, "def mix(", 'if __name__ == "__main__":'), segment(solution, "def mix(", 'if __name__ == "__main__":'))


def practice_draw():
    """The practice demo's draw: the answer's counts, drawn class by class with the lesson's seed."""
    import random
    groups = group_by_label(TICKETS)
    counts = practice_answer.allocate_at_least_one({label: len(groups[label]) for label in sorted(groups)}, SAMPLE_SIZE)
    rng = random.Random(SEED)
    sample = []
    for label in sorted(groups):
        sample += rng.sample(groups[label], counts[label])
    return sorted(sample), counts


def derive_trace():
    """Everything the animation needs, from the real functions: the classes in
    name order with their size, whole share, remainder, and count; the order
    in which the left-over units are handed out; the stratified sample and the
    plain draw with their mixes; the chance that a plain draw holds no outage
    ticket; and the practice answer's counts and sample. The animation's
    JavaScript port must reproduce this exactly (it takes the three random
    draws from the fixture, since they come from Python's generator)."""
    groups = group_by_label(TICKETS)
    sizes = {label: len(groups[label]) for label in sorted(groups)}
    population = len(TICKETS)
    counts = allocate(sizes, SAMPLE_SIZE)
    classes = []
    for label, size in sizes.items():
        whole, remainder = divmod(size * SAMPLE_SIZE, population)
        classes.append({"label": label, "size": size, "whole": whole, "remainder": remainder, "drawn": counts[label]})
    left = SAMPLE_SIZE - sum(entry["whole"] for entry in classes)
    order = sorted(sizes, key=lambda label: (-next(e["remainder"] for e in classes if e["label"] == label), label))
    sample, sample_counts = stratified_sample(TICKETS, SAMPLE_SIZE, SEED)
    plain = plain_sample(TICKETS, SAMPLE_SIZE, SEED)
    practice_sample, practice_counts = practice_draw()
    return {
        "population": population, "sampleSize": SAMPLE_SIZE, "seed": SEED,
        "classes": classes, "left": left, "order": order,
        "sample": sample, "sampleMix": mix(sample, TICKETS),
        "plain": plain, "plainMix": mix(plain, TICKETS),
        "chance": round(math.comb(population - sizes["outage"], SAMPLE_SIZE) / math.comb(population, SAMPLE_SIZE), 6),
        "practice": {"counts": practice_counts, "sample": practice_sample, "mix": mix(practice_sample, TICKETS)},
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on tickets.json and replays expected-trace.json;
    both are pinned to the lesson files here, so the picture cannot drift."""

    def test_tickets_fixture_is_the_lesson_input_with_the_three_recorded_draws(self):
        fixture = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {
            "tickets": [list(ticket) for ticket in TICKETS], "sampleSize": SAMPLE_SIZE, "seed": SEED,
            "draws": {"stratified": stratified_sample(TICKETS, SAMPLE_SIZE, SEED)[0], "plain": plain_sample(TICKETS, SAMPLE_SIZE, SEED),
                      "practice": practice_draw()[0]},
        })

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual(trace["classes"], [
            {"label": "account", "size": 5, "whole": 1, "remainder": 10, "drawn": 2}, {"label": "billing", "size": 11, "whole": 3, "remainder": 6, "drawn": 3},
            {"label": "outage", "size": 3, "whole": 0, "remainder": 18, "drawn": 1}, {"label": "security", "size": 1, "whole": 0, "remainder": 6, "drawn": 0}])
        self.assertEqual((trace["left"], trace["order"]), (2, ["outage", "account", "billing", "security"]))
        self.assertEqual((trace["sampleMix"], trace["plainMix"]), ("account 2, billing 3, outage 1, security 0", "account 1, billing 5, outage 0, security 0"))
        self.assertEqual(trace["chance"], 0.319298)
        self.assertEqual(trace["practice"]["counts"], {"account": 2, "billing": 2, "outage": 1, "security": 1})
        self.assertEqual(trace["practice"]["sample"], ["t05", "t09", "t10", "t12", "t16", "t19"])


if __name__ == "__main__":
    unittest.main()

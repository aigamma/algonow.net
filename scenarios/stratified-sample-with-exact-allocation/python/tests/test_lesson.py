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
import re
import unittest
from decimal import ROUND_HALF_UP, Decimal
from fractions import Fraction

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


def practice_draw(tickets=TICKETS, total=SAMPLE_SIZE, seed=SEED):
    """The practice demo's draw: the answer's counts, drawn class by class with the lesson's seed. The further inputs
    of the animation pass their own tickets, sample size and seed."""
    import random
    groups = group_by_label(tickets)
    counts = practice_answer.allocate_at_least_one({label: len(groups[label]) for label in sorted(groups)}, total)
    rng = random.Random(seed)
    sample = []
    for label in sorted(groups):
        sample += rng.sample(groups[label], counts[label])
    return sorted(sample), counts


def derive_trace(tickets=TICKETS, total=SAMPLE_SIZE, seed=SEED):
    """Everything the animation needs, from the real functions: the classes in
    name order with their size, whole share, remainder, and count; the order
    in which the left-over units are handed out; the stratified sample and the
    plain draw with their mixes; the chance that a plain draw holds no outage
    ticket; and the practice answer's counts and sample. The animation's
    JavaScript port must reproduce this exactly (it takes the three random
    draws from the fixture, since they come from Python's generator). The
    defaults are the lesson's own tickets; the further inputs pass their own."""
    groups = group_by_label(tickets)
    sizes = {label: len(groups[label]) for label in sorted(groups)}
    population = len(tickets)
    counts = allocate(sizes, total)
    classes = []
    for label, size in sizes.items():
        whole, remainder = divmod(size * total, population)
        classes.append({"label": label, "size": size, "whole": whole, "remainder": remainder, "drawn": counts[label]})
    left = total - sum(entry["whole"] for entry in classes)
    order = sorted(sizes, key=lambda label: (-next(e["remainder"] for e in classes if e["label"] == label), label))
    sample, sample_counts = stratified_sample(tickets, total, seed)
    plain = plain_sample(tickets, total, seed)
    practice_sample, practice_counts = practice_draw(tickets, total, seed)
    return {
        "population": population, "sampleSize": total, "seed": seed,
        "classes": classes, "left": left, "order": order,
        "sample": sample, "sampleMix": mix(sample, tickets),
        "plain": plain, "plainMix": mix(plain, tickets),
        "chance": round(math.comb(population - sizes["outage"], total) / math.comb(population, total), 6),
        "practice": {"counts": practice_counts, "sample": practice_sample, "mix": mix(practice_sample, tickets)},
    }


# The figure's limits, as refuse() in visuals/sampleModel.js states them: what its captions can state truthfully and
# what its canvas and its steps have room for. Text is measured at 0.62 em a character, with room for Apple's
# monospace (about 0.617).
GRID_X, LEFT, EM = 104, 28, 0.62
PICK_AT, PICK_STEP, PLAIN = 0.4, 0.25, 4.2
UNIT_AT, UNIT_STEP, LEFTOVER = 0.8, 1.1, 4.0
DRAW, DRAW_AT, DRAW_STEP, TAKE_STEP, TAKE_FOR = 4.4, 0.5, 0.8, 0.2, 0.38


def draw_duration(class_count):
    """How long the draw step lasts: every class's turn, the sample's line, and a moment's rest."""
    return max(DRAW, round(DRAW_AT + class_count * DRAW_STEP + 0.7, 2))


def limits_broken(trace, data):
    """The limits an input breaks, by name: at most 5 classes, at most 11 tickets in a class, labels of at most nine
    characters, ids of a t and two digits, a sample whose plain draw fits its step, an outage class, something left
    over in every class, one or two units left over, a class that gets nothing, no share or chance on a rounding tie,
    and every class's tickets turned green inside the draw step."""
    classes, population, total, left = trace["classes"], trace["population"], trace["sampleSize"], trace["left"]
    ids = [ticket_id for ticket_id, label in data["tickets"]]
    broken = []
    if len(classes) > 5:
        broken.append("classes")
    if any(entry["size"] > 11 for entry in classes):
        broken.append("row")
    if any(len(entry["label"]) * EM * 12 > GRID_X - LEFT - 4 for entry in classes):
        broken.append("label")
    if any(not re.fullmatch(r"t\d\d", ticket_id) for ticket_id in ids) or len(set(ids)) != len(ids):
        broken.append("id")
    if PICK_AT + total * PICK_STEP + 0.7 > PLAIN:
        broken.append("sample")
    if not any(entry["label"] == "outage" for entry in classes):
        broken.append("outage")
    if any(entry["remainder"] == 0 for entry in classes):
        broken.append("whole share")
    if left < 1:
        broken.append("nothing left")
    if UNIT_AT + left * UNIT_STEP - 0.2 + 0.4 > LEFTOVER:
        broken.append("too many left")
    if all(entry["drawn"] > 0 for entry in classes):
        broken.append("every class")
    if any(200 * entry["size"] * total % (2 * population) == population for entry in classes):
        broken.append("share tie")
    if abs((trace["chance"] * 1000) % 1 - 0.5) < 0.002:
        broken.append("chance tie")
    if any(entry["drawn"] > 0 and DRAW_AT + index * DRAW_STEP + (entry["drawn"] - 1) * TAKE_STEP + TAKE_FOR > draw_duration(len(classes))
           for index, entry in enumerate(classes)):
        broken.append("green")
    return broken


def tenths_of_a_percent(value):
    """A chance the way the figure prints it, (chance * 100).toFixed(1): half away from zero on the exact double."""
    return str(Decimal(value * 100).quantize(Decimal("0.1"), ROUND_HALF_UP))


def exact_tenths(fraction):
    """An exact fraction rounded half up to one decimal, as text."""
    tenths = math.floor(fraction * 10 + Fraction(1, 2))
    return f"{tenths // 10}.{tenths % 10}"


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on tickets.json and replays expected-trace.json;
    both are pinned to the lesson files here, so the picture cannot drift. After
    each rest it replays two further inputs, alternate-inputs.json, whose traces,
    alternate-traces.json, are derived here from the same functions."""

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

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        own = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        self.assertEqual(limits_broken(derive_trace(), own), [], "the lesson's own tickets")
        self.assertEqual(len(inputs), 2)
        self.assertEqual(len(traces), 2)
        runs = []
        for data, stored in zip(inputs, traces):
            tickets = [tuple(ticket) for ticket in data["tickets"]]
            total, seed = data["sampleSize"], data["seed"]
            self.assertEqual(set(data), {"tickets", "sampleSize", "seed", "draws"})
            # The three draws are the real functions' draws with the input's own seed.
            self.assertEqual(data["draws"], {"stratified": stratified_sample(tickets, total, seed)[0], "plain": plain_sample(tickets, total, seed),
                                             "practice": practice_draw(tickets, total, seed)[0]})
            trace = derive_trace(tickets, total, seed)
            self.assertEqual(stored, trace)
            self.assertEqual(limits_broken(trace, data), [])
            groups = group_by_label(tickets)
            sizes = {label: len(groups[label]) for label in sorted(groups)}
            # The allocation is the same rule written over fractions, and it adds up exactly.
            counts, shares = exact_allocation(sizes, total)
            self.assertEqual({entry["label"]: entry["drawn"] for entry in trace["classes"]}, counts)
            self.assertEqual(sum(counts.values()), total)
            for entry in trace["classes"]:
                self.assertEqual(Fraction(entry["whole"]) + Fraction(entry["remainder"], trace["population"]), shares[entry["label"]])
            # The compare caption: the same seed draws the same tickets again; the next seed draws other tickets with
            # the same mix, while the plain draw's mix changes with it.
            self.assertEqual(stratified_sample(tickets, total, seed)[0], trace["sample"])
            other, other_counts = stratified_sample(tickets, total, seed + 1)
            self.assertNotEqual(other, trace["sample"])
            self.assertEqual((mix(other, tickets), other_counts), (trace["sampleMix"], counts))
            self.assertNotEqual(mix(plain_sample(tickets, total, seed + 1), tickets), trace["plainMix"])
            # The chance that a plain draw holds no outage ticket, exactly; the six decimals the figure keeps print the
            # same tenth of a percent as the exact fraction does.
            exact = Fraction(math.comb(len(tickets) - sizes["outage"], total), math.comb(len(tickets), total))
            self.assertEqual(trace["chance"], round(float(exact), 6))
            self.assertEqual(tenths_of_a_percent(trace["chance"]), exact_tenths(exact * 100))
            # The practice gives every class one first and shares the rest by the same rule.
            spare = {label: size - 1 for label, size in sizes.items()}
            extra = exact_allocation(spare, total - len(sizes))[0]
            self.assertEqual(trace["practice"]["counts"], {label: 1 + extra[label] for label in sizes})
            runs.append(trace)
        # What each further input shows that the lesson's own cannot: three classes and five, a tie at the last unit
        # that outage loses by name, one unit left over, and two classes that get nothing.
        lesson = derive_trace()
        self.assertEqual([(t["population"], t["sampleSize"], t["seed"], len(t["classes"])) for t in [lesson, *runs]], [(20, 6, 5, 4), (21, 6, 11, 3), (29, 8, 6, 5)])
        self.assertEqual([(t["left"], t["order"]) for t in [lesson, *runs]], [(2, ["outage", "account", "billing", "security"]), (2, ["billing", "account", "outage"]),
                                                                              (1, ["outage", "login", "security", "account", "billing"])])
        self.assertEqual([[e["remainder"] for e in t["classes"]] for t in runs], [[12, 18, 12], [1, 1, 8, 11, 8]])
        self.assertEqual([{e["label"]: e["drawn"] for e in t["classes"]} for t in runs], [{"account": 3, "billing": 3, "outage": 0},
                                                                                         {"account": 3, "billing": 3, "login": 0, "outage": 2, "security": 0}])
        self.assertEqual([[e["label"] for e in t["classes"] if e["drawn"] == 0] for t in [lesson, *runs]], [["security"], ["outage"], ["login", "security"]])
        self.assertEqual([t["plainMix"] for t in runs], ["account 5, billing 1, outage 0", "account 4, billing 4, login 0, outage 0, security 0"])
        self.assertEqual([t["practice"]["counts"] for t in runs], [{"account": 2, "billing": 3, "outage": 1},
                                                                  {"account": 2, "billing": 2, "login": 1, "outage": 2, "security": 1}])
        self.assertEqual([t["chance"] for t in runs], [0.5, 0.171353])
        # Each limit at its edge: an edit that just fits and one that just breaks it.
        def broken_after(index, change_trace=None, change_data=None):
            data = copy.deepcopy(inputs[index])
            if change_data:
                change_data(data)
            trace = derive_trace([tuple(ticket) for ticket in data["tickets"]], data["sampleSize"], data["seed"]) if change_data else copy.deepcopy(runs[index])
            if change_trace:
                change_trace(trace)
            return limits_broken(trace, data)
        self.assertEqual(broken_after(1), [])
        self.assertEqual(broken_after(1, lambda t: t["classes"].append({"label": "spam", "size": 1, "whole": 0, "remainder": 8, "drawn": 0})), ["classes"])
        self.assertEqual(broken_after(0, lambda t: t["classes"][1].update(size=11)), [])
        self.assertEqual(broken_after(0, lambda t: t["classes"][1].update(size=12)), ["row"])

        def rename(old, new):
            return lambda data: data.update(tickets=[[ticket_id, new if label == old else label] for ticket_id, label in data["tickets"]])

        def renumber(old, new):
            return lambda data: data.update(tickets=[[new if ticket_id == old else ticket_id, label] for ticket_id, label in data["tickets"]])

        self.assertEqual(broken_after(1, change_data=rename("security", "securityx")), [], "nine characters")
        self.assertEqual(broken_after(1, change_data=rename("security", "securityxy")), ["label"], "ten characters")
        self.assertEqual(broken_after(1, change_data=renumber("t05", "t99")), [])
        self.assertEqual(broken_after(1, change_data=renumber("t05", "t5")), ["id"])
        self.assertEqual(broken_after(1, change_data=renumber("t05", "t06")), ["id"], "two tickets with one id")
        self.assertEqual(broken_after(0, lambda t: t.update(sampleSize=12)), [])
        self.assertEqual(broken_after(0, lambda t: t.update(sampleSize=13)), ["sample"])
        self.assertEqual(broken_after(0, lambda t: t["classes"][2].update(label="incident")), ["outage"])
        self.assertEqual(broken_after(0, lambda t: t["classes"][0].update(remainder=0)), ["whole share"])
        self.assertEqual(broken_after(0, lambda t: t.update(left=1)), [])
        self.assertEqual(broken_after(0, lambda t: t.update(left=0)), ["nothing left"])
        self.assertEqual(broken_after(0, lambda t: t.update(left=3)), ["too many left"])
        self.assertEqual(broken_after(1, lambda t: t["classes"][2].update(drawn=1)), [], "security still gets nothing")
        self.assertEqual(broken_after(1, lambda t: (t["classes"][2].update(drawn=1), t["classes"][4].update(drawn=1))), ["every class"])
        self.assertEqual(broken_after(0, lambda t: t.update(population=40, sampleSize=6)), [])
        self.assertEqual(broken_after(0, lambda t: t.update(population=40, sampleSize=5)), ["share tie"], "9 x 5 / 40 is 1.125")
        self.assertEqual(broken_after(0, lambda t: t.update(chance=0.433503)), [])
        self.assertEqual(broken_after(0, lambda t: t.update(chance=0.433501)), ["chance tie"])
        self.assertEqual(broken_after(1, lambda t: t["classes"][4].update(drawn=6)), [], "the sixth green ends at 5.08 s of 5.2")
        self.assertEqual(broken_after(1, lambda t: t["classes"][4].update(drawn=7)), ["green"])


if __name__ == "__main__":
    unittest.main()

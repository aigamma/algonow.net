"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the reservoir is compared
with an independent replay of its own draws, and its fairness is counted
exactly, over every possible sequence of draws, for small streams
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import json
import random
import unittest
from collections import Counter
from fractions import Fraction

from lesson_support import FIXTURES, PACKAGE, Recording, Scripted, expected, inclusion, replay, run_alone, run_source_alone
from stream_sample import practice_answer
from stream_sample.solution import SEED, TICKETS, WANTED, first_lines, reservoir, stream

DRAWS = [(6, 1), (7, 4), (8, 2), (9, 5), (10, 9), (11, 7), (12, 10), (13, 9), (14, 1), (15, 9), (16, 0), (17, 15), (18, 8), (19, 17), (20, 7)]
BY_LABEL = {"access": ["t07", "t17"], "billing": ["t06", "t16"], "bug": ["t02", "t08"], "outage": ["t14", "t19"]}


def names(sample):
    return [ticket[0] for ticket in sample]


def frequencies(runs):
    chosen = Counter()
    for seed in range(runs):
        chosen.update(names(reservoir(stream(TICKETS), WANTED, random.Random(seed))))
    return [chosen[name] for name in names(TICKETS)]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twenty_tickets_in_the_order_they_arrived(self):
        self.assertEqual(names(TICKETS), [f"t{number:02d}" for number in range(1, 21)])
        hours = [hour for _, hour, _ in TICKETS]
        self.assertEqual(hours, sorted(hours), "the stream is in order of arrival")
        self.assertEqual((hours[0], hours[4], hours[-1]), (0, 3, 23))
        self.assertEqual(Counter(label for _, _, label in TICKETS), {"billing": 9, "bug": 7, "access": 2, "outage": 2})
        self.assertEqual((WANTED, SEED), (5, 3))

    def test_a_stream_is_read_once_and_has_no_length(self):
        tickets = stream(TICKETS)
        with self.assertRaises(TypeError):
            len(tickets)
        self.assertEqual(next(tickets), TICKETS[0])
        self.assertEqual(len(list(tickets)), 19, "the rest, after the one that was taken")
        self.assertEqual(list(tickets), [], "and then it is used up")

    def test_what_shipped_takes_the_first_lines_and_reads_no_further(self):
        tickets = stream(TICKETS)
        self.assertEqual(names(first_lines(tickets, WANTED)), ["t01", "t02", "t03", "t04", "t05"])
        self.assertEqual(next(tickets)[0], "t06", "the sixth ticket is still in the stream")
        self.assertEqual(first_lines(stream(TICKETS), 99), TICKETS)
        self.assertEqual(first_lines(stream(TICKETS), 0), [])

    def test_the_reservoir_of_the_lesson_holds_five_tickets_from_across_the_day(self):
        sample = reservoir(stream(TICKETS), WANTED, random.Random(SEED))
        self.assertEqual(names(sample), ["t16", "t14", "t08", "t04", "t07"], "slot by slot")
        self.assertEqual(names(sorted(sample)), ["t04", "t07", "t08", "t14", "t16"])
        self.assertEqual(sorted(hour for _, hour, _ in sample), [2, 7, 8, 14, 16])
        self.assertTrue(all(ticket in TICKETS for ticket in sample))

    def test_every_ticket_after_the_fifth_costs_one_draw_and_replaces_a_slot_when_the_draw_is_small(self):
        rng = Recording(SEED)
        sample = reservoir(stream(TICKETS), WANTED, rng)
        self.assertEqual(rng.draws, DRAWS, "one draw for each of the tickets 6 to 20, below the number of tickets seen")
        self.assertEqual(sum(1 for _, result in rng.draws if result < WANTED), 5, "five of the fifteen replace a slot")
        self.assertEqual(sample, replay(TICKETS, WANTED, DRAWS))
        self.assertEqual(reservoir(stream(TICKETS), WANTED, Scripted(result for _, result in DRAWS)), sample)

    def test_every_item_and_every_pair_of_items_has_exactly_the_same_chance(self):
        for count, k in ((7, 3), (6, 2), (5, 1), (6, 4), (4, 4)):
            single, pairs = inclusion(count, k, reservoir)
            self.assertEqual(set(single), {Fraction(k, count)}, f"{k} of {count}")
            if k > 1:
                self.assertEqual(len(pairs), count * (count - 1) // 2, "every pair turns up")
                self.assertEqual(len(set(pairs.values())), 1, "and all of them equally often")

    def test_a_stream_no_longer_than_the_sample_is_returned_whole(self):
        self.assertEqual(reservoir(stream(TICKETS[:3]), 5, random.Random(SEED)), TICKETS[:3])
        self.assertEqual(reservoir(stream(TICKETS[:5]), 5, random.Random(SEED)), TICKETS[:5])
        self.assertEqual(reservoir(stream([]), 5, random.Random(SEED)), [])
        rng = Recording(SEED)
        reservoir(stream(TICKETS[:5]), 5, rng)
        self.assertEqual(rng.draws, [], "no draw is needed while the reservoir is filling")

    def test_a_sample_of_less_than_one_item_is_refused(self):
        for k in (0, -1):
            with self.assertRaises(ValueError) as caught:
                reservoir(stream(TICKETS), k, random.Random(SEED))
            self.assertEqual(str(caught.exception), f"the sample needs at least 1 item, got {k}")

    def test_the_seed_decides_the_sample_and_the_generator_moves_on(self):
        again = reservoir(stream(TICKETS), WANTED, random.Random(SEED))
        self.assertEqual(again, reservoir(stream(TICKETS), WANTED, random.Random(SEED)))
        self.assertNotEqual(names(again), names(reservoir(stream(TICKETS), WANTED, random.Random(SEED + 1))))
        rng = random.Random(SEED)
        first = reservoir(stream(TICKETS), WANTED, rng)
        self.assertNotEqual(first, reservoir(stream(TICKETS), WANTED, rng), "a generator that is used again goes on from where it was")

    def test_over_ten_thousand_seeds_no_ticket_is_favored(self):
        counts = frequencies(10000)
        self.assertEqual((sum(counts), min(counts), max(counts)), (50000, 2425, 2597))

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(TICKETS)
        first_lines(stream(TICKETS), WANTED)
        sample = reservoir(stream(TICKETS), WANTED, random.Random(SEED))
        sample.append("changed")
        practice_answer.reservoir_by_label(stream(TICKETS), 2, random.Random(SEED))
        self.assertEqual(TICKETS, before)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its reservoir_by_label replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def reservoir_by_label(items, k, rng):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: every label needs a sample of its own, and these have none: access, outage\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_keeps_the_first_tickets_of_each_label(self):
        first = '''def reservoir_by_label(items, k, rng):
    samples = {}
    for item in items:
        sample = samples.setdefault(item[2], [])
        if len(sample) < k:
            sample.append(item)
    return samples'''
        result = run_source_alone(self.edited_starter(first))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: with seed 3 the samples are t06 t16 for billing and t02 t08 for bug; got {'access': 't07 t17', 'billing': 't01 t03', 'bug': 't02 t05', 'outage': 't14 t19'}")
        self.assertEqual(result.stderr, "")

    def test_starter_check_catches_a_version_that_draws_from_the_position_in_the_whole_stream(self):
        position = '''def reservoir_by_label(items, k, rng):
    samples = {}
    counts = {}
    for place, item in enumerate(items, start=1):
        label = item[2]
        counts[label] = counts.get(label, 0) + 1
        sample = samples.setdefault(label, [])
        if counts[label] <= k:
            sample.append(item)
        else:
            slot = rng.randrange(place)
            if slot < k:
                sample[slot] = item
    return samples'''
        result = run_source_alone(self.edited_starter(position))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: with seed 3 the samples are t06 t16 for billing and t02 t08 for bug; got {'access': 't07 t17', 'billing': 't04 t16', 'bug': 't02 t15', 'outage': 't14 t19'}")
        self.assertEqual(result.stderr, "")

    def test_a_version_with_one_dictionary_of_pairs_also_prints_the_expected_output(self):
        paired = '''def reservoir_by_label(items, k, rng):
    state = {}
    for item in items:
        if item[2] not in state:
            state[item[2]] = [0, []]
        entry = state[item[2]]
        entry[0] += 1
        if len(entry[1]) < k:
            entry[1].append(item)
        else:
            slot = rng.randrange(entry[0])
            if slot < k:
                entry[1][slot] = item
    samples = {}
    for label, entry in state.items():
        samples[label] = entry[1]
    return samples'''
        result = run_source_alone(self.edited_starter(paired))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_keeps_a_reservoir_for_each_label(self):
        samples = practice_answer.reservoir_by_label(stream(TICKETS), 2, random.Random(SEED))
        self.assertEqual({label: names(sorted(sample)) for label, sample in samples.items()}, BY_LABEL)
        self.assertTrue(all(ticket[2] == label for label, sample in samples.items() for ticket in sample))
        for seed in range(200):
            samples = practice_answer.reservoir_by_label(stream(TICKETS), 2, random.Random(seed))
            self.assertEqual(sorted(samples), ["access", "billing", "bug", "outage"])
            self.assertEqual((names(sorted(samples["access"])), names(sorted(samples["outage"]))), (["t07", "t17"], ["t14", "t19"]), "a label with two tickets keeps both")
            self.assertEqual([len(samples[label]) for label in sorted(samples)], [2, 2, 2, 2])
        self.assertEqual(practice_answer.reservoir_by_label(stream([]), 2, random.Random(SEED)), {})
        one = practice_answer.reservoir_by_label(stream(TICKETS), 1, random.Random(SEED))
        self.assertEqual([len(sample) for sample in one.values()], [1, 1, 1, 1])

    def test_answer_gives_every_ticket_of_a_label_the_same_chance(self):
        labels = ["a", "b", "a", "a", "b", "a"]

        def sample(items, k, rng):
            tagged = [(index, index, labels[index]) for index in items]
            return [ticket[0] for sample in practice_answer.reservoir_by_label(iter(tagged), k, rng).values() for ticket in sample]

        # Label a has four items and label b two; with one for each label the draws are for the second,
        # third, and fourth a (bounds 2, 3, 4) and for the second b (bound 2), in the order they arrive.
        totals = Counter()
        played = 0
        for third in range(2):
            for fourth in range(3):
                for fifth in range(2):
                    for sixth in range(4):
                        played += 1
                        totals.update(sample(range(6), 1, Scripted([third, fourth, fifth, sixth])))
        self.assertEqual({index: Fraction(totals[index], played) for index in range(6)},
                         {0: Fraction(1, 4), 2: Fraction(1, 4), 3: Fraction(1, 4), 5: Fraction(1, 4), 1: Fraction(1, 2), 4: Fraction(1, 2)})

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import random"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def reservoir_by_label"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        export = "# One day's export"
        self.assertEqual(segment(starter, export, "def reservoir("), segment(text, export, "def first_lines"), "the practice runs on the same tickets and the same stream")
        self.assertEqual(segment(starter, "def reservoir(", "def reservoir_by_label"), segment(text, "def reservoir(", "def describe"), "with the same reservoir")


def derive_trace():
    """Everything the animation needs, from the real functions: what shipped
    took, every draw of the lesson's reservoir with the ticket it replaced,
    the sample, how often each ticket is chosen over ten thousand seeds, and
    the practice answer's samples. The animation's JavaScript port must
    reproduce this exactly."""
    shipped = first_lines(stream(TICKETS), WANTED)
    rng = Recording(SEED)
    sample = reservoir(stream(TICKETS), WANTED, rng)
    slots = names(TICKETS[:WANTED])
    steps = []
    for ticket, (seen, slot) in zip(TICKETS[WANTED:], rng.draws):
        replaced = None
        if slot < WANTED:
            replaced = slots[slot]
            slots[slot] = ticket[0]
        steps.append({"ticket": ticket[0], "seen": seen, "slot": slot, "replaces": replaced})
    assert slots == names(sample)
    counts = frequencies(10000)
    by_label = practice_answer.reservoir_by_label(stream(TICKETS), 2, random.Random(SEED))
    total = sum(len(each) for each in by_label.values())
    missed = sum(1 for seed in range(10000) if len({label for _, _, label in reservoir(stream(TICKETS), total, random.Random(seed))}) < 4)
    hours = lambda rows: [min(hour for _, hour, _ in rows), max(hour for _, hour, _ in rows)]
    return {
        "tickets": [list(ticket) for ticket in TICKETS], "k": WANTED, "seed": SEED,
        "shipped": {"sample": names(shipped), "hours": hours(shipped)},
        "steps": steps,
        "sample": names(sample), "sorted": names(sorted(sample)), "hours": hours(sample),
        "counts": {"runs": 10000, "reservoir": counts, "min": min(counts), "max": max(counts), "expected": 10000 * WANTED // len(TICKETS)},
        "practice": {"perLabel": 2, "samples": {label: names(sorted(by_label[label])) for label in sorted(by_label)}, "total": total, "missed": missed},
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on tickets.json and replays
    expected-trace.json; both are pinned to the lesson files here, so the
    picture cannot drift."""

    def test_tickets_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, {"tickets": [list(ticket) for ticket in TICKETS], "k": WANTED, "seed": SEED,
                                   "draws": [result for _, result in DRAWS], "counts": trace["counts"], "practice": trace["practice"]})

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual((trace["shipped"], trace["sorted"], trace["hours"]), ({"sample": ["t01", "t02", "t03", "t04", "t05"], "hours": [0, 3]}, ["t04", "t07", "t08", "t14", "t16"], [2, 16]))
        self.assertEqual([(step["ticket"], step["slot"], step["replaces"]) for step in trace["steps"] if step["replaces"]],
                         [("t06", 1, "t02"), ("t07", 4, "t05"), ("t08", 2, "t03"), ("t14", 1, "t06"), ("t16", 0, "t01")])
        self.assertEqual((trace["counts"]["min"], trace["counts"]["max"], trace["counts"]["expected"]), (2425, 2597, 2500))
        self.assertEqual(trace["practice"], {"perLabel": 2, "samples": BY_LABEL, "total": 8, "missed": 6044})


if __name__ == "__main__":
    unittest.main()

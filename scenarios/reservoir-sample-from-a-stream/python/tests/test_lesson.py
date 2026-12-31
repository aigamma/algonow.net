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
RUNS = 10000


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


def as_rows(tickets):
    return [tuple(ticket) for ticket in tickets]


def counts_of(tickets, k):
    chosen = Counter()
    for seed in range(RUNS):
        chosen.update(names(reservoir(stream(tickets), k, random.Random(seed))))
    counts = [chosen[name] for name in names(tickets)]
    return {"runs": RUNS, "reservoir": counts, "min": min(counts), "max": max(counts), "expected": RUNS * k // len(tickets)}


def practice_of(tickets, seed, per_label):
    by_label = practice_answer.reservoir_by_label(stream(tickets), per_label, random.Random(seed))
    total = sum(len(each) for each in by_label.values())
    labels = {label for _, _, label in tickets}
    missed = sum(1 for run in range(RUNS) if len({label for _, _, label in reservoir(stream(tickets), total, random.Random(run))}) < len(labels))
    return {"perLabel": per_label, "samples": {label: names(sorted(by_label[label])) for label in sorted(by_label)}, "total": total, "missed": missed}


def derive_trace(data=None):
    """Everything the animation needs, from the real functions: what shipped
    took, every draw of the reservoir with the ticket it replaced, the sample,
    how often each ticket is chosen over ten thousand seeds, and the practice
    answer's samples, for the lesson's tickets or for a further stream (an
    input of alternate-inputs.json). The animation's JavaScript port must
    reproduce this exactly."""
    tickets = as_rows(data["tickets"]) if data else list(TICKETS)
    k, seed = (data["k"], data["seed"]) if data else (WANTED, SEED)
    per_label = data["practice"]["perLabel"] if data else 2
    shipped = first_lines(stream(tickets), k)
    rng = Recording(seed)
    sample = reservoir(stream(tickets), k, rng)
    slots = names(tickets[:k])
    steps = []
    for ticket, (seen, slot) in zip(tickets[k:], rng.draws):
        replaced = None
        if slot < k:
            replaced = slots[slot]
            slots[slot] = ticket[0]
        steps.append({"ticket": ticket[0], "seen": seen, "slot": slot, "replaces": replaced})
    assert slots == names(sample)
    hours = lambda rows: [min(hour for _, hour, _ in rows), max(hour for _, hour, _ in rows)]
    return {
        "tickets": [list(ticket) for ticket in tickets], "k": k, "seed": seed,
        "shipped": {"sample": names(shipped), "hours": hours(shipped)},
        "steps": steps,
        "sample": names(sample), "sorted": names(sorted(sample)), "hours": hours(sample),
        "counts": counts_of(tickets, k),
        "practice": practice_of(tickets, seed, per_label),
    }


# The model's captions, word for word: the limits read their pace.
DURATIONS = [3.8, 3.8, 3.6, 5.0, 4.6, 5.0, 4.6, 4.4]

IN = {2: "two", 3: "three", 4: "four", 5: "five", 6: "six", 7: "seven", 8: "eight", 9: "nine", 10: "ten"}


def listed(values):
    values = [str(value) for value in values]
    return values[0] if len(values) == 1 else f"{', '.join(values[:-1])} and {values[-1]}"


def captions(trace):
    tickets, k, steps, shipped, counts, practice = trace["tickets"], trace["k"], trace["steps"], trace["shipped"], trace["counts"], trace["practice"]
    first, passes, rest = steps[0:3], steps[3:8], steps[8:]
    taken = [step for step in rest if step["replaces"]]
    takes = [f"{'Ticket' if index == 0 else 'ticket'} {step['seen']} draws {step['slot']}" for index, step in enumerate(taken)]
    return [
        f"A stream of {len(tickets)} tickets, in the order they arrived. Nothing says how many there will be. {k} are wanted for a spot check.",
        f"What shipped read the first {k} lines and stopped: {shipped['sample'][0]} to {shipped['sample'][k - 1]}, all from hours {shipped['hours'][0]} to {shipped['hours'][1]}. The other {len(tickets) - k} could never be chosen.",
        f"A reservoir starts the same way: the first {k} tickets fill its {k} slots. But it reads on.",
        f"Ticket {first[0]['seen']} draws a number from 0 to {first[0]['seen'] - 1}. It is {first[0]['slot']}, under {k}, so the ticket takes slot {first[0]['slot']}. Tickets {listed([step['seen'] for step in first[1:]])} draw {listed([step['slot'] for step in first[1:]])}, and take those slots.",
        f"Tickets {passes[0]['seen']} to {passes[-1]['seen']} draw {listed([step['slot'] for step in passes])}. None is under {k}, so they pass. A later ticket has a smaller chance to get in: {k} in {passes[-1]['seen']} for the last of these.",
        f"{listed(takes)}, and each takes its slot. The other {len(rest) - len(taken)} pass. The sample is {listed(trace['sorted'])}, from hours {trace['hours'][0]} to {trace['hours'][1]}.",
        f"Is that fair to the early tickets, which can be thrown out again? Over {counts['runs']} seeds, every ticket is in the sample between {counts['min']} and {counts['max']} times: one time in {IN.get(len(tickets) // k)}, for the first as for the last.",
        f"Practice variation: keep a reservoir for each label. An even sample of {practice['total']} misses a label in {practice['missed']} of {counts['runs']} seeds, and {practice['perLabel']} for each label never do.",
    ]


# The limits of the model (reservoirModel.js), in its order: the model refuses a stream at the first it breaks.
MAX_TICKETS, MAX_K, MIN_AFTER, MAX_AFTER = 20, 6, 12, 15
FIELDS = ["tickets", "k", "seed", "draws", "counts", "practice"]


def is_whole(value):
    return isinstance(value, int) and not isinstance(value, bool)


def js_numbers(value):
    """JSON as the browser reads it: JavaScript has one kind of number, so 5.0 is the whole number 5."""
    if isinstance(value, float) and value.is_integer():
        return int(value)
    if isinstance(value, list):
        return [js_numbers(item) for item in value]
    if isinstance(value, dict):
        return {key: js_numbers(item) for key, item in value.items()}
    return value


def has_fields(value, fields):
    return isinstance(value, dict) and len(value) == len(fields) and all(name in value for name in fields)


def is_id(value):
    return isinstance(value, str) and len(value) == 3 and all(ch in "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789" for ch in value)


def is_label(value):
    return isinstance(value, str) and value != ""


def input_broken(data):
    """The model's refuseInput(), every check it would make in its order (the model throws at the first)."""
    if not has_fields(data, FIELDS):
        return ["fields"]
    tickets, k, seed, draws, counts, practice = (data[name] for name in FIELDS)
    if not (is_whole(k) and 2 <= k <= MAX_K):
        return ["sample"]
    if not (isinstance(tickets, list) and k + MIN_AFTER <= len(tickets) <= min(MAX_TICKETS, k + MAX_AFTER)):
        return ["stream"]
    if not all(isinstance(t, list) and len(t) == 3 and is_id(t[0]) and is_whole(t[1]) and 0 <= t[1] <= 23 and is_label(t[2]) for t in tickets):
        return ["tickets"]
    broken = []
    ids = [t[0] for t in tickets]
    if len(set(ids)) != len(ids):
        broken.append("names")
    if any(tickets[index][1] < tickets[index - 1][1] for index in range(1, len(tickets))):
        broken.append("order")
    n = len(tickets)
    if n % k:
        broken.append("divides")
    elif RUNS * k % n:
        broken.append("whole times")
    if not is_whole(seed):
        broken.append("seed")
    if not (isinstance(draws, list) and len(draws) == n - k and all(is_whole(draw) and 0 <= draw <= k + index for index, draw in enumerate(draws))):
        broken.append("draws")
    fair = (has_fields(counts, ["runs", "reservoir", "min", "max", "expected"]) and counts["runs"] == RUNS and isinstance(counts["reservoir"], list)
            and len(counts["reservoir"]) == n and all(is_whole(count) and count >= 0 for count in counts["reservoir"]) and sum(counts["reservoir"]) == RUNS * k
            and counts["min"] == min(counts["reservoir"]) and counts["max"] == max(counts["reservoir"]) and counts["expected"] == RUNS * k / n)
    if not fair:
        broken.append("counts")
    elif any(abs(count - counts["expected"]) * 10 > counts["expected"] for count in counts["reservoir"]):
        broken.append("tenth")
    labels = sorted({t[2] for t in tickets})
    of_label = lambda label: [t[0] for t in tickets if t[2] == label]
    fewest = min(len(of_label(label)) for label in labels)

    def keeps(label):
        sample = practice["samples"][label]
        return (isinstance(sample, list) and len(sample) == min(practice["perLabel"], len(of_label(label)))
                and all(item in of_label(label) and (index == 0 or sample[index - 1] < item) for index, item in enumerate(sample)))
    if not (has_fields(practice, ["perLabel", "samples", "total", "missed"]) and is_whole(practice["perLabel"]) and practice["perLabel"] >= 1
            and has_fields(practice["samples"], labels) and all(keeps(label) for label in labels)
            and practice["total"] == sum(len(practice["samples"][label]) for label in labels) and practice["total"] <= n - fewest
            and is_whole(practice["missed"]) and 1 <= practice["missed"] <= RUNS):
        broken.append("practice")
    return broken


def trace_of(data):
    """buildTrace's steps, hours and sample from the input's own draws, as the model replays them."""
    tickets, k, draws = data["tickets"], data["k"], data["draws"]
    slots = [t[0] for t in tickets[:k]]
    steps = []
    for index, ticket in enumerate(tickets[k:]):
        slot = draws[index]
        replaced = None
        if slot < k:
            replaced = slots[slot]
            slots[slot] = ticket[0]
        steps.append({"ticket": ticket[0], "seen": k + index + 1, "slot": slot, "replaces": replaced})
    hour = {t[0]: t[1] for t in tickets}
    span = lambda ids: [min(hour[i] for i in ids), max(hour[i] for i in ids)]
    return {"tickets": tickets, "k": k, "seed": data["seed"], "shipped": {"sample": [t[0] for t in tickets[:k]], "hours": span([t[0] for t in tickets[:k]])},
            "steps": steps, "sample": slots, "sorted": sorted(slots), "hours": span(slots), "counts": data["counts"], "practice": data["practice"]}


def limits_broken(data):
    data = js_numbers(data)
    broken = input_broken(data)
    if broken:
        return broken
    trace = trace_of(data)
    k, steps = trace["k"], trace["steps"]
    takes = lambda rows: sum(1 for step in rows if step["replaces"] is not None)
    first, passes, rest = steps[0:3], steps[3:8], steps[8:]
    run = []
    if not (takes(first) == 3 and first[1]["slot"] != first[2]["slot"]):
        run.append("first")
    if takes(passes) > 0:
        run.append("passes")
    if takes(rest) < 2:
        run.append("takes")
    if len(rest) - takes(rest) < 2:
        run.append("passes after")
    if not trace["shipped"]["hours"][0] < trace["shipped"]["hours"][1]:
        run.append("shipped hours")
    if not trace["hours"][0] < trace["hours"][1]:
        run.append("sample hours")
    if run:
        return run
    if max(len(text) / seconds for text, seconds in zip(captions(trace), DURATIONS)) > 60:
        return ["pace"]
    return []


def stream_of(n, k, takes_after=2, label=None):
    """A stream that fits by construction when its sizes do: tickets a01, a02, ... one an hour, labeled in turn, the
    first three draws taking slots 0, 1 and 2 (1 and 0 when k is 2), the next five passing, then takes_after takes
    and the rest passing, the counts as even as whole numbers allow, and a practice line of two for each label."""
    labels = [label or "alpha", "beta", "gamma"]
    tickets = [[f"a{index + 1:02d}", index, labels[index % 3]] for index in range(n)]
    draws = [(j % k) if (j < 3 or 8 <= j < 8 + takes_after) else k + j for j in range(n - k)]
    each, more = divmod(10000 * k, n)
    reservoir = [each + 1] * more + [each] * (n - more)
    expected = each if not more else 10000 * k / n
    of_label = {name: [t[0] for t in tickets if t[2] == name] for name in sorted({t[2] for t in tickets})}
    samples = {name: ids[:2] for name, ids in of_label.items()}
    return {"tickets": tickets, "k": k, "seed": 7, "draws": draws,
            "counts": {"runs": 10000, "reservoir": reservoir, "min": min(reservoir), "max": max(reservoir), "expected": expected},
            "practice": {"perLabel": 2, "samples": samples, "total": sum(len(ids) for ids in samples.values()), "missed": 1}}


def limit_cases():
    """The streams at the edges of the figure's limits, with the limits each breaks in the model's order: the same
    streams as LIMIT_CASES in the node suite, which checks the model's message for each."""
    own = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
    fifteen, sixteen = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))

    def but(base, **changes):
        return {**copy.deepcopy(base), **changes}

    def without(base, name):
        return {key: copy.deepcopy(value) for key, value in base.items() if key != name}

    def with_tickets(base, change):
        data = copy.deepcopy(base)
        change(data["tickets"])
        return data

    def with_counts(base, **changes):
        data = copy.deepcopy(base)
        data["counts"].update(changes)
        return data

    def with_practice(base, **changes):
        data = copy.deepcopy(base)
        data["practice"].update(changes)
        return data

    def with_sample(base, label, sample):
        return with_practice(base, samples={**base["practice"]["samples"], label: sample})

    def set_at(index, field, value):
        def change(tickets):
            tickets[index][field] = value
        return change

    def counts_of(values):
        return {"runs": 10000, "reservoir": values, "min": min(values), "max": max(values), "expected": 2500}

    def kept(base, per_label):
        """The practice line of a reservoir of per_label for each label: the first ones of each label, in order."""
        labels = sorted({ticket[2] for ticket in base["tickets"]})
        samples = {label: sorted(ticket[0] for ticket in base["tickets"] if ticket[2] == label)[:per_label] for label in labels}
        return with_practice(base, perLabel=per_label, samples=samples, total=sum(len(ids) for ids in samples.values()))

    def labeled(base, label_of):
        data = copy.deepcopy(base)
        for index, ticket in enumerate(data["tickets"]):
            ticket[2] = label_of(index)
        return data

    def hours_from(first, last, hour):
        def change(tickets):
            for ticket in tickets[first:last + 1]:
                ticket[1] = hour
        return change

    own_draws = own["draws"]
    one_label = labeled(own, lambda index: "billing")
    zero_one = labeled(own, lambda index: str(index % 2))
    return [
        ("the lesson's stream", own, []),
        ("the stream of fifteen", fifteen, []),
        ("the stream of sixteen", sixteen, []),
        ("sixteen tickets and four slots", stream_of(16, 4), []),
        ("a label of many words", stream_of(16, 4, label="Billing, then escalated"), []),
        ("a name in capitals", with_tickets(own, set_at(3, 0, "T04")), []),
        ("a sample written 5.0", but(own, k=5.0), []),
        ("a draw at the top of its range", but(own, draws=own_draws[:3] + [8] + own_draws[4:]), []),
        ("the first two draws alike", but(own, draws=[4] + own_draws[1:]), []),
        ("counts a tenth away on either side", but(own, counts=counts_of([2750, 2250] + [2500] * 18)), []),
        ("a practice line missed once", with_practice(own, missed=1), []),
        ("a practice line missed every time", with_practice(own, missed=10000), []),
        ("one ticket for each label", kept(own, 1), []),
        ("a reservoir of 7 for each label, whose 18 an even sample can take and still miss a label", kept(own, 7), []),
        ("an input without its practice line", without(own, "practice"), ["fields"]),
        ("an input with a key more", but(own, wanted=5), ["fields"]),
        ("an input with a key renamed", {**without(own, "seed"), "seeds": 3}, ["fields"]),
        ("a list for the input", [own], ["fields"]),
        ("no input at all", None, ["fields"]),
        ("a sample of 1", but(own, k=1), ["sample"]),
        ("a sample of 7", but(own, k=7), ["sample"]),
        ("a sample of 5 as text", but(own, k="5"), ["sample"]),
        ("a stream of 14 for a sample of 3", stream_of(14, 3), ["stream"]),
        ("a stream of 20 for a sample of 4", stream_of(20, 4), ["stream"]),
        ("a stream of 21 for a sample of 6", stream_of(21, 6), ["stream"]),
        ("tickets as text", but(own, tickets="t01,t02,t03,t04,t05,"), ["stream"]),
        ("a name of four letters", with_tickets(own, set_at(3, 0, "t004")), ["tickets"]),
        ("a name of two letters", with_tickets(own, set_at(3, 0, "t4")), ["tickets"]),
        ("a name with a space", with_tickets(own, set_at(3, 0, "t 4")), ["tickets"]),
        ("a name that is a number", with_tickets(own, set_at(3, 0, 404)), ["tickets"]),
        ("an hour of 24", with_tickets(own, set_at(19, 1, 24)), ["tickets"]),
        ("an hour of -1", with_tickets(own, set_at(0, 1, -1)), ["tickets"]),
        ("an hour and a half", with_tickets(own, set_at(5, 1, 5.5)), ["tickets"]),
        ("an hour as text", with_tickets(own, set_at(5, 1, str(own["tickets"][5][1]))), ["tickets"]),
        ("an empty label", with_tickets(own, set_at(6, 2, "")), ["tickets"]),
        ("a label that is a number", with_tickets(own, set_at(2, 2, 7)), ["tickets"]),
        ("a ticket of two fields", with_tickets(own, lambda tickets: tickets.__setitem__(7, tickets[7][:2])), ["tickets"]),
        ("a ticket of four fields", with_tickets(own, lambda tickets: tickets.__setitem__(7, tickets[7] + ["urgent"])), ["tickets"]),
        ("a ticket written as an object", with_tickets(own, lambda tickets: tickets.__setitem__(7, {"0": tickets[7][0], "1": tickets[7][1], "2": tickets[7][2], "length": 3})), ["tickets"]),
        ("a ticket twice", with_tickets(own, set_at(2, 0, "t01")), ["names"]),
        ("a ticket before the one ahead of it", with_tickets(own, set_at(3, 1, 0)), ["order"]),
        ("a sample of 3 from 16 tickets", stream_of(16, 3), ["divides"]),
        ("a sample of 3 from 18 tickets", stream_of(18, 3), ["whole times"]),
        ("a sample of 6 from 18 tickets", stream_of(18, 6), ["whole times"]),
        ("a seed as text", but(own, seed="3"), ["seed"]),
        ("a seed of 1.5", but(own, seed=1.5), ["seed"]),
        ("a draw too few", but(own, draws=own_draws[:-1]), ["draws"]),
        ("a draw too many", but(own, draws=own_draws + [0]), ["draws"]),
        ("a draw one past its range", but(own, draws=own_draws[:3] + [9] + own_draws[4:]), ["draws"]),
        ("a draw of -1", but(own, draws=own_draws[:-1] + [-1]), ["draws"]),
        ("a draw as text", but(own, draws=own_draws[:-1] + ["7"]), ["draws"]),
        ("a draw of half a slot", but(own, draws=own_draws[:-1] + [7.5]), ["draws"]),
        ("the draws as text", but(own, draws="1" * 15), ["draws"]),
        ("counts over 9999 seeds", with_counts(own, runs=9999), ["counts"]),
        ("counts without their least", but(own, counts=without(own["counts"], "min")), ["counts"]),
        ("counts with a key more", with_counts(own, seeds=10000), ["counts"]),
        ("a count too few", with_counts(own, reservoir=own["counts"]["reservoir"][:-1]), ["counts"]),
        ("nineteen counts that add up", but(own, counts=counts_of([2632] * 11 + [2631] * 8)), ["counts"]),
        ("twenty-one counts that add up", but(own, counts=counts_of([2381] * 20 + [2380])), ["counts"]),
        ("the counts of each ticket as text", with_counts(own, reservoir="2500" * 5), ["counts"]),
        ("a count below zero", but(own, counts=counts_of([-1, 5001] + [2500] * 18)), ["counts"]),
        ("a count of half a ticket", but(own, counts=counts_of([2500.5, 2499.5] + [2500] * 18)), ["counts"]),
        ("counts that add up to one more", with_counts(own, reservoir=[own["counts"]["reservoir"][0] + 1] + own["counts"]["reservoir"][1:]), ["counts"]),
        ("counts that add up to one less", with_counts(own, reservoir=[own["counts"]["reservoir"][0] - 1] + own["counts"]["reservoir"][1:]), ["counts"]),
        ("a least count that is not the least", with_counts(own, min=own["counts"]["min"] - 1), ["counts"]),
        ("a most count that is not the most", with_counts(own, max=own["counts"]["max"] + 1), ["counts"]),
        ("an expected count of 2501", with_counts(own, expected=2501), ["counts"]),
        ("a count more than a tenth above", but(own, counts=counts_of([2751, 2375, 2374] + [2500] * 17)), ["tenth"]),
        ("a count more than a tenth below", but(own, counts=counts_of([2249, 2626, 2625] + [2500] * 17)), ["tenth"]),
        ("a practice line without its total", but(own, practice=without(own["practice"], "total")), ["practice"]),
        ("a practice line with a key more", with_practice(own, seed=3), ["practice"]),
        ("a reservoir for each label written as text", with_practice(own, perLabel="2"), ["practice"]),
        ("no ticket for each label", kept(own, 0), ["practice"]),
        ("a label without its sample", with_practice(own, samples=without(own["practice"]["samples"], "outage"), total=6), ["practice"]),
        ("a sample for a label the stream does not have", with_sample(own, "spam", []), ["practice"]),
        ("the sample of a label as text", with_sample(own, "access", "t7"), ["practice"]),
        ("a sample one short", with_practice(with_sample(own, "bug", ["t02"]), total=7), ["practice"]),
        ("a sample one long", with_practice(with_sample(own, "bug", ["t02", "t05", "t08"]), total=9), ["practice"]),
        ("a sample with a ticket of another label", with_sample(own, "access", ["t07", "t08"]), ["practice"]),
        ("a sample out of order", with_sample(own, "bug", ["t08", "t02"]), ["practice"]),
        ("a sample with a ticket twice", with_sample(own, "bug", ["t02", "t02"]), ["practice"]),
        ("a total of one more", with_practice(own, total=9), ["practice"]),
        ("a total of one less", with_practice(own, total=7), ["practice"]),
        ("a reservoir of 8 for each label, whose 19 no even sample can take and miss a label", kept(own, 8), ["practice"]),
        ("a stream of one label", with_practice(one_label, samples={"billing": ["t01", "t02"]}, total=2), ["practice"]),
        ("the samples as a list, for labels named 0 and 1", with_practice(zero_one, samples=[["t01", "t03"], ["t02", "t04"]], total=4), ["practice"]),
        ("a practice line never missed", with_practice(own, missed=0), ["practice"]),
        ("missed in more seeds than were run", with_practice(own, missed=10001), ["practice"]),
        ("the seeds missed as text", with_practice(own, missed="6044"), ["practice"]),
        ("several limits at once", with_practice(with_tickets(but(own, seed="3"), lambda tickets: (set_at(1, 0, "t01")(tickets), set_at(3, 1, 0)(tickets))), missed=0),
         ["names", "order", "seed", "practice"]),
        ("a first draw not under the sample", but(own, draws=[5] + own_draws[1:]), ["first"]),
        ("the next two draws alike", but(own, draws=own_draws[:2] + [4] + own_draws[3:]), ["first"]),
        ("a draw under the sample among those that pass", but(own, draws=own_draws[:4] + [4] + own_draws[5:]), ["passes"]),
        ("one take after them", but(own, draws=own_draws[:10] + [8] + own_draws[11:]), ["takes"]),
        ("one pass after them", but(own, draws=own_draws[:8] + [1, 2, 0, 3, 4, 1, 7]), ["passes after"]),
        ("a walk that breaks twice", but(own, draws=[5] + own_draws[1:4] + [4] + own_draws[5:]), ["first", "passes"]),
        ("what shipped from one hour", with_tickets(own, hours_from(0, 4, 0)), ["shipped hours"]),
        ("a sample from one hour", with_tickets(own, hours_from(3, 15, 2)), ["sample hours"]),
    ]


ACCEPTED = [(16, 2), (15, 3), (16, 4), (20, 5)]   # the sizes of stream and sample the limits accept


def widest(n, k):
    """A stream of n tickets and a sample of k at its widest: every number its captions print at its most digits, the
    hours from 10 to 23, four digits for each count, and a practice line of n - 2 for each label, n - 1 in all, missed
    in every seed. No stream the limits accept prints a longer caption."""
    steps = []
    for j in range(n - k):
        seen = k + j + 1
        takes = j < 3 or 8 <= j < n - k - 2
        steps.append({"ticket": "zzz", "seen": seen, "slot": k - 1 if takes else seen - 1, "replaces": "zzz" if takes else None})
    return {"tickets": [["zzz", 23, "x"]] * n, "k": k, "seed": 0, "shipped": {"sample": ["zzz"] * k, "hours": [10, 23]}, "steps": steps,
            "sample": ["zzz"] * k, "sorted": ["zzz"] * k, "hours": [10, 23],
            "counts": {"runs": RUNS, "reservoir": [], "min": 1125, "max": 2750, "expected": 1250},
            "practice": {"perLabel": n - 2, "samples": {}, "total": n - 1, "missed": RUNS}}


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

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        own = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        self.assertEqual(derive_trace(own), derive_trace(), "traced from tickets.json, the lesson's own stream is the one solution.py holds")
        for data, trace in zip(inputs, traces):
            tickets, k = as_rows(data["tickets"]), data["k"]
            self.assertEqual(limits_broken(data), [], "a stream the figure can draw")
            # The draws are the seed's: random.Random as the reservoir used it, one for each ticket after the first k.
            rng = Recording(data["seed"])
            sample = reservoir(stream(tickets), k, rng)
            self.assertEqual([result for _, result in rng.draws], data["draws"])
            self.assertEqual([seen for seen, _ in rng.draws], list(range(k + 1, len(tickets) + 1)))
            # lesson_support's replay, which works the slots out backwards from the draws, ends on the same sample.
            self.assertEqual(replay(tickets, k, rng.draws), sample)
            self.assertEqual(names(sorted(sample)), trace["sorted"])
            self.assertEqual(names(first_lines(stream(tickets), k)), trace["shipped"]["sample"])
            self.assertEqual(data["counts"], trace["counts"], "the counts are the reservoir's over ten thousand seeds")
            self.assertEqual(sum(trace["counts"]["reservoir"]), RUNS * k)
            self.assertEqual(data["practice"], trace["practice"], "the practice line is what practice_answer.py does")
            self.assertTrue(all(ticket[2] == label for label, ids in trace["practice"]["samples"].items() for ticket in tickets if ticket[0] in ids))
        self.assertEqual([captions(trace) for trace in traces], [
            ["A stream of 15 tickets, in the order they arrived. Nothing says how many there will be. 3 are wanted for a spot check.",
             "What shipped read the first 3 lines and stopped: r01 to r03, all from hours 0 to 1. The other 12 could never be chosen.",
             "A reservoir starts the same way: the first 3 tickets fill its 3 slots. But it reads on.",
             "Ticket 4 draws a number from 0 to 3. It is 0, under 3, so the ticket takes slot 0. Tickets 5 and 6 draw 2 and 1, and take those slots.",
             "Tickets 7 to 11 draw 6, 5, 6, 5 and 6. None is under 3, so they pass. A later ticket has a smaller chance to get in: 3 in 11 for the last of these.",
             "Ticket 12 draws 0 and ticket 14 draws 1, and each takes its slot. The other 2 pass. The sample is r05, r12 and r14, from hours 6 to 21.",
             "Is that fair to the early tickets, which can be thrown out again? Over 10000 seeds, every ticket is in the sample between 1928 and 2048 times: one time in five, for the first as for the last.",
             "Practice variation: keep a reservoir for each label. An even sample of 8 misses a label in 3879 of 10000 seeds, and 2 for each label never do."],
            ["A stream of 16 tickets, in the order they arrived. Nothing says how many there will be. 2 are wanted for a spot check.",
             "What shipped read the first 2 lines and stopped: s01 to s02, all from hours 0 to 2. The other 14 could never be chosen.",
             "A reservoir starts the same way: the first 2 tickets fill its 2 slots. But it reads on.",
             "Ticket 3 draws a number from 0 to 2. It is 0, under 2, so the ticket takes slot 0. Tickets 4 and 5 draw 1 and 0, and take those slots.",
             "Tickets 6 to 10 draw 4, 2, 4, 8 and 9. None is under 2, so they pass. A later ticket has a smaller chance to get in: 2 in 10 for the last of these.",
             "Ticket 11 draws 0, ticket 12 draws 0 and ticket 16 draws 0, and each takes its slot. The other 3 pass. The sample is s04 and s16, from hours 5 to 23.",
             "Is that fair to the early tickets, which can be thrown out again? Over 10000 seeds, every ticket is in the sample between 1186 and 1301 times: one time in eight, for the first as for the last.",
             "Practice variation: keep a reservoir for each label. An even sample of 10 misses a label in 4054 of 10000 seeds, and 3 for each label never do."],
        ])
        # The lesson's own captions, as the figure has always printed them.
        self.assertEqual(captions(derive_trace()), [
            "A stream of 20 tickets, in the order they arrived. Nothing says how many there will be. 5 are wanted for a spot check.",
            "What shipped read the first 5 lines and stopped: t01 to t05, all from hours 0 to 3. The other 15 could never be chosen.",
            "A reservoir starts the same way: the first 5 tickets fill its 5 slots. But it reads on.",
            "Ticket 6 draws a number from 0 to 5. It is 1, under 5, so the ticket takes slot 1. Tickets 7 and 8 draw 4 and 2, and take those slots.",
            "Tickets 9 to 13 draw 5, 9, 7, 10 and 9. None is under 5, so they pass. A later ticket has a smaller chance to get in: 5 in 13 for the last of these.",
            "Ticket 14 draws 1 and ticket 16 draws 0, and each takes its slot. The other 5 pass. The sample is t04, t07, t08, t14 and t16, from hours 2 to 16.",
            "Is that fair to the early tickets, which can be thrown out again? Over 10000 seeds, every ticket is in the sample between 2425 and 2597 times: one time in four, for the first as for the last.",
            "Practice variation: keep a reservoir for each label. An even sample of 8 misses a label in 6044 of 10000 seeds, and 2 for each label never do."])

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases}), sum(1 for _, _, keys in cases if not keys)), (98, 98, 14))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, {"fields", "sample", "stream", "tickets", "names", "order", "divides", "whole times", "seed", "draws",
                                                                       "counts", "tenth", "practice", "first", "passes", "takes", "passes after", "shipped hours",
                                                                       "sample hours"}, "every limit but the pace refuses a stream")
        own = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        # The sizes of stream and sample the limits accept, of every size up to 24 tickets and 8 slots: four.
        self.assertEqual([(n, k) for k in range(1, 9) for n in range(1, 25) if limits_broken(stream_of(n, k)) == []], ACCEPTED)
        # Every way the draws of a stream can fall at those sizes, where a draw under k takes the slot of its place and any
        # other passes: the first three take and the next five pass, then two or more of the rest take and two or more pass.
        counted = {}
        for n, k in ACCEPTED:
            base = stream_of(n, k)
            tally = Counter()
            for mask in range(2 ** (n - k)):
                draws = [j % k if mask >> j & 1 else k + j for j in range(n - k)]
                tally[(limits_broken({**base, "draws": draws}) or ["fits"])[0]] += 1
            counted[(n, k)] = dict(tally)
        self.assertEqual(counted, {(16, 2): {"first": 14336, "passes": 1984, "takes": 7, "passes after": 7, "fits": 50},
                                   (15, 3): {"first": 3584, "passes": 496, "takes": 5, "passes after": 5, "fits": 6},
                                   (16, 4): {"first": 3584, "passes": 496, "takes": 5, "passes after": 5, "fits": 6},
                                   (20, 5): {"first": 28672, "passes": 3968, "takes": 8, "passes after": 8, "fits": 112}})
        # The other edges, scanned: the hour of the last ticket, a count a tenth from its share, the reservoir of each label.
        def with_last_hour(hour):
            data = copy.deepcopy(own)
            data["tickets"][-1][1] = hour
            return data

        def with_counts(first):
            values = [first, 5000 - first] + [2500] * 18
            return {**copy.deepcopy(own), "counts": {"runs": RUNS, "reservoir": values, "min": min(values), "max": max(values), "expected": 2500}}

        def kept(per_label):
            labels = sorted({ticket[2] for ticket in own["tickets"]})
            samples = {label: sorted(ticket[0] for ticket in own["tickets"] if ticket[2] == label)[:per_label] for label in labels}
            return {**copy.deepcopy(own), "practice": {**own["practice"], "perLabel": per_label, "samples": samples, "total": sum(len(ids) for ids in samples.values())}}
        self.assertEqual([hour for hour in range(-3, 28) if not limits_broken(with_last_hour(hour))], list(range(own["tickets"][-2][1], 24)))
        self.assertEqual([first for first in range(2200, 2801) if not limits_broken(with_counts(first))], list(range(2250, 2751)))
        # A reservoir of 8 for each label keeps 19 of the 20 tickets, which an even sample of 19 can never miss a label with.
        self.assertEqual([per_label for per_label in range(0, 21) if not limits_broken(kept(per_label))], list(range(1, 8)))
        # The pace: no caption of a stream the limits accept reads faster than 41.7 characters a second, so the model's check
        # of the pace stands behind the other limits and refuses nothing they let through.
        paces = [[round(len(text) / seconds, 1) for text, seconds in zip(captions(widest(n, k)), DURATIONS)] for n, k in ACCEPTED]
        self.assertEqual([max(column) for column in zip(*paces)], [31.1, 31.8, 24.2, 26.8, 32.6, 40.6, 41.7, 33.0])


if __name__ == "__main__":
    unittest.main()

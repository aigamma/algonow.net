"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the split by customer is
compared with an independent walk of the customers, and the leaked tickets
with an independent count (lesson_support.py). The seeded property checks and
the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import hashlib
import json
import os
import re
import subprocess
import sys
import unittest
from collections import Counter

from lesson_support import FIXTURES, PACKAGE, expected, ids, leak_count, run_alone, run_source_alone, shuffled, walk
from group_split import practice_answer
from group_split.solution import SEED, SHARE, TICKETS, customers_of, leaked, split_by_customer, split_by_row

ORDER = ["fig", "acme", "birch", "cedar", "elm", "dune"]            # the customers, shuffled with the seed of the lesson
UNEVEN = [{"id": f"u{number:02d}", "customer": name, "label": "bug"} for number, name in enumerate("a a a a a b b b b c c c d d e e".split())]
EMPTY_SIDE = "one side of the split is empty: too few customers for this share"


def number_of(name):
    """A customer's number from 0 to 99, computed from the raw bytes of the hash."""
    return int.from_bytes(hashlib.sha256(name.encode("utf-8")).digest(), "big") % 100


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_sixteen_tickets_from_six_customers(self):
        self.assertEqual(ids(TICKETS), [f"t{number:02d}" for number in range(1, 17)])
        self.assertEqual(Counter(ticket["customer"] for ticket in TICKETS), {"acme": 5, "birch": 4, "cedar": 3, "dune": 2, "elm": 1, "fig": 1})
        self.assertTrue(all(sorted(ticket) == ["customer", "id", "label"] for ticket in TICKETS))
        self.assertEqual((SHARE, SEED, round(SHARE * len(TICKETS))), (0.25, 9, 4))
        self.assertEqual(json.loads(json.dumps(TICKETS)), TICKETS)

    def test_what_shipped_shuffles_the_tickets_and_every_held_out_ticket_leaks(self):
        train, valid = split_by_row(TICKETS, SHARE, SEED)
        self.assertEqual(ids(valid), ["t04", "t02", "t07", "t09"])
        self.assertEqual((ids(valid), ids(train)), (ids(shuffled(TICKETS, SEED))[:4], ids(shuffled(TICKETS, SEED))[4:]), "a seeded shuffle, cut after four")
        self.assertEqual(ids(leaked(train, valid)), ["t04", "t02", "t07", "t09"])
        self.assertEqual(sorted(customers_of(train) & customers_of(valid)), ["acme", "birch", "cedar"])

    def test_split_by_customer_keeps_every_customer_whole(self):
        train, valid = split_by_customer(TICKETS, SHARE, SEED)
        self.assertEqual(ids(valid), ["t12", "t04", "t09", "t14"])
        self.assertEqual(ids(train), ["t01", "t03", "t07", "t11", "t16", "t02", "t06", "t10", "t15", "t08", "t05", "t13"])
        self.assertEqual((sorted(customers_of(valid)), sorted(customers_of(train))), (["cedar", "fig"], ["acme", "birch", "dune", "elm"]))
        self.assertEqual(leaked(train, valid), [])
        self.assertTrue(customers_of(train).isdisjoint(customers_of(valid)))

    def test_the_customers_are_walked_in_shuffled_order_and_one_that_does_not_fit_is_passed_over(self):
        self.assertEqual(shuffled(sorted(customers_of(TICKETS)), SEED), ORDER)
        steps, train, valid = walk(TICKETS, ORDER, 4)
        self.assertEqual([(step["customer"], step["size"], step["fits"], step["held"]) for step in steps],
                         [("fig", 1, True, 1), ("acme", 5, False, 1), ("birch", 4, False, 1), ("cedar", 3, True, 4), ("elm", 1, False, 4), ("dune", 2, False, 4)])
        for seed in range(50):
            order = shuffled(sorted(customers_of(TICKETS)), seed)
            _, walked_train, walked_valid = walk(TICKETS, order, 4)
            train, valid = split_by_customer(TICKETS, SHARE, seed)
            self.assertEqual((ids(train), ids(valid)), (walked_train, walked_valid), seed)

    def test_every_ticket_is_on_exactly_one_side_and_no_customer_on_two(self):
        for seed in range(50):
            for share in (0.25, 0.4, 0.5):
                train, valid = split_by_customer(TICKETS, share, seed)
                self.assertEqual(sorted(ids(train) + ids(valid)), ids(TICKETS))
                self.assertEqual(leak_count(train, valid), 0)
                self.assertLessEqual(len(valid), round(share * len(TICKETS)))

    def test_the_order_of_the_file_does_not_change_which_customers_are_held_out(self):
        for seed in range(20):
            _, valid = split_by_customer(TICKETS, SHARE, seed)
            _, moved = split_by_customer(shuffled(TICKETS, seed + 100), SHARE, seed)
            self.assertEqual(customers_of(moved), customers_of(valid))
        self.assertEqual(ids(split_by_customer(TICKETS, SHARE, SEED)[1]), ids(split_by_customer(TICKETS, SHARE, SEED)[1]), "the same seed gives the same split")
        self.assertEqual(sorted(customers_of(split_by_customer(TICKETS, SHARE, 5)[1])), ["birch"], "another seed can hold out another customer")

    def test_validation_is_never_over_the_target_and_can_be_under_it(self):
        sizes = {len(split_by_customer(UNEVEN, 0.25, seed)[1]) for seed in range(50)}
        self.assertEqual(sizes, {3, 4}, "customers of 5, 4, 3, 2 and 2 tickets: a quarter is 4, and some seeds reach only 3")

    def test_a_split_with_an_empty_side_is_refused(self):
        two = [ticket for ticket in UNEVEN if ticket["customer"] in ("a", "b")]
        for tickets, share in ((two, 0.25), (TICKETS, 1.0), (TICKETS, 0.0), ([], 0.25)):
            with self.assertRaises(ValueError) as caught:
                split_by_customer(tickets, share, SEED)
            self.assertEqual(str(caught.exception), EMPTY_SIDE)

    def test_leaked_returns_the_validation_tickets_whose_customer_is_in_train(self):
        train = [TICKETS[0], TICKETS[1]]                    # acme, birch
        valid = [TICKETS[2], TICKETS[3], TICKETS[5]]        # acme, cedar, birch
        self.assertEqual(leaked(train, valid), [TICKETS[2], TICKETS[5]], "the tickets themselves, in validation order")
        self.assertEqual(customers_of(valid), {"acme", "cedar", "birch"})
        self.assertEqual((leaked([], valid), leaked(train, []), customers_of([])), ([], [], set()))
        for seed in range(50):
            train, valid = split_by_row(TICKETS, SHARE, seed)
            self.assertEqual(len(leaked(train, valid)), leak_count(train, valid))

    def test_the_target_is_rounded_and_a_half_goes_to_the_even_number(self):
        ten = TICKETS[:10]
        self.assertEqual((round(0.25 * 10), round(0.35 * 10)), (2, 4), "2.5 rounds to 2 and 3.5 to 4")
        self.assertEqual(len(split_by_row(ten, 0.25, SEED)[1]), 2)
        self.assertEqual(len(split_by_row(ten, 0.35, SEED)[1]), 4)

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(TICKETS)
        split_by_row(TICKETS, SHARE, SEED)
        train, valid = split_by_customer(TICKETS, SHARE, SEED)
        leaked(train, valid)
        customers_of(TICKETS)
        practice_answer.split_by_hash(TICKETS, SHARE)
        self.assertEqual(TICKETS, before)
        self.assertIs(valid[0], TICKETS[11], "the split holds the same ticket records, not copies")


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its split_by_hash replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def split_by_hash(tickets, share):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: 2 customers changed sides when two new customers arrived: cedar, dune\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_hashes_the_ticket_and_not_the_customer(self):
        by_ticket = '''def split_by_hash(tickets, share):
    train, valid = [], []
    for ticket in tickets:
        digest = hashlib.sha256(ticket["id"].encode("utf-8")).hexdigest()
        side = valid if int(digest, 16) % 100 < round(share * 100) else train
        side.append(ticket)
    return train, valid'''
        result = run_source_alone(self.edited_starter(by_ticket))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: no customer may be on both sides, and these are: acme, birch, cedar")
        self.assertEqual(result.stderr, "")

    def test_starter_check_catches_a_version_with_another_hash(self):
        other = '''def split_by_hash(tickets, share):
    train, valid = [], []
    for ticket in tickets:
        digest = hashlib.md5(ticket["customer"].encode("utf-8")).hexdigest()
        side = valid if int(digest, 16) % 100 < round(share * 100) else train
        side.append(ticket)
    return train, valid'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: with sha256 and one hundred buckets, the numbers under 25 belong to dune and fig; validation got ['elm', 'fig']")
        self.assertEqual(result.stderr, "")

    def test_a_version_that_numbers_each_customer_once_also_prints_the_expected_output(self):
        numbered = '''def split_by_hash(tickets, share):
    number = {}
    for name in customers_of(tickets):
        number[name] = int(hashlib.sha256(name.encode("utf-8")).hexdigest(), 16) % 100
    train, valid = [], []
    for ticket in tickets:
        if number[ticket["customer"]] < round(share * 100):
            valid.append(ticket)
        else:
            train.append(ticket)
    return train, valid'''
        result = run_source_alone(self.edited_starter(numbered))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_decides_each_customer_alone_from_a_hash_of_its_name(self):
        split = practice_answer.split_by_hash
        train, valid = split(TICKETS, SHARE)
        self.assertEqual((ids(valid), len(train)), (["t05", "t12", "t13"], 13), "dune and fig, in file order")
        self.assertEqual({name: number_of(name) for name in ORDER}, {"fig": 7, "acme": 99, "birch": 83, "cedar": 77, "elm": 47, "dune": 22})
        for share in (0.0, 0.07, 0.08, 0.22, 0.23, 0.25, 0.5, 0.78, 1.0):
            train, valid = split(TICKETS, share)
            self.assertEqual(customers_of(valid), {name for name in ORDER if number_of(name) < round(share * 100)}, share)
            self.assertEqual(sorted(ids(train) + ids(valid)), ids(TICKETS))
            self.assertEqual(leak_count(train, valid), 0)
        self.assertGreater(0.07 * 100, 7, "0.07 * 100 is a little over 7 as a float, which is why the share is rounded")
        self.assertEqual(split(TICKETS, 0.07)[1], [], "fig has the number 7, and 7 is not under 7")
        later_train, later_valid = split(TICKETS + practice_answer.ARRIVED, SHARE)
        self.assertEqual(sorted(customers_of(later_valid)), ["dune", "fig", "harbor"])
        self.assertEqual(practice_answer.moved(practice_answer.sides(*split(TICKETS, SHARE)), practice_answer.sides(later_train, later_valid)), [])
        seeded = practice_answer.moved(practice_answer.sides(*split_by_customer(TICKETS, SHARE, SEED)), practice_answer.sides(*split_by_customer(TICKETS + practice_answer.ARRIVED, SHARE, SEED)))
        self.assertEqual(seeded, ["cedar", "dune"], "the seeded shuffle of the worked example moves two customers")

    def test_the_built_in_hash_of_a_name_changes_from_run_to_run(self):
        seen = set()
        for seed in ("1", "2", "3"):
            env = dict(os.environ, PYTHONHASHSEED=seed)
            result = subprocess.run([sys.executable, "-c", "import hashlib; print(hash('acme'), hashlib.sha256(b'acme').hexdigest()[:12])"], env=env, capture_output=True, text=True, timeout=60)
            self.assertEqual(result.returncode, 0, result.stderr)
            seen.add(tuple(result.stdout.split()))
        self.assertEqual(len({built_in for built_in, _ in seen}), 3, "Python's own hash of a string is salted for each run")
        self.assertEqual(len({digest for _, digest in seen}), 1, "a sha256 digest is the same in every run")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import hashlib"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def split_by_hash"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        tickets = "# Labeled tickets in the order they arrived."
        self.assertEqual(segment(starter, tickets, "def split_by_customer"), segment(text, tickets, "def split_by_row"), "the practice runs on the same tickets, share, and seed")
        self.assertEqual(segment(starter, "def split_by_customer", "# Three tickets that arrive"), segment(text, "def split_by_customer", "def report"), "with the same split by customer and the same leak check")


def derive_trace(tickets=TICKETS, share=SHARE, seed=SEED, arrived=practice_answer.ARRIVED):
    """Everything the animation needs, from the real functions: both splits
    with their leaked tickets and shared customers, the walk of the customers
    (checked here against the split it explains), and the practice answer's
    result before and after the new customers arrive. The animation's
    JavaScript port must reproduce this exactly. The further inputs the figure
    replays after each rest (alternate-inputs.json) are traced the same way,
    from their own tickets, share, seed and tickets that arrive later."""
    target = round(share * len(tickets))

    def side(train, valid):
        return {"train": ids(train), "valid": ids(valid), "leaked": ids(leaked(train, valid)), "both": sorted(customers_of(train) & customers_of(valid))}

    by_customer = split_by_customer(tickets, share, seed)
    order = shuffled(sorted(customers_of(tickets)), seed)
    steps, walked_train, walked_valid = walk(tickets, order, target)
    assert (walked_train, walked_valid) == (ids(by_customer[0]), ids(by_customer[1]))
    hashed = practice_answer.split_by_hash(tickets, share)
    later = practice_answer.split_by_hash(tickets + arrived, share)
    seeded_later = split_by_customer(tickets + arrived, share, seed)
    return {
        "target": target,
        "tickets": [[ticket["id"], ticket["customer"]] for ticket in tickets],
        "shipped": side(*split_by_row(tickets, share, seed)),
        "byCustomer": {**side(*by_customer), "order": order, "walk": steps},
        "practice": {"valid": sorted(customers_of(hashed[1])), "tickets": len(hashed[1]), "later": sorted(customers_of(later[1])),
                     "movedByHash": practice_answer.moved(practice_answer.sides(*hashed), practice_answer.sides(*later)),
                     "movedBySeed": practice_answer.moved(practice_answer.sides(*by_customer), practice_answer.sides(*seeded_later))},
    }


def fixture_of(tickets, share, seed, arrived):
    """An input of the figure, as tickets.json and alternate-inputs.json hold
    it: the orders random.Random(seed).shuffle gives, and each name's number."""
    names = sorted(customers_of(tickets + arrived))
    return {"tickets": tickets, "share": share, "seed": seed, "shuffledTickets": ids(shuffled(tickets, seed)),
            "shuffledCustomers": shuffled(sorted(customers_of(tickets)), seed),
            "practice": {"arrived": arrived, "shuffledCustomers": shuffled(names, seed), "numbers": {name: number_of(name) for name in names}}}


def trace_of(data):
    """The trace of one input of the figure."""
    return derive_trace(data["tickets"], data["share"], data["seed"], data["practice"]["arrived"])


def listed(values):
    values = [str(value) for value in values]
    return values[0] if len(values) == 1 else f"{', '.join(values[:-1])} and {values[-1]}"


def walk_in_words(steps, target):
    """The walk as the caption tells it: runs of customers that fit or do not,
    and a clause of its own for the customer that fills validation."""
    last = next((index for index, step in enumerate(steps) if step["held"] == target), -1)
    runs = []
    for step in steps if last < 0 else steps[:last]:
        if runs and runs[-1][0] == step["fits"]:
            runs[-1][1].append(step["customer"])
        else:
            runs.append((step["fits"], [step["customer"]]))
    words = [f"{listed(names)} {('fits' if len(names) == 1 else 'fit') if fits else ('does not' if len(names) == 1 else 'do not')}" for fits, names in runs]
    return ", ".join(words + ([f"{steps[last]['customer']} fits and fills it"] if last >= 0 else []))


def captions(trace):
    """The seven captions of the figure, written from a trace as the model
    writes them."""
    tickets, target, shipped, by_customer, practice = trace["tickets"], trace["target"], trace["shipped"], trace["byCustomer"], trace["practice"]
    customer_of = dict(tickets)
    customers = list(dict.fromkeys(customer for _, customer in tickets))
    held_out = sorted({customer_of[ticket] for ticket in by_customer["valid"]})
    leak = f"All {target}" if len(shipped["leaked"]) == target else f"{len(shipped['leaked'])} of those {target}"
    return [
        f"{len(tickets)} labeled tickets from {len(customers)} customers, in the order they arrived. Each box is one ticket, marked with its customer. {target} of them are to be held out for validation.",
        f"What shipped shuffled the tickets and cut off the first {target} for validation: tickets from {listed([customer_of[ticket] for ticket in shipped['valid']])}. The other {len(shipped['train'])} are the training set.",
        f"{leak} are from customers that are also in train: {listed(shipped['both'])}. A model can score well on them by remembering the customer, and that says nothing about a new one.",
        f"Now shuffle the customers, not the tickets: {', '.join(by_customer['order'])}. Every customer keeps all of its tickets together.",
        f"Walk the customers in that order. One is held out whole while it still fits within {target} tickets: {walk_in_words(by_customer['walk'], target)}. Everyone else goes to train.",
        f"Validation holds {len(by_customer['valid'])} tickets from {listed(held_out)}, and train holds {len(by_customer['train'])} from the other {len(customers) - len(held_out)} customers. No customer is on both sides, so {len(by_customer['leaked'])} of {len(by_customer['valid'])} leak.",
        f"Practice variation: decide each customer alone, from a hash of its name. Then nobody changes sides when new customers arrive, where this seeded shuffle moves {len(practice['movedBySeed'])} of the {len(customers)}: {listed(practice['movedBySeed'])}.",
    ]


TRAIN_X, PITCH, CHIP_W, ROW_TO = 268, 49, 44, 892     # the model's train column, step and ticket width; a row ends by 892


def limits_broken(data):
    """Every limit of the figure an input breaks, in the order the model's
    refuseInput() and refuse() check them; the model names the first. When a
    side of the split by customer would be empty, the lesson's own function
    refuses the input, and so does the model's port of it."""
    tickets, share, practice = data["tickets"], data["share"], data["practice"]
    same = lambda order, items: len(order) == len(items) and sorted(order) == sorted(items)
    keys = []
    if any(not re.fullmatch(r"[a-z]{1,5}", ticket["customer"]) for ticket in tickets):
        keys.append("names")
    all_ids = [ticket["id"] for ticket in tickets + practice["arrived"]]
    if any(not isinstance(ticket_id, str) or not ticket_id for ticket_id in all_ids) or len(set(all_ids)) != len(all_ids):
        keys.append("ids")
    if len(tickets) > 16:
        keys.append("count")
    customers = list(dict.fromkeys(ticket["customer"] for ticket in tickets))
    if len(customers) > 6:
        keys.append("customers")
    is_number = isinstance(share, (int, float)) and not isinstance(share, bool)
    if not (is_number and 0 < share < 1):
        keys.append("share")
    elif not 3 <= round(share * len(tickets)) <= 4:
        keys.append("target")
    if not same(data["shuffledTickets"], all_ids[:len(tickets)]):
        keys.append("shuffled tickets")
    if not same(data["shuffledCustomers"], customers):
        keys.append("shuffled customers")
    if not practice["arrived"] or any(ticket["customer"] in customers for ticket in practice["arrived"]):
        keys.append("arrived")
    everyone = list(dict.fromkeys(customers + [ticket["customer"] for ticket in practice["arrived"]]))
    if not same(practice["shuffledCustomers"], everyone):
        keys.append("practice shuffled")
    numbers = practice["numbers"]
    if not same(list(numbers), everyone) or any(type(numbers.get(name)) is not int or not 0 <= numbers[name] <= 99 for name in everyone):
        keys.append("numbers")
    if not is_number:
        return keys          # the real functions cannot split by a share that is not a number
    try:
        trace = trace_of(data)
    except ValueError as error:
        return keys + [str(error)]
    shipped, by_customer = trace["shipped"], trace["byCustomer"]
    customer_of = dict(trace["tickets"])
    row_end = lambda count: TRAIN_X + (count - 1) * PITCH + CHIP_W
    checks = [("leak", len(shipped["leaked"]) < 2), ("both", len(shipped["both"]) < 2), ("valid", len(by_customer["valid"]) < 2),
              ("others", len(customers) - len({customer_of[ticket] for ticket in by_customer["valid"]}) < 2),
              ("room shipped", row_end(len(shipped["train"])) > ROW_TO), ("room result", row_end(len(by_customer["train"])) > ROW_TO),
              ("moved", not trace["practice"]["movedBySeed"])]
    return keys + [key for key, broken in checks if broken]


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on tickets.json and replays
    expected-trace.json; both are pinned to the lesson files here, so the
    picture cannot drift."""

    def test_tickets_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        arrived = practice_answer.ARRIVED
        names = sorted(customers_of(TICKETS + arrived))
        self.assertEqual(fixture, {
            "tickets": TICKETS, "share": SHARE, "seed": SEED,
            "shuffledTickets": ids(shuffled(TICKETS, SEED)),
            "shuffledCustomers": shuffled(sorted(customers_of(TICKETS)), SEED),
            "practice": {"arrived": arrived, "shuffledCustomers": shuffled(names, SEED), "numbers": {name: number_of(name) for name in names}},
        })
        self.assertEqual(fixture["shuffledCustomers"], ORDER)
        self.assertEqual(fixture["practice"]["numbers"], {"acme": 99, "birch": 83, "cedar": 77, "dune": 22, "elm": 47, "fig": 7, "glade": 49, "harbor": 21})

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual((trace["shipped"]["valid"], trace["shipped"]["leaked"], trace["shipped"]["both"]), (["t04", "t02", "t07", "t09"], ["t04", "t02", "t07", "t09"], ["acme", "birch", "cedar"]))
        self.assertEqual((trace["byCustomer"]["valid"], trace["byCustomer"]["leaked"], trace["byCustomer"]["both"]), (["t12", "t04", "t09", "t14"], [], []))
        self.assertEqual([step["fits"] for step in trace["byCustomer"]["walk"]], [True, False, False, True, False, False])
        self.assertEqual(trace["practice"], {"valid": ["dune", "fig"], "tickets": 3, "later": ["dune", "fig", "harbor"], "movedByHash": [], "movedBySeed": ["cedar", "dune"]})

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further files of tickets
        (alternate-inputs.json), each traced in alternate-traces.json: fourteen
        tickets from five customers, where what shipped holds out three and two
        of them leak, and the walk holds out two customers in a row; and
        fifteen from four customers, where all four held out by what shipped
        leak and the walk never fills validation. Each stored trace is what the
        real functions do; each order is the one random.Random(seed).shuffle
        gives and each number the one sha256 gives; the leaks agree with an
        independent count; and the captions say each file's own counts."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual((len(inputs), len(traces)), (2, 2))
        for data, stored in zip(inputs, traces):
            self.assertEqual(data, fixture_of(data["tickets"], data["share"], data["seed"], data["practice"]["arrived"]), "the orders random.Random(seed).shuffle gives, and each name's number")
            self.assertEqual(stored, trace_of(data))
            self.assertEqual(limits_broken(data), [])
            by_id = {ticket["id"]: ticket for ticket in data["tickets"]}
            for key in ("shipped", "byCustomer"):
                train, valid = [by_id[ticket] for ticket in stored[key]["train"]], [by_id[ticket] for ticket in stored[key]["valid"]]
                self.assertEqual(sorted(stored[key]["train"] + stored[key]["valid"]), sorted(by_id), f"{key}: every ticket on exactly one side")
                self.assertEqual(len(stored[key]["leaked"]), leak_count(train, valid), f"{key}: the leak agrees with an independent count")
            self.assertEqual((stored["byCustomer"]["leaked"], stored["byCustomer"]["both"], stored["practice"]["movedByHash"]), ([], [], []))
            self.assertTrue(json.loads(json.dumps(data["tickets"])) == data["tickets"] and all(sorted(ticket) == ["customer", "id", "label"] for ticket in data["tickets"]))
        self.assertEqual([(len(data["tickets"]), data["share"], trace["target"], data["seed"]) for data, trace in zip(inputs, traces)], [(14, 0.2, 3, 1214), (15, 0.25, 4, 76)])
        self.assertEqual([Counter(ticket["customer"] for ticket in data["tickets"]) for data in inputs],
                         [{"moss": 5, "kite": 4, "lark": 1, "pine": 2, "reed": 2}, {"opal": 5, "quay": 4, "vale": 3, "wren": 3}])
        self.assertEqual([(trace["shipped"]["valid"], trace["shipped"]["leaked"], trace["shipped"]["both"]) for trace in traces],
                         [(["t03", "t01", "t13"], ["t01", "t13"], ["kite", "moss"]), (["t02", "t15", "t10", "t11"], ["t02", "t15", "t10", "t11"], ["opal", "quay"])],
                         "lark's one ticket is held out whole, so it does not leak")
        self.assertEqual([[(step["customer"], step["size"], step["fits"], step["held"]) for step in trace["byCustomer"]["walk"]] for trace in traces], [
            [("reed", 2, True, 2), ("lark", 1, True, 3), ("pine", 2, False, 3), ("kite", 4, False, 3), ("moss", 5, False, 3)],
            [("opal", 5, False, 0), ("wren", 3, True, 3), ("quay", 4, False, 3), ("vale", 3, False, 3)]])
        self.assertEqual([trace["byCustomer"]["valid"] for trace in traces], [["t08", "t12", "t03"], ["t05", "t09", "t14"]], "input 3 holds out 3 of a target of 4: no customer left fits")
        self.assertEqual([trace["practice"] for trace in traces], [
            {"valid": ["lark"], "tickets": 1, "later": ["lark", "sage"], "movedByHash": [], "movedBySeed": ["lark", "pine", "reed"]},
            {"valid": ["opal"], "tickets": 5, "later": ["opal", "yew", "zinc"], "movedByHash": [], "movedBySeed": ["wren"]}])
        self.assertEqual([captions(trace) for trace in traces], [[
            "14 labeled tickets from 5 customers, in the order they arrived. Each box is one ticket, marked with its customer. 3 of them are to be held out for validation.",
            "What shipped shuffled the tickets and cut off the first 3 for validation: tickets from lark, moss and kite. The other 11 are the training set.",
            "2 of those 3 are from customers that are also in train: kite and moss. A model can score well on them by remembering the customer, and that says nothing about a new one.",
            "Now shuffle the customers, not the tickets: reed, lark, pine, kite, moss. Every customer keeps all of its tickets together.",
            "Walk the customers in that order. One is held out whole while it still fits within 3 tickets: reed fits, lark fits and fills it. Everyone else goes to train.",
            "Validation holds 3 tickets from lark and reed, and train holds 11 from the other 3 customers. No customer is on both sides, so 0 of 3 leak.",
            "Practice variation: decide each customer alone, from a hash of its name. Then nobody changes sides when new customers arrive, where this seeded shuffle moves 3 of the 5: lark, pine and reed.",
        ], [
            "15 labeled tickets from 4 customers, in the order they arrived. Each box is one ticket, marked with its customer. 4 of them are to be held out for validation.",
            "What shipped shuffled the tickets and cut off the first 4 for validation: tickets from quay, opal, quay and opal. The other 11 are the training set.",
            "All 4 are from customers that are also in train: opal and quay. A model can score well on them by remembering the customer, and that says nothing about a new one.",
            "Now shuffle the customers, not the tickets: opal, wren, quay, vale. Every customer keeps all of its tickets together.",
            "Walk the customers in that order. One is held out whole while it still fits within 4 tickets: opal does not, wren fits, quay and vale do not. Everyone else goes to train.",
            "Validation holds 3 tickets from wren, and train holds 12 from the other 3 customers. No customer is on both sides, so 0 of 3 leak.",
            "Practice variation: decide each customer alone, from a hash of its name. Then nobody changes sides when new customers arrive, where this seeded shuffle moves 1 of the 4: wren.",
        ]])
        # The lesson's own walk keeps its published words: the customer that fills validation has a clause of its own.
        self.assertEqual(captions(derive_trace())[4], "Walk the customers in that order. One is held out whole while it still fits within 4 tickets: fig fits, acme and birch do not, cedar fits and fills it. Everyone else goes to train.")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """The cases of the model's own refusal test, checked here against the
        real functions: limits_broken names every limit an input breaks, in
        the order the model checks them, and the model names the first."""
        own = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        second, third = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))

        def changed(data, change):
            out = copy.deepcopy(data)
            change(out)
            return out

        def reseeded(data, seed=None, rename=None):
            out = copy.deepcopy(data)
            for ticket in out["tickets"]:
                ticket["customer"] = (rename or {}).get(ticket["customer"], ticket["customer"])
            return fixture_of(out["tickets"], out["share"], data["seed"] if seed is None else seed, out["practice"]["arrived"])

        def file_of(rows, share, seed, arrives="sage tern sage"):
            tickets = [{"id": f"t{number:02d}", "customer": name, "label": "bug"} for number, name in enumerate(rows.split(), start=1)]
            arrived = [{"id": f"t{len(tickets) + number:02d}", "customer": name, "label": "bug"} for number, name in enumerate(arrives.split(), start=1)]
            return fixture_of(tickets, share, seed, arrived)

        def more_tickets(data):
            data["tickets"] += [{"id": "t16", "customer": "vale", "label": "access"}, {"id": "t17", "customer": "vale", "label": "access"}]
            for number, ticket in enumerate(data["practice"]["arrived"], start=18):
                ticket["id"] = f"t{number:02d}"

        order = third["shuffledTickets"]
        longest = file_of("aspen cedar hazel maple maple maple alder birch birch cedar cedar cedar birch cedar cedar", 0.2, 933399, "rowan larch")
        plural = file_of("reed reed lark reed moss moss kite moss moss reed moss pine reed kite", 0.25, 2)
        cases = [
            ([], "a customer of five letters", reseeded(third, rename={"opal": "opals"})),
            ([], "a share of 0.3 of 15 tickets, 4.5 rounded to 4", changed(third, lambda data: data.update(share=0.3))),
            ([], "a share of 0.28 of 16 tickets, 4.48 rounded to 4", changed(own, lambda data: data.update(share=0.28))),
            ([], "a share of 0.22 of 16 tickets, 3.52 rounded to 4: twelve train tickets", changed(own, lambda data: data.update(share=0.22))),
            ([], "a share of 0.18 of 14 tickets, 2.52 rounded to 3", changed(second, lambda data: data.update(share=0.18))),
            ([], "validation of two tickets", file_of("kite kite lark kite moss moss pine moss moss kite pine lark kite pine", 0.2, 0)),
            ([], "two other customers, three in all", file_of("vale vale opal vale quay quay quay vale quay vale quay opal vale vale opal", 0.25, 0)),
            ([], "the longest captions", longest),
            ([], "two customers in a row that fit, and three held out", plural),
            (["names", "shuffled customers", "practice shuffled", "numbers"], "a customer of six letters", changed(third, lambda data: [ticket.update(customer="harbor") for ticket in data["tickets"] if ticket["customer"] == "opal"])),
            (["names", "shuffled customers", "practice shuffled", "numbers"], "a customer with a capital letter", changed(third, lambda data: [ticket.update(customer="Opal") for ticket in data["tickets"] if ticket["customer"] == "opal"])),
            (["ids", "shuffled tickets"], "two tickets with one id", changed(third, lambda data: data["tickets"][1].update(id="t01"))),
            (["ids"], "a ticket that arrives with the id of one in the file", changed(third, lambda data: data["practice"]["arrived"][0].update(id="t01"))),
            (["ids", "shuffled tickets"], "a ticket with an empty id", changed(third, lambda data: data["tickets"][0].update(id=""))),
            (["count", "shuffled tickets", "room shipped", "room result"], "seventeen tickets", changed(third, more_tickets)),
            (["customers", "shuffled customers", "practice shuffled", "numbers"], "seven customers", changed(own, lambda data: data["tickets"][15].update(customer="gum"))),
            (["share", EMPTY_SIDE], "a share of 1", changed(third, lambda data: data.update(share=1))),
            (["share", EMPTY_SIDE], "a share of 0", changed(third, lambda data: data.update(share=0))),
            (["share"], "a share written as words", changed(third, lambda data: data.update(share="0.25"))),
            (["target"], "a share of 0.29 of 16 tickets, 4.64 rounded to 5", changed(own, lambda data: data.update(share=0.29))),
            (["target"], "a share of 0.33 of 15 tickets, 4.95 rounded to 5", changed(third, lambda data: data.update(share=0.33))),
            (["target", "leak", "both"], "a share of 0.17 of 14 tickets, 2.38 rounded to 2", changed(second, lambda data: data.update(share=0.17))),
            (["shuffled tickets"], "a ticket twice in the shuffled order", changed(third, lambda data: data.update(shuffledTickets=[order[0], order[0], *order[2:]]))),
            (["shuffled tickets"], "a ticket missing from the shuffled order", changed(third, lambda data: data.update(shuffledTickets=order[:-1]))),
            (["shuffled customers"], "a customer twice in the shuffled order", changed(third, lambda data: data.update(shuffledCustomers=[data["shuffledCustomers"][0]] * 2 + data["shuffledCustomers"][2:]))),
            (["arrived", "practice shuffled", "numbers", "moved"], "no tickets that arrive later", changed(third, lambda data: data["practice"].update(arrived=[]))),
            (["arrived"], "a ticket that arrives from a customer in the file", changed(third, lambda data: data["practice"]["arrived"][0].update(customer="opal"))),
            (["practice shuffled"], "a new customer missing from the practice's shuffled order", changed(third, lambda data: data["practice"]["shuffledCustomers"].remove("zinc"))),
            (["numbers"], "a number of 100", changed(third, lambda data: data["practice"]["numbers"].update(opal=100))),
            (["numbers"], "a number of 7.5", changed(third, lambda data: data["practice"]["numbers"].update(opal=7.5))),
            (["numbers"], "a number of -1", changed(third, lambda data: data["practice"]["numbers"].update(opal=-1))),
            (["numbers"], "a customer without a number", changed(third, lambda data: data["practice"]["numbers"].pop("yew"))),
            (["leak", "both"], "no ticket that leaks", file_of("kite kite lark kite moss pine pine moss moss kite pine lark moss lark", 0.25, 24)),
            (["leak", "both"], "one ticket that leaks", file_of("kite kite lark kite moss moss pine moss moss kite moss lark kite pine", 0.2, 47)),
            (["both"], "tickets that leak from one customer", reseeded(second, seed=52)),
            (["valid"], "validation of one ticket", file_of("moss kite lark kite moss pine moss moss kite moss pine kite pine", 0.2, 2)),
            (["others"], "one other customer", file_of("moss moss lark moss moss moss moss moss moss moss moss pine moss pine", 0.2, 1)),
            (["room shipped", "room result"], "a share of 0.21 of 16 tickets: 13 train tickets out to 900 px", changed(own, lambda data: data.update(share=0.21))),
            (["room result"], "sixteen tickets of which validation holds 3: 13 train tickets", file_of("opal vale opal wren quay opal opal quay quay vale wren opal vale wren quay opal", 0.25, 1)),
            (["moved"], "a shuffle that moves nobody", reseeded(third, seed=5)),
        ]
        for want, label, data in cases:
            self.assertEqual(limits_broken(data), want, label)
        # The orders the model's test writes out, as random.Random(seed).shuffle gives them: the tickets by number, the
        # customers, and every customer once more with those that arrive later.
        written = {label: ([int(ticket[1:]) for ticket in data["shuffledTickets"]], data["shuffledCustomers"], data["practice"]["shuffledCustomers"]) for _, label, data in cases}
        self.assertEqual(written["validation of two tickets"], ([2, 11, 10, 6, 12, 3, 4, 8, 9, 5, 1, 13, 7, 14], ["moss", "kite", "lark", "pine"], ["sage", "moss", "lark", "kite", "tern", "pine"]))
        self.assertEqual(written["two other customers, three in all"], ([2, 11, 10, 6, 12, 3, 4, 8, 9, 5, 1, 15, 13, 7, 14], ["opal", "vale", "quay"], ["sage", "quay", "opal", "vale", "tern"]))
        self.assertEqual(written["the longest captions"], ([8, 1, 12, 11, 4, 6, 15, 7, 5, 2, 14, 3, 10, 9, 13], ["cedar", "alder", "birch", "aspen", "maple", "hazel"], ["maple", "aspen", "larch", "cedar", "rowan", "alder", "hazel", "birch"]))
        self.assertEqual(written["no ticket that leaks"], ([5, 8, 9, 13, 1, 6, 2, 14, 11, 4, 3, 10, 7, 12], ["lark", "kite", "moss", "pine"], ["sage", "moss", "kite", "lark", "pine", "tern"]))
        self.assertEqual(written["one ticket that leaks"], ([3, 12, 13, 1, 11, 4, 10, 5, 14, 8, 9, 7, 2, 6], ["pine", "lark", "kite", "moss"], ["sage", "lark", "tern", "pine", "kite", "moss"]))
        self.assertEqual(written["tickets that leak from one customer"], ([3, 14, 10, 4, 11, 2, 13, 7, 6, 8, 9, 12, 1, 5], ["pine", "lark", "reed", "kite", "moss"], ["sage", "tern", "lark", "pine", "reed", "kite", "moss"]))
        self.assertEqual(written["validation of one ticket"], ([10, 4, 7, 13, 11, 8, 9, 5, 3, 6, 12, 2, 1], ["lark", "moss", "pine", "kite"], ["moss", "pine", "lark", "sage", "tern", "kite"]))
        self.assertEqual(written["one other customer"], ([14, 11, 1, 13, 7, 6, 4, 9, 8, 12, 5, 2, 10, 3], ["moss", "pine", "lark"], ["pine", "sage", "tern", "lark", "moss"]))
        self.assertEqual(written["sixteen tickets of which validation holds 3: 13 train tickets"], ([3, 11, 1, 15, 7, 6, 4, 9, 8, 12, 16, 2, 13, 14, 10, 5], ["wren", "opal", "vale", "quay"], ["sage", "tern", "wren", "opal", "vale", "quay"]))
        self.assertEqual(written["two customers in a row that fit, and three held out"], ([10, 4, 7, 13, 11, 8, 9, 5, 3, 6, 12, 2, 1, 14], ["moss", "lark", "pine", "reed", "kite"], ["moss", "pine", "lark", "reed", "sage", "kite", "tern"]))
        self.assertEqual(written["a shuffle that moves nobody"], ([3, 4, 14, 13, 15, 2, 7, 8, 1, 9, 11, 6, 12, 5, 10], ["opal", "quay", "wren", "vale"], ["quay", "opal", "wren", "zinc", "vale", "yew"]))
        # A customer renamed opals keeps opal's place in every sorted order, so its orders are opal's with the name changed.
        renamed = cases[0][2]
        self.assertEqual((renamed["shuffledTickets"], renamed["shuffledCustomers"], renamed["practice"]["shuffledCustomers"]),
                         (third["shuffledTickets"], ["opals" if name == "opal" else name for name in third["shuffledCustomers"]], ["opals" if name == "opal" else name for name in third["practice"]["shuffledCustomers"]]))
        # The numbers of the names only these cases use, as sha256 gives them.
        self.assertEqual({name: number_of(name) for name in ("opals", "alder", "aspen", "hazel", "larch", "maple", "rowan")},
                         {"opals": 66, "alder": 65, "aspen": 18, "hazel": 64, "larch": 19, "maple": 16, "rowan": 95})
        self.assertEqual([len(caption) for caption in captions(trace_of(longest))], [158, 145, 171, 135, 219, 148, 200], "the longest captions the limits allow")
        # The wordings no further input reaches: two customers in a row that fit, and three customers held out.
        self.assertEqual(captions(trace_of(plural))[4:6], [
            "Walk the customers in that order. One is held out whole while it still fits within 4 tickets: moss does not, lark and pine fit, reed does not, kite fits and fills it. Everyone else goes to train.",
            "Validation holds 4 tickets from kite, lark and pine, and train holds 10 from the other 2 customers. No customer is on both sides, so 0 of 4 leak.",
        ])


if __name__ == "__main__":
    unittest.main()

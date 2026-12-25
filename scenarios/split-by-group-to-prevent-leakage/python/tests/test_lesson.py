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


def derive_trace():
    """Everything the animation needs, from the real functions: both splits
    with their leaked tickets and shared customers, the walk of the customers
    (checked here against the split it explains), and the practice answer's
    result before and after the new customers arrive. The animation's
    JavaScript port must reproduce this exactly."""
    target = round(SHARE * len(TICKETS))

    def side(train, valid):
        return {"train": ids(train), "valid": ids(valid), "leaked": ids(leaked(train, valid)), "both": sorted(customers_of(train) & customers_of(valid))}

    by_customer = split_by_customer(TICKETS, SHARE, SEED)
    order = shuffled(sorted(customers_of(TICKETS)), SEED)
    steps, walked_train, walked_valid = walk(TICKETS, order, target)
    assert (walked_train, walked_valid) == (ids(by_customer[0]), ids(by_customer[1]))
    arrived = practice_answer.ARRIVED
    hashed = practice_answer.split_by_hash(TICKETS, SHARE)
    later = practice_answer.split_by_hash(TICKETS + arrived, SHARE)
    seeded_later = split_by_customer(TICKETS + arrived, SHARE, SEED)
    return {
        "target": target,
        "tickets": [[ticket["id"], ticket["customer"]] for ticket in TICKETS],
        "shipped": side(*split_by_row(TICKETS, SHARE, SEED)),
        "byCustomer": {**side(*by_customer), "order": order, "walk": steps},
        "practice": {"valid": sorted(customers_of(hashed[1])), "tickets": len(hashed[1]), "later": sorted(customers_of(later[1])),
                     "movedByHash": practice_answer.moved(practice_answer.sides(*hashed), practice_answer.sides(*later)),
                     "movedBySeed": practice_answer.moved(practice_answer.sides(*by_customer), practice_answer.sides(*seeded_later))},
    }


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


if __name__ == "__main__":
    unittest.main()

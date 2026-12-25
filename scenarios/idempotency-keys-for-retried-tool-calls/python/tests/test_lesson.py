"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: what each server pays is
compared with plain arithmetic on the refunds (lesson_support.py). The seeded
property checks and the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import hashlib
import json
import os
import subprocess
import sys
import unittest
from collections import Counter

from lesson_support import FIXTURES, PACKAGE, arithmetic, expected, run_alone, run_source_alone, total
from idempotent_calls import practice_answer
from idempotent_calls.solution import REFUNDS, handle, handle_once, pay, run

REQUEST = {"key": "refund-T-102", "ticket": "T-102", "cents": 4950}
KEY_OF_T_102 = "d40ee9aa0bd47b48"


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_eight_refunds_and_four_lost_replies(self):
        self.assertEqual([refund["ticket"] for refund in REFUNDS], [f"T-10{number}" for number in range(1, 9)])
        self.assertTrue(all(type(refund["cents"]) is int and refund["cents"] > 0 for refund in REFUNDS), "money is kept in whole cents")
        self.assertEqual(sum(refund["cents"] for refund in REFUNDS), 27750)
        self.assertEqual([refund["lost"] for refund in REFUNDS], [0, 1, 0, 0, 1, 0, 2, 0])
        self.assertEqual(sum(refund["lost"] + 1 for refund in REFUNDS), 12, "twelve requests for eight refunds")

    def test_pay_records_the_payment_and_returns_a_receipt(self):
        ledger = []
        self.assertEqual(pay(ledger, "T-102", 4950), "refunded 49.50 on T-102")
        self.assertEqual(pay(ledger, "T-108", 575), "refunded 5.75 on T-108")
        self.assertEqual(pay(ledger, "T-101", 2000), "refunded 20.00 on T-101")
        self.assertEqual(ledger, [("T-102", 4950), ("T-108", 575), ("T-101", 2000)])

    def test_what_shipped_pays_every_time_it_is_asked(self):
        ledger = []
        replies = [handle(ledger, REQUEST) for _ in range(3)]
        self.assertEqual(ledger, [("T-102", 4950)] * 3)
        self.assertEqual(replies, ["refunded 49.50 on T-102"] * 3)

    def test_with_a_key_the_server_pays_once_and_repeats_the_first_reply(self):
        ledger, done = [], {}
        replies = [handle_once(ledger, done, dict(REQUEST)) for _ in range(3)]
        self.assertEqual(ledger, [("T-102", 4950)])
        self.assertEqual(replies, ["refunded 49.50 on T-102"] * 3)
        self.assertEqual(done, {"refund-T-102": (REQUEST, "refunded 49.50 on T-102")})

    def test_requests_with_keys_of_their_own_are_paid_separately(self):
        ledger, done = [], {}
        handle_once(ledger, done, REQUEST)
        handle_once(ledger, done, {**REQUEST, "key": "goodwill-T-102"})
        handle_once(ledger, done, {"key": "refund-T-103", "ticket": "T-103", "cents": 1500})
        self.assertEqual(ledger, [("T-102", 4950), ("T-102", 4950), ("T-103", 1500)], "two keys on one ticket are two refunds")
        self.assertEqual(len(done), 3)

    def test_a_key_that_comes_back_with_another_request_is_refused(self):
        ledger, done = [], {}
        handle_once(ledger, done, REQUEST)
        for changed in ({**REQUEST, "cents": 9900}, {**REQUEST, "ticket": "T-999"}, {**REQUEST, "note": "again"}):
            with self.assertRaises(ValueError) as caught:
                handle_once(ledger, done, changed)
            self.assertEqual(str(caught.exception), "key refund-T-102 was first used for another request")
        self.assertEqual(ledger, [("T-102", 4950)], "nothing more was paid")

    def test_the_record_keeps_a_copy_of_the_request(self):
        ledger, done = [], {}
        request = dict(REQUEST)
        handle_once(ledger, done, request)
        request["cents"] = 1
        self.assertEqual(done["refund-T-102"][0], REQUEST, "changing the caller's dictionary afterwards does not change the record")
        with self.assertRaises(ValueError):
            handle_once(ledger, done, request)

    def test_run_replays_every_request_of_the_lesson_for_both_servers(self):
        shipped, keyed = run(REFUNDS, False), run(REFUNDS, True)
        self.assertEqual((total(shipped), total(keyed)), ((12, 45925), (8, 27750)))
        self.assertEqual((total(shipped), total(keyed)), arithmetic(REFUNDS))
        self.assertEqual(keyed, [(refund["ticket"], refund["cents"]) for refund in REFUNDS], "one payment for each refund, in order")
        self.assertEqual({ticket: count for ticket, count in Counter(ticket for ticket, _ in shipped).items() if count > 1}, {"T-102": 2, "T-105": 2, "T-107": 3})

    def test_with_keys_the_lost_replies_change_nothing(self):
        calm = [{**refund, "lost": 0} for refund in REFUNDS]
        stormy = [{**refund, "lost": 5} for refund in REFUNDS]
        self.assertEqual(run(stormy, True), run(calm, True))
        self.assertEqual(run(calm, False), run(calm, True), "when no reply is lost both servers pay the same")
        self.assertEqual(total(run(stormy, False)), (48, 6 * 27750))
        self.assertEqual((run([], True), run([], False)), ([], []))

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(REFUNDS)
        run(REFUNDS, False)
        run(REFUNDS, True)
        request = dict(REQUEST)
        handle_once([], {}, request)
        practice_answer.key_of(request)
        self.assertEqual((REFUNDS, request), (before, REQUEST))


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its key_of replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def key_of(body):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: the same refund with its fields in another order has to have the same key\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_key_made_from_the_ticket_alone(self):
        ticket_only = '''def key_of(body):
    return hashlib.sha256(body["ticket"].encode("utf-8")).hexdigest()[:16]'''
        result = run_source_alone(self.edited_starter(ticket_only))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: another amount or another ticket has to give another key")
        self.assertEqual(result.stderr, "")

    def test_starter_check_catches_a_key_made_by_another_recipe(self):
        other = '''def key_of(body):
    text = str(sorted(body.items()))
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:16]'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith(f"NOT OK: sha256 of the sorted text, cut to 16 characters, gives {KEY_OF_T_102} for this refund; got "), result.stdout)
        self.assertEqual(result.stderr, "")

    def test_a_version_that_feeds_the_hash_step_by_step_also_prints_the_expected_output(self):
        stepwise = '''def key_of(body):
    digest = hashlib.sha256()
    digest.update(json.dumps(body, sort_keys=True).encode("utf-8"))
    return digest.hexdigest()[0:16]'''
        result = run_source_alone(self.edited_starter(stepwise))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_makes_the_key_from_the_content_whatever_the_order_of_its_fields(self):
        key_of = practice_answer.key_of
        self.assertEqual(key_of({"ticket": "T-102", "cents": 4950}), KEY_OF_T_102)
        self.assertEqual(key_of({"cents": 4950, "ticket": "T-102"}), KEY_OF_T_102)
        self.assertEqual(KEY_OF_T_102, hashlib.sha256(b'{"cents": 4950, "ticket": "T-102"}').hexdigest()[:16], "the text is the dictionary with its fields in alphabetical order")
        keys = [key_of({"ticket": refund["ticket"], "cents": refund["cents"]}) for refund in REFUNDS]
        self.assertEqual(len(set(keys)), 8, "eight refunds, eight keys")
        self.assertTrue(all(len(key) == 16 and set(key) <= set("0123456789abcdef") for key in keys))
        self.assertNotEqual(key_of({"ticket": "T-102", "cents": 4951}), KEY_OF_T_102)
        self.assertNotEqual(key_of({"ticket": "T-102", "cents": "4950"}), KEY_OF_T_102, "the text 4950 is not the number 4950")
        self.assertEqual(key_of({"a": {"y": 1, "x": 2}}), key_of({"a": {"x": 2, "y": 1}}), "fields inside fields are sorted too")

    def test_a_content_key_is_the_same_in_every_run_and_the_built_in_hash_is_not(self):
        seen = set()
        program = "import sys; sys.path.insert(0, sys.argv[1]); from idempotent_calls.practice_answer import key_of; print(key_of({'ticket': 'T-102', 'cents': 4950}), hash('T-102'))"
        for seed in ("1", "2", "3"):
            result = subprocess.run([sys.executable, "-c", program, str(PACKAGE.parent)], env=dict(os.environ, PYTHONHASHSEED=seed), capture_output=True, text=True, timeout=60)
            self.assertEqual(result.returncode, 0, result.stderr)
            seen.add(tuple(result.stdout.split()))
        self.assertEqual({key for key, _ in seen}, {KEY_OF_T_102}, "a server that restarts still knows the key")
        self.assertEqual(len({built_in for _, built_in in seen}), 3, "Python's own hash of a string is salted for each run")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import hashlib"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def key_of"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        refunds = "# Refunds to issue."
        self.assertEqual(segment(starter, refunds, "def handle_once"), segment(text, refunds, "def handle("), "the practice runs on the same refunds, with the same pay")
        self.assertEqual(segment(starter, "def handle_once", "def key_of"), segment(text, "def handle_once", "def run"), "and the same handle_once")


def derive_trace():
    """Everything the animation needs, from the real functions: every refund
    with its attempts, the payments each server makes for it, both totals,
    and the practice answer's key for one refund. The animation's JavaScript
    port must reproduce this exactly."""
    shipped, keyed = run(REFUNDS, False), run(REFUNDS, True)
    owed = sum(refund["cents"] for refund in REFUNDS)

    def side(ledger):
        times = Counter(ticket for ticket, _ in ledger)
        paid = sum(cents for _, cents in ledger)
        return {"payments": len(ledger), "paid": f"{paid / 100:.2f}", "tooMuch": f"{(paid - owed) / 100:.2f}",
                "repeats": [[ticket, count] for ticket, count in sorted(times.items()) if count > 1]}

    refunds = []
    for refund in REFUNDS:
        refunds.append({"ticket": refund["ticket"], "amount": f"{refund['cents'] / 100:.2f}", "attempts": refund["lost"] + 1,
                        "shipped": sum(1 for ticket, _ in shipped if ticket == refund["ticket"]), "keyed": sum(1 for ticket, _ in keyed if ticket == refund["ticket"])})
    requests = sum(entry["attempts"] for entry in refunds)
    return {
        "refunds": refunds, "owed": f"{owed / 100:.2f}", "requests": requests, "lost": requests - len(REFUNDS),
        "shipped": side(shipped), "keyed": side(keyed),
        "practice": {"ticket": "T-102", "key": practice_answer.key_of({"ticket": "T-102", "cents": 4950})},
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on refunds.json and replays
    expected-trace.json; both are pinned to the lesson files here, so the
    picture cannot drift."""

    def test_refunds_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "refunds.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"refunds": REFUNDS, "practice": {"ticket": "T-102", "key": KEY_OF_T_102}})
        self.assertIn(f'if one_way != "{KEY_OF_T_102}":', (PACKAGE / "starter.py").read_text(encoding="utf-8"), "the key the practice file expects")

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual([(entry["attempts"], entry["shipped"], entry["keyed"]) for entry in trace["refunds"]],
                         [(1, 1, 1), (2, 2, 1), (1, 1, 1), (1, 1, 1), (2, 2, 1), (1, 1, 1), (3, 3, 1), (1, 1, 1)])
        self.assertEqual(trace["shipped"], {"payments": 12, "paid": "459.25", "tooMuch": "181.75", "repeats": [["T-102", 2], ["T-105", 2], ["T-107", 3]]})
        self.assertEqual(trace["keyed"], {"payments": 8, "paid": "277.50", "tooMuch": "0.00", "repeats": []})
        self.assertEqual((trace["owed"], trace["requests"], trace["lost"]), ("277.50", 12, 4))


if __name__ == "__main__":
    unittest.main()

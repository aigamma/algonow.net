"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: what each server pays is
compared with plain arithmetic on the refunds (lesson_support.py). The seeded
property checks and the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import hashlib
import itertools
import json
import os
import re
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


def lesson_input():
    return {"refunds": [dict(refund) for refund in REFUNDS], "practice": {"ticket": "T-102", "key": KEY_OF_T_102}}


def derive_trace(data=None):
    """Everything the animation needs, from the real functions: every refund
    with its attempts, the payments each server makes for it, both totals,
    and the practice answer's key for one refund, for the lesson's refunds or
    any others, whose practice names the refund. The animation's JavaScript
    port must reproduce this exactly."""
    given = REFUNDS if data is None else data["refunds"]
    named = "T-102" if data is None else data["practice"]["ticket"]
    shipped, keyed = run(given, False), run(given, True)
    owed = sum(refund["cents"] for refund in given)

    def side(ledger):
        times = Counter(ticket for ticket, _ in ledger)
        paid = sum(cents for _, cents in ledger)
        return {"payments": len(ledger), "paid": f"{paid / 100:.2f}", "tooMuch": f"{(paid - owed) / 100:.2f}",
                "repeats": [[ticket, count] for ticket, count in sorted(times.items()) if count > 1]}

    refunds = []
    for refund in given:
        refunds.append({"ticket": refund["ticket"], "amount": f"{refund['cents'] / 100:.2f}", "attempts": refund["lost"] + 1,
                        "shipped": sum(1 for ticket, _ in shipped if ticket == refund["ticket"]), "keyed": sum(1 for ticket, _ in keyed if ticket == refund["ticket"])})
    requests = sum(entry["attempts"] for entry in refunds)
    cents = next(refund["cents"] for refund in given if refund["ticket"] == named)
    return {
        "refunds": refunds, "owed": f"{owed / 100:.2f}", "requests": requests, "lost": requests - len(given),
        "shipped": side(shipped), "keyed": side(keyed),
        "practice": {"ticket": named, "key": practice_answer.key_of({"ticket": named, "cents": cents})},
    }


DURATIONS = [4.0, 4.8, 4.8, 4.8, 4.6, 4.4]   # the model's seconds for its six steps, in order
TIMES = {2: "twice", 3: "three times", 4: "four times", 5: "five times"}


def listed(values):
    return str(values[0]) if len(values) == 1 else f"{', '.join(values[:-1])} and {values[-1]}"


def by_count(pairs):
    """"T-102 and T-105 twice, and T-107 three times", from pairs of a ticket and a count."""
    counts = sorted({count for _, count in pairs})
    groups = [f"{listed([ticket for ticket, each in pairs if each == count])} {TIMES.get(count, f'{count} times')}" for count in counts]
    return groups[0] if len(groups) == 1 else f"{', '.join(groups[:-1])}, and {groups[-1]}"


def captions(trace):
    """The six captions, as the model's buildTimeline writes them."""
    rows, shipped, keyed, practice = trace["refunds"], trace["shipped"], trace["keyed"], trace["practice"]
    resent = [[row["ticket"], row["attempts"]] for row in rows if row["attempts"] > 1]
    return [
        f"{len(rows)} refunds to issue through a tool, {trace['owed']} in all. Every request goes over a network, and the server does its work before it replies.",
        f"The network lost {trace['lost']} replies. A client that gets no reply sends the request again: {by_count(resent)}. That is {trace['requests']} requests for {len(rows)} refunds.",
        f"What shipped paid on every request: {shipped['payments']} payments, {shipped['paid']}. It paid {by_count(shipped['repeats'])}: {shipped['tooMuch']} too much.",
        "Now every refund carries a key, the same on every attempt. The server pays the first time it sees a key, and keeps its reply under that key.",
        f"A repeat of a key gets the kept reply again, and no money moves: {keyed['payments']} payments, {keyed['paid']}, and {trace['requests'] - keyed['payments']} requests answered from the record.",
        f"Practice variation: make the key from the request itself, as a hash of its content. The refund on {practice['ticket']} then has the key {practice['key']}, whatever the order of its fields.",
    ]


TICKET = re.compile(r"[A-Za-z0-9-]{1,8}")
KEY = re.compile(r"[0-9a-f]{16}")


def is_whole(value):
    return isinstance(value, int) and not isinstance(value, bool)


def limits_broken(data):
    """Mirror of the model's refuseInput() and refuse(): every limit a set of
    refunds breaks, in the model's order. Refunds the lesson's functions
    cannot even read return their keys before the functions run."""
    keys = []
    given = data.get("refunds") if isinstance(data, dict) else None
    count = len(given) if isinstance(given, list) else 0
    if count < 2 or count > 8:
        return ["refund count"]
    if not all(isinstance(refund, dict) and set(refund) == {"ticket", "cents", "lost"} for refund in given):
        return ["fields"]
    if not all(isinstance(refund["ticket"], str) and TICKET.fullmatch(refund["ticket"]) for refund in given):
        keys.append("tickets")
    if not all(is_whole(refund["cents"]) and 1 <= refund["cents"] <= 9999999 for refund in given):
        keys.append("cents")
    if not all(is_whole(refund["lost"]) and 0 <= refund["lost"] <= 2 for refund in given):
        return keys + ["lost"]
    if keys:
        return keys
    tickets = [refund["ticket"] for refund in given]
    if len(set(tickets)) != len(tickets):
        keys.append("repeated ticket")
    lost = sum(refund["lost"] for refund in given)
    if lost < 2:
        keys.append("too few lost")
    if count + lost > 18:
        keys.append("requests")
    practice = data.get("practice")
    if not (isinstance(practice, dict) and set(practice) == {"ticket", "key"} and practice["ticket"] in tickets
            and isinstance(practice["key"], str) and KEY.fullmatch(practice["key"])):
        keys.append("practice")
    return keys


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

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further sets of refunds: each stored trace is what the real
        functions give, what each server pays agrees with plain arithmetic on the refunds, the key of each practice
        line is hashlib's, and every caption is pinned."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        for data, stored in zip(inputs, traces):
            self.assertEqual(stored, derive_trace(data))
            self.assertEqual(limits_broken(data), [])
            given = data["refunds"]
            (every_payments, every_cents), (once_payments, once_cents) = arithmetic(given)
            self.assertEqual((stored["shipped"]["payments"], stored["shipped"]["paid"]), (every_payments, f"{every_cents / 100:.2f}"))
            self.assertEqual((stored["keyed"]["payments"], stored["keyed"]["paid"], stored["owed"]), (once_payments, f"{once_cents / 100:.2f}", f"{once_cents / 100:.2f}"))
            self.assertEqual(stored["shipped"]["tooMuch"], f"{(every_cents - once_cents) / 100:.2f}")
            self.assertEqual([(row["ticket"], row["attempts"], row["shipped"], row["keyed"]) for row in stored["refunds"]],
                             [(refund["ticket"], refund["lost"] + 1, refund["lost"] + 1, 1) for refund in given])
            self.assertEqual(stored["shipped"]["repeats"], sorted([refund["ticket"], refund["lost"] + 1] for refund in given if refund["lost"] > 0))
            ticket = data["practice"]["ticket"]
            cents = next(refund["cents"] for refund in given if refund["ticket"] == ticket)
            text = json.dumps({"cents": cents, "ticket": ticket}, separators=(", ", ": "))
            self.assertEqual(data["practice"]["key"], hashlib.sha256(text.encode("utf-8")).hexdigest()[:16], "the key is hashlib's, of the request in sorted order")
        self.assertEqual([captions(trace) for trace in traces], [
            ["6 refunds to issue through a tool, 185.98 in all. Every request goes over a network, and the server does its work before it replies.",
             "The network lost 5 replies. A client that gets no reply sends the request again: A-21 twice, and A-17 and A-20 three times. That is 11 requests for 6 refunds.",
             "What shipped paid on every request: 11 payments, 273.94. It paid A-21 twice, and A-17 and A-20 three times: 87.96 too much.",
             "Now every refund carries a key, the same on every attempt. The server pays the first time it sees a key, and keeps its reply under that key.",
             "A repeat of a key gets the kept reply again, and no money moves: 6 payments, 185.98, and 5 requests answered from the record.",
             "Practice variation: make the key from the request itself, as a hash of its content. The refund on A-17 then has the key f41e717253202b8c, whatever the order of its fields."],
            ["5 refunds to issue through a tool, 263.99 in all. Every request goes over a network, and the server does its work before it replies.",
             "The network lost 2 replies. A client that gets no reply sends the request again: C-304 three times. That is 7 requests for 5 refunds.",
             "What shipped paid on every request: 7 payments, 313.99. It paid C-304 three times: 50.00 too much.",
             "Now every refund carries a key, the same on every attempt. The server pays the first time it sees a key, and keeps its reply under that key.",
             "A repeat of a key gets the kept reply again, and no money moves: 5 payments, 263.99, and 2 requests answered from the record.",
             "Practice variation: make the key from the request itself, as a hash of its content. The refund on C-305 then has the key 61182849154cfb76, whatever the order of its fields."],
        ])
        self.assertEqual(captions(derive_trace())[1], "The network lost 4 replies. A client that gets no reply sends the request again: T-102 and T-105 twice, and T-107 three times. That is 12 requests for 8 refunds.")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """limits_broken mirrors the model's refuseInput() and refuse() and names every limit a set of refunds breaks,
        in the model's order; each limit sits beside a set that fits at its edge. The model's test holds the same
        cases."""
        own = lesson_input()
        second, third = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))

        def changed(data, edit):
            out = copy.deepcopy(data)
            edit(out)
            return out

        def field(data, index, name, value):
            return changed(data, lambda out: out["refunds"][index].__setitem__(name, value))

        def made(*rows):
            given = [{"ticket": ticket, "cents": cents, "lost": lost} for ticket, cents, lost in rows]
            return {"refunds": given, "practice": {"ticket": given[0]["ticket"], "key": practice_answer.key_of({"ticket": given[0]["ticket"], "cents": given[0]["cents"]})}}

        eighteen = made(*[(f"R-{index}", 1000 + index, 2 if index <= 5 else 0) for index in range(1, 9)])
        nineteen = made(*[(f"R-{index}", 1000 + index, 2 if index <= 5 else (1 if index == 6 else 0)) for index in range(1, 9)])
        cases = [
            (["refund count"], "one refund", made(("T-1", 100, 2))),
            ([], "two refunds", made(("T-1", 100, 1), ("T-2", 200, 1))),
            ([], "eight refunds, the lesson's own", own),
            (["refund count"], "nine refunds", changed(own, lambda out: out["refunds"].append({"ticket": "T-109", "cents": 900, "lost": 0}))),
            (["refund count"], "refunds given as text", {"refunds": "T-101 2000 0", "practice": own["practice"]}),
            (["fields"], "a refund without its lost", changed(second, lambda out: out["refunds"][1].pop("lost"))),
            (["fields"], "a refund with a note", field(second, 1, "note", "late")),
            (["fields"], "a refund given as text", changed(second, lambda out: out["refunds"].__setitem__(1, "A-18 450 0"))),
            ([], "a ticket of eight characters", field(second, 1, "ticket", "ACME-180")),
            (["tickets"], "a ticket of nine characters", field(second, 1, "ticket", "ACME-1800")),
            (["tickets"], "a ticket with a space", field(second, 1, "ticket", "A 18")),
            (["tickets"], "an empty ticket", field(second, 1, "ticket", "")),
            (["tickets"], "a ticket given as a number", field(second, 1, "ticket", 18)),
            ([], "a refund of 99999.99", field(second, 1, "cents", 9999999)),
            (["cents"], "a refund of 100000.00", field(second, 1, "cents", 10000000)),
            ([], "a refund of one cent", field(second, 1, "cents", 1)),
            (["cents"], "a refund of nothing", field(second, 1, "cents", 0)),
            (["cents"], "a refund in dollars, 4.50", field(second, 1, "cents", 4.5)),
            (["cents"], "cents given as text", field(second, 1, "cents", "450")),
            (["cents"], "cents of true", field(second, 1, "cents", True)),
            (["tickets", "cents"], "a ticket with a space and a refund of nothing", field(field(second, 1, "ticket", "A 18"), 2, "cents", 0)),
            (["lost"], "a refund lost three times", field(second, 1, "lost", 3)),
            (["lost"], "a lost of -1", field(second, 1, "lost", -1)),
            (["lost"], "a lost of 1.5", field(second, 1, "lost", 1.5)),
            (["tickets", "lost"], "an empty ticket and a lost given as text", field(field(second, 1, "ticket", ""), 2, "lost", "0")),
            (["repeated ticket"], "a ticket twice, three rows apart", field(second, 3, "ticket", "A-17")),
            (["too few lost"], "one reply lost", made(("C-301", 1500, 0), ("C-302", 2500, 1), ("C-303", 9900, 0))),
            (["too few lost"], "no reply lost", made(("C-301", 1500, 0), ("C-302", 2500, 0), ("C-303", 9900, 0))),
            ([], "two replies lost, on one refund", third),
            ([], "eighteen requests", eighteen),
            (["requests"], "nineteen requests", nineteen),
            (["practice"], "a practice ticket that is not a refund", changed(second, lambda out: out["practice"].__setitem__("ticket", "A-99"))),
            (["practice"], "a practice key of fifteen digits", changed(second, lambda out: out["practice"].__setitem__("key", out["practice"]["key"][:15]))),
            (["practice"], "a practice key in capitals", changed(second, lambda out: out["practice"].__setitem__("key", out["practice"]["key"].upper()))),
            (["practice"], "no practice", changed(second, lambda out: out.pop("practice"))),
        ]
        for keys, label, data in cases:
            with self.subTest(label):
                self.assertEqual(limits_broken(data), keys)
        fitting = [(label, data) for keys, label, data in cases if not keys]
        self.assertEqual((len(cases), len(fitting)), (35, 7))
        self.assertEqual([len("ACME-180"), len("ACME-1800"), sum(refund["lost"] + 1 for refund in eighteen["refunds"]), sum(refund["lost"] + 1 for refund in nineteen["refunds"])], [8, 9, 18, 19], "the cases are as their labels say")
        speeds = [max(len(caption) / seconds for caption, seconds in zip(captions(derive_trace(data)), DURATIONS)) for _, data in fitting]
        self.assertLessEqual(max(speeds), 60)
        # The widest captions the limits allow: eight tickets of eight characters, every refund sent again, two of them
        # three times, so that 18 requests go out, each refund of 99999.99. The model's test pins the same paces.
        widest = made(*[(f"TICKET-{index}", 9999999, 2 if index > 6 else 1) for index in range(1, 9)])
        self.assertEqual(limits_broken(widest), [])
        self.assertEqual([round(len(caption) / seconds, 1) for caption, seconds in zip(captions(derive_trace(widest)), DURATIONS)], WIDEST_PACES)
        # Every pattern of lost replies on two to eight refunds, the tickets running backwards: the figure draws those with
        # two lost replies or more and eighteen requests or fewer, as many for each count of refunds as the model's test
        # finds, where it checks every caption word for word.
        fits = []
        for count in range(2, 9):
            patterns = itertools.product(range(3), repeat=count)
            fits.append(sum(1 for lost in patterns if not limits_broken(made(*[(f"R-{count - index}", 100 * (index + 1) + 7 * index, each) for index, each in enumerate(lost)]))))
        self.assertEqual(fits, [6, 23, 76, 237, 722, 2143, 5625])


WIDEST_PACES = [33.8, 46.7, 40.8, 29.2, 28.0, 39.8]


if __name__ == "__main__":
    unittest.main()

"""Property checks and measurements behind the lesson page.

Seeded random refunds, sent over a network that loses replies, check what
must always hold: a server that pays on every request pays once for each
attempt, a server with keys pays once for each refund whatever was lost, and
keys made from the content of distinct requests behave like keys the client
made up. The last group measures what shipped. Everything is seeded, so every
expectation here is stable."""
import random
import unittest

from lesson_support import arithmetic, random_refunds, total
from idempotent_calls import practice_answer
from idempotent_calls.solution import REFUNDS, handle_once, run


class Properties(unittest.TestCase):
    def test_both_servers_match_plain_arithmetic_on_seeded_random_refunds(self):
        rng = random.Random(719)
        for _ in range(300):
            refunds = random_refunds(rng, rng.randint(0, 25), rng.choice([0.0, 0.1, 0.3, 0.6]))
            self.assertEqual((total(run(refunds, False)), total(run(refunds, True))), arithmetic(refunds))

    def test_with_keys_every_refund_is_paid_exactly_once_whatever_was_lost(self):
        rng = random.Random(727)
        for _ in range(300):
            refunds = random_refunds(rng, rng.randint(0, 25), 0.5)
            ledger = run(refunds, True)
            self.assertEqual(ledger, [(refund["ticket"], refund["cents"]) for refund in refunds])
            self.assertEqual(ledger, run([{**refund, "lost": 0} for refund in refunds], True))

    def test_when_no_reply_is_lost_both_servers_pay_the_same(self):
        rng = random.Random(733)
        for _ in range(300):
            refunds = random_refunds(rng, rng.randint(0, 25), 0.0)
            self.assertEqual(run(refunds, False), run(refunds, True))

    def test_content_keys_pay_distinct_requests_once_each_and_merge_identical_ones(self):
        rng = random.Random(739)
        for _ in range(300):
            refunds = random_refunds(rng, rng.randint(1, 25), 0.4)
            ledger, done = [], {}
            for refund in refunds + [refunds[0]]:                # the first refund is asked for a second time, as a new one
                body = {"ticket": refund["ticket"], "cents": refund["cents"]}
                request = {"key": practice_answer.key_of(body), **body}
                for _ in range(refund["lost"] + 1):
                    handle_once(ledger, done, request)
            self.assertEqual(ledger, [(refund["ticket"], refund["cents"]) for refund in refunds], "the second one is taken for a retry")
            self.assertEqual(len(done), len(refunds))


class WhatShipped(unittest.TestCase):
    """The evaluation that separates the two servers, on the lesson's own refunds and beyond."""

    def test_as_shipped_twelve_payments_went_out_for_eight_refunds(self):
        self.assertEqual(total(run(REFUNDS, False)), (12, 45925))
        self.assertEqual(total(run(REFUNDS, True)), (8, 27750))
        self.assertEqual(45925 - 27750, 18175, "181.75 too much")

    def test_the_excess_is_the_amount_of_every_refund_times_its_lost_replies(self):
        self.assertEqual(sum(refund["cents"] * refund["lost"] for refund in REFUNDS), 18175)
        self.assertEqual([refund["ticket"] for refund in REFUNDS if refund["lost"]], ["T-102", "T-105", "T-107"])

    def test_a_network_that_loses_one_reply_in_twenty(self):
        refunds = random_refunds(random.Random(701), 1000, 0.05)
        shipped, keyed = total(run(refunds, False)), total(run(refunds, True))
        self.assertEqual((shipped, keyed), ((1054, 10528655), (1000, 10014960)))
        self.assertEqual(sum(1 for refund in refunds if refund["lost"]), 52, "52 of a thousand refunds were paid more than once")
        self.assertEqual(round(100 * (shipped[1] - keyed[1]) / keyed[1], 1), 5.1)

    def test_a_network_that_loses_one_reply_in_five(self):
        refunds = random_refunds(random.Random(709), 1000, 0.2)
        shipped, keyed = total(run(refunds, False)), total(run(refunds, True))
        self.assertEqual((shipped, keyed), ((1255, 12803579), (1000, 10138954)))
        self.assertEqual(sum(1 for refund in refunds if refund["lost"]), 205)
        self.assertEqual(round(100 * (shipped[1] - keyed[1]) / keyed[1], 1), 26.3)

    def test_a_content_key_swallows_a_second_refund_that_was_meant(self):
        ledger, done = [], {}
        body = {"ticket": "T-108", "cents": 575}
        for _ in range(2):
            handle_once(ledger, done, {"key": practice_answer.key_of(body), **body})
        self.assertEqual(ledger, [("T-108", 575)], "two refunds of 5.75 were meant, and one was paid")
        ledger, done = [], {}
        for key in ("refund-T-108", "goodwill-T-108"):
            handle_once(ledger, done, {"key": key, **body})
        self.assertEqual(ledger, [("T-108", 575), ("T-108", 575)], "with keys from the client both are paid")


if __name__ == "__main__":
    unittest.main()

"""The measurement of what shipped, on seeded canary checks.

A seeded world (lesson_support.py): tickets of four kinds, and a teacher that
gives a ticket its kind in 95 of 100 calls, so that two runs of the same
teacher agree on about nine labels in ten. A changed teacher files the tickets
of one kind under another kind in 7 of 10 calls. Every setting is 2,000
checks: a canary set that is labeled at the start and labeled again. The
shares are made up, so the numbers show how the size of the canary and the
limit trade one mistake for the other in this world, and nothing about a real
teacher. Every number below was produced by running the lesson's own
functions."""
import random
import unittest

from lesson_support import CLASSES, RUN, SHARES, checks, part, same_another_way
from canary_set import practice_answer, starter
from canary_set.solution import LIMIT, NAME, goes_on, same, same_name

REFUND = ("refund", "billing")      # a change in the most frequent kind: 4 tickets in 10
ORDER = ("order", "login")          # a change in the rarest kind: 3 tickets in 20
SIZES = (5, 10, 20, 50, 100)
QUIET_DAY = [0.25, 0.3125, 0.25, 0.1875]    # a day with fewer refund tickets, and the other kinds in their old ratios


def stops(some, limit=LIMIT):
    """In how many checks the run stops."""
    return sum(1 for kinds, before, now in some if not goes_on(before, now, limit))


def stops_by_kind(kinds, before, now, limit=LIMIT):
    """A limit for each kind: stop when the tickets of any one kind fall under it."""
    for kind in CLASSES:
        places = [place for place in range(len(kinds)) if kinds[place] == kind]
        if not goes_on([before[place] for place in places], [now[place] for place in places], limit):
            return True
    return False


def shares_moved(first, today, most=0.08):
    """A rule without a canary: stop when the share of any label in the part
    of today is more than `most` away from its share in the first part."""
    return max(abs(first.count(kind) / len(first) - today.count(kind) / len(today)) for kind in CLASSES) > most


class Measurements(unittest.TestCase):
    def test_the_world_is_2000_seeded_checks_of_a_teacher_that_repeats_nine_labels_in_ten(self):
        calm = checks(10)
        self.assertEqual([RUN, SHARES, len(calm), sum(len(before) for kinds, before, now in calm), sum(same(before, now) for kinds, before, now in calm), sum(kinds.count("refund") for kinds, before, now in calm)],
                         [{"seed": 10101, "checks": 2000, "steady": 0.95, "moved": 0.7}, [0.4, 0.25, 0.2, 0.15], 2000, 20000, 18080, 8014], "two runs of the same teacher give the same label for 18,080 of 20,000 canary tickets")
        self.assertEqual(sum(same(before, now) for kinds, before, now in checks(10, REFUND)), 13202, "and the changed teacher for 13,202: two labels in three")
        self.assertTrue(checks(10) == calm and checks(10, seed=10102) != calm, "the same seed gives the same checks")

    def test_on_the_seeded_checks_the_count_is_the_one_made_another_way(self):
        for size in (10, 20):
            for kinds, before, now in checks(size, REFUND):
                self.assertEqual(same(before, now), same_another_way(before, now))

    def test_what_shipped_notices_none_of_2000_changes(self):
        changed = checks(10, REFUND)
        self.assertEqual([sum(1 for kinds, before, now in changed if not same_name(NAME)), len(changed), stops(changed)], [0, 2000, 1437], "the name is the same in every check, so as shipped no change is noticed; the canary of ten notices 1,437 of them")

    def test_a_small_canary_misses_changes_and_raises_false_alarms(self):
        table = [[stops(checks(size)), 2000 - stops(checks(size, REFUND))] for size in SIZES]
        self.assertEqual(table, [[158, 832], [106, 563], [75, 241], [17, 37], [2, 0]], "false alarms and misses in 2,000 checks, for 5, 10, 20, 50, and 100 canary tickets: ten tickets miss 563 changes, and fifty miss 37")

    def test_the_limit_trades_false_alarms_for_misses(self):
        table = [[stops(checks(20), limit), 2000 - stops(checks(20, REFUND), limit)] for limit in (0.7, 0.8, 0.9, 1.0)]
        self.assertEqual(table, [[5, 847], [75, 241], [578, 24], [1723, 0]], "with 20 tickets: a limit of 0.7 misses 847 changes, and a limit of 1.0 stops 1,723 runs of an unchanged teacher")

    def test_a_change_in_a_rare_kind_passes_under_one_limit_for_all_kinds(self):
        self.assertEqual([2000 - stops(checks(size, ORDER)) for size in SIZES], [1516, 1430, 1384, 1297, 1331], "with one limit for all tickets, at least 1,297 of 2,000 changes in the rarest kind pass, whatever the size of the canary")
        even = checks(100, by_class=True)
        even_changed = checks(100, ORDER, by_class=True)
        self.assertEqual([sum(1 for check in even if stops_by_kind(*check)), 2000 - sum(1 for check in even_changed if stops_by_kind(*check)), stops(even), 2000 - stops(even_changed)], [224, 0, 2, 169],
                         "with 25 tickets of each kind and a limit for each kind no such change passes, and 224 runs of an unchanged teacher are stopped, where one limit for all stops 2 and lets 169 changes pass")

    def test_the_shares_of_the_labels_notice_a_change_and_take_a_changed_mix_for_one(self):
        rng = random.Random(RUN["seed"])
        counts = [0, 0, 0, 0]
        for _ in range(RUN["checks"]):
            first = part(rng, 500)
            counts[0] += shares_moved(first, part(rng, 500))
            counts[1] += not shares_moved(first, part(rng, 500, REFUND))
            counts[2] += not shares_moved(first, part(rng, 500, ORDER))
            counts[3] += shares_moved(first, part(rng, 500, None, QUIET_DAY))
        self.assertEqual(counts, [25, 0, 93, 1968], "on parts of 500 tickets: 25 false alarms, no miss of the frequent change, 93 misses of the rare one, and 1,968 stops on a day with another mix of tickets and the same teacher")

    def test_the_pairs_of_the_practice_answer_name_the_change(self):
        changed = checks(20, REFUND)
        top = [max(practice_answer.moved(before, now).items(), key=lambda item: item[1])[0] for kinds, before, now in changed]
        first = [max(starter.moved(before, now).items(), key=lambda item: item[1])[0] for kinds, before, now in changed]
        self.assertEqual([top.count(("refund", "billing")), first.count("refund"), len(changed)], [1979, 1966, 2000], "in 1,979 of 2,000 changed checks the most frequent pair is refund to billing; as the practice file ships, the count says refund, and not what it became")


if __name__ == "__main__":
    unittest.main()

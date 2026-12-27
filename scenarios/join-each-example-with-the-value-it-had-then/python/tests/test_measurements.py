"""The measurement of the rule, in a seeded world of customers and tickets.

600 customers over 360 days, each with a lean of its own toward escalation,
and a support team that moves a customer to the priority tier after an
escalation (lesson_support.py). The tickets of the first 240 days are the
training set, and those of the last 120 days are what the model meets
afterwards. All of it is made up. So the numbers below show what the two
joins do in one small world, and not how large the harm is in any real one.
The tier of every row comes from the lesson's own latest and as_of, and
every table from its counted."""
import bisect
import datetime
import random
import unittest

from lesson_support import RUN, day_of, halves, two_parts, world
from as_of import practice_answer
from as_of.solution import as_of, counted, latest

# Measured. A model is a table: for each tier and each of urgent and not urgent, the share of the training tickets
# that escalated. A ticket is sent to a senior agent when its share is over a quarter. "sent" is told as the tickets
# that are sent, the escalations among them, and all escalations.
PINS = {
    # all tickets, those of the training days, those afterwards, the customers who are priority at the end, the
    # customers whose record begins late, those whose record begins as priority, and the first ticket
    "world": [3258, 2151, 1107, 311, 53, 10, ("t0000", "c067", "2026-01-01")],
    # training tickets with another tier than their customer had then; those whose tier is not known; the tickets
    # of the first 80 days and how many of them are among these; the same for the last 80 training days; and the
    # ones among them that are not priority tickets as shipped and standard tickets when they were opened
    "other": [828, 83, 689, 365, 743, 174, 0],
    # the share that escalated, for standard and not urgent, standard and urgent, priority and not urgent, and
    # priority and urgent: as shipped, with the rule, and in the days afterwards
    "tables": [[0.01, 0.08, 0.17, 0.63], [0.08, 0.4, 0.16, 0.55], [0.06, 0.32, 0.15, 0.56]],
    # as shipped on the training days and afterwards, then with the rule on the training days and afterwards
    "sent": [[458, 289, 448], [205, 114, 246], [711, 309, 448], [392, 173, 246]],
    # training tickets on the day of a change; those of them that escalated; those of these that are standard by
    # the rule and priority when the changes of the day count; and the table when they count
    "day": [46, 38, 34, [0.07, 0.38, 0.19, 0.61]],
    # the world where a tier changes by chance: the training tickets with another tier, the three tables as above,
    # what is sent afterwards as shipped and with the rule, and the tickets on the day of a raise
    "chance": [460, [0.09, 0.45, 0.08, 0.29], [0.1, 0.44, 0.03, 0.13], [0.09, 0.45, 0.04, 0.19], [392, 146, 202], [272, 123, 202], 13],
    # two other seeds: what is sent afterwards as shipped and with the rule, and the share of urgent tickets of
    # standard customers that escalated as shipped and with the rule
    "seeds": [[[166, 109, 235], [359, 149, 235], 0.08, 0.39], [[188, 106, 220], [356, 158, 220], 0.08, 0.4]],
    # a binary search with no check for a place of -1: the tickets with another tier than as_of gives; and with the check
    "search": [83, 0],
    # tickets for which a copy of the table made every 1, 7, and 30 days is behind
    "snapshots": [0, 16, 63],
    # training tickets for which the record said another tier than was in force, and what the two were
    "record": [19, [("standard", "priority")]],
}
CELLS = [("standard", False), ("standard", True), ("priority", False), ("priority", True)]


def on_or_before(history, day):
    """Not the lesson's rule: the tier of the last change on or before a day, so that a change on the day itself counts."""
    before = [tier for changed, tier in history if changed <= day]
    return before[-1] if before else None


def joined(tickets, histories, how):
    """Every ticket as a row for counted: (ticket, (tier, urgent), escalated), with the tier of today, the tier from
    before its day, or the tier with the changes of its day."""
    rows = []
    for ticket, customer, day, urgent, escalated in tickets:
        history = two_parts(histories[customer])
        tier = latest(history) if how == "latest" else (as_of(history, day) if how == "as of" else on_or_before(history, day))
        rows.append((ticket, (tier, urgent), escalated))
    return rows


def shares(rows):
    return {cell: escalated / total for cell, (escalated, total) in counted(rows).items()}


def sent(model, rows, base):
    chosen = [row for row in rows if model.get(row[1], base) > RUN["risk"]]
    return [len(chosen), sum(1 for row in chosen if row[2]), sum(1 for row in rows if row[2])]


def told(seed=RUN["seed"], cause=True):
    """Both joins in one world: the tables, and what each sends on the training days and afterwards."""
    tickets, histories = world(seed, cause)
    train, later = halves(tickets)
    base = sum(1 for ticket in train if ticket[4]) / len(train)
    after = joined(later, histories, "as of")
    out = {"later": [round(shares(after).get(cell, 0), 2) for cell in CELLS]}
    for how in ("latest", "as of"):
        rows = joined(train, histories, how)
        model = shares(rows)
        out[how] = {"table": [round(model.get(cell, 0), 2) for cell in CELLS], "train": sent(model, rows, base), "later": sent(model, after, base)}
    return out


class Measurements(unittest.TestCase):
    def test_the_world_is_600_seeded_customers_and_their_tickets_over_360_days(self):
        tickets, histories = world()
        train, later = halves(tickets)
        self.assertEqual([RUN, len(histories), len(tickets), len(train), len(later), sum(1 for changes in histories.values() if changes[-1][1] == "priority"), sum(1 for changes in histories.values() if changes[0][0] != day_of(0)), sum(1 for changes in histories.values() if changes[0][1] == "priority"), tickets[0][:3], day_of(0), day_of(240),
                          [ticket[2] for ticket in tickets] == sorted(ticket[2] for ticket in tickets), all(one[0] < two[0] for changes in histories.values() for one, two in zip(changes, changes[1:]))],
                         [{"seed": 14201, "customers": 600, "days": 360, "train": 240, "raised": 0.8, "risk": 0.25}, 600] + PINS["world"] + ["2026-01-01", "2026-08-29", True, True])
        self.assertTrue(world() is world() and world(RUN["seed"] + 1)[0][:5] != tickets[:5], "the same seed gives the same world")

    def test_as_shipped_828_of_2151_training_tickets_get_a_tier_that_the_customer_did_not_have_then(self):
        tickets, histories = world()
        train, later = halves(tickets)
        shipped, ruled = joined(train, histories, "latest"), joined(train, histories, "as of")
        other = [one[0] for one, two in zip(shipped, ruled) if one[1] != two[1]]
        early, late = {ticket[0] for ticket in train if ticket[2] < day_of(80)}, {ticket[0] for ticket in train if ticket[2] >= day_of(160)}
        self.assertEqual([len(other), sum(1 for row in ruled if row[1][0] is None), len(early), sum(1 for ticket in other if ticket in early), len(late), sum(1 for ticket in other if ticket in late),
                          sum(1 for one, two in zip(shipped, ruled) if one[1] != two[1] and two[1][0] is not None and one[1][0] != "priority")], PINS["other"],
                         "828 of 2,151 training tickets get another tier than their customer had then: 365 of the 689 of the first 80 days and 174 of the 743 of the last 80; for 83 the tier is not known; "
                         "and every other one of them is a priority ticket as shipped that was a standard ticket when it was opened")

    def test_as_shipped_the_table_says_that_a_standard_customer_hardly_ever_escalates(self):
        got = told()
        self.assertEqual([got["latest"]["table"], got["as of"]["table"], got["later"]], PINS["tables"],
                         "the share of tickets that escalated, for standard and priority customers and for tickets that are not urgent and urgent: as shipped an urgent ticket of a standard customer escalates 8 times in 100, "
                         "with the rule 40 times, and in the days afterwards it was 32 times")

    def test_as_shipped_the_model_promises_289_of_448_escalations_and_finds_114_of_246(self):
        got = told()
        self.assertEqual([got["latest"]["train"], got["latest"]["later"], got["as of"]["train"], got["as of"]["later"]], PINS["sent"],
                         "as shipped the table sends 458 training tickets that hold 289 of 448 escalations, and afterwards 205 tickets that hold 114 of 246; with the rule it sends 392 tickets afterwards, and they hold 173 of the 246")

    def test_with_the_changes_of_the_day_itself_34_escalations_are_counted_under_the_tier_that_they_brought_about(self):
        tickets, histories = world()
        train, later = halves(tickets)
        ruled, with_day = joined(train, histories, "as of"), joined(train, histories, "on or before")
        moved = [(one, two) for one, two in zip(ruled, with_day) if one[1] != two[1]]
        self.assertEqual([len(moved), sum(1 for one, two in moved if one[2]), sum(1 for one, two in moved if one[2] and one[1][0] == "standard" and two[1][0] == "priority"), [round(shares(with_day).get(cell, 0), 2) for cell in CELLS]], PINS["day"],
                         "46 training tickets were opened on the day of a change, and 38 of them escalated; 34 of these are standard tickets by the rule and priority tickets when the changes of their own day count: "
                         "the raise that the escalation brought about. In this world one raise in six comes on the same day, and the table moves a little")

    def test_when_a_tier_changes_for_reasons_that_have_nothing_to_do_with_the_tickets_the_table_is_blurred(self):
        got = told(cause=False)
        tickets, histories = world(RUN["seed"], False)
        train, later = halves(tickets)
        other = sum(1 for one, two in zip(joined(train, histories, "latest"), joined(train, histories, "as of")) if one[1] != two[1])
        behind = sum(1 for one, two in zip(joined(train, histories, "as of"), joined(train, histories, "on or before")) if one[1] != two[1])
        self.assertEqual([other, got["latest"]["table"], got["as of"]["table"], got["later"], got["latest"]["later"], got["as of"]["later"], behind], PINS["chance"],
                         "in the world where a priority customer escalates less and is raised on a day of no meaning, 460 training tickets get another tier than they had; as shipped an urgent ticket of a priority customer escalates 29 times in 100 "
                         "and with the rule 13 times, so as shipped 392 tickets are sent afterwards where the rule sends 272. In this world a raise counts from its own day, and the rule is a day behind for the 13 tickets of such a day")

    def test_other_seeded_worlds_tell_the_same_story(self):
        got = [[told(seed)["latest"]["later"], told(seed)["as of"]["later"], told(seed)["latest"]["table"][1], told(seed)["as of"]["table"][1]] for seed in (RUN["seed"] + 1, RUN["seed"] + 2)]
        self.assertEqual(got, PINS["seeds"], "two other seeded worlds: as shipped fewer of the later escalations are found, and an urgent ticket of a standard customer looks safe")
        for row in got:
            self.assertTrue(row[0][1] < row[1][1] and row[2] < 0.25 < row[3])

    def test_a_binary_search_with_no_check_gives_83_tickets_the_tier_of_today(self):
        tickets, histories = world()
        train, later = halves(tickets)
        wrapped = checked = 0
        for ticket, customer, day, urgent, escalated in train:
            history = two_parts(histories[customer])
            place = bisect.bisect_left([changed for changed, tier in history], day) - 1
            if history[place][1] != as_of(history, day):
                wrapped += 1
                self.assertEqual([place, as_of(history, day), history[place][1]], [-1, None, latest(history)], "an index of -1 does not fail: it is the last change, the tier of today")
            if (history[place][1] if place >= 0 else None) != as_of(history, day):
                checked += 1
        self.assertEqual([wrapped, checked], PINS["search"], "with a check for a place under zero the binary search gives what as_of gives for every ticket")

    def test_a_copy_of_the_table_is_never_ahead_and_a_weekly_one_is_behind_for_some_tickets(self):
        tickets, histories = world()
        train, later = halves(tickets)
        got = []
        for every in (1, 7, 30):
            behind = 0
            for ticket, customer, day, urgent, escalated in train:
                history = two_parts(histories[customer])
                number = (datetime.date.fromisoformat(day) - datetime.date(2026, 1, 1)).days
                # A copy is made at the end of every day whose number is a multiple of `every`; a ticket takes the
                # last copy from before its day. The table at the end of a day is the table at the start of the next.
                copied = ((number - 1) // every) * every if number > 0 else None
                tier = as_of(history, day_of(copied + 1)) if copied is not None else None
                self.assertTrue(copied is None or day_of(copied) < day)
                behind += 1 if tier != as_of(history, day) else 0
            got.append(behind)
        self.assertEqual(got, PINS["snapshots"], "a copy of the table made at the end of every day gives every ticket what the rule gives; a copy made every 7 days is behind for some tickets and one made every 30 days for more; none is ahead of the day")

    def test_what_was_on_record_differs_from_what_was_in_force_for_19_training_tickets(self):
        tickets, histories = world()
        train, later = halves(tickets)
        other = [(practice_answer.on_record(list(histories[customer]), day), practice_answer.in_force(list(histories[customer]), day)) for ticket, customer, day, urgent, escalated in train]
        differ = [pair for pair in other if pair[0] != pair[1]]
        self.assertEqual([len(differ), sorted(set(differ), key=str)], PINS["record"], "a change is written down up to nine days after it comes into force: 19 training tickets fall in those days, and for each of them the record still said standard")
        for (ticket, customer, day, urgent, escalated), (record, force) in zip(train, other):
            self.assertEqual(force, as_of(two_parts(histories[customer]), day), "in_force of the practice file is as_of of the worked example")


class SeededProperties(unittest.TestCase):
    """The functions of the lesson against ones made another way, on seeded input."""

    def test_as_of_against_the_latest_of_the_changes_that_are_before_the_day(self):
        rng = random.Random(1421)
        for round_ in range(400):
            days = sorted({day_of(int(rng.random() * 200)) for _ in range(int(rng.random() * 6))})
            history = [(day, f"tier{place}") for place, day in enumerate(days)]
            day = day_of(int(rng.random() * 220) - 10)
            before = [change for change in history if change[0] < day]
            self.assertEqual(as_of(history, day), max(before)[1] if before else None, f"round {round_}")
            if history:
                self.assertEqual([latest(history), as_of(history, "9999-12-31"), as_of(history, "0001-01-01")], [history[-1][1], history[-1][1], None])
                self.assertTrue(as_of(history, day) is None or as_of(history, day) in [tier for changed, tier in history])

    def test_as_of_never_goes_back_as_the_days_go_on(self):
        rng = random.Random(1422)
        for round_ in range(200):
            days = sorted({day_of(int(rng.random() * 100)) for _ in range(1 + int(rng.random() * 5))})
            history = [(day, place) for place, day in enumerate(days)]
            seen = [as_of(history, day_of(number)) for number in range(-5, 110)]
            self.assertEqual(seen, sorted(seen, key=lambda place: -1 if place is None else place), f"round {round_}")

    def test_on_record_against_the_changes_that_were_in_force_and_written_down_before_the_day(self):
        rng = random.Random(1423)
        for round_ in range(400):
            days = sorted({int(rng.random() * 200) for _ in range(int(rng.random() * 6))})
            history = [(day_of(day), f"tier{place}", day_of(day + int(rng.random() * 40) - 15)) for place, day in enumerate(days)]
            day = day_of(int(rng.random() * 240) - 10)
            known = [change for change in history if change[0] < day and change[2] < day]
            self.assertEqual(practice_answer.on_record(history, day), max(known)[1] if known else None, f"round {round_}")
            if all(change[2] <= change[0] for change in history):
                self.assertEqual(practice_answer.on_record(history, day), practice_answer.in_force(history, day), "when nothing is written down late, the record says what is in force")

    def test_counted_accounts_for_every_row(self):
        rng = random.Random(1424)
        for round_ in range(200):
            rows = [(f"t{place}", ["standard", "priority", None][int(rng.random() * 3)], rng.random() < 0.4) for place in range(int(rng.random() * 30))]
            counts = counted(rows)
            self.assertEqual([sum(total for escalated, total in counts.values()), sum(escalated for escalated, total in counts.values()), all(0 <= escalated <= total and total > 0 for escalated, total in counts.values())],
                             [len(rows), sum(1 for row in rows if row[2]), True], f"round {round_}")


if __name__ == "__main__":
    unittest.main()

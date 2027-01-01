"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every split by time is
compared with one made another way, without the date type
(lesson_support.py). The last pin the page's animation, its further inputs
and the limits of what it can draw. The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import copy
import json
import random
import re
import unittest
from datetime import date

from lesson_support import FIXTURES, PACKAGE, expected, ids_of, numbers, run_alone, run_source_alone, split_another_way
from time_split import practice_answer
from time_split.solution import CUTOFF, SEED, SHARE, TICKETS, day_of, from_the_past, ids, never_seen, split_by_time, split_shipped

EVERY = ids_of(TICKETS)
FIRST_FIFTEEN = EVERY[:15]
LAST_FIVE = EVERY[15:]


def ticket(name, day, topic="refund"):
    return {"id": name, "day": day, "topic": topic}


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twenty_tickets_on_the_weekdays_of_four_weeks(self):
        self.assertEqual(EVERY, [f"t{number:02d}" for number in range(1, 21)])
        days = [day_of(each) for each in TICKETS]
        self.assertEqual(days, sorted(days), "the tickets are written in order of time")
        self.assertEqual(len(set(days)), 20, "one ticket a day")
        self.assertEqual([each.weekday() for each in days], [0, 1, 2, 3, 4] * 4, "Monday to Friday, four times")
        self.assertEqual((TICKETS[0]["day"], TICKETS[-1]["day"]), ("2026-03-02", "2026-03-27"))
        self.assertEqual((SHARE, SEED, CUTOFF), (0.75, 4, "2026-03-23"))
        self.assertEqual(date.fromisoformat(CUTOFF).weekday(), 0, "evaluation starts on the Monday of the fourth week")
        passkey = [each["id"] for each in TICKETS if each["topic"] == "passkey"]
        self.assertEqual(passkey, ["t16", "t17", "t19"], "the new topic begins on the day of the cutoff")
        self.assertEqual(sorted({each["topic"] for each in TICKETS[:15]}), ["billing", "export", "login", "refund"])

    def test_dates_compare_in_order_of_time_and_text_does_so_only_in_one_spelling(self):
        self.assertLess(date.fromisoformat("2026-03-09"), date.fromisoformat("2026-03-16"))
        self.assertLess(date.fromisoformat("2026-03-27"), date.fromisoformat("2026-04-01"), "across a month")
        self.assertLess("2026-03-09", "2026-03-16", "text with two digits for month and day sorts in order of time too")
        self.assertFalse("2026-3-9" < "2026-03-16", "without the zeros the text sorts wrongly")
        with self.assertRaisesRegex(ValueError, "Invalid isoformat string"):
            date.fromisoformat("2026-3-9")
        with self.assertRaisesRegex(ValueError, "day is out of range for month"):
            date.fromisoformat("2026-02-30")
        self.assertEqual(date.fromisoformat("20260309"), date(2026, 3, 9), "the same day without dashes is read as that day")
        self.assertFalse("20260309" < "2026-03-16", "and as text it would come after a later day")
        self.assertEqual(day_of(TICKETS[15]), date(2026, 3, 23))
        self.assertEqual(day_of(TICKETS[15]).isoformat(), "2026-03-23")

    def test_round_makes_the_cut_a_whole_number(self):
        self.assertEqual((round(20 * 0.75), type(round(20 * 0.75))), (15, int))
        self.assertEqual((int(0.29 * 100), round(0.29 * 100)), (28, 29), "int cuts the fraction off, and the fraction is not always what it looks like")
        self.assertEqual((round(2.5), round(3.5), round(2.51)), (2, 4, 3), "at exactly a half, round goes to the even number")

    def test_what_shipped_shuffles_and_cuts(self):
        train, evaluation = split_shipped(TICKETS, SHARE, SEED)
        self.assertEqual(ids_of(train), ["t18", "t20", "t11", "t15", "t06", "t19", "t17", "t12", "t05", "t09", "t07", "t01", "t14", "t02", "t03"])
        self.assertEqual(ids_of(evaluation), ["t16", "t13", "t04", "t10", "t08"])
        self.assertEqual(sorted(ids_of(train) + ids_of(evaluation)), EVERY, "every ticket is on one side")
        shuffled = list(TICKETS)
        random.Random(SEED).shuffle(shuffled)
        self.assertEqual(train + evaluation, shuffled, "the shuffle of that seed, cut after fifteen")
        self.assertEqual(split_shipped(TICKETS, SHARE, SEED), (train, evaluation), "the same seed gives the same split")
        self.assertNotEqual(ids_of(split_shipped(TICKETS, SHARE, SEED + 1)[1]), ids_of(evaluation))
        for share, sizes in ((0.75, (15, 5)), (0.5, (10, 10)), (0.9, (18, 2)), (1.0, (20, 0)), (0.0, (0, 20))):
            one, other = split_shipped(TICKETS, share, SEED)
            self.assertEqual((len(one), len(other)), sizes)
        self.assertEqual(split_shipped([], SHARE, SEED), ([], []))

    def test_as_shipped_the_router_is_graded_on_the_past_and_has_seen_the_new_topic(self):
        train, evaluation = split_shipped(TICKETS, SHARE, SEED)
        self.assertEqual(from_the_past(train, evaluation), 5)
        self.assertEqual(never_seen(train, evaluation), [])
        self.assertEqual(max(each["day"] for each in train), "2026-03-27", "the newest training ticket is the last ticket of all")
        self.assertIn("t16", ids_of(evaluation))
        self.assertTrue({"t17", "t19"} <= set(ids_of(train)), "the first passkey ticket is graded by a router that learned from the two later ones")
        self.assertEqual(sorted({each["day"][8:] for each in evaluation}), ["05", "11", "13", "18", "23"], "evaluation tickets from all four weeks")

    def test_the_split_by_time_puts_every_ticket_before_the_cutoff_into_training(self):
        train, evaluation = split_by_time(TICKETS, CUTOFF)
        self.assertEqual((ids_of(train), ids_of(evaluation)), (FIRST_FIFTEEN, LAST_FIVE))
        self.assertEqual((from_the_past(train, evaluation), never_seen(train, evaluation)), (0, ["passkey"]))
        self.assertEqual((len(train), len(evaluation)), (15, 5), "as many held back as shipped did")
        for place in range(1, 20):
            cutoff = TICKETS[place]["day"]
            one, other = split_by_time(TICKETS, cutoff)
            self.assertEqual((ids_of(one), ids_of(other)), (EVERY[:place], EVERY[place:]), cutoff)
            again = split_another_way(TICKETS, cutoff)
            self.assertEqual((one, other), again)
            self.assertEqual(from_the_past(one, other), 0)
        for weekend in ("2026-03-21", "2026-03-22"):
            self.assertEqual(ids_of(split_by_time(TICKETS, weekend)[1]), LAST_FIVE, "a cutoff on a day without tickets: the next ticket starts the evaluation")

    def test_the_order_of_the_list_does_not_matter_and_a_day_is_never_cut_in_two(self):
        mixed = list(TICKETS)
        random.Random(9).shuffle(mixed)
        self.assertNotEqual(ids_of(mixed), EVERY)
        self.assertEqual(split_by_time(mixed, CUTOFF), split_by_time(TICKETS, CUTOFF))
        self.assertEqual(split_by_time(list(reversed(TICKETS)), CUTOFF), split_by_time(TICKETS, CUTOFF))
        busy = [ticket("d", "2026-05-05"), ticket("b", "2026-05-04"), ticket("e", "2026-05-05"), ticket("a", "2026-05-04"), ticket("c", "2026-05-05"), ticket("f", "2026-05-06")]
        train, evaluation = split_by_time(busy, "2026-05-05")
        self.assertEqual((ids_of(train), ids_of(evaluation)), (["a", "b"], ["c", "d", "e", "f"]), "the three tickets of the cutoff day are all for evaluation, each side by day and then id")
        train, evaluation = split_by_time(busy, "2026-05-06")
        self.assertEqual((ids_of(train), ids_of(evaluation)), (["a", "b", "c", "d", "e"], ["f"]))
        self.assertEqual(split_by_time(busy, "2026-05-05"), split_another_way(busy, "2026-05-05"))

    def test_a_cutoff_that_leaves_one_side_empty_is_refused(self):
        with self.assertRaisesRegex(ValueError, r"a cutoff of 2026-03-02 leaves 0 tickets for training and 20 for evaluation"):
            split_by_time(TICKETS, "2026-03-02")
        with self.assertRaisesRegex(ValueError, r"a cutoff of 2026-03-28 leaves 20 tickets for training and 0 for evaluation"):
            split_by_time(TICKETS, "2026-03-28")
        with self.assertRaisesRegex(ValueError, r"a cutoff of 2020-01-01 leaves 0 tickets for training and 20 for evaluation"):
            split_by_time(TICKETS, "2020-01-01")
        with self.assertRaisesRegex(ValueError, r"leaves 0 tickets for training and 0 for evaluation"):
            split_by_time([], CUTOFF)
        self.assertEqual(ids_of(split_by_time(TICKETS, "2026-03-03")[0]), ["t01"], "one ticket is enough for a side")
        self.assertEqual(ids_of(split_by_time(TICKETS, "2026-03-27")[1]), ["t20"])

    def test_a_day_that_is_no_date_stops_the_split(self):
        with self.assertRaisesRegex(ValueError, "Invalid isoformat string: '2026-3-23'"):
            split_by_time(TICKETS, "2026-3-23")
        with self.assertRaisesRegex(ValueError, "Invalid isoformat string: '03/09/2026'"):
            split_by_time(TICKETS[:3] + [ticket("x", "03/09/2026")], CUTOFF)
        with self.assertRaises(ValueError):
            split_by_time(TICKETS[:3] + [ticket("x", "2026-02-30")], CUTOFF)
        compact = [ticket("a", "20260309"), ticket("b", "2026-03-16"), ticket("c", "2026-03-24")]
        self.assertEqual(ids_of(split_by_time(compact, "2026-03-10")[0]), ["a"], "a day in another spelling is still compared as a day")

    def test_from_the_past_counts_evaluation_tickets_older_than_the_newest_training_ticket(self):
        train = [ticket("a", "2026-05-04"), ticket("b", "2026-05-08"), ticket("c", "2026-05-06")]
        self.assertEqual(from_the_past(train, [ticket("x", "2026-05-07"), ticket("y", "2026-05-08"), ticket("z", "2026-05-09")]), 1,
                         "a ticket of the same day as the newest training ticket is not older than it")
        self.assertEqual(from_the_past(train, [ticket("x", "2026-05-01"), ticket("y", "2026-05-05")]), 2)
        self.assertEqual(from_the_past(train, []), 0)
        self.assertEqual(from_the_past([], [ticket("x", "2026-05-01")]), 0, "with no training ticket, nothing is older than one")
        self.assertEqual(from_the_past(list(reversed(train)), [ticket("x", "2026-05-07")]), 1, "the newest one is found wherever it stands")
        self.assertEqual(from_the_past(TICKETS[:15], TICKETS[15:]), 0)
        self.assertEqual(from_the_past(TICKETS[5:], TICKETS[:5]), 5)

    def test_never_seen_lists_each_new_topic_once_and_in_order(self):
        train = [ticket("a", "2026-05-04", "refund"), ticket("b", "2026-05-05", "login")]
        evaluation = [ticket("x", "2026-05-06", "sso"), ticket("y", "2026-05-07", "login"), ticket("z", "2026-05-08", "passkey"), ticket("w", "2026-05-09", "sso")]
        self.assertEqual(never_seen(train, evaluation), ["passkey", "sso"])
        self.assertEqual(never_seen(train, evaluation[1:2]), [])
        self.assertEqual(never_seen([], evaluation), ["login", "passkey", "sso"])
        self.assertEqual(never_seen(train, []), [])
        self.assertEqual(never_seen(TICKETS[:15], TICKETS[15:]), ["passkey"])
        self.assertEqual(never_seen(TICKETS[15:], TICKETS[:15]), ["billing", "export"], "and the other way round: what the last week does not have")

    def test_ids_joins_the_ids_with_spaces(self):
        self.assertEqual(ids(TICKETS[:3]), "t01 t02 t03")
        self.assertEqual(ids(TICKETS[19:]), "t20")
        self.assertEqual(ids([]), "")
        self.assertFalse(ids([]), "an empty text is false, which is how the output comes to say none")

    def test_inputs_are_not_modified_and_every_call_returns_new_lists(self):
        tickets = copy.deepcopy(TICKETS)
        first, second = split_by_time(TICKETS, CUTOFF), split_by_time(TICKETS, CUTOFF)
        self.assertEqual(first, second)
        self.assertIsNot(first[0], second[0])
        self.assertIsNot(first[1], second[1])
        shipped = split_shipped(TICKETS, SHARE, SEED)
        self.assertIsNot(shipped[0], TICKETS)
        from_the_past(*shipped)
        never_seen(*shipped)
        practice_answer.cutoff_for(TICKETS, SHARE)
        self.assertEqual(TICKETS, tickets)
        self.assertEqual(ids_of(TICKETS), EVERY, "the shuffle that shipped works on a copy")
        self.assertIs(first[0][0], TICKETS[0], "the tickets themselves are handed on, not copies")


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its cutoff_for replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def cutoff_for(tickets, share):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def version(self, last, order='sorted(tickets, key=lambda each: (day_of(each), each["id"]))', guard=True):
        check = '''    if not 0 < place < len(ordered):
        raise ValueError("one side has no ticket")
''' if guard else ""
        return f'''def cutoff_for(tickets, share):
    ordered = {order}
    place = round(len(ordered) * share)
{check}    return {last}'''

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: three quarters of 12 tickets are 9, and the ticket after them, p10, is of 2026-04-09: evaluation starts on that day, as text; got: '2026-04-06'\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_takes_the_last_training_ticket(self):
        self.assertEqual(self.first_line_of(self.version('ordered[place - 1]["day"]')),
                         "NOT OK: with a share of 0.5, six tickets are for training and the ticket after them, p07, is of 2026-04-08; got: '2026-04-07'")

    def test_starter_check_catches_a_version_that_does_not_sort(self):
        self.assertEqual(self.first_line_of(self.version('ordered[place]["day"]', order="list(tickets)")),
                         "NOT OK: the order of the list must not matter: with the same tickets newest first, evaluation still starts on 2026-04-09; got: '2026-04-06'")

    def test_starter_check_catches_a_version_that_returns_a_date(self):
        self.assertTrue(self.first_line_of(self.version('day_of(ordered[place])')).endswith("evaluation starts on that day, as text; got: datetime.date(2026, 4, 9)"))

    def test_starter_check_catches_a_version_with_the_day_written_into_it(self):
        fixed = '''def cutoff_for(tickets, share):
    return "2026-04-09"'''
        self.assertTrue(self.first_line_of(fixed).startswith("NOT OK: with a share of 0.5, six tickets are for training"))

    def test_starter_check_catches_a_version_that_reads_past_the_last_ticket(self):
        self.assertEqual(self.first_line_of(self.version('ordered[place]["day"]', guard=False)),
                         "NOT OK: a share of 1.0 leaves one side with no ticket, so there is no day to return: raise ValueError; got: 'an IndexError'")

    def test_starter_check_catches_a_version_that_gives_training_nothing(self):
        upper_only = '''def cutoff_for(tickets, share):
    ordered = sorted(tickets, key=lambda each: (day_of(each), each["id"]))
    place = round(len(ordered) * share)
    if place >= len(ordered):
        raise ValueError("nothing is left for evaluation")
    return ordered[place]["day"]'''
        self.assertEqual(self.first_line_of(upper_only),
                         "NOT OK: a share of 0.0 leaves one side with no ticket, so there is no day to return: raise ValueError; got: '2026-04-06'")

    def test_starter_check_catches_a_version_that_counts_from_the_newest_ticket(self):
        self.assertTrue(self.first_line_of(self.version('ordered[len(ordered) - place]["day"]')).endswith("got: '2026-04-07'"))

    def test_a_version_that_sorts_the_text_of_the_days_also_prints_the_expected_output(self):
        other = '''def cutoff_for(tickets, share):
    ordered = sorted(tickets, key=lambda each: (each["day"], each["id"]))
    place = round(len(ordered) * share)
    if place <= 0 or place >= len(ordered):
        raise ValueError(f"no day for a share of {share}")
    return ordered[place]["day"]'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_returns_the_day_of_the_first_ticket_after_the_training_part(self):
        cutoff_for, some = practice_answer.cutoff_for, practice_answer.RUN
        self.assertEqual(ids_of(some), [f"p{number:02d}" for number in range(1, 13)])
        self.assertEqual([[each["day"] for each in some].count(day) for day in ("2026-04-06", "2026-04-07", "2026-04-08", "2026-04-09", "2026-04-10")], [3, 3, 2, 2, 2])
        self.assertEqual(practice_answer.SHARE, 0.75)
        self.assertEqual({share: cutoff_for(some, share) for share in (0.1, 0.25, 0.3, 0.5, 0.6, 0.75, 0.9)},
                         {0.1: "2026-04-06", 0.25: "2026-04-07", 0.3: "2026-04-07", 0.5: "2026-04-08", 0.6: "2026-04-08", 0.75: "2026-04-09", 0.9: "2026-04-10"})
        train, evaluation = practice_answer.split_by_time(some, cutoff_for(some, 0.75))
        self.assertEqual((len(train), len(evaluation)), (8, 4), "nine tickets are three quarters, and the ninth shares its day with the tenth")
        train, evaluation = practice_answer.split_by_time(some, cutoff_for(some, 0.5))
        self.assertEqual((len(train), len(evaluation)), (6, 6), "here the place is the first ticket of a day, so training gets all six")
        mixed = list(some)
        random.Random(3).shuffle(mixed)
        self.assertEqual(cutoff_for(mixed, 0.75), "2026-04-09")
        self.assertEqual(cutoff_for(TICKETS, SHARE), CUTOFF, "for the twenty tickets of the worked example, the cutoff that it was told")
        for share in (1.0, 0.99, 0.0, 0.01, -0.5, 1.5):
            with self.assertRaisesRegex(ValueError, rf"a share of {share} of 12 tickets leaves one side with no ticket"):
                cutoff_for(some, share)
        with self.assertRaisesRegex(ValueError, "a share of 0.75 of 0 tickets"):
            cutoff_for([], 0.75)
        self.assertEqual(cutoff_for(some, 0.1), "2026-04-06", "one ticket for training by the count")
        with self.assertRaisesRegex(ValueError, "leaves 0 tickets for training and 12 for evaluation"):
            practice_answer.split_by_time(some, cutoff_for(some, 0.1))
        self.assertEqual(practice_answer.split_by_time(TICKETS, CUTOFF), split_by_time(TICKETS, CUTOFF), "the practice file has the worked function unchanged")
        self.assertEqual((practice_answer.ids(some[:2]), practice_answer.day_of(some[0])), ("p01 p02", date(2026, 4, 6)))

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def cutoff_for(tickets, share):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, "def day_of(ticket):", "def split_by_time("), segment(text, "def day_of(ticket):", "def split_shipped("), "the practice has the worked example's day_of")
        self.assertEqual(segment(starter, "def split_by_time(", "def ids(tickets):"), segment(text, "def split_by_time(", "def from_the_past("), "its split_by_time")
        self.assertEqual(segment(starter, "def ids(tickets):", "def cutoff_for("), segment(text, "def ids(tickets):", "def report("), "and its ids, unchanged")


def shipped_order(data):
    """The split that shipped, made from the order of the shuffle that an
    input carries, as the page has it: the ticket of each id, cut where
    split_shipped cuts. A browser cannot make Python's shuffle; the test of
    the further inputs holds their order to the shuffle of their seeds."""
    by_id = {each["id"]: each for each in data["tickets"]}
    order = [by_id[name] for name in data["shuffled"]]
    cut = round(len(order) * data["share"])
    return order[:cut], order[cut:]


def derive_trace(data=None):
    """Everything the animation shows, from the real functions: the tickets
    in order of time, both splits with what each evaluation set knows of the
    past, the tickets of the new topic on either side of the shuffle, and
    the practice variation. Of the lesson's own tickets, or of any input of
    the same fields, whose split as shipped is made from the order of the
    shuffle it carries."""
    if data is None:
        tickets, share, seed, cutoff = TICKETS, SHARE, SEED, CUTOFF
        some, part = practice_answer.RUN, practice_answer.SHARE
        old_train, old_evaluation = split_shipped(TICKETS, SHARE, SEED)
    else:
        tickets, share, seed, cutoff = data["tickets"], data["share"], data["seed"], data["cutoff"]
        seed = int(seed) if isinstance(seed, float) else seed    # JSON's 4.0 is the whole number 4, as JavaScript reads it
        some, part = data["practice"]["run"], data["practice"]["share"]
        old_train, old_evaluation = shipped_order(data)
    train, evaluation = split_by_time(tickets, cutoff)
    cutoff_of_practice = practice_answer.cutoff_for(some, part)
    practice_train, practice_evaluation = practice_answer.split_by_time(some, cutoff_of_practice)
    found = never_seen(train, evaluation)
    topic = found[0] if found else None

    def of_the_topic(chosen):
        return [each["id"] for each in sorted(chosen, key=lambda each: (each["day"], each["id"])) if each["topic"] == topic]

    return {
        "tickets": [{"id": each["id"], "day": each["day"], "topic": each["topic"]} for each in tickets],
        "share": share, "seed": seed, "cutoff": cutoff,
        "shipped": {"train": ids_of(old_train), "evaluation": ids_of(old_evaluation),
                    "fromThePast": from_the_past(old_train, old_evaluation), "neverSeen": never_seen(old_train, old_evaluation)},
        "byTime": {"train": ids_of(train), "evaluation": ids_of(evaluation),
                   "fromThePast": from_the_past(train, evaluation), "neverSeen": found},
        "newTopic": {"topic": topic, "tickets": of_the_topic(tickets), "evaluationAsShipped": of_the_topic(old_evaluation), "trainingAsShipped": of_the_topic(old_train)},
        "practice": {"share": part, "tickets": len(some), "cutoff": cutoff_of_practice, "half": practice_answer.cutoff_for(some, 0.5),
                     "train": ids_of(practice_train), "evaluation": ids_of(practice_evaluation)},
    }


# The limits of the figure (timeSplitModel.js), mirrored in its order: the model refuses, with the first limit an input
# breaks, any tickets whose steps it cannot tell truthfully or whose picture it cannot hold.
PREFIX = "these tickets cannot be drawn truthfully: "
FIELDS = ["share", "seed", "cutoff", "tickets", "shuffled", "practice"]
COUNT = 20
MONDAYS = [5, 10, 15]
RIGHT = 889
LONGEST_LINE = 136
SAFE = 2 ** 53 - 1
PACE = 60
DURATION = {"intro": 4.2, "shuffle": 4.6, "past": 4.8, "cutoff": 4.4, "future": 4.6, "totals": 4.2, "practice": 4.6}
LIMITS = ["fields", "share", "seed", "tickets", "ticket", "id", "ids", "day", "days", "topic", "cutoff", "shuffled", "held back",
          "practice", "practice run", "practice ids", "practice days", "practice share", "practice place", "practice day",
          "new topic", "begins", "labels", "past", "graded", "learned", "seen", "line"]
FURTHER_CAPTIONS = [
    [
        "20 tickets in order of time, one on every weekday of four weeks. In the last week a new topic begins: outage.",
        "As shipped, the tickets are shuffled and cut: 10 for training, and c5, a5, c1, c3, d2, b1, c2, d4, a3 and a2 for evaluation.",
        "All 10 of them are older than the newest training ticket. And d2, the first outage ticket, is graded by a router that learned from d3 and d5.",
        "By time, a day is chosen: 2026-05-18. Every ticket from before it is for training, and every ticket of that day and later is for evaluation.",
        "Now 0 of 10 evaluation tickets are from the past, and 3 of them have a topic that training has not seen: outage.",
        "Both splits hold back 10 of 20 tickets. Only the split by time asks the router about days it has not seen.",
        "Practice variation: find the day from a share. With 0.6 of 10 tickets for training, evaluation starts on 2026-06-04, and training gets 5 tickets: a day is never cut in two.",
    ],
    [
        "20 tickets in order of time, one on every weekday of four weeks. In the last week a new topic begins: webhook.",
        "As shipped, the tickets are shuffled and cut: 15 for training, and h16, h10, h18, h15 and h05 for evaluation.",
        "All 5 of them are older than the newest training ticket. And h16, the first webhook ticket, is graded by a router that learned from h17, h19 and h20.",
        "By time, a day is chosen: 2026-07-13. Every ticket from before it is for training, and every ticket of that day and later is for evaluation.",
        "Now 0 of 5 evaluation tickets are from the past, and 4 of them have a topic that training has not seen: webhook.",
        "Both splits hold back 5 of 20 tickets. Only the split by time asks the router about days it has not seen.",
        "Practice variation: find the day from a share. With 0.5 of 8 tickets for training, evaluation starts on 2026-07-21, and training gets 2 tickets: a day is never cut in two.",
    ],
]
ID = re.compile(r"[A-Za-z](?=[A-Za-z0-9]*[0-9])[A-Za-z0-9]{1,2}")
PRACTICE_ID = re.compile(r"[A-Za-z0-9]+")
TOPIC = re.compile(r"[a-z]{2,}")
DAY = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}")


def keyed(value, keys):
    """A mapping of exactly these keys, as JSON reads an object."""
    return isinstance(value, dict) and len(value) == len(keys) and all(key in value for key in keys)


def is_number(value):
    """A number, as JavaScript reads it from JSON: a bool is no number."""
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def is_whole(value, least=0):
    """A whole number from `least`, as JavaScript reads it from JSON: 4.0 is the whole number 4, and a number too large
    for a double is Infinity, which is no whole number."""
    if not is_number(value):
        return False
    try:
        number = float(value)
    except OverflowError:
        return False
    return number.is_integer() and number >= least


def day_count(day):
    """A day written as year, month and day with dashes, as the number of its day in Python's calendar, or None when
    the text is no such day. The digits are ASCII digits, as in JavaScript."""
    if not isinstance(day, str) or not DAY.fullmatch(day):
        return None
    try:
        return date.fromisoformat(day).toordinal()
    except ValueError:
        return None


def tile_x(place):
    """Where the tile of a place stands, as the figure lays the rows out: a week to a group."""
    return 150 + place * 35 + (place // 5) * 14


def joined(values):
    """Values joined as the captions join them: with commas, and the last with and."""
    words = [str(value) for value in values]
    return "".join(words) if len(words) < 2 else f"{', '.join(words[:-1])} and {words[-1]}"


def new_topic_label(topic):
    return f"a new topic: {topic}"


def unseen_label(topic):
    return f"{topic}: not in training"


def leak_label(new_topic):
    """The line under the shipped row: the graded ticket and the tickets learned from, joined as the captions join them."""
    return f"{joined(new_topic['evaluationAsShipped'])} is graded; {joined(new_topic['trainingAsShipped'])} were learned from"


def totals_line(trace):
    """The line of the totals at the foot, as the figure writes it."""
    return (f"both splits hold back {len(trace['byTime']['evaluation'])} of {len(trace['tickets'])} tickets: "
            f"{' '.join(trace['shipped']['evaluation'])} as shipped, and {' '.join(trace['byTime']['evaluation'])} by time")


def captions_of(trace):
    """The figure's seven captions of a trace, with the seconds each is on show, as buildTimeline writes them."""
    tickets, shipped, by_time, new_topic, practice = trace["tickets"], trace["shipped"], trace["byTime"], trace["newTopic"], trace["practice"]
    of_the_topic = sum(1 for name in by_time["evaluation"] if name in new_topic["tickets"])
    texts = [
        ("intro", f"{len(tickets)} tickets in order of time, one on every weekday of four weeks. In the last week a new topic begins: {new_topic['topic']}."),
        ("shuffle", f"As shipped, the tickets are shuffled and cut: {len(shipped['train'])} for training, and {joined(shipped['evaluation'])} for evaluation."),
        ("past", f"All {shipped['fromThePast']} of them are older than the newest training ticket. And {joined(new_topic['evaluationAsShipped'])}, "
                 f"the first {new_topic['topic']} ticket, is graded by a router that learned from {joined(new_topic['trainingAsShipped'])}."),
        ("cutoff", f"By time, a day is chosen: {trace['cutoff']}. Every ticket from before it is for training, and every ticket of that day and later is for evaluation."),
        ("future", f"Now {by_time['fromThePast']} of {len(by_time['evaluation'])} evaluation tickets are from the past, and {of_the_topic} of them have a topic "
                   f"that training has not seen: {joined(by_time['neverSeen'])}."),
        ("totals", f"Both splits hold back {len(shipped['evaluation'])} of {len(tickets)} tickets. Only the split by time asks the router about days it has not seen."),
        ("practice", f"Practice variation: find the day from a share. With {practice['share']} of {practice['tickets']} tickets for training, evaluation starts on "
                     f"{practice['cutoff']}, and training gets {len(practice['train'])} tickets: a day is never cut in two."),
    ]
    return [(kind, DURATION[kind], text) for kind, text in texts]


def first_broken(data):
    """The key of the first limit an input breaks, in the model's order, or None when the figure draws it."""
    if not keyed(data, FIELDS):
        return "fields"
    share, seed, cutoff, tickets, shuffled, practice = (data[name] for name in FIELDS)
    if not (is_number(share) and 0 <= share <= 1):
        return "share"
    if not (is_whole(seed) and seed <= SAFE):
        return "seed"
    if not (isinstance(tickets, list) and len(tickets) == COUNT):
        return "tickets"
    if not all(keyed(each, ["id", "day", "topic"]) for each in tickets):
        return "ticket"
    if not all(isinstance(each["id"], str) and ID.fullmatch(each["id"]) for each in tickets):
        return "id"
    ids = [each["id"] for each in tickets]
    if len(set(ids)) != len(ids):
        return "ids"
    counts = [day_count(each["day"]) for each in tickets]
    if any(count is None for count in counts):
        return "day"
    if not ((counts[0] - 1) % 7 == 0 and all(count == counts[0] + 7 * (place // 5) + place % 5 for place, count in enumerate(counts))):
        return "days"
    if not all(isinstance(each["topic"], str) and TOPIC.fullmatch(each["topic"]) for each in tickets):
        return "topic"
    mondays = [tickets[place]["day"] for place in MONDAYS]
    if not (isinstance(cutoff, str) and cutoff in mondays):
        return "cutoff"
    if not (isinstance(shuffled, list) and len(shuffled) == COUNT and all(isinstance(name, str) and name in ids for name in shuffled) and len(set(shuffled)) == COUNT):
        return "shuffled"
    if round(COUNT * share) != MONDAYS[mondays.index(cutoff)]:
        return "held back"
    if not keyed(practice, ["share", "run"]):
        return "practice"
    run = practice["run"]
    if not (isinstance(run, list) and len(run) >= 2 and all(keyed(each, ["id", "day"]) for each in run)):
        return "practice run"
    names = [each["id"] for each in run]
    if not (all(isinstance(name, str) and PRACTICE_ID.fullmatch(name) for name in names) and len(set(names)) == len(names)):
        return "practice ids"
    if any(day_count(each["day"]) is None for each in run):
        return "practice days"
    part = practice["share"]
    if not (is_number(part) and 0.01 <= part <= 0.99 and round(part * 100) / 100 == part):
        return "practice share"
    place = round(len(run) * part)
    if not 0 < place < len(run):
        return "practice place"
    ordered = sorted(run, key=lambda each: (day_count(each["day"]), each["id"]))
    trained = next(index for index, each in enumerate(ordered) if each["day"] == ordered[place]["day"])
    if not (trained < place and trained >= 2):
        return "practice day"
    trace = derive_trace(data)
    shipped, by_time, new_topic = trace["shipped"], trace["byTime"], trace["newTopic"]
    if len(by_time["neverSeen"]) != 1:
        return "new topic"
    topic = new_topic["topic"]
    begins = next(place for place, each in enumerate(trace["tickets"]) if each["topic"] == topic)
    if begins < MONDAYS[2]:
        return "begins"
    for label, x in ((new_topic_label(topic), tile_x(MONDAYS[2])), (unseen_label(topic), tile_x(len(by_time["train"])))):
        if x + len(label) * 0.6 * 10.5 > RIGHT:
            return "labels"
    if shipped["fromThePast"] != len(shipped["evaluation"]):
        return "past"
    if not (len(new_topic["evaluationAsShipped"]) == 1 and new_topic["evaluationAsShipped"][0] == new_topic["tickets"][0]):
        return "graded"
    if len(new_topic["trainingAsShipped"]) < 2:
        return "learned"
    if shipped["neverSeen"]:
        return "seen"
    if len(totals_line(trace)) > LONGEST_LINE:
        return "line"
    return None


def limits_broken(data):
    """The key of the first limit an input breaks, which the model refuses it at, in a list; empty when it is drawn."""
    key = first_broken(data)
    return [key] if key else []


GONE = "@gone@"
# Inputs at the edges of the limits: the same list, under the same names, as the node suite's. Each is the lesson's
# tickets, the bank's or the platform's with changes, a path and a value each (GONE takes the name away), or
# a whole input. Each is drawn (key None), or refused at the first limit it breaks.
LIMIT_CASES = json.loads(r"""[
  {"name": "an input with a further field", "base": "lesson", "changes": [[["note"], "router v2"]], "key": "fields"},
  {"name": "an input without its practice", "base": "lesson", "changes": [[["practice"], "@gone@"]], "key": "fields"},
  {"name": "an input without its shuffled order", "base": "lesson", "changes": [[["shuffled"], "@gone@"]], "key": "fields"},
  {"name": "an input whose tickets are named rows", "base": "lesson", "changes": [[["rows"], [{"id": "t01", "day": "2026-03-02", "topic": "refund"}, {"id": "t02", "day": "2026-03-03", "topic": "login"}, {"id": "t03", "day": "2026-03-04", "topic": "billing"}, {"id": "t04", "day": "2026-03-05", "topic": "refund"}, {"id": "t05", "day": "2026-03-06", "topic": "export"}, {"id": "t06", "day": "2026-03-09", "topic": "login"}, {"id": "t07", "day": "2026-03-10", "topic": "refund"}, {"id": "t08", "day": "2026-03-11", "topic": "billing"}, {"id": "t09", "day": "2026-03-12", "topic": "login"}, {"id": "t10", "day": "2026-03-13", "topic": "refund"}, {"id": "t11", "day": "2026-03-16", "topic": "export"}, {"id": "t12", "day": "2026-03-17", "topic": "billing"}, {"id": "t13", "day": "2026-03-18", "topic": "login"}, {"id": "t14", "day": "2026-03-19", "topic": "refund"}, {"id": "t15", "day": "2026-03-20", "topic": "login"}, {"id": "t16", "day": "2026-03-23", "topic": "passkey"}, {"id": "t17", "day": "2026-03-24", "topic": "passkey"}, {"id": "t18", "day": "2026-03-25", "topic": "login"}, {"id": "t19", "day": "2026-03-26", "topic": "passkey"}, {"id": "t20", "day": "2026-03-27", "topic": "refund"}]], [["tickets"], "@gone@"]], "key": "fields"},
  {"name": "a list for an input", "base": null, "input": [0.75, 4, "2026-03-23", [{"id": "t01", "day": "2026-03-02", "topic": "refund"}, {"id": "t02", "day": "2026-03-03", "topic": "login"}, {"id": "t03", "day": "2026-03-04", "topic": "billing"}, {"id": "t04", "day": "2026-03-05", "topic": "refund"}, {"id": "t05", "day": "2026-03-06", "topic": "export"}, {"id": "t06", "day": "2026-03-09", "topic": "login"}, {"id": "t07", "day": "2026-03-10", "topic": "refund"}, {"id": "t08", "day": "2026-03-11", "topic": "billing"}, {"id": "t09", "day": "2026-03-12", "topic": "login"}, {"id": "t10", "day": "2026-03-13", "topic": "refund"}, {"id": "t11", "day": "2026-03-16", "topic": "export"}, {"id": "t12", "day": "2026-03-17", "topic": "billing"}, {"id": "t13", "day": "2026-03-18", "topic": "login"}, {"id": "t14", "day": "2026-03-19", "topic": "refund"}, {"id": "t15", "day": "2026-03-20", "topic": "login"}, {"id": "t16", "day": "2026-03-23", "topic": "passkey"}, {"id": "t17", "day": "2026-03-24", "topic": "passkey"}, {"id": "t18", "day": "2026-03-25", "topic": "login"}, {"id": "t19", "day": "2026-03-26", "topic": "passkey"}, {"id": "t20", "day": "2026-03-27", "topic": "refund"}], ["t18", "t20", "t11", "t15", "t06", "t19", "t17", "t12", "t05", "t09", "t07", "t01", "t14", "t02", "t03", "t16", "t13", "t04", "t10", "t08"], {"share": 0.75, "run": [{"id": "p01", "day": "2026-04-06"}, {"id": "p02", "day": "2026-04-06"}, {"id": "p03", "day": "2026-04-06"}, {"id": "p04", "day": "2026-04-07"}, {"id": "p05", "day": "2026-04-07"}, {"id": "p06", "day": "2026-04-07"}, {"id": "p07", "day": "2026-04-08"}, {"id": "p08", "day": "2026-04-08"}, {"id": "p09", "day": "2026-04-09"}, {"id": "p10", "day": "2026-04-09"}, {"id": "p11", "day": "2026-04-10"}, {"id": "p12", "day": "2026-04-10"}]}], "key": "fields"},
  {"name": "null for an input", "base": null, "input": null, "key": "fields"},
  {"name": "a text for an input", "base": null, "input": "tickets.json", "key": "fields"},
  {"name": "an empty object for an input", "base": null, "input": {}, "key": "fields"},
  {"name": "a share of 1.5", "base": "lesson", "changes": [[["share"], 1.5]], "key": "share"},
  {"name": "a share of -0.25", "base": "lesson", "changes": [[["share"], -0.25]], "key": "share"},
  {"name": "a share given as text", "base": "lesson", "changes": [[["share"], "0.75"]], "key": "share"},
  {"name": "a share of null", "base": "lesson", "changes": [[["share"], null]], "key": "share"},
  {"name": "a share of true, which Python counts as 1", "base": "lesson", "changes": [[["share"], true]], "key": "share"},
  {"name": "a share of 0.7, which cuts the shuffle after 14", "base": "lesson", "changes": [[["share"], 0.7]], "key": "held back"},
  {"name": "a share of 0.725, whose cut of 14.5 rounds to the even 14", "base": "lesson", "changes": [[["share"], 0.725]], "key": "held back"},
  {"name": "a share of 0.7250000000000001, whose cut rounds up to 15", "base": "lesson", "changes": [[["share"], 0.7250000000000001]], "key": null},
  {"name": "a share of 0.7749999999999999, whose cut rounds down to 15", "base": "lesson", "changes": [[["share"], 0.7749999999999999]], "key": null},
  {"name": "a share of 0.775, whose cut of 15.5 rounds to the even 16", "base": "lesson", "changes": [[["share"], 0.775]], "key": "held back"},
  {"name": "a share of 1, every ticket for training", "base": "lesson", "changes": [[["share"], 1]], "key": "held back"},
  {"name": "a share of 0, no ticket for training", "base": "lesson", "changes": [[["share"], 0]], "key": "held back"},
  {"name": "a share of 0.5 with the cutoff of the fourth week", "base": "lesson", "changes": [[["share"], 0.5]], "key": "held back"},
  {"name": "a seed of -1", "base": "lesson", "changes": [[["seed"], -1]], "key": "seed"},
  {"name": "a seed of 4.5", "base": "lesson", "changes": [[["seed"], 4.5]], "key": "seed"},
  {"name": "a seed given as text", "base": "lesson", "changes": [[["seed"], "4"]], "key": "seed"},
  {"name": "a seed of true", "base": "lesson", "changes": [[["seed"], true]], "key": "seed"},
  {"name": "a seed of null", "base": "lesson", "changes": [[["seed"], null]], "key": "seed"},
  {"name": "a seed of 9007199254740992, past what JavaScript holds exactly", "base": "lesson", "changes": [[["seed"], 9007199254740992]], "key": "seed"},
  {"name": "a seed of 9007199254740991, the largest there can be, with the order the input carries", "base": "lesson", "changes": [[["seed"], 9007199254740991]], "key": null},
  {"name": "a seed of 4.0, which JSON reads as 4", "base": "lesson", "changes": [[["seed"], 4.0]], "key": null},
  {"name": "a seed of 0", "base": "lesson", "changes": [[["seed"], 0]], "key": null},
  {"name": "nineteen tickets", "base": "lesson", "changes": [[["tickets"], [{"id": "t01", "day": "2026-03-02", "topic": "refund"}, {"id": "t02", "day": "2026-03-03", "topic": "login"}, {"id": "t03", "day": "2026-03-04", "topic": "billing"}, {"id": "t04", "day": "2026-03-05", "topic": "refund"}, {"id": "t05", "day": "2026-03-06", "topic": "export"}, {"id": "t06", "day": "2026-03-09", "topic": "login"}, {"id": "t07", "day": "2026-03-10", "topic": "refund"}, {"id": "t08", "day": "2026-03-11", "topic": "billing"}, {"id": "t09", "day": "2026-03-12", "topic": "login"}, {"id": "t10", "day": "2026-03-13", "topic": "refund"}, {"id": "t11", "day": "2026-03-16", "topic": "export"}, {"id": "t12", "day": "2026-03-17", "topic": "billing"}, {"id": "t13", "day": "2026-03-18", "topic": "login"}, {"id": "t14", "day": "2026-03-19", "topic": "refund"}, {"id": "t15", "day": "2026-03-20", "topic": "login"}, {"id": "t16", "day": "2026-03-23", "topic": "passkey"}, {"id": "t17", "day": "2026-03-24", "topic": "passkey"}, {"id": "t18", "day": "2026-03-25", "topic": "login"}, {"id": "t19", "day": "2026-03-26", "topic": "passkey"}]]], "key": "tickets"},
  {"name": "twenty-one tickets", "base": "lesson", "changes": [[["tickets"], [{"id": "t01", "day": "2026-03-02", "topic": "refund"}, {"id": "t02", "day": "2026-03-03", "topic": "login"}, {"id": "t03", "day": "2026-03-04", "topic": "billing"}, {"id": "t04", "day": "2026-03-05", "topic": "refund"}, {"id": "t05", "day": "2026-03-06", "topic": "export"}, {"id": "t06", "day": "2026-03-09", "topic": "login"}, {"id": "t07", "day": "2026-03-10", "topic": "refund"}, {"id": "t08", "day": "2026-03-11", "topic": "billing"}, {"id": "t09", "day": "2026-03-12", "topic": "login"}, {"id": "t10", "day": "2026-03-13", "topic": "refund"}, {"id": "t11", "day": "2026-03-16", "topic": "export"}, {"id": "t12", "day": "2026-03-17", "topic": "billing"}, {"id": "t13", "day": "2026-03-18", "topic": "login"}, {"id": "t14", "day": "2026-03-19", "topic": "refund"}, {"id": "t15", "day": "2026-03-20", "topic": "login"}, {"id": "t16", "day": "2026-03-23", "topic": "passkey"}, {"id": "t17", "day": "2026-03-24", "topic": "passkey"}, {"id": "t18", "day": "2026-03-25", "topic": "login"}, {"id": "t19", "day": "2026-03-26", "topic": "passkey"}, {"id": "t20", "day": "2026-03-27", "topic": "refund"}, {"id": "t21", "day": "2026-03-30", "topic": "login"}]]], "key": "tickets"},
  {"name": "no tickets", "base": "lesson", "changes": [[["tickets"], []]], "key": "tickets"},
  {"name": "one ticket", "base": "lesson", "changes": [[["tickets"], [{"id": "t01", "day": "2026-03-02", "topic": "refund"}]]], "key": "tickets"},
  {"name": "tickets as an object", "base": "lesson", "changes": [[["tickets"], {"t01": "refund"}]], "key": "tickets"},
  {"name": "tickets as null", "base": "lesson", "changes": [[["tickets"], null]], "key": "tickets"},
  {"name": "tickets as a text of twenty characters", "base": "lesson", "changes": [[["tickets"], "t01 t02 t03 t04 t05 "]], "key": "tickets"},
  {"name": "tickets as an object with a length of 20", "base": "lesson", "changes": [[["tickets"], {"length": 20}]], "key": "tickets"},
  {"name": "a ticket without its topic", "base": "lesson", "changes": [[["tickets", 7, "topic"], "@gone@"]], "key": "ticket"},
  {"name": "a ticket with a further field", "base": "lesson", "changes": [[["tickets", 7, "queue"], "tier 2"]], "key": "ticket"},
  {"name": "a ticket that is a list", "base": "lesson", "changes": [[["tickets", 7], ["t08", "2026-03-11", "billing"]]], "key": "ticket"},
  {"name": "a ticket that is null", "base": "lesson", "changes": [[["tickets", 19], null]], "key": "ticket"},
  {"name": "an id of one letter", "base": "lesson", "changes": [[["tickets", 0, "id"], "t"]], "key": "id"},
  {"name": "an id of four characters", "base": "lesson", "changes": [[["tickets", 0, "id"], "t001"]], "key": "id"},
  {"name": "an id that begins with a digit", "base": "lesson", "changes": [[["tickets", 0, "id"], "1t1"]], "key": "id"},
  {"name": "an id without a digit", "base": "lesson", "changes": [[["tickets", 0, "id"], "tab"]], "key": "id"},
  {"name": "an id with a dash", "base": "lesson", "changes": [[["tickets", 0, "id"], "t-1"]], "key": "id"},
  {"name": "an id given as a number", "base": "lesson", "changes": [[["tickets", 0, "id"], 1]], "key": "id"},
  {"name": "an id given as a list", "base": "lesson", "changes": [[["tickets", 0, "id"], ["t01"]]], "key": "id"},
  {"name": "an id with an Arabic-Indic digit", "base": "lesson", "changes": [[["tickets", 0, "id"], "t٣"]], "key": "id"},
  {"name": "an id of two characters", "base": "lesson", "changes": [[["tickets", 0, "id"], "t1"], [["shuffled", 11], "t1"]], "key": null},
  {"name": "an id of two capitals and a digit", "base": "lesson", "changes": [[["tickets", 1, "id"], "TX2"], [["shuffled", 13], "TX2"]], "key": null},
  {"name": "an id given twice", "base": "lesson", "changes": [[["tickets", 1, "id"], "t01"]], "key": "ids"},
  {"name": "two ids given twice, the later of them first", "base": "lesson", "changes": [[["tickets", 3, "id"], "t03"], [["tickets", 4, "id"], "t02"]], "key": "ids"},
  {"name": "a day of 2026-02-30", "base": "lesson", "changes": [[["tickets", 3, "day"], "2026-02-30"]], "key": "day"},
  {"name": "a day of 2100-02-29, which is no leap day", "base": "lesson", "changes": [[["tickets", 3, "day"], "2100-02-29"]], "key": "day"},
  {"name": "a day without its zeros", "base": "lesson", "changes": [[["tickets", 0, "day"], "2026-3-2"]], "key": "day"},
  {"name": "a day without dashes, which Python's date would read", "base": "lesson", "changes": [[["tickets", 0, "day"], "20260302"]], "key": "day"},
  {"name": "a day of the year 0", "base": "lesson", "changes": [[["tickets", 0, "day"], "0000-03-02"]], "key": "day"},
  {"name": "a day with an Arabic-Indic digit", "base": "lesson", "changes": [[["tickets", 0, "day"], "2026-03-0٢"]], "key": "day"},
  {"name": "a day given as a number", "base": "lesson", "changes": [[["tickets", 0, "day"], 20260302]], "key": "day"},
  {"name": "a day given as a list", "base": "lesson", "changes": [[["tickets", 0, "day"], ["2026-03-02"]]], "key": "day"},
  {"name": "a day of 2026-13-02", "base": "lesson", "changes": [[["tickets", 0, "day"], "2026-13-02"]], "key": "day"},
  {"name": "a day of 2026-00-02", "base": "lesson", "changes": [[["tickets", 0, "day"], "2026-00-02"]], "key": "day"},
  {"name": "a day of 2026-03-00", "base": "lesson", "changes": [[["tickets", 0, "day"], "2026-03-00"]], "key": "day"},
  {"name": "a day with a time", "base": "lesson", "changes": [[["tickets", 0, "day"], "2026-03-02T09:00"]], "key": "day"},
  {"name": "tickets from a Tuesday", "base": null, "input": {"share": 0.75, "seed": 4, "cutoff": "2026-03-24", "tickets": [{"id": "t01", "day": "2026-03-03", "topic": "refund"}, {"id": "t02", "day": "2026-03-04", "topic": "login"}, {"id": "t03", "day": "2026-03-05", "topic": "billing"}, {"id": "t04", "day": "2026-03-06", "topic": "refund"}, {"id": "t05", "day": "2026-03-07", "topic": "export"}, {"id": "t06", "day": "2026-03-10", "topic": "login"}, {"id": "t07", "day": "2026-03-11", "topic": "refund"}, {"id": "t08", "day": "2026-03-12", "topic": "billing"}, {"id": "t09", "day": "2026-03-13", "topic": "login"}, {"id": "t10", "day": "2026-03-14", "topic": "refund"}, {"id": "t11", "day": "2026-03-17", "topic": "export"}, {"id": "t12", "day": "2026-03-18", "topic": "billing"}, {"id": "t13", "day": "2026-03-19", "topic": "login"}, {"id": "t14", "day": "2026-03-20", "topic": "refund"}, {"id": "t15", "day": "2026-03-21", "topic": "login"}, {"id": "t16", "day": "2026-03-24", "topic": "passkey"}, {"id": "t17", "day": "2026-03-25", "topic": "passkey"}, {"id": "t18", "day": "2026-03-26", "topic": "login"}, {"id": "t19", "day": "2026-03-27", "topic": "passkey"}, {"id": "t20", "day": "2026-03-28", "topic": "refund"}], "shuffled": ["t18", "t20", "t11", "t15", "t06", "t19", "t17", "t12", "t05", "t09", "t07", "t01", "t14", "t02", "t03", "t16", "t13", "t04", "t10", "t08"], "practice": {"share": 0.75, "run": [{"id": "p01", "day": "2026-04-06"}, {"id": "p02", "day": "2026-04-06"}, {"id": "p03", "day": "2026-04-06"}, {"id": "p04", "day": "2026-04-07"}, {"id": "p05", "day": "2026-04-07"}, {"id": "p06", "day": "2026-04-07"}, {"id": "p07", "day": "2026-04-08"}, {"id": "p08", "day": "2026-04-08"}, {"id": "p09", "day": "2026-04-09"}, {"id": "p10", "day": "2026-04-09"}, {"id": "p11", "day": "2026-04-10"}, {"id": "p12", "day": "2026-04-10"}]}}, "key": "days"},
  {"name": "tickets from a Tuesday of 1965", "base": null, "input": {"share": 0.75, "seed": 4, "cutoff": "1965-03-23", "tickets": [{"id": "t01", "day": "1965-03-02", "topic": "refund"}, {"id": "t02", "day": "1965-03-03", "topic": "login"}, {"id": "t03", "day": "1965-03-04", "topic": "billing"}, {"id": "t04", "day": "1965-03-05", "topic": "refund"}, {"id": "t05", "day": "1965-03-06", "topic": "export"}, {"id": "t06", "day": "1965-03-09", "topic": "login"}, {"id": "t07", "day": "1965-03-10", "topic": "refund"}, {"id": "t08", "day": "1965-03-11", "topic": "billing"}, {"id": "t09", "day": "1965-03-12", "topic": "login"}, {"id": "t10", "day": "1965-03-13", "topic": "refund"}, {"id": "t11", "day": "1965-03-16", "topic": "export"}, {"id": "t12", "day": "1965-03-17", "topic": "billing"}, {"id": "t13", "day": "1965-03-18", "topic": "login"}, {"id": "t14", "day": "1965-03-19", "topic": "refund"}, {"id": "t15", "day": "1965-03-20", "topic": "login"}, {"id": "t16", "day": "1965-03-23", "topic": "passkey"}, {"id": "t17", "day": "1965-03-24", "topic": "passkey"}, {"id": "t18", "day": "1965-03-25", "topic": "login"}, {"id": "t19", "day": "1965-03-26", "topic": "passkey"}, {"id": "t20", "day": "1965-03-27", "topic": "refund"}], "shuffled": ["t18", "t20", "t11", "t15", "t06", "t19", "t17", "t12", "t05", "t09", "t07", "t01", "t14", "t02", "t03", "t16", "t13", "t04", "t10", "t08"], "practice": {"share": 0.75, "run": [{"id": "p01", "day": "2026-04-06"}, {"id": "p02", "day": "2026-04-06"}, {"id": "p03", "day": "2026-04-06"}, {"id": "p04", "day": "2026-04-07"}, {"id": "p05", "day": "2026-04-07"}, {"id": "p06", "day": "2026-04-07"}, {"id": "p07", "day": "2026-04-08"}, {"id": "p08", "day": "2026-04-08"}, {"id": "p09", "day": "2026-04-09"}, {"id": "p10", "day": "2026-04-09"}, {"id": "p11", "day": "2026-04-10"}, {"id": "p12", "day": "2026-04-10"}]}}, "key": "days"},
  {"name": "a ticket on a Saturday", "base": "lesson", "changes": [[["tickets", 4, "day"], "2026-03-07"]], "key": "days"},
  {"name": "two tickets of one day", "base": "lesson", "changes": [[["tickets", 1, "day"], "2026-03-02"]], "key": "days"},
  {"name": "two tickets out of order", "base": "lesson", "changes": [[["tickets", 0, "day"], "2026-03-03"], [["tickets", 1, "day"], "2026-03-02"]], "key": "days"},
  {"name": "a week left out", "base": "lesson", "changes": [[["tickets", 15, "day"], "2026-03-30"], [["tickets", 16, "day"], "2026-03-31"], [["tickets", 17, "day"], "2026-04-01"], [["tickets", 18, "day"], "2026-04-02"], [["tickets", 19, "day"], "2026-04-03"]], "key": "days"},
  {"name": "four weeks across the new year", "base": null, "input": {"share": 0.75, "seed": 4, "cutoff": "2027-01-04", "tickets": [{"id": "t01", "day": "2026-12-14", "topic": "refund"}, {"id": "t02", "day": "2026-12-15", "topic": "login"}, {"id": "t03", "day": "2026-12-16", "topic": "billing"}, {"id": "t04", "day": "2026-12-17", "topic": "refund"}, {"id": "t05", "day": "2026-12-18", "topic": "export"}, {"id": "t06", "day": "2026-12-21", "topic": "login"}, {"id": "t07", "day": "2026-12-22", "topic": "refund"}, {"id": "t08", "day": "2026-12-23", "topic": "billing"}, {"id": "t09", "day": "2026-12-24", "topic": "login"}, {"id": "t10", "day": "2026-12-25", "topic": "refund"}, {"id": "t11", "day": "2026-12-28", "topic": "export"}, {"id": "t12", "day": "2026-12-29", "topic": "billing"}, {"id": "t13", "day": "2026-12-30", "topic": "login"}, {"id": "t14", "day": "2026-12-31", "topic": "refund"}, {"id": "t15", "day": "2027-01-01", "topic": "login"}, {"id": "t16", "day": "2027-01-04", "topic": "passkey"}, {"id": "t17", "day": "2027-01-05", "topic": "passkey"}, {"id": "t18", "day": "2027-01-06", "topic": "login"}, {"id": "t19", "day": "2027-01-07", "topic": "passkey"}, {"id": "t20", "day": "2027-01-08", "topic": "refund"}], "shuffled": ["t18", "t20", "t11", "t15", "t06", "t19", "t17", "t12", "t05", "t09", "t07", "t01", "t14", "t02", "t03", "t16", "t13", "t04", "t10", "t08"], "practice": {"share": 0.75, "run": [{"id": "p01", "day": "2026-04-06"}, {"id": "p02", "day": "2026-04-06"}, {"id": "p03", "day": "2026-04-06"}, {"id": "p04", "day": "2026-04-07"}, {"id": "p05", "day": "2026-04-07"}, {"id": "p06", "day": "2026-04-07"}, {"id": "p07", "day": "2026-04-08"}, {"id": "p08", "day": "2026-04-08"}, {"id": "p09", "day": "2026-04-09"}, {"id": "p10", "day": "2026-04-09"}, {"id": "p11", "day": "2026-04-10"}, {"id": "p12", "day": "2026-04-10"}]}}, "key": null},
  {"name": "four weeks across a leap day", "base": null, "input": {"share": 0.75, "seed": 4, "cutoff": "2028-02-28", "tickets": [{"id": "t01", "day": "2028-02-07", "topic": "refund"}, {"id": "t02", "day": "2028-02-08", "topic": "login"}, {"id": "t03", "day": "2028-02-09", "topic": "billing"}, {"id": "t04", "day": "2028-02-10", "topic": "refund"}, {"id": "t05", "day": "2028-02-11", "topic": "export"}, {"id": "t06", "day": "2028-02-14", "topic": "login"}, {"id": "t07", "day": "2028-02-15", "topic": "refund"}, {"id": "t08", "day": "2028-02-16", "topic": "billing"}, {"id": "t09", "day": "2028-02-17", "topic": "login"}, {"id": "t10", "day": "2028-02-18", "topic": "refund"}, {"id": "t11", "day": "2028-02-21", "topic": "export"}, {"id": "t12", "day": "2028-02-22", "topic": "billing"}, {"id": "t13", "day": "2028-02-23", "topic": "login"}, {"id": "t14", "day": "2028-02-24", "topic": "refund"}, {"id": "t15", "day": "2028-02-25", "topic": "login"}, {"id": "t16", "day": "2028-02-28", "topic": "passkey"}, {"id": "t17", "day": "2028-02-29", "topic": "passkey"}, {"id": "t18", "day": "2028-03-01", "topic": "login"}, {"id": "t19", "day": "2028-03-02", "topic": "passkey"}, {"id": "t20", "day": "2028-03-03", "topic": "refund"}], "shuffled": ["t18", "t20", "t11", "t15", "t06", "t19", "t17", "t12", "t05", "t09", "t07", "t01", "t14", "t02", "t03", "t16", "t13", "t04", "t10", "t08"], "practice": {"share": 0.75, "run": [{"id": "p01", "day": "2026-04-06"}, {"id": "p02", "day": "2026-04-06"}, {"id": "p03", "day": "2026-04-06"}, {"id": "p04", "day": "2026-04-07"}, {"id": "p05", "day": "2026-04-07"}, {"id": "p06", "day": "2026-04-07"}, {"id": "p07", "day": "2026-04-08"}, {"id": "p08", "day": "2026-04-08"}, {"id": "p09", "day": "2026-04-09"}, {"id": "p10", "day": "2026-04-09"}, {"id": "p11", "day": "2026-04-10"}, {"id": "p12", "day": "2026-04-10"}]}}, "key": null},
  {"name": "four weeks from 0001-01-01, the first day there can be", "base": null, "input": {"share": 0.75, "seed": 4, "cutoff": "0001-01-22", "tickets": [{"id": "t01", "day": "0001-01-01", "topic": "refund"}, {"id": "t02", "day": "0001-01-02", "topic": "login"}, {"id": "t03", "day": "0001-01-03", "topic": "billing"}, {"id": "t04", "day": "0001-01-04", "topic": "refund"}, {"id": "t05", "day": "0001-01-05", "topic": "export"}, {"id": "t06", "day": "0001-01-08", "topic": "login"}, {"id": "t07", "day": "0001-01-09", "topic": "refund"}, {"id": "t08", "day": "0001-01-10", "topic": "billing"}, {"id": "t09", "day": "0001-01-11", "topic": "login"}, {"id": "t10", "day": "0001-01-12", "topic": "refund"}, {"id": "t11", "day": "0001-01-15", "topic": "export"}, {"id": "t12", "day": "0001-01-16", "topic": "billing"}, {"id": "t13", "day": "0001-01-17", "topic": "login"}, {"id": "t14", "day": "0001-01-18", "topic": "refund"}, {"id": "t15", "day": "0001-01-19", "topic": "login"}, {"id": "t16", "day": "0001-01-22", "topic": "passkey"}, {"id": "t17", "day": "0001-01-23", "topic": "passkey"}, {"id": "t18", "day": "0001-01-24", "topic": "login"}, {"id": "t19", "day": "0001-01-25", "topic": "passkey"}, {"id": "t20", "day": "0001-01-26", "topic": "refund"}], "shuffled": ["t18", "t20", "t11", "t15", "t06", "t19", "t17", "t12", "t05", "t09", "t07", "t01", "t14", "t02", "t03", "t16", "t13", "t04", "t10", "t08"], "practice": {"share": 0.75, "run": [{"id": "p01", "day": "2026-04-06"}, {"id": "p02", "day": "2026-04-06"}, {"id": "p03", "day": "2026-04-06"}, {"id": "p04", "day": "2026-04-07"}, {"id": "p05", "day": "2026-04-07"}, {"id": "p06", "day": "2026-04-07"}, {"id": "p07", "day": "2026-04-08"}, {"id": "p08", "day": "2026-04-08"}, {"id": "p09", "day": "2026-04-09"}, {"id": "p10", "day": "2026-04-09"}, {"id": "p11", "day": "2026-04-10"}, {"id": "p12", "day": "2026-04-10"}]}}, "key": null},
  {"name": "four weeks to 9999-12-31, the last day there can be", "base": null, "input": {"share": 0.75, "seed": 4, "cutoff": "9999-12-27", "tickets": [{"id": "t01", "day": "9999-12-06", "topic": "refund"}, {"id": "t02", "day": "9999-12-07", "topic": "login"}, {"id": "t03", "day": "9999-12-08", "topic": "billing"}, {"id": "t04", "day": "9999-12-09", "topic": "refund"}, {"id": "t05", "day": "9999-12-10", "topic": "export"}, {"id": "t06", "day": "9999-12-13", "topic": "login"}, {"id": "t07", "day": "9999-12-14", "topic": "refund"}, {"id": "t08", "day": "9999-12-15", "topic": "billing"}, {"id": "t09", "day": "9999-12-16", "topic": "login"}, {"id": "t10", "day": "9999-12-17", "topic": "refund"}, {"id": "t11", "day": "9999-12-20", "topic": "export"}, {"id": "t12", "day": "9999-12-21", "topic": "billing"}, {"id": "t13", "day": "9999-12-22", "topic": "login"}, {"id": "t14", "day": "9999-12-23", "topic": "refund"}, {"id": "t15", "day": "9999-12-24", "topic": "login"}, {"id": "t16", "day": "9999-12-27", "topic": "passkey"}, {"id": "t17", "day": "9999-12-28", "topic": "passkey"}, {"id": "t18", "day": "9999-12-29", "topic": "login"}, {"id": "t19", "day": "9999-12-30", "topic": "passkey"}, {"id": "t20", "day": "9999-12-31", "topic": "refund"}], "shuffled": ["t18", "t20", "t11", "t15", "t06", "t19", "t17", "t12", "t05", "t09", "t07", "t01", "t14", "t02", "t03", "t16", "t13", "t04", "t10", "t08"], "practice": {"share": 0.75, "run": [{"id": "p01", "day": "2026-04-06"}, {"id": "p02", "day": "2026-04-06"}, {"id": "p03", "day": "2026-04-06"}, {"id": "p04", "day": "2026-04-07"}, {"id": "p05", "day": "2026-04-07"}, {"id": "p06", "day": "2026-04-07"}, {"id": "p07", "day": "2026-04-08"}, {"id": "p08", "day": "2026-04-08"}, {"id": "p09", "day": "2026-04-09"}, {"id": "p10", "day": "2026-04-09"}, {"id": "p11", "day": "2026-04-10"}, {"id": "p12", "day": "2026-04-10"}]}}, "key": null},
  {"name": "a topic of one letter", "base": "lesson", "changes": [[["tickets", 2, "topic"], "b"]], "key": "topic"},
  {"name": "a topic with a capital", "base": "lesson", "changes": [[["tickets", 2, "topic"], "Billing"]], "key": "topic"},
  {"name": "a topic of two words", "base": "lesson", "changes": [[["tickets", 2, "topic"], "bill pay"]], "key": "topic"},
  {"name": "a topic with a dash", "base": "lesson", "changes": [[["tickets", 2, "topic"], "bill-pay"]], "key": "topic"},
  {"name": "a topic given as a number", "base": "lesson", "changes": [[["tickets", 2, "topic"], 3]], "key": "topic"},
  {"name": "a topic given as a list", "base": "lesson", "changes": [[["tickets", 2, "topic"], ["billing"]]], "key": "topic"},
  {"name": "an empty topic", "base": "lesson", "changes": [[["tickets", 2, "topic"], ""]], "key": "topic"},
  {"name": "a topic with a letter that is not ASCII", "base": "lesson", "changes": [[["tickets", 2, "topic"], "pässkey"]], "key": "topic"},
  {"name": "a topic of two letters", "base": "lesson", "changes": [[["tickets", 15, "topic"], "sso"], [["tickets", 16, "topic"], "sso"], [["tickets", 18, "topic"], "sso"]], "key": null},
  {"name": "a cutoff on a Tuesday", "base": "lesson", "changes": [[["cutoff"], "2026-03-24"]], "key": "cutoff"},
  {"name": "a cutoff on the first Monday", "base": "lesson", "changes": [[["cutoff"], "2026-03-02"]], "key": "cutoff"},
  {"name": "a cutoff on the Monday after the tickets", "base": "lesson", "changes": [[["cutoff"], "2026-03-30"]], "key": "cutoff"},
  {"name": "a cutoff without dashes", "base": "lesson", "changes": [[["cutoff"], "20260323"]], "key": "cutoff"},
  {"name": "a cutoff of null", "base": "lesson", "changes": [[["cutoff"], null]], "key": "cutoff"},
  {"name": "a cutoff on the Monday of the third week, with the share of the fourth", "base": "lesson", "changes": [[["cutoff"], "2026-03-16"]], "key": "held back"},
  {"name": "a shuffled order without one id", "base": "lesson", "changes": [[["shuffled"], ["t18", "t20", "t11", "t15", "t06", "t19", "t17", "t12", "t05", "t09", "t07", "t01", "t14", "t02", "t03", "t16", "t13", "t04", "t10"]]], "key": "shuffled"},
  {"name": "a shuffled order with an id given twice", "base": "lesson", "changes": [[["shuffled", 0], "t20"]], "key": "shuffled"},
  {"name": "a shuffled order with an id that no ticket has", "base": "lesson", "changes": [[["shuffled", 0], "t21"]], "key": "shuffled"},
  {"name": "a shuffled order of null", "base": "lesson", "changes": [[["shuffled"], null]], "key": "shuffled"},
  {"name": "a shuffled order of numbers", "base": "lesson", "changes": [[["shuffled"], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]]], "key": "shuffled"},
  {"name": "a shuffled order of twenty-one ids", "base": "lesson", "changes": [[["shuffled"], ["t18", "t20", "t11", "t15", "t06", "t19", "t17", "t12", "t05", "t09", "t07", "t01", "t14", "t02", "t03", "t16", "t13", "t04", "t10", "t08", "t01"]]], "key": "shuffled"},
  {"name": "a practice without its share", "base": "lesson", "changes": [[["practice", "share"], "@gone@"]], "key": "practice"},
  {"name": "a practice with a further field", "base": "lesson", "changes": [[["practice", "note"], "export"]], "key": "practice"},
  {"name": "a practice of null", "base": "lesson", "changes": [[["practice"], null]], "key": "practice"},
  {"name": "a practice that is a list", "base": "lesson", "changes": [[["practice"], [0.75, [{"id": "p01", "day": "2026-04-06"}, {"id": "p02", "day": "2026-04-06"}, {"id": "p03", "day": "2026-04-06"}, {"id": "p04", "day": "2026-04-07"}, {"id": "p05", "day": "2026-04-07"}, {"id": "p06", "day": "2026-04-07"}, {"id": "p07", "day": "2026-04-08"}, {"id": "p08", "day": "2026-04-08"}, {"id": "p09", "day": "2026-04-09"}, {"id": "p10", "day": "2026-04-09"}, {"id": "p11", "day": "2026-04-10"}, {"id": "p12", "day": "2026-04-10"}]]]], "key": "practice"},
  {"name": "a practice run of one ticket", "base": "lesson", "changes": [[["practice", "run"], [{"id": "p01", "day": "2026-04-06"}]]], "key": "practice run"},
  {"name": "an empty practice run", "base": "lesson", "changes": [[["practice", "run"], []]], "key": "practice run"},
  {"name": "a practice run that is an object", "base": "lesson", "changes": [[["practice", "run"], {"p01": "2026-04-06"}]], "key": "practice run"},
  {"name": "a practice run that is a text", "base": "lesson", "changes": [[["practice", "run"], "p01 p02"]], "key": "practice run"},
  {"name": "a practice ticket with a topic", "base": "lesson", "changes": [[["practice", "run", 3, "topic"], "login"]], "key": "practice run"},
  {"name": "a practice ticket without its day", "base": "lesson", "changes": [[["practice", "run", 3, "day"], "@gone@"]], "key": "practice run"},
  {"name": "a practice ticket that is a text", "base": "lesson", "changes": [[["practice", "run", 3], "p04"]], "key": "practice run"},
  {"name": "a practice id given twice", "base": "lesson", "changes": [[["practice", "run", 1, "id"], "p01"]], "key": "practice ids"},
  {"name": "a practice id with a dash", "base": "lesson", "changes": [[["practice", "run", 1, "id"], "p-2"]], "key": "practice ids"},
  {"name": "a practice id given as a number", "base": "lesson", "changes": [[["practice", "run", 1, "id"], 2]], "key": "practice ids"},
  {"name": "an empty practice id", "base": "lesson", "changes": [[["practice", "run", 1, "id"], ""]], "key": "practice ids"},
  {"name": "a practice id of one letter", "base": "lesson", "changes": [[["practice", "run", 0, "id"], "a"]], "key": null},
  {"name": "practice ids with capitals, which sort before small letters", "base": "lesson", "changes": [[["practice", "run", 8, "id"], "P09"], [["practice", "run", 9, "id"], "Q10"]], "key": null},
  {"name": "a practice day of 2026-04-31", "base": "lesson", "changes": [[["practice", "run", 3, "day"], "2026-04-31"]], "key": "practice days"},
  {"name": "a practice day given as a number", "base": "lesson", "changes": [[["practice", "run", 3, "day"], 20260407]], "key": "practice days"},
  {"name": "a practice day without its zeros", "base": "lesson", "changes": [[["practice", "run", 3, "day"], "2026-4-7"]], "key": "practice days"},
  {"name": "a practice share of 0", "base": "lesson", "changes": [[["practice", "share"], 0]], "key": "practice share"},
  {"name": "a practice share of 1", "base": "lesson", "changes": [[["practice", "share"], 1]], "key": "practice share"},
  {"name": "a practice share of 0.995", "base": "lesson", "changes": [[["practice", "share"], 0.995]], "key": "practice share"},
  {"name": "a practice share of 0.125, with three decimals", "base": "lesson", "changes": [[["practice", "share"], 0.125]], "key": "practice share"},
  {"name": "a practice share given as text", "base": "lesson", "changes": [[["practice", "share"], "0.75"]], "key": "practice share"},
  {"name": "a practice share of true", "base": "lesson", "changes": [[["practice", "share"], true]], "key": "practice share"},
  {"name": "a practice share of 0.99, which gives evaluation no ticket", "base": "lesson", "changes": [[["practice", "share"], 0.99]], "key": "practice place"},
  {"name": "a practice share of 0.04, which gives training no ticket", "base": "lesson", "changes": [[["practice", "share"], 0.04]], "key": "practice place"},
  {"name": "a practice share of 0.96, whose place is past the last ticket", "base": "lesson", "changes": [[["practice", "share"], 0.96]], "key": "practice place"},
  {"name": "a practice share of 0.5, whose place is the first ticket of a day", "base": "lesson", "changes": [[["practice", "share"], 0.5]], "key": "practice day"},
  {"name": "a practice share of 0.25, whose place is the first ticket of a day", "base": "lesson", "changes": [[["practice", "share"], 0.25]], "key": "practice day"},
  {"name": "a practice share of 0.1, whose day gives training no ticket", "base": "lesson", "changes": [[["practice", "share"], 0.1]], "key": "practice day"},
  {"name": "a practice share of 0.15, whose day gives training no ticket", "base": "lesson", "changes": [[["practice", "share"], 0.15]], "key": "practice day"},
  {"name": "a practice share of 0.3", "base": "lesson", "changes": [[["practice", "share"], 0.3]], "key": null},
  {"name": "a practice share of 0.6", "base": "lesson", "changes": [[["practice", "share"], 0.6]], "key": null},
  {"name": "a practice share of 0.95", "base": "lesson", "changes": [[["practice", "share"], 0.95]], "key": null},
  {"name": "a practice share of 0.01 of a hundred tickets", "base": "lesson", "changes": [[["practice"], {"share": 0.01, "run": [{"id": "q000", "day": "2026-04-06"}, {"id": "q001", "day": "2026-04-06"}, {"id": "q002", "day": "2026-04-06"}, {"id": "q003", "day": "2026-04-07"}, {"id": "q004", "day": "2026-04-07"}, {"id": "q005", "day": "2026-04-07"}, {"id": "q006", "day": "2026-04-07"}, {"id": "q007", "day": "2026-04-07"}, {"id": "q008", "day": "2026-04-07"}, {"id": "q009", "day": "2026-04-07"}, {"id": "q010", "day": "2026-04-07"}, {"id": "q011", "day": "2026-04-07"}, {"id": "q012", "day": "2026-04-07"}, {"id": "q013", "day": "2026-04-07"}, {"id": "q014", "day": "2026-04-07"}, {"id": "q015", "day": "2026-04-07"}, {"id": "q016", "day": "2026-04-07"}, {"id": "q017", "day": "2026-04-07"}, {"id": "q018", "day": "2026-04-07"}, {"id": "q019", "day": "2026-04-07"}, {"id": "q020", "day": "2026-04-07"}, {"id": "q021", "day": "2026-04-07"}, {"id": "q022", "day": "2026-04-07"}, {"id": "q023", "day": "2026-04-07"}, {"id": "q024", "day": "2026-04-07"}, {"id": "q025", "day": "2026-04-07"}, {"id": "q026", "day": "2026-04-07"}, {"id": "q027", "day": "2026-04-07"}, {"id": "q028", "day": "2026-04-07"}, {"id": "q029", "day": "2026-04-07"}, {"id": "q030", "day": "2026-04-07"}, {"id": "q031", "day": "2026-04-07"}, {"id": "q032", "day": "2026-04-07"}, {"id": "q033", "day": "2026-04-07"}, {"id": "q034", "day": "2026-04-07"}, {"id": "q035", "day": "2026-04-07"}, {"id": "q036", "day": "2026-04-07"}, {"id": "q037", "day": "2026-04-07"}, {"id": "q038", "day": "2026-04-07"}, {"id": "q039", "day": "2026-04-07"}, {"id": "q040", "day": "2026-04-07"}, {"id": "q041", "day": "2026-04-07"}, {"id": "q042", "day": "2026-04-07"}, {"id": "q043", "day": "2026-04-07"}, {"id": "q044", "day": "2026-04-07"}, {"id": "q045", "day": "2026-04-07"}, {"id": "q046", "day": "2026-04-07"}, {"id": "q047", "day": "2026-04-07"}, {"id": "q048", "day": "2026-04-07"}, {"id": "q049", "day": "2026-04-07"}, {"id": "q050", "day": "2026-04-07"}, {"id": "q051", "day": "2026-04-07"}, {"id": "q052", "day": "2026-04-07"}, {"id": "q053", "day": "2026-04-07"}, {"id": "q054", "day": "2026-04-07"}, {"id": "q055", "day": "2026-04-07"}, {"id": "q056", "day": "2026-04-07"}, {"id": "q057", "day": "2026-04-07"}, {"id": "q058", "day": "2026-04-07"}, {"id": "q059", "day": "2026-04-07"}, {"id": "q060", "day": "2026-04-07"}, {"id": "q061", "day": "2026-04-07"}, {"id": "q062", "day": "2026-04-07"}, {"id": "q063", "day": "2026-04-07"}, {"id": "q064", "day": "2026-04-07"}, {"id": "q065", "day": "2026-04-07"}, {"id": "q066", "day": "2026-04-07"}, {"id": "q067", "day": "2026-04-07"}, {"id": "q068", "day": "2026-04-07"}, {"id": "q069", "day": "2026-04-07"}, {"id": "q070", "day": "2026-04-07"}, {"id": "q071", "day": "2026-04-07"}, {"id": "q072", "day": "2026-04-07"}, {"id": "q073", "day": "2026-04-07"}, {"id": "q074", "day": "2026-04-07"}, {"id": "q075", "day": "2026-04-07"}, {"id": "q076", "day": "2026-04-07"}, {"id": "q077", "day": "2026-04-07"}, {"id": "q078", "day": "2026-04-07"}, {"id": "q079", "day": "2026-04-07"}, {"id": "q080", "day": "2026-04-07"}, {"id": "q081", "day": "2026-04-07"}, {"id": "q082", "day": "2026-04-07"}, {"id": "q083", "day": "2026-04-07"}, {"id": "q084", "day": "2026-04-07"}, {"id": "q085", "day": "2026-04-07"}, {"id": "q086", "day": "2026-04-07"}, {"id": "q087", "day": "2026-04-07"}, {"id": "q088", "day": "2026-04-07"}, {"id": "q089", "day": "2026-04-07"}, {"id": "q090", "day": "2026-04-07"}, {"id": "q091", "day": "2026-04-07"}, {"id": "q092", "day": "2026-04-07"}, {"id": "q093", "day": "2026-04-07"}, {"id": "q094", "day": "2026-04-07"}, {"id": "q095", "day": "2026-04-07"}, {"id": "q096", "day": "2026-04-07"}, {"id": "q097", "day": "2026-04-07"}, {"id": "q098", "day": "2026-04-07"}, {"id": "q099", "day": "2026-04-07"}]}]], "key": "practice day"},
  {"name": "a practice share of 0.03 of a hundred tickets", "base": "lesson", "changes": [[["practice"], {"share": 0.03, "run": [{"id": "q000", "day": "2026-04-06"}, {"id": "q001", "day": "2026-04-06"}, {"id": "q002", "day": "2026-04-07"}, {"id": "q003", "day": "2026-04-07"}, {"id": "q004", "day": "2026-04-07"}, {"id": "q005", "day": "2026-04-07"}, {"id": "q006", "day": "2026-04-07"}, {"id": "q007", "day": "2026-04-07"}, {"id": "q008", "day": "2026-04-07"}, {"id": "q009", "day": "2026-04-07"}, {"id": "q010", "day": "2026-04-07"}, {"id": "q011", "day": "2026-04-07"}, {"id": "q012", "day": "2026-04-07"}, {"id": "q013", "day": "2026-04-07"}, {"id": "q014", "day": "2026-04-07"}, {"id": "q015", "day": "2026-04-07"}, {"id": "q016", "day": "2026-04-07"}, {"id": "q017", "day": "2026-04-07"}, {"id": "q018", "day": "2026-04-07"}, {"id": "q019", "day": "2026-04-07"}, {"id": "q020", "day": "2026-04-07"}, {"id": "q021", "day": "2026-04-07"}, {"id": "q022", "day": "2026-04-07"}, {"id": "q023", "day": "2026-04-07"}, {"id": "q024", "day": "2026-04-07"}, {"id": "q025", "day": "2026-04-07"}, {"id": "q026", "day": "2026-04-07"}, {"id": "q027", "day": "2026-04-07"}, {"id": "q028", "day": "2026-04-07"}, {"id": "q029", "day": "2026-04-07"}, {"id": "q030", "day": "2026-04-07"}, {"id": "q031", "day": "2026-04-07"}, {"id": "q032", "day": "2026-04-07"}, {"id": "q033", "day": "2026-04-07"}, {"id": "q034", "day": "2026-04-07"}, {"id": "q035", "day": "2026-04-07"}, {"id": "q036", "day": "2026-04-07"}, {"id": "q037", "day": "2026-04-07"}, {"id": "q038", "day": "2026-04-07"}, {"id": "q039", "day": "2026-04-07"}, {"id": "q040", "day": "2026-04-07"}, {"id": "q041", "day": "2026-04-07"}, {"id": "q042", "day": "2026-04-07"}, {"id": "q043", "day": "2026-04-07"}, {"id": "q044", "day": "2026-04-07"}, {"id": "q045", "day": "2026-04-07"}, {"id": "q046", "day": "2026-04-07"}, {"id": "q047", "day": "2026-04-07"}, {"id": "q048", "day": "2026-04-07"}, {"id": "q049", "day": "2026-04-07"}, {"id": "q050", "day": "2026-04-07"}, {"id": "q051", "day": "2026-04-07"}, {"id": "q052", "day": "2026-04-07"}, {"id": "q053", "day": "2026-04-07"}, {"id": "q054", "day": "2026-04-07"}, {"id": "q055", "day": "2026-04-07"}, {"id": "q056", "day": "2026-04-07"}, {"id": "q057", "day": "2026-04-07"}, {"id": "q058", "day": "2026-04-07"}, {"id": "q059", "day": "2026-04-07"}, {"id": "q060", "day": "2026-04-07"}, {"id": "q061", "day": "2026-04-07"}, {"id": "q062", "day": "2026-04-07"}, {"id": "q063", "day": "2026-04-07"}, {"id": "q064", "day": "2026-04-07"}, {"id": "q065", "day": "2026-04-07"}, {"id": "q066", "day": "2026-04-07"}, {"id": "q067", "day": "2026-04-07"}, {"id": "q068", "day": "2026-04-07"}, {"id": "q069", "day": "2026-04-07"}, {"id": "q070", "day": "2026-04-07"}, {"id": "q071", "day": "2026-04-07"}, {"id": "q072", "day": "2026-04-07"}, {"id": "q073", "day": "2026-04-07"}, {"id": "q074", "day": "2026-04-07"}, {"id": "q075", "day": "2026-04-07"}, {"id": "q076", "day": "2026-04-07"}, {"id": "q077", "day": "2026-04-07"}, {"id": "q078", "day": "2026-04-07"}, {"id": "q079", "day": "2026-04-07"}, {"id": "q080", "day": "2026-04-07"}, {"id": "q081", "day": "2026-04-07"}, {"id": "q082", "day": "2026-04-07"}, {"id": "q083", "day": "2026-04-07"}, {"id": "q084", "day": "2026-04-07"}, {"id": "q085", "day": "2026-04-07"}, {"id": "q086", "day": "2026-04-07"}, {"id": "q087", "day": "2026-04-07"}, {"id": "q088", "day": "2026-04-07"}, {"id": "q089", "day": "2026-04-07"}, {"id": "q090", "day": "2026-04-07"}, {"id": "q091", "day": "2026-04-07"}, {"id": "q092", "day": "2026-04-07"}, {"id": "q093", "day": "2026-04-07"}, {"id": "q094", "day": "2026-04-07"}, {"id": "q095", "day": "2026-04-07"}, {"id": "q096", "day": "2026-04-07"}, {"id": "q097", "day": "2026-04-07"}, {"id": "q098", "day": "2026-04-07"}, {"id": "q099", "day": "2026-04-07"}]}]], "key": null},
  {"name": "a practice run of four tickets on two days, the fewest there can be", "base": "lesson", "changes": [[["practice"], {"share": 0.75, "run": [{"id": "a", "day": "2026-04-06"}, {"id": "b", "day": "2026-04-06"}, {"id": "c", "day": "2026-04-07"}, {"id": "d", "day": "2026-04-07"}]}]], "key": null},
  {"name": "a practice run of three tickets, where training gets all the tickets before the place", "base": "lesson", "changes": [[["practice"], {"share": 0.67, "run": [{"id": "a", "day": "2026-04-06"}, {"id": "b", "day": "2026-04-06"}, {"id": "c", "day": "2026-04-07"}]}]], "key": "practice day"},
  {"name": "a practice run of three tickets, where training gets one ticket", "base": "lesson", "changes": [[["practice"], {"share": 0.67, "run": [{"id": "a", "day": "2026-04-06"}, {"id": "b", "day": "2026-04-07"}, {"id": "c", "day": "2026-04-07"}]}]], "key": "practice day"},
  {"name": "a practice run of two tickets of one day", "base": "lesson", "changes": [[["practice"], {"share": 0.5, "run": [{"id": "a", "day": "2026-04-06"}, {"id": "b", "day": "2026-04-06"}]}]], "key": "practice day"},
  {"name": "a practice run newest first", "base": "lesson", "changes": [[["practice", "run"], [{"id": "p12", "day": "2026-04-10"}, {"id": "p11", "day": "2026-04-10"}, {"id": "p10", "day": "2026-04-09"}, {"id": "p09", "day": "2026-04-09"}, {"id": "p08", "day": "2026-04-08"}, {"id": "p07", "day": "2026-04-08"}, {"id": "p06", "day": "2026-04-07"}, {"id": "p05", "day": "2026-04-07"}, {"id": "p04", "day": "2026-04-07"}, {"id": "p03", "day": "2026-04-06"}, {"id": "p02", "day": "2026-04-06"}, {"id": "p01", "day": "2026-04-06"}]]], "key": null},
  {"name": "no new topic: the passkey tickets are about login", "base": "lesson", "changes": [[["tickets", 15, "topic"], "login"], [["tickets", 16, "topic"], "login"], [["tickets", 18, "topic"], "login"]], "key": "new topic"},
  {"name": "two new topics: t18 is about sso", "base": "lesson", "changes": [[["tickets", 17, "topic"], "sso"]], "key": "new topic"},
  {"name": "two new topics: t16 is about sso", "base": "lesson", "changes": [[["tickets", 15, "topic"], "sso"]], "key": "new topic"},
  {"name": "the new topic begins in the third week, after its cutoff", "base": "bank", "changes": [[["tickets", 12, "topic"], "outage"]], "key": "begins"},
  {"name": "the new topic begins on the Friday of the third week", "base": "bank", "changes": [[["tickets", 14, "topic"], "outage"]], "key": "begins"},
  {"name": "the new topic of the bank beginning on the last Monday", "base": "bank", "changes": [[["tickets", 15, "topic"], "outage"]], "key": "graded"},
  {"name": "a new topic of 15 letters that begins in the third week, refused at the begins first", "base": "bank", "changes": [[["tickets", 12, "topic"], "outageofthemobi"], [["tickets", 16, "topic"], "outageofthemobi"], [["tickets", 17, "topic"], "outageofthemobi"], [["tickets", 19, "topic"], "outageofthemobi"]], "key": "begins"},
  {"name": "a new topic of 10 letters, the longest with the cutoff of the fourth week", "base": "lesson", "changes": [[["tickets", 15, "topic"], "passkeyapp"], [["tickets", 16, "topic"], "passkeyapp"], [["tickets", 18, "topic"], "passkeyapp"]], "key": null},
  {"name": "a new topic of 11 letters, whose label would end past the tiles", "base": "lesson", "changes": [[["tickets", 15, "topic"], "passkeyapps"], [["tickets", 16, "topic"], "passkeyapps"], [["tickets", 18, "topic"], "passkeyapps"]], "key": "labels"},
  {"name": "a new topic of 14 letters, the longest with the cutoff of the third week", "base": "bank", "changes": [[["tickets", 16, "topic"], "outageofthemob"], [["tickets", 17, "topic"], "outageofthemob"], [["tickets", 19, "topic"], "outageofthemob"]], "key": null},
  {"name": "a new topic of 15 letters, whose label would end past the tiles", "base": "bank", "changes": [[["tickets", 16, "topic"], "outageofthemobi"], [["tickets", 17, "topic"], "outageofthemobi"], [["tickets", 19, "topic"], "outageofthemobi"]], "key": "labels"},
  {"name": "the last ticket held back", "base": "lesson", "changes": [[["shuffled", 1], "t08"], [["shuffled", 19], "t20"]], "key": "past"},
  {"name": "the tickets in order of time as the shuffled order", "base": "lesson", "changes": [[["shuffled"], ["t01", "t02", "t03", "t04", "t05", "t06", "t07", "t08", "t09", "t10", "t11", "t12", "t13", "t14", "t15", "t16", "t17", "t18", "t19", "t20"]]], "key": "past"},
  {"name": "the shuffled order reversed, so the new topic is all in training", "base": "lesson", "changes": [[["shuffled"], ["t20", "t19", "t18", "t17", "t16", "t15", "t14", "t13", "t12", "t11", "t10", "t09", "t08", "t07", "t06", "t05", "t04", "t03", "t02", "t01"]]], "key": "graded"},
  {"name": "a second passkey ticket held back", "base": "lesson", "changes": [[["shuffled", 6], "t13"], [["shuffled", 16], "t17"]], "key": "graded"},
  {"name": "the first passkey ticket in training", "base": "lesson", "changes": [[["shuffled", 15], "t18"], [["shuffled", 0], "t16"]], "key": "graded"},
  {"name": "only one later passkey ticket", "base": "lesson", "changes": [[["tickets", 16, "topic"], "login"]], "key": "learned"},
  {"name": "one passkey ticket alone", "base": "lesson", "changes": [[["tickets", 16, "topic"], "login"], [["tickets", 18, "topic"], "login"]], "key": "learned"},
  {"name": "a topic held back that training has not seen", "base": "lesson", "changes": [[["tickets", 12, "topic"], "sso"]], "key": "seen"},
  {"name": "the lesson's tickets cut on the Monday of the third week, with half for training", "base": "lesson", "changes": [[["cutoff"], "2026-03-16"], [["share"], 0.5]], "key": "line"},
  {"name": "a line of the totals of 136 characters, the longest there can be", "base": "bank", "changes": [[["tickets", 14, "id"], "c5x"], [["shuffled", 10], "c5x"], [["tickets", 10, "id"], "c1x"], [["shuffled", 12], "c1x"], [["tickets", 12, "id"], "c3x"], [["shuffled", 13], "c3x"], [["tickets", 16, "id"], "d2x"], [["shuffled", 14], "d2x"], [["tickets", 11, "id"], "c2x"], [["shuffled", 16], "c2x"], [["tickets", 18, "id"], "d4x"], [["shuffled", 17], "d4x"], [["tickets", 13, "id"], "c4x"], [["shuffled", 6], "c4x"]], "key": null},
  {"name": "a line of the totals of 137 characters, past the tiles", "base": "bank", "changes": [[["tickets", 14, "id"], "c5x"], [["shuffled", 10], "c5x"], [["tickets", 10, "id"], "c1x"], [["shuffled", 12], "c1x"], [["tickets", 12, "id"], "c3x"], [["shuffled", 13], "c3x"], [["tickets", 16, "id"], "d2x"], [["shuffled", 14], "d2x"], [["tickets", 11, "id"], "c2x"], [["shuffled", 16], "c2x"], [["tickets", 18, "id"], "d4x"], [["shuffled", 17], "d4x"], [["tickets", 13, "id"], "c4x"], [["shuffled", 6], "c4x"], [["tickets", 15, "id"], "d1x"], [["shuffled", 5], "d1x"]], "key": "line"},
  {"name": "the cutoff of the second week, which holds back 15 tickets", "base": null, "input": {"share": 0.25, "seed": 4, "cutoff": "2026-03-09", "tickets": [{"id": "t01", "day": "2026-03-02", "topic": "refund"}, {"id": "t02", "day": "2026-03-03", "topic": "login"}, {"id": "t03", "day": "2026-03-04", "topic": "billing"}, {"id": "t04", "day": "2026-03-05", "topic": "refund"}, {"id": "t05", "day": "2026-03-06", "topic": "billing"}, {"id": "t06", "day": "2026-03-09", "topic": "login"}, {"id": "t07", "day": "2026-03-10", "topic": "refund"}, {"id": "t08", "day": "2026-03-11", "topic": "billing"}, {"id": "t09", "day": "2026-03-12", "topic": "login"}, {"id": "t10", "day": "2026-03-13", "topic": "refund"}, {"id": "t11", "day": "2026-03-16", "topic": "billing"}, {"id": "t12", "day": "2026-03-17", "topic": "billing"}, {"id": "t13", "day": "2026-03-18", "topic": "login"}, {"id": "t14", "day": "2026-03-19", "topic": "refund"}, {"id": "t15", "day": "2026-03-20", "topic": "login"}, {"id": "t16", "day": "2026-03-23", "topic": "passkey"}, {"id": "t17", "day": "2026-03-24", "topic": "passkey"}, {"id": "t18", "day": "2026-03-25", "topic": "login"}, {"id": "t19", "day": "2026-03-26", "topic": "passkey"}, {"id": "t20", "day": "2026-03-27", "topic": "refund"}], "shuffled": ["t20", "t17", "t19", "t02", "t03", "t18", "t11", "t15", "t06", "t12", "t05", "t09", "t07", "t01", "t14", "t16", "t13", "t04", "t10", "t08"], "practice": {"share": 0.75, "run": [{"id": "p01", "day": "2026-04-06"}, {"id": "p02", "day": "2026-04-06"}, {"id": "p03", "day": "2026-04-06"}, {"id": "p04", "day": "2026-04-07"}, {"id": "p05", "day": "2026-04-07"}, {"id": "p06", "day": "2026-04-07"}, {"id": "p07", "day": "2026-04-08"}, {"id": "p08", "day": "2026-04-08"}, {"id": "p09", "day": "2026-04-09"}, {"id": "p10", "day": "2026-04-09"}, {"id": "p11", "day": "2026-04-10"}, {"id": "p12", "day": "2026-04-10"}]}}, "key": "line"},
  {"name": "a further field and a share of 2, refused at the fields first", "base": "lesson", "changes": [[["note"], "router v2"], [["share"], 2]], "key": "fields"},
  {"name": "a share of 2 and a seed of -1, refused at the share first", "base": "lesson", "changes": [[["share"], 2], [["seed"], -1]], "key": "share"},
  {"name": "a seed of -1 and nineteen tickets, refused at the seed first", "base": "lesson", "changes": [[["seed"], -1], [["tickets"], [{"id": "t01", "day": "2026-03-02", "topic": "refund"}, {"id": "t02", "day": "2026-03-03", "topic": "login"}, {"id": "t03", "day": "2026-03-04", "topic": "billing"}, {"id": "t04", "day": "2026-03-05", "topic": "refund"}, {"id": "t05", "day": "2026-03-06", "topic": "export"}, {"id": "t06", "day": "2026-03-09", "topic": "login"}, {"id": "t07", "day": "2026-03-10", "topic": "refund"}, {"id": "t08", "day": "2026-03-11", "topic": "billing"}, {"id": "t09", "day": "2026-03-12", "topic": "login"}, {"id": "t10", "day": "2026-03-13", "topic": "refund"}, {"id": "t11", "day": "2026-03-16", "topic": "export"}, {"id": "t12", "day": "2026-03-17", "topic": "billing"}, {"id": "t13", "day": "2026-03-18", "topic": "login"}, {"id": "t14", "day": "2026-03-19", "topic": "refund"}, {"id": "t15", "day": "2026-03-20", "topic": "login"}, {"id": "t16", "day": "2026-03-23", "topic": "passkey"}, {"id": "t17", "day": "2026-03-24", "topic": "passkey"}, {"id": "t18", "day": "2026-03-25", "topic": "login"}, {"id": "t19", "day": "2026-03-26", "topic": "passkey"}]]], "key": "seed"},
  {"name": "nineteen tickets, one of them null, refused at their count first", "base": "lesson", "changes": [[["tickets"], [{"id": "t01", "day": "2026-03-02", "topic": "refund"}, {"id": "t02", "day": "2026-03-03", "topic": "login"}, {"id": "t03", "day": "2026-03-04", "topic": "billing"}, {"id": "t04", "day": "2026-03-05", "topic": "refund"}, {"id": "t05", "day": "2026-03-06", "topic": "export"}, {"id": "t06", "day": "2026-03-09", "topic": "login"}, {"id": "t07", "day": "2026-03-10", "topic": "refund"}, {"id": "t08", "day": "2026-03-11", "topic": "billing"}, {"id": "t09", "day": "2026-03-12", "topic": "login"}, {"id": "t10", "day": "2026-03-13", "topic": "refund"}, {"id": "t11", "day": "2026-03-16", "topic": "export"}, {"id": "t12", "day": "2026-03-17", "topic": "billing"}, {"id": "t13", "day": "2026-03-18", "topic": "login"}, {"id": "t14", "day": "2026-03-19", "topic": "refund"}, {"id": "t15", "day": "2026-03-20", "topic": "login"}, {"id": "t16", "day": "2026-03-23", "topic": "passkey"}, {"id": "t17", "day": "2026-03-24", "topic": "passkey"}, {"id": "t18", "day": "2026-03-25", "topic": "login"}, null]]], "key": "tickets"},
  {"name": "a ticket without its topic and an id of one letter, refused at the ticket first", "base": "lesson", "changes": [[["tickets", 7, "topic"], "@gone@"], [["tickets", 0, "id"], "t"]], "key": "ticket"},
  {"name": "an id of one letter and an id given twice, refused at the id first", "base": "lesson", "changes": [[["tickets", 0, "id"], "t"], [["tickets", 2, "id"], "t02"]], "key": "id"},
  {"name": "an id given twice and a day of 2026-02-30, refused at the ids first", "base": "lesson", "changes": [[["tickets", 1, "id"], "t01"], [["tickets", 3, "day"], "2026-02-30"]], "key": "ids"},
  {"name": "a day of 2026-02-30 and a ticket on a Saturday, refused at the day first", "base": "lesson", "changes": [[["tickets", 3, "day"], "2026-02-30"], [["tickets", 4, "day"], "2026-03-07"]], "key": "day"},
  {"name": "a ticket on a Saturday and a topic of one letter, refused at the days first", "base": "lesson", "changes": [[["tickets", 4, "day"], "2026-03-07"], [["tickets", 2, "topic"], "b"]], "key": "days"},
  {"name": "a topic of one letter and a cutoff on a Tuesday, refused at the topic first", "base": "lesson", "changes": [[["tickets", 2, "topic"], "b"], [["cutoff"], "2026-03-24"]], "key": "topic"},
  {"name": "a cutoff on a Tuesday and an order without one id, refused at the cutoff first", "base": "lesson", "changes": [[["cutoff"], "2026-03-24"], [["shuffled"], ["t18", "t20", "t11", "t15", "t06", "t19", "t17", "t12", "t05", "t09", "t07", "t01", "t14", "t02", "t03", "t16", "t13", "t04", "t10"]]], "key": "cutoff"},
  {"name": "an order without one id and a share of 0.5, refused at the shuffle first", "base": "lesson", "changes": [[["shuffled"], ["t18", "t20", "t11", "t15", "t06", "t19", "t17", "t12", "t05", "t09", "t07", "t01", "t14", "t02", "t03", "t16", "t13", "t04", "t10"]], [["share"], 0.5]], "key": "shuffled"},
  {"name": "a share of 0.5 and a practice without its share, refused at the cut first", "base": "lesson", "changes": [[["share"], 0.5], [["practice", "share"], "@gone@"]], "key": "held back"},
  {"name": "a practice without its share and its run empty, refused at the practice first", "base": "lesson", "changes": [[["practice", "share"], "@gone@"], [["practice", "run"], []]], "key": "practice"},
  {"name": "an empty practice run and a practice share of 0, refused at the run first", "base": "lesson", "changes": [[["practice", "run"], []], [["practice", "share"], 0]], "key": "practice run"},
  {"name": "a practice id given twice and a practice day of 2026-04-31, refused at the ids first", "base": "lesson", "changes": [[["practice", "run", 1, "id"], "p01"], [["practice", "run", 3, "day"], "2026-04-31"]], "key": "practice ids"},
  {"name": "a practice day of 2026-04-31 and a practice share of 0, refused at the days first", "base": "lesson", "changes": [[["practice", "run", 3, "day"], "2026-04-31"], [["practice", "share"], 0]], "key": "practice days"},
  {"name": "a practice share of 0.005, with three decimals, that would also give training no ticket, refused at the share first", "base": "lesson", "changes": [[["practice", "share"], 0.005]], "key": "practice share"},
  {"name": "a practice share of 0.99 and no new topic, refused at the place first", "base": "lesson", "changes": [[["practice", "share"], 0.99], [["tickets", 15, "topic"], "login"], [["tickets", 16, "topic"], "login"], [["tickets", 18, "topic"], "login"]], "key": "practice place"},
  {"name": "a practice share of 0.5 and no new topic, refused at the practice day first", "base": "lesson", "changes": [[["practice", "share"], 0.5], [["tickets", 15, "topic"], "login"], [["tickets", 16, "topic"], "login"], [["tickets", 18, "topic"], "login"]], "key": "practice day"},
  {"name": "two new topics and the last ticket held back, refused at the new topic first", "base": "lesson", "changes": [[["tickets", 17, "topic"], "sso"], [["shuffled", 1], "t08"], [["shuffled", 19], "t20"]], "key": "new topic"},
  {"name": "a new topic of 11 letters and the last ticket held back, refused at the labels first", "base": "lesson", "changes": [[["tickets", 15, "topic"], "passkeyapps"], [["tickets", 16, "topic"], "passkeyapps"], [["tickets", 18, "topic"], "passkeyapps"], [["shuffled", 1], "t08"], [["shuffled", 19], "t20"]], "key": "labels"},
  {"name": "the last ticket held back and a second passkey ticket too, refused at the past first", "base": "lesson", "changes": [[["shuffled", 1], "t08"], [["shuffled", 19], "t20"], [["shuffled", 6], "t13"], [["shuffled", 16], "t17"]], "key": "past"},
  {"name": "a second passkey ticket held back and a topic held back that training has not seen, refused at the graded first", "base": "lesson", "changes": [[["shuffled", 6], "t13"], [["shuffled", 16], "t17"], [["tickets", 3, "topic"], "sso"]], "key": "graded"},
  {"name": "one later passkey ticket and a topic held back that training has not seen, refused at the learned first", "base": "lesson", "changes": [[["tickets", 16, "topic"], "login"], [["tickets", 12, "topic"], "sso"]], "key": "learned"},
  {"name": "a topic held back that training has not seen and a long line, refused at the seen first", "base": "bank", "changes": [[["tickets", 14, "id"], "c5x"], [["shuffled", 10], "c5x"], [["tickets", 10, "id"], "c1x"], [["shuffled", 12], "c1x"], [["tickets", 12, "id"], "c3x"], [["shuffled", 13], "c3x"], [["tickets", 16, "id"], "d2x"], [["shuffled", 14], "d2x"], [["tickets", 11, "id"], "c2x"], [["shuffled", 16], "c2x"], [["tickets", 18, "id"], "d4x"], [["shuffled", 17], "d4x"], [["tickets", 13, "id"], "c4x"], [["shuffled", 6], "c4x"], [["tickets", 15, "id"], "d1x"], [["shuffled", 5], "d1x"], [["tickets", 4, "topic"], "fees"]], "key": "seen"},
  {"name": "the bank with the cutoff of the fourth week", "base": "bank", "changes": [[["cutoff"], "2026-05-25"]], "key": "held back"},
  {"name": "the bank with the cutoff and the share of the fourth week", "base": "bank", "changes": [[["cutoff"], "2026-05-25"], [["share"], 0.75]], "key": "graded"},
  {"name": "the platform with a practice share of 0.75", "base": "platform", "changes": [[["practice", "share"], 0.75]], "key": null},
  {"name": "the platform with its fourth webhook ticket about api", "base": "platform", "changes": [[["tickets", 19, "topic"], "api"]], "key": null}
]""")


def input_of(case):
    """The input of an edge case: its base with its changes made, or its whole input."""
    if case["base"] is None:
        return copy.deepcopy(case["input"])
    lesson = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
    bank, platform = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    data = copy.deepcopy({"lesson": lesson, "bank": bank, "platform": platform}[case["base"]])
    for path, value in case["changes"]:
        holder = data
        for part in path[:-1]:
            holder = holder[part]
        if value == GONE:
            del holder[path[-1]]
        else:
            holder[path[-1]] = copy.deepcopy(value)
    return data


def limit_cases():
    """Each edge input with its name and the limits it is refused at: the first it breaks, or none."""
    return [(case["name"], input_of(case), [case["key"]] if case["key"] else []) for case in LIMIT_CASES]


class AnimationFixtures(unittest.TestCase):
    def test_tickets_fixture_is_the_lesson_input_with_the_shuffle_of_its_seed(self):
        data = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        shuffled = list(TICKETS)
        random.Random(SEED).shuffle(shuffled)
        self.assertEqual(data, {"share": SHARE, "seed": SEED, "cutoff": CUTOFF, "tickets": TICKETS, "shuffled": ids_of(shuffled),
                                "practice": {"share": practice_answer.SHARE, "run": practice_answer.RUN}})
        self.assertEqual(sorted(data["shuffled"]), EVERY, "the shuffle of a seed cannot be made in a browser, so the fixture carries its order")

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


PUBLISHED_CAPTIONS = [
    "20 tickets in order of time, one on every weekday of four weeks. In the last week a new topic begins: passkey.",
    "As shipped, the tickets are shuffled and cut: 15 for training, and t16, t13, t04, t10 and t08 for evaluation.",
    "All 5 of them are older than the newest training ticket. And t16, the first passkey ticket, is graded by a router that learned from t17 and t19.",
    "By time, a day is chosen: 2026-03-23. Every ticket from before it is for training, and every ticket of that day and later is for evaluation.",
    "Now 0 of 5 evaluation tickets are from the past, and 3 of them have a topic that training has not seen: passkey.",
    "Both splits hold back 5 of 20 tickets. Only the split by time asks the router about days it has not seen.",
    "Practice variation: find the day from a share. With 0.75 of 12 tickets for training, evaluation starts on 2026-04-09, and training gets 8 tickets: a day is never cut in two.",
]


def worked_out(data):
    """Everything the figure shows of an input, worked out another way: the split that shipped cut from the order the
    input carries where round puts the cut; the split by time with each day as three numbers (lesson_support.py); what
    each evaluation set knows of the past and which of its topics training has not seen, found by looking at each
    ticket; the new topic and its tickets on either side of the shuffle; and the practice, whose day is that of the
    ticket at the place of the share once the tickets are in order of day and id."""
    tickets = data["tickets"]
    by_id = {each["id"]: each for each in tickets}
    order = [by_id[name] for name in data["shuffled"]]
    cut = round(len(order) * data["share"])
    old_train, old_evaluation = order[:cut], order[cut:]
    train, evaluation = split_another_way(tickets, data["cutoff"])

    def older(earlier, later):
        newest = max(numbers(each["day"]) for each in earlier)
        return sum(1 for each in later if numbers(each["day"]) < newest)

    def unseen(earlier, later):
        return sorted({each["topic"] for each in later} - {each["topic"] for each in earlier})

    found = unseen(train, evaluation)
    topic = found[0] if found else None

    def of_the_topic(side):
        return [each["id"] for each in sorted(side, key=lambda each: (numbers(each["day"]), each["id"])) if each["topic"] == topic]

    run, part = data["practice"]["run"], data["practice"]["share"]
    ordered = sorted(run, key=lambda each: (numbers(each["day"]), each["id"]))
    day = ordered[round(len(ordered) * part)]["day"]
    return {
        "tickets": [{"id": each["id"], "day": each["day"], "topic": each["topic"]} for each in tickets],
        "share": data["share"], "seed": int(data["seed"]), "cutoff": data["cutoff"],
        "shipped": {"train": ids_of(old_train), "evaluation": ids_of(old_evaluation), "fromThePast": older(old_train, old_evaluation), "neverSeen": unseen(old_train, old_evaluation)},
        "byTime": {"train": ids_of(train), "evaluation": ids_of(evaluation), "fromThePast": older(train, evaluation), "neverSeen": found},
        "newTopic": {"topic": topic, "tickets": of_the_topic(tickets), "evaluationAsShipped": of_the_topic(old_evaluation), "trainingAsShipped": of_the_topic(old_train)},
        "practice": {"share": part, "tickets": len(ordered), "cutoff": day, "half": ordered[round(len(ordered) * 0.5)]["day"],
                     "train": [each["id"] for each in ordered if numbers(each["day"]) < numbers(day)],
                     "evaluation": [each["id"] for each in ordered if numbers(each["day"]) >= numbers(day)]},
    }


class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further sets of tickets, and turns away any input it could not draw
    truthfully. These pin both further inputs to the lesson's functions, and the limits to their edges."""

    def claims_hold(self, data, trace, what):
        """What the captions say of an input, checked another way: the trace is what worked_out finds; there is a ticket
        on every weekday of four weeks, in order, the weekdays read by the date type; one new topic, which begins in the
        last week; both splits hold back as many tickets; as shipped every ticket held back is older than the newest
        training ticket, the first ticket of the new topic is graded and the two or more later ones are learned from,
        and training has seen every topic it is graded on; the cutoff is the Monday of the second, third or fourth week,
        and from it on no evaluation ticket is from the past and every ticket of the new topic is held back; and in
        the practice training gets fewer tickets than the share's count, as the ticket at its place shares its day with
        the one before it, and two or more."""
        worked = worked_out(data)
        self.assertEqual(trace, worked, what)
        days = [date(*numbers(each["day"])) for each in worked["tickets"]]
        self.assertEqual([each.weekday() for each in days], [0, 1, 2, 3, 4] * 4, f"{what}: Monday to Friday, four times")
        self.assertEqual([(days[place] - days[place - 1]).days for place in range(1, COUNT)], [1, 1, 1, 1, 3] * 3 + [1, 1, 1, 1], f"{what}: four weeks in a row")
        topic = worked["newTopic"]["topic"]
        self.assertEqual(worked["byTime"]["neverSeen"], [topic], what)
        self.assertGreaterEqual([each["topic"] for each in worked["tickets"]].index(topic), 15, f"{what}: the new topic begins in the last week")
        shipped, by_time, new_topic = worked["shipped"], worked["byTime"], worked["newTopic"]
        self.assertEqual((len(shipped["train"]) + len(shipped["evaluation"]), len(shipped["evaluation"])), (COUNT, len(by_time["evaluation"])), f"{what}: both splits hold back as many")
        self.assertEqual(shipped["fromThePast"], len(shipped["evaluation"]), f"{what}: every ticket held back is older than the newest training ticket")
        self.assertEqual((new_topic["evaluationAsShipped"], new_topic["trainingAsShipped"]), (new_topic["tickets"][:1], new_topic["tickets"][1:]), what)
        self.assertGreaterEqual(len(new_topic["trainingAsShipped"]), 2, what)
        self.assertEqual(shipped["neverSeen"], [], f"{what}: as shipped training has seen every topic it is graded on")
        first = len(by_time["train"])
        self.assertTrue(first in MONDAYS and worked["cutoff"] == worked["tickets"][first]["day"] and days[first].weekday() == 0, f"{what}: the cutoff is the Monday of a week")
        self.assertEqual((by_time["fromThePast"], [name for name in by_time["evaluation"] if name in new_topic["tickets"]]), (0, new_topic["tickets"]), what)
        run = data["practice"]["run"]
        ordered = sorted(run, key=lambda each: (numbers(each["day"]), each["id"]))
        place = round(len(run) * data["practice"]["share"])
        practice = worked["practice"]
        self.assertTrue(0 < place < len(run) and ordered[place]["day"] == ordered[place - 1]["day"] and 2 <= len(practice["train"]) < place,
                        f"{what}: in the practice training gets fewer than the share's count, and two or more")
        self.assertEqual(practice["train"] + practice["evaluation"], ids_of(ordered), what)

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further sets of tickets (alternate-inputs.json): a bank's support
        queue over four weeks of May, a1 to d5, where a new topic, outage, begins on the Tuesday of the last week, half
        the tickets are held back, and evaluation by time starts on the Monday of the third week; then a developer
        platform's queue from the last week of June into July, h01 to h20, where a new topic, webhook, begins on the
        Monday of the last week with four tickets. Each carries the order that Python's shuffle gives with its seed,
        each trace (alternate-traces.json) is what the real functions give with its tickets, and the captions say what
        was found."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own tickets are traced as before")
        for data, trace, what in zip([own, *inputs], [derive_trace(), *traces], ["the lesson", "the bank", "the platform"]):
            self.assertEqual(list(data), FIELDS, what)
            self.assertEqual(limits_broken(data), [], what)
            self.claims_hold(data, trace, what)
            tickets = data["tickets"]
            old_train, old_evaluation = split_shipped(tickets, data["share"], data["seed"])
            self.assertEqual([ids_of(old_train), ids_of(old_evaluation)], [ids_of(side) for side in shipped_order(data)], f"{what}: the order the input carries is the shuffle of its seed")
            for place in range(1, COUNT):
                train, evaluation = split_by_time(tickets, tickets[place]["day"])
                self.assertEqual([ids_of(train), ids_of(evaluation)], [ids_of(side) for side in split_another_way(tickets, tickets[place]["day"])], what)
                self.assertEqual((from_the_past(train, evaluation), never_seen(train, evaluation)),
                                 (0, sorted({each["topic"] for each in evaluation} - {each["topic"] for each in train})), what)
            run = data["practice"]["run"]
            ordered = sorted(run, key=lambda each: (numbers(each["day"]), each["id"]))
            for hundredths in range(1, 100):
                place = round(len(run) * (hundredths / 100))
                if 0 < place < len(run):
                    self.assertEqual(practice_answer.cutoff_for(run, hundredths / 100), ordered[place]["day"], what)
                else:
                    with self.assertRaisesRegex(ValueError, "leaves one side with no ticket"):
                        practice_answer.cutoff_for(run, hundredths / 100)
        every = [derive_trace(), *traces]
        features = [(trace["cutoff"], trace["newTopic"]["topic"], trace["tickets"][0]["id"], " ".join(trace["shipped"]["evaluation"]), " ".join(trace["newTopic"]["trainingAsShipped"]),
                     trace["practice"]["share"], trace["practice"]["tickets"], trace["practice"]["cutoff"], len(trace["practice"]["train"])) for trace in every]
        for one in range(3):
            for other in range(one + 1, 3):
                for which, value in enumerate(features[one]):
                    self.assertNotEqual(value, features[other][which], f"each further input is another set of tickets than the lesson's: {one}, {other}, {which}")
        self.assertEqual([(trace["share"], trace["cutoff"], f"{trace['tickets'][0]['id']}..{trace['tickets'][-1]['id']}", trace["newTopic"]["topic"], " ".join(trace["newTopic"]["tickets"]),
                           " ".join(trace["shipped"]["evaluation"]), " ".join(trace["byTime"]["evaluation"]),
                           f"{trace['practice']['share']} of {trace['practice']['tickets']}: {trace['practice']['cutoff']}, {len(trace['practice']['train'])}") for trace in every], [
            (0.75, "2026-03-23", "t01..t20", "passkey", "t16 t17 t19", "t16 t13 t04 t10 t08", "t16 t17 t18 t19 t20", "0.75 of 12: 2026-04-09, 8"),
            (0.5, "2026-05-18", "a1..d5", "outage", "d2 d3 d5", "c5 a5 c1 c3 d2 b1 c2 d4 a3 a2", "c1 c2 c3 c4 c5 d1 d2 d3 d4 d5", "0.6 of 10: 2026-06-04, 5"),
            (0.75, "2026-07-13", "h01..h20", "webhook", "h16 h17 h19 h20", "h16 h10 h18 h15 h05", "h16 h17 h18 h19 h20", "0.5 of 8: 2026-07-21, 2")])
        self.assertEqual([caption for _, _, caption in captions_of(derive_trace())], PUBLISHED_CAPTIONS, "the lesson's own captions are as before")
        self.assertEqual([[caption for _, _, caption in captions_of(trace)] for trace in traces], FURTHER_CAPTIONS)
        for trace in traces:
            for _, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, PACE)
                self.assertNotRegex(caption, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. Every limit refuses an input first."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (193, 193))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 25)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS), "every limit refuses an input first")
        # Where the two languages part, the limits refuse the input in both, or both draw it alike. True is the number 1
        # in Python and no number in JavaScript; JSON's 4.0 is a float in Python and the whole number 4 in JavaScript,
        # which holds whole numbers exactly only up to 2 ** 53 - 1; Python rounds a half to the even number, and the
        # model rounds as Python does; and a digit or a letter that is not ASCII is no digit or letter of the limits in
        # either.
        by_name = {name: data for name, data, _ in cases}
        self.assertEqual((True == 1, 4.0 == 4, round(14.5), round(15.5), float(2 ** 53) == float(2 ** 53 + 1)), (True, True, 14, 16, True))
        for name, key in (("a share of true, which Python counts as 1", "share"), ("a seed of true", "seed"), ("a seed of 4.0, which JSON reads as 4", None),
                          ("a seed of 9007199254740992, past what JavaScript holds exactly", "seed"),
                          ("a seed of 9007199254740991, the largest there can be, with the order the input carries", None),
                          ("a share of 0.725, whose cut of 14.5 rounds to the even 14", "held back"), ("a share of 0.775, whose cut of 15.5 rounds to the even 16", "held back"),
                          ("a share of 0.7250000000000001, whose cut rounds up to 15", None), ("a share of 0.7749999999999999, whose cut rounds down to 15", None),
                          ("an id with an Arabic-Indic digit", "id"), ("a day with an Arabic-Indic digit", "day"), ("a day without dashes, which Python's date would read", "day"),
                          ("a topic with a letter that is not ASCII", "topic"), ("a practice share of true", "practice share"),
                          ("a practice share of 0.125, with three decimals", "practice share"), ("practice ids with capitals, which sort before small letters", None)):
            self.assertEqual(limits_broken(by_name[name]), [key] if key else [], name)
        # The rows have room for 20 tiles in four weeks of five: the twentieth ends at 889 px, and a twenty-first would
        # start at 906, past the canvas at 900. An id of 3 characters written on its tile is 18.9 px wide at 0.6 em of
        # 10.5 px and keeps 4 px clear of each side of the 32 px tile, and one of 4, 25.2 px, would not. The label of the
        # new topic stands under the last week, at 717 px, and the one by time at the first ticket of evaluation: 27
        # characters from 717 end at 887.1, and 28 at 893.4. A line of 136 characters written from 28 px ends at 884.8,
        # within 889, and one of 137 at 891.1; the longest line of the totals drawn here has 136.
        em = 0.6 * 10.5
        self.assertEqual((tile_x(COUNT - 1) + 32, tile_x(COUNT), tile_x(MONDAYS[2])), (RIGHT, 906, 717))
        self.assertTrue(3 * em + 2 * 4 <= 32 < 4 * em + 2 * 4)
        self.assertEqual([round(value, 6) for value in (tile_x(15) + 27 * em, tile_x(15) + 28 * em, 28 + LONGEST_LINE * em, 28 + (LONGEST_LINE + 1) * em)], [887.1, 893.4, 884.8, 891.1])
        self.assertEqual((len(new_topic_label("a" * 14)), len(unseen_label("a" * 10))), (27, 27))
        self.assertEqual(max(len(totals_line(derive_trace(data))) for data in drawn.values()), LONGEST_LINE)
        for name, data in drawn.items():
            with self.subTest(name):
                trace = derive_trace(data)
                self.claims_hold(data, trace, name)
                self.assertTrue(all(len(caption) / seconds <= PACE for _, seconds, caption in captions_of(trace)), name)

    def test_every_count_the_limits_allow_is_drawn_and_every_other_is_refused(self):
        """Every set of the lesson's four weeks with the cutoff of the second, third or fourth week and as many tickets
        held back by the shuffle, ids of one to four characters, a new topic of one to sixteen letters on the last one
        to five tickets, and every choice of which of those the shuffle holds back, the rest of what it holds back being
        the earliest of the other tickets; and every practice run of two to twelve tickets, one, two or three on a day,
        with every share from 0.01 to 0.99: the limits draw exactly those worked out here, 93 sets and
        586 practices, and refuse every other. The captions of each are read at 60 characters a second at most.
        The node suite holds the model to the same counts."""
        own = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        others = ["refund", "login", "billing"]
        allowed = {"runs": 0, "practices": 0}
        swept = {"runs": 0, "practices": 0}
        fastest = 0
        longest = 0

        def identity(size, place):
            return [chr(97 + place), f"{'abcd'[place // 5]}{place % 5 + 1}", f"t{place + 1:02d}", f"t{place + 1:03d}"][size - 1]

        def shows_truthfully(data):
            worked = worked_out(data)
            shipped, by_time, new_topic, practice = worked["shipped"], worked["byTime"], worked["newTopic"], worked["practice"]
            topic = new_topic["topic"]
            line = (f"both splits hold back {len(by_time['evaluation'])} of {len(worked['tickets'])} tickets: "
                    f"{' '.join(shipped['evaluation'])} as shipped, and {' '.join(by_time['evaluation'])} by time")
            return (len(by_time["neverSeen"]) == 1 and [each["topic"] for each in worked["tickets"]].index(topic) >= 15
                    and tile_x(15) + len(f"a new topic: {topic}") * 0.6 * 10.5 <= RIGHT and tile_x(len(by_time["train"])) + len(f"{topic}: not in training") * 0.6 * 10.5 <= RIGHT
                    and shipped["fromThePast"] == len(shipped["evaluation"]) and new_topic["evaluationAsShipped"] == new_topic["tickets"][:1]
                    and len(new_topic["trainingAsShipped"]) >= 2 and not shipped["neverSeen"] and len(line) <= LONGEST_LINE
                    and 2 <= len(practice["train"]) < round(practice["tickets"] * practice["share"]))

        def check(data, allow, kind, what):
            nonlocal fastest, longest
            swept[kind] += 1
            self.assertEqual(limits_broken(data) == [], allow, what)
            if allow:
                allowed[kind] += 1
                trace = derive_trace(data)
                self.claims_hold(data, trace, what)
                fastest = max([fastest] + [len(caption) / seconds for _, seconds, caption in captions_of(trace)])
                longest = max(longest, len(totals_line(trace)))

        for week in (2, 3, 4):
            first = 5 * (week - 1)
            for size in range(1, 5):
                for letters in range(1, 17):
                    topic = "abcdefghijklmnop"[:letters]
                    for count in range(1, 6):
                        for held in range(2 ** count):
                            tickets = [{"id": identity(size, place), "day": each["day"], "topic": topic if place >= COUNT - count else others[place % 3]} for place, each in enumerate(own["tickets"])]
                            back = {place for place in range(COUNT - count, COUNT) if (held >> (place - COUNT + count)) & 1}
                            for place in range(COUNT):
                                if len(back) < COUNT - first and tickets[place]["topic"] != topic:
                                    back.add(place)
                            order = [place for place in range(COUNT) if place not in back] + [place for place in range(COUNT) if place in back]
                            data = {"share": first / 20, "seed": 4, "cutoff": tickets[first]["day"], "tickets": tickets, "shuffled": [tickets[place]["id"] for place in order],
                                    "practice": copy.deepcopy(own["practice"])}
                            shaped = 2 <= size <= 3 and letters >= 2
                            check(data, shaped and shows_truthfully(data), "runs", f"the cutoff of week {week}, ids of {size}, a topic of {letters} letters on the last {count}, held {held}")
        for count in range(2, 13):
            for per_day in (1, 2, 3):
                for hundredths in range(1, 100):
                    data = copy.deepcopy(own)
                    data["practice"] = {"share": hundredths / 100, "run": [{"id": f"p{place + 1:02d}", "day": f"2026-04-{6 + place // per_day:02d}"} for place in range(count)]}
                    place = round(count * (hundredths / 100))
                    check(data, 0 < place < count and shows_truthfully(data), "practices", f"a practice of {count}, {per_day} a day, a share of {hundredths / 100}")
        self.assertEqual(swept, {"runs": 11904, "practices": 3267})
        self.assertEqual((allowed, longest), ({"runs": 93, "practices": 586}, 123), "the counts allowed, and the longest line of the totals of the sweep")
        self.assertLessEqual(fastest, PACE)


if __name__ == "__main__":
    unittest.main()

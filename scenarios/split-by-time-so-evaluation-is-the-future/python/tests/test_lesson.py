"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every split by time is
compared with one made another way, without the date type
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import json
import random
import unittest
from datetime import date

from lesson_support import FIXTURES, PACKAGE, expected, ids_of, run_alone, run_source_alone, split_another_way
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


def derive_trace():
    """Everything the animation shows, from the real functions: the tickets
    in order of time, both splits with what each evaluation set knows of the
    past, the tickets of the new topic on either side of the shuffle, and
    the practice variation."""
    old_train, old_evaluation = split_shipped(TICKETS, SHARE, SEED)
    train, evaluation = split_by_time(TICKETS, CUTOFF)
    some = practice_answer.RUN
    cutoff = practice_answer.cutoff_for(some, practice_answer.SHARE)
    practice_train, practice_evaluation = practice_answer.split_by_time(some, cutoff)
    topic = never_seen(train, evaluation)[0]

    def of_the_topic(tickets):
        return [each["id"] for each in sorted(tickets, key=lambda each: (each["day"], each["id"])) if each["topic"] == topic]

    return {
        "tickets": [{"id": each["id"], "day": each["day"], "topic": each["topic"]} for each in TICKETS],
        "share": SHARE, "seed": SEED, "cutoff": CUTOFF,
        "shipped": {"train": ids_of(old_train), "evaluation": ids_of(old_evaluation),
                    "fromThePast": from_the_past(old_train, old_evaluation), "neverSeen": never_seen(old_train, old_evaluation)},
        "byTime": {"train": ids_of(train), "evaluation": ids_of(evaluation),
                   "fromThePast": from_the_past(train, evaluation), "neverSeen": never_seen(train, evaluation)},
        "newTopic": {"topic": topic, "tickets": of_the_topic(TICKETS), "evaluationAsShipped": of_the_topic(old_evaluation), "trainingAsShipped": of_the_topic(old_train)},
        "practice": {"share": practice_answer.SHARE, "tickets": len(some), "cutoff": cutoff, "half": practice_answer.cutoff_for(some, 0.5),
                     "train": ids_of(practice_train), "evaluation": ids_of(practice_evaluation)},
    }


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


if __name__ == "__main__":
    unittest.main()

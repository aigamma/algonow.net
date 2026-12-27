"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the tickets of the lesson and on small inputs made for one
purpose each. The same functions in a seeded world, where a training set
is built both ways, are measured in test_measurements.py."""
import contextlib
import io
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone
from trace_support import derive_trace
from as_of import practice_answer, starter
from as_of.solution import HISTORY, TICKETS, as_of, as_shipped, by_the_rule, counted, latest, report


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_eleven_tickets_and_the_tier_of_five_customers_over_time(self):
        days = [day for ticket, customer, day, escalated in TICKETS]
        self.assertEqual([len(TICKETS), sorted(HISTORY), [len(changes) for changes in HISTORY.values()], [changes[0][1] for changes in HISTORY.values()], days == sorted(days), sum(1 for ticket in TICKETS if ticket[3]),
                          all(changes == sorted(changes) for changes in HISTORY.values()), {len(day) for changes in HISTORY.values() for day, tier in changes} | {len(day) for day in days}, sorted({customer for ticket, customer, day, escalated in TICKETS})],
                         [11, ["acme", "birch", "cedar", "delta", "elm"], [2, 1, 2, 1, 2], ["standard"] * 5, True, 5, True, {10}, ["acme", "birch", "cedar", "delta", "elm"]],
                         "eleven tickets in the order of their days, five of them escalated; five customers who all begin as standard, three of whom are raised to priority; every day is ten characters long")

    def test_the_python_constructs_do_what_the_page_says(self):
        kept = None
        for number in [1, 4, 6, 9]:
            if number > 5:
                break
            kept = number
        counts = {}
        counts["a"] = [0, 0]
        counts["a"][0] += 1
        nothing, zero = None, 0
        self.assertEqual(["2026-03-09" < "2026-03-12" < "2026-10-01", "2026-3-9" < "2026-03-12", [10, 20, 30][-1], ("d", "t")[1], kept, nothing is None, zero is None, list(zip(["a", "b"], [1, 2])), counts, counts.get("b", [0, 0]), ", ".join(["t01", "t02"]), ", ".join([])],
                         [True, False, 30, "t", 4, True, False, [("a", 1), ("b", 2)], {"a": [1, 0]}, [0, 0], "t01, t02", ""],
                         "days with two digits for the month and the day compare as text in the order of time, and days without them do not; an index of -1 is the last item; a loop that stops with break keeps the last value before it; "
                         "is None asks for None and nothing else; zip walks two lists together; a list inside a dictionary can be changed in place")

    def test_latest_is_the_last_change_whatever_the_day(self):
        self.assertEqual([latest(HISTORY["acme"]), latest(HISTORY["birch"]), latest([("2026-01-01", "a"), ("2026-02-01", "b"), ("2026-03-01", "c")]), {customer: latest(changes) for customer, changes in HISTORY.items()}],
                         ["priority", "standard", "c", {"acme": "priority", "birch": "standard", "cedar": "priority", "delta": "standard", "elm": "priority"}], "the tier of today: three of the five customers are priority now")

    def test_as_of_is_the_last_change_before_the_day_and_none_when_there_is_no_earlier_one(self):
        three = [("2026-01-01", "a"), ("2026-02-01", "b"), ("2026-03-01", "c")]
        self.assertEqual([as_of(HISTORY["acme"], day) for day in ("2026-01-05", "2026-01-06", "2026-03-11", "2026-03-12", "2026-03-13", "2027-01-01")] + [[as_of(three, day) for day in ("2025-12-31", "2026-01-01", "2026-01-02", "2026-02-01", "2026-02-02", "2026-03-01", "2026-03-02")], as_of([], "2026-01-01"),
                          as_of(HISTORY["birch"], "2026-01-10"), as_of(HISTORY["birch"], "2026-01-09")],
                         [None, "standard", "standard", "standard", "priority", "priority", [None, None, "a", "a", "b", "b", "c"], None, "standard", None],
                         "a change does not count on its own day and counts from the day after; before that the old tier holds; with no earlier change the tier is not known, and that is None and never a later tier")

    def test_a_change_on_the_day_of_a_ticket_does_not_count(self):
        ticket, customer, day, escalated = TICKETS[7]
        with_the_day = [tier for changed, tier in HISTORY[customer] if changed <= day][-1]
        self.assertEqual([ticket, customer, day, escalated, HISTORY[customer][1], as_of(HISTORY[customer], day), with_the_day, by_the_rule(TICKETS)[7]], ["t08", "elm", "2026-03-30", True, ("2026-03-30", "priority"), "standard", "priority", ("t08", "standard", True)],
                         "elm was raised on the day of t08, after t08 had escalated: with the changes of the day itself the ticket would have the tier that it brought about")

    def test_as_of_never_takes_a_change_from_after_the_day(self):
        for ticket, customer, day, escalated in TICKETS:
            before = [change for change in HISTORY[customer] if change[0] < day]
            self.assertEqual(as_of(HISTORY[customer], day), before[-1][1] if before else None, ticket)
            self.assertEqual(as_of(HISTORY[customer], day), as_of(before, day), "what comes on the day or after it changes nothing")
            self.assertEqual(as_of(HISTORY[customer] + [("2027-01-01", "gone")], day), as_of(HISTORY[customer], day), "a change in the future changes nothing")

    def test_as_shipped_gives_every_ticket_the_tier_of_today(self):
        rows = as_shipped(TICKETS)
        self.assertEqual([[tier for ticket, tier, escalated in rows], [ticket for ticket, tier, escalated in rows] == [ticket[0] for ticket in TICKETS], [escalated for ticket, tier, escalated in rows] == [ticket[3] for ticket in TICKETS],
                          all(tier == latest(HISTORY[customer]) for (ticket, tier, escalated), (name, customer, day, flag) in zip(rows, TICKETS))],
                         [["standard", "priority", "priority", "standard", "priority", "priority", "standard", "priority", "priority", "standard", "priority"], True, True, True],
                         "all tickets of acme, cedar, and elm are priority tickets as shipped, whenever they were opened")

    def test_by_the_rule_gives_every_ticket_the_tier_from_before_its_day(self):
        rows = by_the_rule(TICKETS)
        self.assertEqual([[tier for ticket, tier, escalated in rows], [ticket for ticket, tier, escalated in rows] == [ticket[0] for ticket in TICKETS], [escalated for ticket, tier, escalated in rows] == [ticket[3] for ticket in TICKETS]],
                         [[None, "standard", "standard", "standard", "standard", "priority", "standard", "standard", "priority", "standard", "priority"], True, True],
                         "t01 was opened before the first record of delta, and its tier is not known; acme, cedar, and elm were standard when the tickets that escalated first were opened")

    def test_five_of_eleven_tickets_had_another_tier_then(self):
        other = [one[0] for one, two in zip(as_shipped(TICKETS), by_the_rule(TICKETS)) if one[1] != two[1]]
        self.assertEqual([other, [ticket[3] for ticket in TICKETS if ticket[0] in other]], [["t01", "t02", "t03", "t05", "t08"], [False, False, True, True, True]],
                         "the three tickets after which a customer was raised are among them: as shipped each of them has the tier that it brought about")

    def test_counted_gives_for_each_tier_the_tickets_that_escalated_and_all_tickets(self):
        self.assertEqual([counted(as_shipped(TICKETS)), counted(by_the_rule(TICKETS)), counted([]), counted([("a", "x", True), ("b", "x", True), ("c", "y", False)]), list(counted(by_the_rule(TICKETS)))],
                         [{"standard": [1, 4], "priority": [4, 7]}, {None: [0, 1], "standard": [4, 7], "priority": [1, 3]}, {}, {"x": [2, 2], "y": [0, 1]}, [None, "standard", "priority"]],
                         "as shipped 1 of 4 standard tickets and 4 of 7 priority tickets escalated; on the day it was 4 of 7 standard tickets and 1 of 3 priority tickets: the other way round")

    def test_report_prints_both_tiers_and_nothing_for_a_tier_that_is_not_known(self):
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            report(by_the_rule(TICKETS))
            report([("a", "standard", True)])
            report([])
        self.assertEqual(out.getvalue(), "  standard: 4 of 7 tickets escalated\n  priority: 1 of 3 tickets escalated\n  standard: 1 of 1 tickets escalated\n  priority: 0 of 0 tickets escalated\n"
                                         "  standard: 0 of 0 tickets escalated\n  priority: 0 of 0 tickets escalated\n")

    def test_inputs_are_not_modified(self):
        history = {customer: list(changes) for customer, changes in HISTORY.items()}
        tickets = list(TICKETS)
        as_shipped(TICKETS)
        counted(by_the_rule(TICKETS))
        as_of(HISTORY["acme"], "2026-03-01")
        latest(HISTORY["acme"])
        self.assertEqual([HISTORY, TICKETS], [history, tickets])


class PracticeVariation(unittest.TestCase):
    # The answer of the practice variation, as text: each wrong version below is this text with one part changed.
    ANSWER = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8").split("# --- answer begins ---\n")[1].split("# --- answer ends ---")[0].rstrip()

    def edited_starter(self, body):
        """The starter with its on_record replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def on_record(history, day):")
        end = source.index('if __name__ == "__main__":')
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        self.assertNotEqual(body, self.ANSWER)
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: on 2026-03-15 the record of acme still said standard, and not priority: the change was written down on 2026-03-20\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([[starter.on_record(starter.HISTORY[customer], day) for ticket, customer, day in starter.TICKETS], [starter.in_force(starter.HISTORY[customer], day) for ticket, customer, day in starter.TICKETS]],
                         [["standard", "standard", "priority", "priority", "trial", "priority", "priority", "trial", "priority"]] * 2, "as shipped the record is taken to have said what was in force")

    def test_starter_check_catches_a_version_that_looks_only_at_the_day_a_change_was_written_down(self):
        self.assertEqual(self.first_line_of(self.ANSWER.replace("        if began >= day:\n            break\n", "")),
                         "NOT OK: on 2026-02-14 cedar was standard, and not priority: the change was written down ahead and came into force on 2026-02-18", "a change that is planned ahead is on record before it is in force")

    def test_starter_check_catches_a_version_that_stops_at_a_change_that_was_written_down_later(self):
        self.assertEqual(self.first_line_of(self.ANSWER.replace("            continue", "            break")),
                         "NOT OK: on 2026-04-05 the record of elm said priority, and not standard: a change that was written down later is skipped, and the ones after it still count", "continue goes on with the next change, and break ends the search")

    def test_starter_check_catches_a_version_that_counts_a_change_on_the_day_it_was_written_down(self):
        self.assertEqual(self.first_line_of(self.ANSWER.replace("        if written >= day:", "        if written > day:")),
                         "NOT OK: on 2026-03-20 the record of acme said standard, and not priority: a change that is written down on the day itself does not count yet", "the day a change was written down is treated like the day it came into force")

    def test_starter_check_catches_a_version_that_takes_the_change_that_was_written_down_last(self):
        body = '''def on_record(history, day):
    best = None
    tier = None
    for began, value, written in history:
        if began < day and written < day and (best is None or written > best):
            best = written
            tier = value
    return tier'''
        self.assertEqual(self.first_line_of(body), "NOT OK: on 2026-04-12 the record of elm said priority, and not trial: the trial was written down last, but priority came into force after it")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def on_record(history, day):
    known = []
    for record in history:
        if record[0] < day and record[2] < day:
            known.append(record)
    if not known:
        return None
    return known[-1][1]'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"), "the changes that were known by the day, kept in a list, and the last of them")

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_what_the_record_said_on_the_day(self):
        module = practice_answer
        told = [[ticket, module.in_force(module.HISTORY[customer], day), module.on_record(module.HISTORY[customer], day)] for ticket, customer, day in module.TICKETS]
        elm = module.HISTORY["elm"]
        self.assertEqual([told, [module.on_record(elm, day) for day in ("2026-02-10", "2026-02-11", "2026-03-02", "2026-04-03", "2026-04-04", "2026-04-10", "2026-04-11", "2026-12-31")], module.on_record(module.HISTORY["acme"], "2026-03-20"),
                          module.on_record(module.HISTORY["acme"], "2026-03-21"), module.on_record(module.HISTORY["cedar"], "2026-02-18"), module.on_record(module.HISTORY["cedar"], "2026-02-19"), module.on_record([], "2026-01-01"),
                          module.on_record([("2026-01-01", "a", "2026-01-05")], "2026-01-03"), module.in_force([("2026-01-01", "a", "2026-01-05")], "2026-01-03")],
                         [[["t01", "standard", "standard"], ["t02", "standard", "standard"], ["t03", "priority", "priority"], ["t04", "priority", "standard"], ["t05", "trial", "standard"], ["t06", "priority", "priority"], ["t07", "priority", "priority"],
                           ["t08", "trial", "standard"], ["t09", "priority", "priority"]], [None, "standard", "standard", "standard", "priority", "priority", "priority", "priority"], "standard", "priority", "standard", "priority", None, None, "a"],
                         "the record of acme says priority from the day after it was written down, March 21; that of cedar from the day after the change came into force; the trial of elm was written down after priority had come into force, and is never what the record says; "
                         "a change that is not yet written down leaves the tier not known")
        history = {customer: list(changes) for customer, changes in module.HISTORY.items()}
        module.on_record(module.HISTORY["elm"], "2026-04-05")
        self.assertEqual(module.HISTORY, history)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        self.assertEqual([answer.count("# --- answer begins ---"), answer.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer, "import sys", "# --- answer begins ---"), segment(source, "import sys", "def on_record(history, day):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        for module in (starter, practice_answer):
            self.assertEqual([len(module.TICKETS), sorted(module.HISTORY), [module.in_force(module.HISTORY["acme"], day) for day in ("2026-01-05", "2026-01-06", "2026-03-12", "2026-03-13")],
                              [module.in_force([(day, tier, day) for day, tier in HISTORY[customer]], when) for ticket, customer, when, escalated in TICKETS]],
                             [9, ["acme", "cedar", "elm"], [None, "standard", "standard", "priority"], [tier for ticket, tier, escalated in by_the_rule(TICKETS)]], "in_force of the practice file is as_of of the worked example, for changes with three parts")


class AnimationFixtures(unittest.TestCase):
    def test_tiers_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "tiers.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"history": {customer: [list(change) for change in changes] for customer, changes in HISTORY.items()}, "tickets": [list(ticket) for ticket in TICKETS],
                                "practice": {"history": {customer: [list(change) for change in changes] for customer, changes in starter.HISTORY.items()}, "tickets": [list(ticket) for ticket in starter.TICKETS]}})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), json.loads(json.dumps(trace)))
        self.assertEqual([trace["customers"], trace["shipped"], trace["rule"], trace["other"], trace["unknown"], trace["rows"][0], trace["rows"][2], trace["practice"]["shipped"]["other"], trace["practice"]["answer"]["other"], trace["practice"]["answer"]["rows"][3]],
                         [["acme", "birch", "cedar", "delta", "elm"], {"standard": [1, 4], "priority": [4, 7]}, {"not known": [0, 1], "standard": [4, 7], "priority": [1, 3]}, ["t01", "t02", "t03", "t05", "t08"], ["t01"],
                          {"ticket": "t01", "customer": "delta", "day": "2026-01-28", "escalated": False, "shipped": "standard", "rule": "not known"},
                          {"ticket": "t03", "customer": "cedar", "day": "2026-02-14", "escalated": True, "shipped": "priority", "rule": "standard"}, [], ["t04", "t05", "t08"], ["t04", "acme", "2026-03-15", "priority", "standard"]])


if __name__ == "__main__":
    unittest.main()

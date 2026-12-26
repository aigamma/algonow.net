"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every rule and every count is
compared with one made another way, with a Counter (lesson_support.py). The
seeded property checks and the measurement of what shipped live beside this
file in test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, right_another_way, rule_another_way, run_alone, run_source_alone
from label_leak import practice_answer, starter
from label_leak.solution import LABEL, LIMIT, RECORDS, fields_shipped, labels_of, leak_report, majority, right, rule_from, suspects

FIT = RECORDS[0::2]
HELD = RECORDS[1::2]
FIELDS = ["id", "channel", "plan", "resolved_by", "incident_id"]
REPORT = [("resolved_by", 7), ("plan", 6), ("channel", 5), ("id", 5), ("incident_id", 5)]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_sixteen_tickets_with_five_fields_and_a_label(self):
        self.assertEqual([len(RECORDS), LABEL, LIMIT, {tuple(record) for record in RECORDS}], [16, "escalated", 0.8, {("id", "channel", "plan", "resolved_by", "incident_id", "escalated")}])
        self.assertEqual([record["id"] for record in RECORDS], [f"t{number:02d}" for number in range(1, 17)])
        self.assertEqual([labels_of(RECORDS).count("yes"), labels_of(FIT).count("yes"), labels_of(HELD).count("yes"), len(FIT), len(HELD)], [6, 3, 3, 8, 8])
        self.assertEqual([record["id"] for record in RECORDS if record["incident_id"] != ""], [record["id"] for record in RECORDS if record[LABEL] == "yes"], "an incident is on file for the escalated tickets, and for no other")
        self.assertEqual(len({record["incident_id"] for record in RECORDS if record["incident_id"] != ""}), 6, "and every incident has an id of its own")
        self.assertEqual([record["id"] for record in RECORDS if (record["resolved_by"] == "engineer") != (record[LABEL] == "yes")], ["t08"], "one escalated ticket was closed by an agent")

    def test_a_slice_with_a_step_takes_every_second_item_and_setdefault_groups(self):
        items = ["a", "b", "c", "d", "e"]
        even = items[0::2]
        even.append("z")
        self.assertEqual([items[0::2], items[1::2], items, [][0::2], [record["id"] for record in FIT][:3], [record["id"] for record in HELD][:3]], [["a", "c", "e"], ["b", "d"], ["a", "b", "c", "d", "e"], [], ["t01", "t03", "t05"], ["t02", "t04", "t06"]],
                         "a slice is a new list: the first, the third, and the fifth item, or the second and the fourth")
        seen = {}
        for value, label in [("agent", "no"), ("engineer", "yes"), ("agent", "yes")]:
            seen.setdefault(value, []).append(label)
        counts = {}
        for label in ["no", "yes", "no"]:
            counts[label] = counts.get(label, 0) + 1
        names = []
        for name in {"id": 1, "plan": 2, "escalated": 3}:
            names.append(name)
        rows = sorted([("id", 5), ("plan", 6), ("channel", 5)], key=lambda row: (-row[1], row[0]))
        self.assertEqual([seen, counts, {"agent": "no"}.get("robot", "no"), sorted({"yes": 1, "no": 2}), names, rows, dict(rows)["id"], ", ".join(["id", "plan"]), 7 / 8 > 0.8, 6 / 8 > 0.8],
                         [{"agent": ["no", "yes"], "engineer": ["yes"]}, {"no": 2, "yes": 1}, "no", ["no", "yes"], ["id", "plan", "escalated"], [("plan", 6), ("channel", 5), ("id", 5)], 5, "id, plan", True, False])
        self.assertEqual([f"{'plan':<13}|", f"{3:<8}|"], ["plan         |", "3       |"])

    def test_majority_gives_the_most_frequent_label_and_of_several_the_first_in_the_alphabet(self):
        self.assertEqual([majority(["no", "yes", "no"]), majority(["yes", "no", "yes"]), majority(["yes"]), majority(labels_of(FIT)), majority(labels_of(RECORDS))], ["no", "yes", "yes", "no", "no"])
        self.assertEqual([majority(["yes", "no"]), majority(["no", "yes"]), majority(["b", "c", "a", "c", "a"])], ["no", "no", "a"], "equally often: the first in the alphabet, whatever the order")
        self.assertIsNone(majority([]), "nothing has no majority")

    def test_rule_from_gives_each_value_the_label_it_most_often_goes_with(self):
        self.assertEqual(rule_from(FIT, "resolved_by"), {"agent": "no", "engineer": "yes"})
        self.assertEqual(rule_from(FIT, "plan"), {"free": "no", "team": "yes", "pro": "no"}, "two of the three pro tickets were not escalated")
        self.assertEqual(rule_from(FIT, "channel"), {"email": "no", "web": "no", "chat": "no"}, "one chat ticket each way: the first label in the alphabet")
        self.assertEqual(rule_from(FIT, "id"), {record["id"]: record[LABEL] for record in FIT}, "an id is its own rule")
        for records in (FIT, HELD, RECORDS, RECORDS[:5], []):
            for field in FIELDS:
                self.assertEqual(rule_from(records, field), rule_another_way(records, field, LABEL), field)

    def test_right_counts_what_a_rule_gets_right_and_a_new_value_gets_the_fallback(self):
        rule = rule_from(FIT, "resolved_by")
        self.assertEqual([right(rule, HELD, "resolved_by", "no"), right(rule, FIT, "resolved_by", "no"), right(rule, [], "resolved_by", "no")], [7, 8, 0])
        ids = rule_from(FIT, "id")
        self.assertEqual([right(ids, HELD, "id", "no"), right(ids, HELD, "id", "yes"), right(ids, FIT, "id", "no")], [5, 3, 8], "every held back id is new: the count is the count of the fallback")
        self.assertEqual([right({}, HELD, "plan", "no"), right({"team": "yes"}, HELD, "plan", "no"), right({"team": "no", "pro": "yes", "free": "yes"}, HELD, "plan", "no")], [5, 6, 2])

    def test_the_report_scores_each_field_on_tickets_that_did_not_make_its_rule(self):
        self.assertEqual(leak_report(FIT, HELD, FIELDS), REPORT)
        for field, count in REPORT:
            self.assertEqual(count, right_another_way(FIT, HELD, field, LABEL), field)
        self.assertEqual(leak_report(FIT, HELD, list(reversed(FIELDS))), REPORT, "the best first, and of equal fields the first in the alphabet, whatever order they came in")
        self.assertEqual(dict(leak_report(FIT, FIT, FIELDS)), {"id": 8, "incident_id": 8, "resolved_by": 8, "plan": 7, "channel": 5}, "scored on the tickets that made the rules, an id is never wrong: that is why tickets are held back")
        self.assertEqual([leak_report(FIT, HELD, []), leak_report(FIT, HELD, ["plan"]), leak_report(HELD, FIT, ["resolved_by"])], [[], [("plan", 6)], [("resolved_by", 8)]])
        self.assertEqual(leak_report([{"plan": "free", "escalated": "yes"}], [{"plan": "team", "escalated": "no"}, {"plan": "team", "escalated": "yes"}, {"plan": "pro", "escalated": "no"}], ["plan"]), [("plan", 1)],
                         "the fallback is the most frequent label of the tickets that make the rules, and not of the ones that are held back")

    def test_what_shipped_takes_every_field_but_the_label_as_a_feature(self):
        self.assertEqual(fields_shipped(RECORDS), FIELDS, "in the order of the export")
        self.assertEqual([fields_shipped([{"escalated": "no", "words": 12}]), fields_shipped([{"escalated": "yes"}])], [["words"], []])

    def test_suspects_are_the_fields_that_are_right_more_often_than_the_limit(self):
        self.assertEqual([suspects(REPORT, 8, 0.8), suspects(REPORT, 8, 0.7), suspects(REPORT, 8, 0.5), suspects(REPORT, 8, 0.99)], [["resolved_by"], ["resolved_by", "plan"], [name for name, count in REPORT], []])
        self.assertEqual([suspects(REPORT, 8, 0.875), suspects(REPORT, 8, 0.874), suspects([], 8, 0.8), suspects(REPORT, 0, 0.8)], [[], ["resolved_by"], [], []], "at the limit is not above it, and with nothing held back nothing can be said")

    def test_the_check_has_its_limits(self):
        report = dict(leak_report(FIT, HELD, FIELDS))
        self.assertEqual([report["incident_id"], report["id"], labels_of(HELD).count("no")], [5, 5, 5], "a field of ids does no better than the fallback, even when it is filled only for one label")
        copied = [dict(record, outcome=record[LABEL].upper()) for record in RECORDS]
        self.assertEqual(leak_report(copied[0::2], copied[1::2], ["outcome"]), [("outcome", 8)], "the label under another name is never wrong")
        self.assertEqual(suspects(REPORT, 8, 0.7), ["resolved_by", "plan"], "with a low limit an honest field is named as well: a flag is a question, and not a verdict")
        self.assertEqual([leak_report(FIT[:1], HELD, ["plan"]), leak_report([], HELD, ["plan"])], [[("plan", 5)], [("plan", 0)]], "with one ticket, or none, to make a rule, the count says nothing about the field")

    def test_labels_of_gives_the_labels_in_order(self):
        self.assertEqual([labels_of(RECORDS[:4]), labels_of([]), labels_of(HELD)], [["no", "no", "yes", "yes"], [], ["no", "yes", "no", "yes", "no", "yes", "no", "no"]])

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(RECORDS)
        fit = RECORDS[0::2]
        held = RECORDS[1::2]
        fields = fields_shipped(RECORDS)
        report = leak_report(fit, held, fields)
        report.append(("changed", 0))
        rule_from(fit, "plan")["free"] = "changed"
        suspects(report, 8, LIMIT)
        self.assertEqual([RECORDS, fields, leak_report(fit, held, fields), rule_from(fit, "plan")["free"]], [before, FIELDS, REPORT, "no"], "every call builds new lists and dictionaries")


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its presence replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def presence(records, field):")
        end = source.index('if __name__ == "__main__":')
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: as filled or empty, incident_id is right for all 8 of the tickets that are held back; got 5\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertIs(starter.presence(RECORDS, "incident_id"), RECORDS, "as shipped the records are handed back as they are")

    def test_starter_check_catches_a_version_that_takes_an_empty_text_for_a_value(self):
        body = '''def presence(records, field):
    out = []
    for record in records:
        copy = dict(record)
        copy[field] = record[field] is not None
        out.append(copy)
    return out'''
        self.assertEqual(self.first_line_of(body), "NOT OK: as filled or empty, incident_id is right for all 8 of the tickets that are held back; got 5")

    def test_starter_check_catches_a_version_that_changes_the_records_it_is_handed(self):
        body = '''def presence(records, field):
    for record in records:
        record[field] = record[field] is not None and record[field] != ""
    return records'''
        self.assertEqual(self.first_line_of(body), "NOT OK: the records that are handed in stay as they are: the third ticket has the incident i-311; got True")

    def test_starter_check_catches_a_version_that_takes_the_number_zero_for_nothing(self):
        body = '''def presence(records, field):
    out = []
    for record in records:
        copy = dict(record)
        copy[field] = bool(record[field])
        out.append(copy)
    return out'''
        self.assertEqual(self.first_line_of(body), "NOT OK: the number 0 is a value, and None is not; got [False, False]")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def presence(records, field):
    out = []
    for record in records:
        there = True
        if record[field] is None or record[field] == "":
            there = False
        out.append({**record, field: there})
    return out'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_turns_one_field_into_filled_or_empty_and_leaves_the_rest(self):
        answer = practice_answer.presence
        self.assertEqual(practice_answer.RECORDS, RECORDS, "the practice has the tickets of the worked example")
        before = copy.deepcopy(RECORDS)
        marked = answer(RECORDS, "incident_id")
        self.assertEqual([[record["incident_id"] for record in marked], RECORDS], [[record[LABEL] == "yes" for record in RECORDS], before], "True for the six tickets with an incident, and the tickets that were handed in are as they were")
        for record, new in zip(RECORDS, marked):
            self.assertIsNot(record, new, "every record is a new dictionary")
            self.assertEqual([{key: value for key, value in new.items() if key != "incident_id"}, list(new)], [{key: value for key, value in record.items() if key != "incident_id"}, list(record)], "every other field is as it was, in the same order")
        values = [0, 0.0, "0", " ", False, [], "", None, "i-311"]
        self.assertEqual([record["x"] for record in answer([{"x": value} for value in values], "x")], [True, True, True, True, True, True, False, False, True], "only an empty text and None are empty")
        fit = answer(FIT, "incident_id")
        held = answer(HELD, "incident_id")
        self.assertEqual([rule_from(fit, "incident_id"), right(rule_from(fit, "incident_id"), held, "incident_id", "no"), right(rule_from(FIT, "incident_id"), HELD, "incident_id", "no")], [{False: "no", True: "yes"}, 8, 5])
        self.assertEqual([leak_report(fit, held, FIELDS)[:2], suspects(leak_report(fit, held, FIELDS), 8, LIMIT)], [[("incident_id", 8), ("resolved_by", 7)], ["incident_id", "resolved_by"]], "as filled or empty the field stands first in the report")
        self.assertEqual(answer([], "incident_id"), [])

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def presence(records, field):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        self.assertEqual(segment(source, 'LABEL = "escalated"', "def presence("), segment(text, 'LABEL = "escalated"', "def fields_shipped("), "the practice has the tickets and the functions of the worked example")
        self.assertIn('    they are."""\n    return records\n', source)


def derive_trace():
    """Everything the animation shows, from the real functions: the ids
    and the labels of the tickets that are held back, the fallback and
    what it gets right, and for each field in the order of the report its
    rule, the value and the answer for every held back ticket, its count,
    and whether it is above the limit; and the practice variation."""
    fit = RECORDS[0::2]
    held = RECORDS[1::2]
    fields = fields_shipped(RECORDS)
    fallback = majority(labels_of(fit))
    report = leak_report(fit, held, fields)
    flagged = suspects(report, len(held), LIMIT)
    rows = []
    for field, count in report:
        rule = rule_from(fit, field)
        rows.append({"field": field, "rule": rule, "values": [record[field] for record in held], "answers": [rule.get(record[field], fallback) for record in held], "right": count, "flagged": field in flagged})
    marked = practice_answer.presence(fit, "incident_id")
    as_filled = right(rule_from(marked, "incident_id"), practice_answer.presence(held, "incident_id"), "incident_id", fallback)
    return {"label": LABEL, "limit": LIMIT, "fallback": fallback, "guess": labels_of(held).count(fallback), "made": len(fit), "ids": [record["id"] for record in held], "labels": labels_of(held),
            "shipped": fields, "fields": rows, "practice": {"field": "incident_id", "byValue": dict(report)["incident_id"], "asFilled": as_filled}}


class AnimationFixtures(unittest.TestCase):
    def test_tickets_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"label": LABEL, "limit": LIMIT, "records": RECORDS})
        self.assertEqual(list(data["records"][0]), ["id", "channel", "plan", "resolved_by", "incident_id", "escalated"], "the fields in the order of the file")

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([[(row["field"], row["right"], row["flagged"]) for row in trace["fields"]], trace["practice"], trace["guess"]],
                         [[("resolved_by", 7, True), ("plan", 6, False), ("channel", 5, False), ("id", 5, False), ("incident_id", 5, False)], {"field": "incident_id", "byValue": 5, "asFilled": 8}, 5])
        for row in trace["fields"]:
            self.assertEqual(row["right"], sum(1 for answer, label in zip(row["answers"], trace["labels"]) if answer == label))


if __name__ == "__main__":
    unittest.main()

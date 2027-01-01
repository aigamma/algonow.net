"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every table of counts is
compared with one found another way, from one flat list with a verdict for
every field of every record (lesson_support.py). The last pin the page's
animation, its further inputs and the limits of what it can draw. The seeded
property checks and the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import datetime
import json
import math
import re
import unittest
from decimal import ROUND_HALF_UP, Decimal
from fractions import Fraction

from lesson_support import FIXTURES, PACKAGE, counts_another_way, expected, run_alone, run_source_alone, shares_another_way, verdicts
from field_scores import practice_answer
from field_scores.solution import EXPECTED, EXTRACTED, FIELDS, by_field, exact_shipped, totals

TABLE = {"vendor": {"right": 6, "wrong": 0, "missing": 0}, "date": {"right": 2, "wrong": 4, "missing": 0}, "total": {"right": 5, "wrong": 1, "missing": 0},
         "currency": {"right": 6, "wrong": 0, "missing": 0}, "order": {"right": 4, "wrong": 0, "missing": 2}}


def changed(records, place, **fields):
    """A copy of the records with some fields of one record changed; None takes a field away."""
    out = copy.deepcopy(records)
    for field, value in fields.items():
        if value is None:
            out[place].pop(field, None)
        else:
            out[place][field] = value
    return out


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_six_invoices_and_what_an_extractor_made_of_them(self):
        self.assertEqual([len(EXPECTED), len(EXTRACTED), FIELDS], [6, 6, ["vendor", "date", "total", "currency", "order"]])
        self.assertTrue(all(list(record) == FIELDS for record in EXPECTED), "every expected record has the five fields")
        differ = [[field for field in FIELDS if EXTRACTED[place].get(field) != EXPECTED[place][field]] for place in range(6)]
        self.assertEqual(differ, [["date"], ["date"], ["date", "order"], ["date"], ["order"], ["total"]])
        self.assertEqual([place + 1 for place in range(6) if "order" not in EXTRACTED[place]], [3, 5])
        self.assertEqual([sorted(set(EXTRACTED[place]) - set(FIELDS)) for place in range(6)], [[], [], [], ["terms"], [], []])
        self.assertEqual([EXPECTED[5]["total"], EXTRACTED[5]["total"]], ["745.00", "754.00"], "two digits changed places")

    def test_the_date_is_wrong_whenever_the_day_could_be_a_month(self):
        for place in range(6):
            year, month, day = EXPECTED[place]["date"].split("-")
            swapped = f"{year}-{day}-{month}"
            if int(day) <= 12:
                self.assertEqual(EXTRACTED[place]["date"], swapped, f"record {place + 1}: day and month have changed places")
            else:
                self.assertEqual(EXTRACTED[place]["date"], EXPECTED[place]["date"], f"record {place + 1}: a day above 12 cannot be taken for a month")
        self.assertEqual([int(record["date"].split("-")[2]) <= 12 for record in EXPECTED], [True, True, True, True, False, False])

    def test_a_set_takes_another_away_and_two_dictionaries_are_equal_field_for_field(self):
        self.assertEqual(set({"vendor": 1, "terms": 2}) - set(["vendor", "date"]), {"terms"}, "the keys of a dictionary, less the fields that are expected")
        self.assertEqual({"a": 1, "b": 2}, {"b": 2, "a": 1}, "the order of the keys does not matter")
        self.assertNotEqual({"a": 1, "b": 2}, {"a": 1})
        self.assertNotEqual({"a": 1}, {"a": 1, "c": 3}, "one field more is another dictionary")
        self.assertIs("order" in {"vendor": "x"}, False)
        counts = {"date": {"right": 0}}
        counts["date"]["right"] += 1
        self.assertEqual(counts, {"date": {"right": 1}}, "a dictionary in a dictionary is reached with two pairs of brackets")
        right = wrong = 0
        right += 2
        self.assertEqual([right, wrong], [2, 0], "two names started at once are still two numbers")
        self.assertEqual(f"{100 * 23 / 29:.1f}|{100 * 0 / 6:.0f}|{'date':<10}|{4:>7}|", "79.3|0|date      |      4|")

    def test_what_shipped_counts_the_records_that_match_in_every_field(self):
        self.assertEqual(exact_shipped(EXPECTED, EXTRACTED), 0)
        self.assertEqual(exact_shipped(EXPECTED, EXPECTED), 6)
        self.assertEqual(exact_shipped(EXPECTED, changed(EXPECTED, 2, total="1.00")), 5)
        self.assertEqual(exact_shipped(EXPECTED, changed(EXPECTED, 2, order=None)), 5, "a field that is left out makes the record wrong")
        self.assertEqual(exact_shipped(EXPECTED, changed(EXPECTED, 2, terms="net 30")), 5, "and so does a field that nobody expects")
        self.assertEqual(exact_shipped([], []), 0)

    def test_by_field_counts_right_wrong_and_missing_for_every_field(self):
        counts, made_up = by_field(EXPECTED, EXTRACTED, FIELDS)
        self.assertEqual([counts, made_up], [TABLE, 1])
        self.assertEqual(list(counts), FIELDS, "the fields in the order they were given")
        for field in FIELDS:
            self.assertEqual(sum(counts[field].values()), 6, "every record gets one verdict for every field")
        perfect, none = by_field(EXPECTED, EXPECTED, FIELDS)
        self.assertEqual([perfect, none], [{field: {"right": 6, "wrong": 0, "missing": 0} for field in FIELDS}, 0])
        empty, extra = by_field(EXPECTED, [{} for _ in EXPECTED], FIELDS)
        self.assertEqual([empty, extra], [{field: {"right": 0, "wrong": 0, "missing": 6} for field in FIELDS}, 0])
        self.assertEqual(by_field([], [], FIELDS), ({field: {"right": 0, "wrong": 0, "missing": 0} for field in FIELDS}, 0))
        self.assertEqual(by_field(EXPECTED, changed(EXPECTED, 0, terms="x", note="y"), FIELDS)[1], 2, "two fields that nobody expects, in one record")
        self.assertEqual(by_field(EXPECTED, EXTRACTED, ["date"]), ({"date": TABLE["date"]}, 23), "asked about one field only, every other field counts as made up")

    def test_every_table_is_the_one_that_a_flat_list_of_verdicts_gives(self):
        cases = [EXTRACTED, EXPECTED, changed(EXTRACTED, 0, vendor=None, total=None), changed(EXTRACTED, 4, note="x", date="2026-01-01"), [{} for _ in EXPECTED]]
        for got in cases:
            self.assertEqual(by_field(EXPECTED, got, FIELDS), counts_another_way(EXPECTED, got, FIELDS))
            precision, recall = totals(*by_field(EXPECTED, got, FIELDS))
            other = shares_another_way(EXPECTED, got, FIELDS)
            self.assertAlmostEqual(precision, other[0])
            self.assertAlmostEqual(recall, other[1])

    def test_totals_gives_the_share_of_what_was_extracted_and_of_what_was_expected(self):
        precision, recall = totals(*by_field(EXPECTED, EXTRACTED, FIELDS))
        self.assertAlmostEqual(precision, 23 / 29)
        self.assertAlmostEqual(recall, 23 / 30)
        self.assertEqual(totals(*by_field(EXPECTED, EXPECTED, FIELDS)), (1.0, 1.0))
        self.assertEqual(totals(*by_field(EXPECTED, [{} for _ in EXPECTED], FIELDS)), (0.0, 0.0), "nothing was extracted: a share of nothing is given as 0.0")
        self.assertEqual(totals(*by_field([], [], FIELDS)), (0.0, 0.0), "and nothing was expected")
        self.assertEqual(totals({"x": {"right": 3, "wrong": 1, "missing": 0}}, 0), (0.75, 0.75))

    def test_a_field_that_is_made_up_costs_precision_and_one_that_is_left_out_costs_recall(self):
        more = totals(*by_field(EXPECTED, changed(EXPECTED, 0, terms="net 30"), FIELDS))
        self.assertEqual([round(more[0], 4), more[1]], [round(30 / 31, 4), 1.0], "one field too many: precision falls, recall does not")
        fewer = totals(*by_field(EXPECTED, changed(EXPECTED, 0, order=None), FIELDS))
        self.assertEqual([fewer[0], round(fewer[1], 4)], [1.0, round(29 / 30, 4)], "one field left out: recall falls, precision does not")
        wrong = totals(*by_field(EXPECTED, changed(EXPECTED, 0, order="PO-0"), FIELDS))
        self.assertEqual([round(wrong[0], 4), round(wrong[1], 4)], [round(29 / 30, 4), round(29 / 30, 4)], "one field wrong: both fall")

    def test_what_shipped_cannot_tell_one_wrong_field_from_five(self):
        one_wrong = [dict(record, date="2000-01-01") for record in EXPECTED]
        all_wrong = [{field: "?" for field in FIELDS} for record in EXPECTED]
        self.assertEqual([exact_shipped(EXPECTED, one_wrong), exact_shipped(EXPECTED, all_wrong)], [0, 0], "the same 0 of 6")
        self.assertEqual([totals(*by_field(EXPECTED, one_wrong, FIELDS))[1], totals(*by_field(EXPECTED, all_wrong, FIELDS))[1]], [0.8, 0.0], "four fields in five, against none")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy([EXPECTED, EXTRACTED, FIELDS])
        exact_shipped(EXPECTED, EXTRACTED)
        totals(*by_field(EXPECTED, EXTRACTED, FIELDS))
        self.assertEqual([EXPECTED, EXTRACTED, FIELDS], before)
        self.assertIsNot(by_field(EXPECTED, EXTRACTED, FIELDS)[0], by_field(EXPECTED, EXTRACTED, FIELDS)[0])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its same replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def same(field, want, got):")
        end = starter.index("def by_field(expected, extracted, fields):")
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def version(self, inside, otherwise="want == got", test='field == "total"'):
        return f'def same(field, want, got):\n    if {test}:\n{inside}\n    return {otherwise}'

    NUMBER = '        try:\n            return float(got.replace(",", "")) == float(want.replace(",", ""))\n        except ValueError:\n            return False'
    AS_NUMBER = "NOT OK: 1,200.00 is the amount 1200.00 with a comma between the thousands, and 86.4 is the amount 86.40: a total is compared as a number"
    NOT_SAME = "NOT OK: 754.00 is not the amount 745.00: two totals are the same only when the numbers are"
    NO_NUMBER = "NOT OK: a total that is no number at all, such as n/a, is simply wrong: catch the ValueError that float raises"
    COUNTS_RIGHT = "NOT OK: a total that is no number at all, such as n/a, is wrong, not right"
    AS_TEXT = "NOT OK: the other fields are still compared as text: Northwind is Northwind, and EUR is not USD"

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), self.AS_NUMBER + "\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_the_answer_as_built_here_passes_the_checks(self):
        result = run_source_alone(self.edited_starter(self.version(self.NUMBER)))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_starter_check_catches_a_version_that_only_takes_the_commas_out(self):
        self.assertEqual(self.first_line_of(self.version('        return got.replace(",", "") == want.replace(",", "")')), self.AS_NUMBER, "86.4 and 86.40 are the same number and not the same text")

    def test_starter_check_catches_a_version_that_calls_every_total_right(self):
        self.assertEqual(self.first_line_of(self.version("        return True")), self.NOT_SAME)

    def test_starter_check_catches_a_version_that_does_not_catch_the_error(self):
        self.assertEqual(self.first_line_of(self.version('        return float(got.replace(",", "")) == float(want.replace(",", ""))')), self.NO_NUMBER)

    def test_starter_check_catches_a_version_that_calls_a_total_right_when_it_is_no_number(self):
        self.assertEqual(self.first_line_of(self.version(self.NUMBER.replace("return False", "return True"))), self.COUNTS_RIGHT)

    def test_starter_check_catches_a_version_that_reads_every_field_as_a_number(self):
        self.assertEqual(self.first_line_of(self.version(self.NUMBER, test="True")), self.AS_TEXT)

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def same(field, want, got):
    if field != "total":
        return want == got
    cents = []
    for text in (want, got):
        text = text.replace(",", "")
        whole, dot, part = text.partition(".")
        if not (whole + part).isdigit():
            return False
        cents.append(int(whole or "0") * 100 + int((part + "00")[:2]))
    return cents[0] == cents[1]'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_compares_a_total_as_a_number_and_every_other_field_as_text(self):
        same = practice_answer.same
        for want, got, verdict in (("1200.00", "1,200.00", True), ("86.40", "86.4", True), ("2310.50", "2,310.5", True), ("1200.00", "1200", True), ("745.00", "754.00", False),
                                   ("745.00", "n/a", False), ("745.00", "", False), ("0.00", "0", True), ("59.90", "59.99", False), ("1200.00", "1.200,00", False),
                                   ("1,200.00", "1200", True), ("n/a", "745.00", False)):
            self.assertIs(same("total", want, got), verdict, (want, got))
        for field, want, got, verdict in (("vendor", "Northwind", "Northwind", True), ("vendor", "Northwind", "northwind", False), ("currency", "EUR", "USD", False),
                                          ("order", "PO-1041", "PO-1041", True), ("date", "2026-03-02", "2026-02-03", False), ("order", "1,200", "1200", False)):
            self.assertIs(same(field, want, got), verdict, (field, want, got))
        self.assertEqual([practice_answer.EXPECTED, practice_answer.FIELDS], [EXPECTED, FIELDS], "the practice has the expected records of the worked example")
        self.assertEqual([[record["total"] for record in practice_answer.EXTRACTED], [record["total"] for record in EXTRACTED]],
                         [["1,200.00", "86.4", "430.00", "59.90", "2,310.50", "754.00"], ["1200.00", "86.40", "430.00", "59.90", "2310.50", "754.00"]])
        counts, made_up = practice_answer.by_field(EXPECTED, practice_answer.EXTRACTED, FIELDS)
        self.assertEqual([counts, made_up], [TABLE, 1], "with totals compared as numbers, the table is that of the worked example")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def same(field, want, got):"))
        self.assertEqual(segment(answer, "def by_field(expected, extracted, fields):"), segment(starter, "def by_field(expected, extracted, fields):"))
        self.assertEqual(segment(starter, "FIELDS = [", "EXTRACTED = ["), segment(text, "FIELDS = [", "EXTRACTED = ["), "the practice has the expected records of the worked example")
        worked = segment(text, "def by_field(expected, extracted, fields):", "def totals(counts, made_up):")
        moved = worked.replace("            elif got[field] == want[field]:\n", "            elif same(field, want[field], got[field]):\n")
        self.assertNotEqual(worked, moved)
        self.assertEqual(segment(starter, "def by_field(expected, extracted, fields):", 'if __name__ == "__main__":').rstrip("\n"), moved.rstrip("\n"), "its by_field is the worked one, with the comparison moved into same")
        self.assertIn('    """Your change goes here. As shipped every field is compared as text."""\n    return want == got\n', starter)


def derive_trace(data=None):
    """Everything the animation shows, from the real functions: a verdict for
    every field of every record, the table of counts, what shipped, the two
    shares, and the practice variation. Of the lesson's own records, or of any
    input of the same fields, whose expected, extracted and practice records
    the real functions are given in place of the lesson's."""
    if data is None:
        fields, expected, extracted, practice = FIELDS, EXPECTED, EXTRACTED, practice_answer.EXTRACTED
    else:
        fields, expected, extracted, practice = data["fields"], data["expected"], data["extracted"], data["practice"]["extracted"]
    counts, made_up = by_field(expected, extracted, fields)
    precision, recall = totals(counts, made_up)
    records = []
    for place in range(len(expected)):
        want, got = expected[place], extracted[place]
        verdict = {}
        for field in fields:
            verdict[field] = "missing" if field not in got else ("right" if got[field] == want[field] else "wrong")
        records.append({"verdicts": verdict, "madeUp": sorted(set(got) - set(fields)), "whole": got == want})
    as_text = sum(1 for place in range(len(expected)) if practice[place]["total"] == expected[place]["total"])
    practice_counts, _ = practice_answer.by_field(expected, practice, fields)
    return {
        "fields": fields,
        "records": records,
        "counts": counts,
        "madeUp": made_up,
        "shipped": {"whole": exact_shipped(expected, extracted), "of": len(expected)},
        "precision": round(100 * precision, 1),
        "recall": round(100 * recall, 1),
        "practice": {"asText": as_text, "asNumbers": practice_counts["total"]["right"], "of": len(expected)},
    }


# The limits of the figure (fieldScoresModel.js), mirrored in its order: the model refuses, with the first limit an input
# breaks, any records whose story its captions cannot tell truthfully or whose picture it cannot hold.
PREFIX = "these records cannot be drawn truthfully: "
INPUT = ["fields", "expected", "extracted", "practice"]
COUNT = 6           # the title counts six invoices
LONGEST = 17        # a value of 17 characters, written 8 px into its cell of 120 px, ends 4.9 px short of its end
NAME = 10           # a name of 10 characters, written 8 px into the cell of 76 px of the field that nobody expects, ends 5 px short
CHAR = 6.3          # a character of the 10.5 px text, 0.6 em, as the audits measure it
LIMITS = ["fields", "names", "records", "expected", "date", "total", "extracted", "practice", "copies", "kept", "dates", "totals", "orders", "madeup",
          "rewritten", "counts", "written"]
DURATION = {"intro": 4.2, "shipped": 4.4, "fields": 5.0, "table": 4.4, "pattern": 4.4, "shares": 4.4, "practice": 4.4}
OWN_WRITTEN = ["1,200.00", "86.4"]      # the two totals the published figure names, which the trace alone gives
FURTHER_CAPTIONS = [
    [
        "6 invoices, and what the extractor made of them: 5 fields each, 30 fields in all.",
        "As shipped, a record counts only when every field matches. 1 of the 6 does: 17 percent.",
        "Field by field: 25 of the 30 expected fields are right, 3 are wrong, and 2 are missing.",
        "The table says where. The date is wrong in 2 records, the order number is missing in 2, and the total is wrong in 1.",
        "The 2 wrong dates have day and month the other way round. They are the records whose day could be read as a month.",
        "Record 6 has a field that nobody expects. Of the fields that were extracted 86.2 percent are right; of the fields that were expected, 83.3.",
        "Practice variation: totals written as 1,475.00 and 12.5. Compared as text the total is right in 3 of 6 records; compared as numbers, in 5.",
    ],
    [
        "6 invoices, and what the extractor made of them: 5 fields each, 30 fields in all.",
        "As shipped, a record counts only when every field matches. None of the 6 does: 0 percent.",
        "Field by field: 20 of the 30 expected fields are right, 7 are wrong, and 3 are missing.",
        "The table says where. The date is wrong in 5 records, the order number is missing in 3, and the total is wrong in 2.",
        "The 5 wrong dates have day and month the other way round. They are the records whose day could be read as a month.",
        "Record 2 has a field that nobody expects. Of the fields that were extracted 71.4 percent are right; of the fields that were expected, 66.7.",
        "Practice variation: totals written as 2,860.00 and 415.6. Compared as text the total is right in 1 of 6 records; compared as numbers, in 4.",
    ],
]
VALUE = re.compile(r"[!-~]([ -~]{0,15}[!-~])?")                                  # printable ASCII, 1 to 17, no space at an end
DATE = re.compile(r"([0-9]{4})-([0-9]{2})-([0-9]{2})")
TOTAL = re.compile(r"(0|[1-9][0-9]{0,6})[.][0-9]{2}")                             # as the invoices write a total
WRITTEN = re.compile(r"(0|[1-9][0-9]{0,2}(,[0-9]{3})*|[1-9][0-9]*)([.][0-9]{1,2})?")   # as the practice may write it
NAMED = re.compile(r"[a-z]{1,10}")                                                # the name of the field nobody expects


def keyed(value, keys):
    """A mapping of exactly these keys, as JSON reads an object."""
    return isinstance(value, dict) and len(value) == len(keys) and all(key in value for key in keys)


def js_round(value):
    """JavaScript's Math.round of a number that is not negative: the nearest integer, and of two as near, the greater."""
    low = math.floor(value)
    return low + 1 if value - low >= 0.5 else low


def fixed1(value):
    """A number with one decimal, as JavaScript's toFixed(1) writes it: of two as near, the greater."""
    return str(Decimal(value).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP))


def is_value(value):
    """A value the figure writes in a cell: printable ASCII in 1 to 17 characters, with no space at either end."""
    return isinstance(value, str) and VALUE.fullmatch(value) is not None


def parts_of(date):
    """The year, the month and the day of a date written year-month-day."""
    return [int(part) for part in DATE.fullmatch(date).groups()]


def days_in(year, month):
    """The days of a month of the calendar."""
    if month == 2:
        return 29 if year % 4 == 0 and (year % 100 != 0 or year % 400 == 0) else 28
    return 30 if month in (4, 6, 9, 11) else 31


def is_date(date):
    """A date of the calendar, written year-month-day."""
    if DATE.fullmatch(date) is None:
        return False
    year, month, day = parts_of(date)
    return 1 <= month <= 12 and 1 <= day <= days_in(year, month)


def read_as_month(date):
    """A day of 12 or less could be read as a month."""
    return parts_of(date)[2] <= 12


def swapped(date):
    """The date with its day and its month the other way round."""
    return f"{date[:4]}-{date[8:]}-{date[5:7]}"


def cents_of(total):
    """The amount of a total, in cents."""
    whole, _, part = total.replace(",", "").partition(".")
    return int(whole) * 100 + int((part + "00")[:2])


def written_another_way(data):
    """The totals that the practice writes another way than the expected ones and reads as the same number, in the
    order of the records: its caption names the first two."""
    return [got["total"] for want, got in zip(data["expected"], data["practice"]["extracted"])
            if got["total"] != want["total"] and practice_answer.same("total", want["total"], got["total"])]


def first_broken(data):
    """The key of the first limit an input breaks, in the model's order, or None when the figure draws it."""
    if not keyed(data, INPUT):
        return "fields"
    fields, expected, extracted, practice = (data[key] for key in INPUT)
    if not (isinstance(fields, list) and fields == FIELDS):
        return "names"
    if not all(isinstance(records, list) and len(records) == COUNT for records in (expected, extracted)):
        return "records"
    if not all(keyed(record, FIELDS) and all(is_value(record[name]) for name in FIELDS) for record in expected):
        return "expected"
    if not all(is_date(record["date"]) and parts_of(record["date"])[1] != parts_of(record["date"])[2] for record in expected):
        return "date"
    if not all(TOTAL.fullmatch(record["total"]) for record in expected):
        return "total"
    if not all(isinstance(record, dict) and all(isinstance(value, str) for value in record.values()) for record in extracted):
        return "extracted"
    if not (keyed(practice, ["extracted"]) and isinstance(practice["extracted"], list) and len(practice["extracted"]) == COUNT):
        return "practice"
    copies = practice["extracted"]
    if not all(isinstance(record, dict) and set(record) == set(extracted[at])
               and all(isinstance(record[key], str) if key == "total" else record[key] == extracted[at][key] for key in record) for at, record in enumerate(copies)):
        return "copies"
    if not all(record.get("vendor") == want["vendor"] and record.get("currency") == want["currency"] for record, want in zip(extracted, expected)):
        return "kept"
    if not all(record.get("date") == (swapped(want["date"]) if read_as_month(want["date"]) else want["date"]) for record, want in zip(extracted, expected)):
        return "dates"
    if not all(isinstance(record.get("total"), str) and TOTAL.fullmatch(record["total"]) for record in extracted):
        return "totals"
    if not all("order" not in record or record["order"] == want["order"] for record, want in zip(extracted, expected)):
        return "orders"
    made_up = [key for record in extracted for key in record if key not in FIELDS]
    if not (len(made_up) == 1 and NAMED.fullmatch(made_up[0])):
        return "madeup"
    if not all(WRITTEN.fullmatch(record["total"]) and cents_of(record["total"]) == cents_of(original["total"]) for record, original in zip(copies, extracted)):
        return "rewritten"
    counts, _ = by_field(expected, extracted, FIELDS)
    if not (counts["date"]["wrong"] >= 2 and counts["order"]["missing"] >= 2 and counts["total"]["wrong"] >= 1):
        return "counts"
    if len(written_another_way(data)) < 2:
        return "written"
    return None


def limits_broken(data):
    """The key of the first limit an input breaks, which the model refuses it at, in a list; empty when it is drawn."""
    key = first_broken(data)
    return [key] if key else []


def captions_of(trace, data=None):
    """The figure's seven captions of a trace, with the seconds each is on show, as buildTimeline writes them: given its
    input, the practice caption names the first two totals that the practice writes another way; given the trace alone,
    the lesson's own two."""
    fields, records, counts, shipped, practice = (trace[key] for key in ("fields", "records", "counts", "shipped", "practice"))
    every = len(records) * len(fields)
    total = {name: sum(counts[field][name] for field in fields) for name in ("right", "wrong", "missing")}
    where = [str(place + 1) for place, record in enumerate(records) if record["madeUp"]]
    one, other = OWN_WRITTEN if data is None else written_another_way(data)[:2]
    whole = "None" if shipped["whole"] == 0 else str(shipped["whole"])
    return [
        ("intro", DURATION["intro"], f"{len(records)} invoices, and what the extractor made of them: {len(fields)} fields each, {every} fields in all."),
        ("shipped", DURATION["shipped"], f"As shipped, a record counts only when every field matches. {whole} of the {shipped['of']} {'do' if shipped['whole'] > 1 else 'does'}: {js_round(100 * shipped['whole'] / shipped['of'])} percent."),
        ("fields", DURATION["fields"], f"Field by field: {total['right']} of the {every} expected fields are right, {total['wrong']} are wrong, and {total['missing']} are missing."),
        ("table", DURATION["table"], f"The table says where. The date is wrong in {counts['date']['wrong']} records, the order number is missing in {counts['order']['missing']}, and the total is wrong in {counts['total']['wrong']}."),
        ("pattern", DURATION["pattern"], f"The {counts['date']['wrong']} wrong dates have day and month the other way round. They are the records whose day could be read as a month."),
        ("shares", DURATION["shares"], f"Record {' and '.join(where)} has a field that nobody expects. Of the fields that were extracted {fixed1(trace['precision'])} percent are right; of the fields that were expected, {fixed1(trace['recall'])}."),
        ("practice", DURATION["practice"], f"Practice variation: totals written as {one} and {other}. Compared as text the total is right in {practice['asText']} of {practice['of']} records; compared as numbers, in {practice['asNumbers']}."),
    ]


def lines_of(trace):
    """The four lines under the grid of the finished picture, as drawScene writes them."""
    fields, counts, shipped, practice = (trace[key] for key in ("fields", "counts", "shipped", "practice"))
    total = {name: sum(counts[field][name] for field in fields) for name in ("right", "wrong", "missing")}
    return [
        f"as shipped: {shipped['whole']} of {shipped['of']} records {'matches' if shipped['whole'] == 1 else 'match'} in every field",
        f"field by field: {total['right']} fields are right, {total['wrong']} are wrong, and {total['missing']} are missing",
        f"of the fields that were extracted {fixed1(trace['precision'])} percent are right; of the fields that were expected, {fixed1(trace['recall'])} percent",
        f"practice: the total is right in {practice['asText']} of {practice['of']} records as text, and in {practice['asNumbers']} as a number",
    ]


GONE = "@gone@"
# Inputs at the edges of the limits: the same list, under the same names, as the node suite's. Each is the lesson's
# records, November's or July's with changes, a path and a value each (GONE takes the name away), or a whole input.
# Each is drawn (key None), or refused at the first limit it breaks.
LIMIT_CASES = json.loads(r"""[
  {"name": "an input without its practice", "base": "lesson", "changes": [[["practice"], "@gone@"]], "key": "fields"},
  {"name": "an input with a fifth field, the list of vendors", "base": "lesson", "changes": [[["vendors"], ["Northwind", "Lumen Labs", "Harbor Co"]]], "key": "fields"},
  {"name": "an input that is a list", "base": null, "input": [["vendor", "date", "total", "currency", "order"], [{"vendor": "Northwind", "date": "2026-03-02", "total": "1200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-03-05", "total": "86.40", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-03-09", "total": "430.00", "currency": "EUR", "order": "PO-1047"}, {"vendor": "Harbor Co", "date": "2026-03-12", "total": "59.90", "currency": "USD", "order": "PO-1050"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2310.50", "currency": "USD", "order": "PO-1053"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "745.00", "currency": "EUR", "order": "PO-1058"}], [{"vendor": "Northwind", "date": "2026-02-03", "total": "1200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-05-03", "total": "86.40", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-09-03", "total": "430.00", "currency": "EUR"}, {"vendor": "Harbor Co", "date": "2026-12-03", "total": "59.90", "currency": "USD", "order": "PO-1050", "terms": "net 30"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2310.50", "currency": "USD"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "754.00", "currency": "EUR", "order": "PO-1058"}], {"extracted": [{"vendor": "Northwind", "date": "2026-02-03", "total": "1,200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-05-03", "total": "86.4", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-09-03", "total": "430.00", "currency": "EUR"}, {"vendor": "Harbor Co", "date": "2026-12-03", "total": "59.90", "currency": "USD", "order": "PO-1050", "terms": "net 30"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2,310.50", "currency": "USD"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "754.00", "currency": "EUR", "order": "PO-1058"}]}], "key": "fields"},
  {"name": "an input that is null", "base": null, "input": null, "key": "fields"},
  {"name": "an input with a fifth field named __proto__", "base": null, "input": {"fields": ["vendor", "date", "total", "currency", "order"], "expected": [{"vendor": "Northwind", "date": "2026-03-02", "total": "1200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-03-05", "total": "86.40", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-03-09", "total": "430.00", "currency": "EUR", "order": "PO-1047"}, {"vendor": "Harbor Co", "date": "2026-03-12", "total": "59.90", "currency": "USD", "order": "PO-1050"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2310.50", "currency": "USD", "order": "PO-1053"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "745.00", "currency": "EUR", "order": "PO-1058"}], "extracted": [{"vendor": "Northwind", "date": "2026-02-03", "total": "1200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-05-03", "total": "86.40", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-09-03", "total": "430.00", "currency": "EUR"}, {"vendor": "Harbor Co", "date": "2026-12-03", "total": "59.90", "currency": "USD", "order": "PO-1050", "terms": "net 30"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2310.50", "currency": "USD"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "754.00", "currency": "EUR", "order": "PO-1058"}], "practice": {"extracted": [{"vendor": "Northwind", "date": "2026-02-03", "total": "1,200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-05-03", "total": "86.4", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-09-03", "total": "430.00", "currency": "EUR"}, {"vendor": "Harbor Co", "date": "2026-12-03", "total": "59.90", "currency": "USD", "order": "PO-1050", "terms": "net 30"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2,310.50", "currency": "USD"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "754.00", "currency": "EUR", "order": "PO-1058"}]}, "__proto__": {}}, "key": "fields"},
  {"name": "an input whose fields come in another order", "base": null, "input": {"practice": {"extracted": [{"vendor": "Northwind", "date": "2026-02-03", "total": "1,200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-05-03", "total": "86.4", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-09-03", "total": "430.00", "currency": "EUR"}, {"vendor": "Harbor Co", "date": "2026-12-03", "total": "59.90", "currency": "USD", "order": "PO-1050", "terms": "net 30"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2,310.50", "currency": "USD"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "754.00", "currency": "EUR", "order": "PO-1058"}]}, "extracted": [{"vendor": "Northwind", "date": "2026-02-03", "total": "1200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-05-03", "total": "86.40", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-09-03", "total": "430.00", "currency": "EUR"}, {"vendor": "Harbor Co", "date": "2026-12-03", "total": "59.90", "currency": "USD", "order": "PO-1050", "terms": "net 30"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2310.50", "currency": "USD"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "754.00", "currency": "EUR", "order": "PO-1058"}], "expected": [{"vendor": "Northwind", "date": "2026-03-02", "total": "1200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-03-05", "total": "86.40", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-03-09", "total": "430.00", "currency": "EUR", "order": "PO-1047"}, {"vendor": "Harbor Co", "date": "2026-03-12", "total": "59.90", "currency": "USD", "order": "PO-1050"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2310.50", "currency": "USD", "order": "PO-1053"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "745.00", "currency": "EUR", "order": "PO-1058"}], "fields": ["vendor", "date", "total", "currency", "order"]}, "key": null},
  {"name": "the fields in another order", "base": "lesson", "changes": [[["fields"], ["date", "vendor", "total", "currency", "order"]]], "key": "names"},
  {"name": "a sixth field, the due date", "base": "lesson", "changes": [[["fields"], ["vendor", "date", "total", "currency", "order", "due"]]], "key": "names"},
  {"name": "four fields", "base": "lesson", "changes": [[["fields"], ["vendor", "date", "total", "currency"]]], "key": "names"},
  {"name": "the fields as one text", "base": "lesson", "changes": [[["fields"], "vendor,date,total,currency,order"]], "key": "names"},
  {"name": "a field written with a capital letter", "base": "lesson", "changes": [[["fields"], ["Vendor", "date", "total", "currency", "order"]]], "key": "names"},
  {"name": "the fields as an object", "base": "lesson", "changes": [[["fields"], {"vendor": 1, "date": 2, "total": 3, "currency": 4, "order": 5}]], "key": "names"},
  {"name": "the fields as an object with the places and the length of a list", "base": "lesson", "changes": [[["fields"], {"0": "vendor", "1": "date", "2": "total", "3": "currency", "4": "order", "length": 5}]], "key": "names"},
  {"name": "the fields of the July batch in another order", "base": "july", "changes": [[["fields"], ["vendor", "date", "currency", "total", "order"]]], "key": "names"},
  {"name": "five expected records", "base": "lesson", "changes": [[["expected"], [{"vendor": "Northwind", "date": "2026-03-02", "total": "1200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-03-05", "total": "86.40", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-03-09", "total": "430.00", "currency": "EUR", "order": "PO-1047"}, {"vendor": "Harbor Co", "date": "2026-03-12", "total": "59.90", "currency": "USD", "order": "PO-1050"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2310.50", "currency": "USD", "order": "PO-1053"}]]], "key": "records"},
  {"name": "seven extracted records", "base": "lesson", "changes": [[["extracted"], [{"vendor": "Northwind", "date": "2026-02-03", "total": "1200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-05-03", "total": "86.40", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-09-03", "total": "430.00", "currency": "EUR"}, {"vendor": "Harbor Co", "date": "2026-12-03", "total": "59.90", "currency": "USD", "order": "PO-1050", "terms": "net 30"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2310.50", "currency": "USD"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "754.00", "currency": "EUR", "order": "PO-1058"}, {"vendor": "Northwind", "date": "2026-02-03", "total": "1200.00", "currency": "EUR", "order": "PO-1041"}]]], "key": "records"},
  {"name": "expected records that are an object", "base": "lesson", "changes": [[["expected"], {"1": {"vendor": "Northwind", "date": "2026-03-02", "total": "1200.00", "currency": "EUR", "order": "PO-1041"}}]], "key": "records"},
  {"name": "extracted records that are null", "base": "lesson", "changes": [[["extracted"], null]], "key": "records"},
  {"name": "no records at all", "base": "lesson", "changes": [[["expected"], []], [["extracted"], []], [["practice"], {"extracted": []}]], "key": "records"},
  {"name": "the November batch with five extracted records", "base": "november", "changes": [[["extracted"], [{"vendor": "Juniper Print", "date": "2026-04-11", "total": "318.40", "currency": "GBP", "order": "PO-2210"}, {"vendor": "Kestrel Paper", "date": "2026-09-11", "total": "1475.00", "currency": "GBP", "order": "PO-2214"}, {"vendor": "Slate Works", "date": "2026-11-17", "total": "96.00", "currency": "EUR", "order": "PO-2219"}, {"vendor": "Juniper Print", "date": "2026-11-23", "total": "2280.75", "currency": "GBP", "order": "PO-2226"}, {"vendor": "Kestrel Paper", "date": "2026-11-26", "total": "540.00", "currency": "GBP"}]]], "key": "records"},
  {"name": "an expected record without its order number", "base": "lesson", "changes": [[["expected", 0, "order"], "@gone@"]], "key": "expected"},
  {"name": "an expected record with a sixth field", "base": "lesson", "changes": [[["expected", 1, "terms"], "net 30"]], "key": "expected"},
  {"name": "an expected record that is a list", "base": "lesson", "changes": [[["expected", 0], ["Northwind", "2026-03-02", "1200.00", "EUR", "PO-1041"]]], "key": "expected"},
  {"name": "an expected record that is null", "base": "lesson", "changes": [[["expected", 5], null]], "key": "expected"},
  {"name": "an expected total that is a number", "base": "lesson", "changes": [[["expected", 0, "total"], 1200]], "key": "expected"},
  {"name": "a vendor of 17 characters", "base": "lesson", "changes": [[["expected", 0, "vendor"], "Northwind Traders"], [["extracted", 0, "vendor"], "Northwind Traders"], [["practice", "extracted", 0, "vendor"], "Northwind Traders"]], "key": null},
  {"name": "a vendor of 18 characters", "base": "lesson", "changes": [[["expected", 0, "vendor"], "Northwind Tradings"], [["extracted", 0, "vendor"], "Northwind Tradings"], [["practice", "extracted", 0, "vendor"], "Northwind Tradings"]], "key": "expected"},
  {"name": "a vendor with a space at its end", "base": "lesson", "changes": [[["expected", 1, "vendor"], "Lumen Labs "], [["extracted", 1, "vendor"], "Lumen Labs "], [["practice", "extracted", 1, "vendor"], "Lumen Labs "]], "key": "expected"},
  {"name": "a vendor with a space at its start", "base": "lesson", "changes": [[["expected", 1, "vendor"], " Lumen Labs"], [["extracted", 1, "vendor"], " Lumen Labs"], [["practice", "extracted", 1, "vendor"], " Lumen Labs"]], "key": "expected"},
  {"name": "a vendor of one character", "base": "lesson", "changes": [[["expected", 1, "vendor"], "L"], [["extracted", 1, "vendor"], "L"], [["practice", "extracted", 1, "vendor"], "L"]], "key": null},
  {"name": "an empty vendor", "base": "lesson", "changes": [[["expected", 1, "vendor"], ""], [["extracted", 1, "vendor"], ""], [["practice", "extracted", 1, "vendor"], ""]], "key": "expected"},
  {"name": "a vendor with two spaces inside", "base": "lesson", "changes": [[["expected", 1, "vendor"], "Lumen  Labs"], [["extracted", 1, "vendor"], "Lumen  Labs"], [["practice", "extracted", 1, "vendor"], "Lumen  Labs"]], "key": null},
  {"name": "a vendor with an accent", "base": "lesson", "changes": [[["expected", 1, "vendor"], "Café Nord"], [["extracted", 1, "vendor"], "Café Nord"], [["practice", "extracted", 1, "vendor"], "Café Nord"]], "key": "expected"},
  {"name": "a vendor with a tab", "base": "lesson", "changes": [[["expected", 1, "vendor"], "Lumen\tLabs"], [["extracted", 1, "vendor"], "Lumen\tLabs"], [["practice", "extracted", 1, "vendor"], "Lumen\tLabs"]], "key": "expected"},
  {"name": "a vendor with a character beyond the basic plane", "base": "lesson", "changes": [[["expected", 1, "vendor"], "Lumen 😀"], [["extracted", 1, "vendor"], "Lumen 😀"], [["practice", "extracted", 1, "vendor"], "Lumen 😀"]], "key": "expected"},
  {"name": "a vendor that ends in a lone surrogate", "base": "lesson", "changes": [[["expected", 1, "vendor"], "Lumen Labs\ud800"], [["extracted", 1, "vendor"], "Lumen Labs\ud800"], [["practice", "extracted", 1, "vendor"], "Lumen Labs\ud800"]], "key": "expected"},
  {"name": "a vendor with a new line at its end", "base": "lesson", "changes": [[["expected", 1, "vendor"], "Lumen Labs\n"], [["extracted", 1, "vendor"], "Lumen Labs\n"], [["practice", "extracted", 1, "vendor"], "Lumen Labs\n"]], "key": "expected"},
  {"name": "a vendor with an ampersand and a full stop", "base": "lesson", "changes": [[["expected", 3, "vendor"], "Harbor & Co."], [["extracted", 3, "vendor"], "Harbor & Co."], [["practice", "extracted", 3, "vendor"], "Harbor & Co."]], "key": null},
  {"name": "an order number of 17 characters", "base": "lesson", "changes": [[["expected", 0, "order"], "PO-10410000000000"], [["extracted", 0, "order"], "PO-10410000000000"], [["practice", "extracted", 0, "order"], "PO-10410000000000"]], "key": null},
  {"name": "an order number of 18 characters", "base": "lesson", "changes": [[["expected", 0, "order"], "PO-104100000000000"], [["extracted", 0, "order"], "PO-104100000000000"], [["practice", "extracted", 0, "order"], "PO-104100000000000"]], "key": "expected"},
  {"name": "an order number of 18 characters where it was not read", "base": "lesson", "changes": [[["expected", 2, "order"], "PO-104700000000000"]], "key": "expected"},
  {"name": "a currency of one letter", "base": "lesson", "changes": [[["expected", 0, "currency"], "E"], [["extracted", 0, "currency"], "E"], [["practice", "extracted", 0, "currency"], "E"]], "key": null},
  {"name": "a currency written in small letters", "base": "lesson", "changes": [[["expected", 0, "currency"], "eur"], [["extracted", 0, "currency"], "eur"], [["practice", "extracted", 0, "currency"], "eur"]], "key": null},
  {"name": "an expected record with a field named __proto__", "base": null, "input": {"fields": ["vendor", "date", "total", "currency", "order"], "expected": [{"vendor": "Northwind", "date": "2026-03-02", "total": "1200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-03-05", "total": "86.40", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-03-09", "total": "430.00", "currency": "EUR", "order": "PO-1047"}, {"vendor": "Harbor Co", "date": "2026-03-12", "total": "59.90", "currency": "USD", "order": "PO-1050"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2310.50", "currency": "USD", "order": "PO-1053"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "745.00", "currency": "EUR", "order": "PO-1058", "__proto__": "x"}], "extracted": [{"vendor": "Northwind", "date": "2026-02-03", "total": "1200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-05-03", "total": "86.40", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-09-03", "total": "430.00", "currency": "EUR"}, {"vendor": "Harbor Co", "date": "2026-12-03", "total": "59.90", "currency": "USD", "order": "PO-1050", "terms": "net 30"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2310.50", "currency": "USD"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "754.00", "currency": "EUR", "order": "PO-1058"}], "practice": {"extracted": [{"vendor": "Northwind", "date": "2026-02-03", "total": "1,200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-05-03", "total": "86.4", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-09-03", "total": "430.00", "currency": "EUR"}, {"vendor": "Harbor Co", "date": "2026-12-03", "total": "59.90", "currency": "USD", "order": "PO-1050", "terms": "net 30"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2,310.50", "currency": "USD"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "754.00", "currency": "EUR", "order": "PO-1058"}]}}, "key": "expected"},
  {"name": "the November batch with a vendor of 18 characters", "base": "november", "changes": [[["expected", 2, "vendor"], "Slate Works Studio"], [["extracted", 2, "vendor"], "Slate Works Studio"], [["practice", "extracted", 2, "vendor"], "Slate Works Studio"]], "key": "expected"},
  {"name": "February 29 in a leap year", "base": "lesson", "changes": [[["expected", 4, "date"], "2028-02-29"], [["extracted", 4, "date"], "2028-02-29"], [["practice", "extracted", 4, "date"], "2028-02-29"]], "key": null},
  {"name": "February 29 in a year that is no leap year", "base": "lesson", "changes": [[["expected", 4, "date"], "2026-02-29"], [["extracted", 4, "date"], "2026-02-29"], [["practice", "extracted", 4, "date"], "2026-02-29"]], "key": "date"},
  {"name": "February 29 in 2000", "base": "lesson", "changes": [[["expected", 4, "date"], "2000-02-29"], [["extracted", 4, "date"], "2000-02-29"], [["practice", "extracted", 4, "date"], "2000-02-29"]], "key": null},
  {"name": "February 29 in 2100", "base": "lesson", "changes": [[["expected", 4, "date"], "2100-02-29"], [["extracted", 4, "date"], "2100-02-29"], [["practice", "extracted", 4, "date"], "2100-02-29"]], "key": "date"},
  {"name": "April 31", "base": "lesson", "changes": [[["expected", 4, "date"], "2026-04-31"], [["extracted", 4, "date"], "2026-04-31"], [["practice", "extracted", 4, "date"], "2026-04-31"]], "key": "date"},
  {"name": "March 31", "base": "lesson", "changes": [[["expected", 4, "date"], "2026-03-31"], [["extracted", 4, "date"], "2026-03-31"], [["practice", "extracted", 4, "date"], "2026-03-31"]], "key": null},
  {"name": "a month 13", "base": "lesson", "changes": [[["expected", 5, "date"], "2026-13-20"], [["extracted", 5, "date"], "2026-13-20"], [["practice", "extracted", 5, "date"], "2026-13-20"]], "key": "date"},
  {"name": "a month 00", "base": "lesson", "changes": [[["expected", 5, "date"], "2026-00-20"], [["extracted", 5, "date"], "2026-00-20"], [["practice", "extracted", 5, "date"], "2026-00-20"]], "key": "date"},
  {"name": "a day 00", "base": "lesson", "changes": [[["expected", 5, "date"], "2026-03-00"], [["extracted", 5, "date"], "2026-00-03"], [["practice", "extracted", 5, "date"], "2026-00-03"]], "key": "date"},
  {"name": "a date written with slashes", "base": "lesson", "changes": [[["expected", 4, "date"], "2026/03/16"], [["extracted", 4, "date"], "2026/03/16"], [["practice", "extracted", 4, "date"], "2026/03/16"]], "key": "date"},
  {"name": "a date whose day is its month", "base": "lesson", "changes": [[["expected", 0, "date"], "2026-03-03"], [["extracted", 0, "date"], "2026-03-03"], [["practice", "extracted", 0, "date"], "2026-03-03"]], "key": "date"},
  {"name": "a date whose day is its month, in July", "base": "july", "changes": [[["expected", 5, "date"], "2026-07-07"], [["extracted", 5, "date"], "2026-07-07"], [["practice", "extracted", 5, "date"], "2026-07-07"]], "key": "date"},
  {"name": "a date with a time", "base": "lesson", "changes": [[["expected", 4, "date"], "2026-03-16T10:00"], [["extracted", 4, "date"], "2026-03-16T10:00"], [["practice", "extracted", 4, "date"], "2026-03-16T10:00"]], "key": "date"},
  {"name": "a date whose year has five digits", "base": "lesson", "changes": [[["expected", 4, "date"], "20260-03-16"], [["extracted", 4, "date"], "20260-03-16"], [["practice", "extracted", 4, "date"], "20260-03-16"]], "key": "date"},
  {"name": "a date of the year 0001", "base": "lesson", "changes": [[["expected", 4, "date"], "0001-03-16"], [["extracted", 4, "date"], "0001-03-16"], [["practice", "extracted", 4, "date"], "0001-03-16"]], "key": null},
  {"name": "a date with a day of one digit", "base": "lesson", "changes": [[["expected", 0, "date"], "2026-03-9"], [["extracted", 0, "date"], "2026-9-03"], [["practice", "extracted", 0, "date"], "2026-9-03"]], "key": "date"},
  {"name": "a date written in Arabic-Indic digits", "base": "lesson", "changes": [[["expected", 4, "date"], "٢٠٢٦-٠٣-١٦"], [["extracted", 4, "date"], "٢٠٢٦-٠٣-١٦"], [["practice", "extracted", 4, "date"], "٢٠٢٦-٠٣-١٦"]], "key": "expected"},
  {"name": "a date whose day is 12, the last that could be a month", "base": "lesson", "changes": [[["expected", 4, "date"], "2026-03-11"], [["extracted", 4, "date"], "2026-11-03"], [["practice", "extracted", 4, "date"], "2026-11-03"]], "key": null},
  {"name": "a date whose day is 13, the first that could not be a month", "base": "lesson", "changes": [[["expected", 3, "date"], "2026-03-13"], [["extracted", 3, "date"], "2026-03-13"], [["practice", "extracted", 3, "date"], "2026-03-13"]], "key": null},
  {"name": "an expected total without its cents", "base": "lesson", "changes": [[["expected", 0, "total"], "1200"]], "key": "total"},
  {"name": "an expected total with one decimal", "base": "lesson", "changes": [[["expected", 1, "total"], "86.4"]], "key": "total"},
  {"name": "an expected total with a comma", "base": "lesson", "changes": [[["expected", 0, "total"], "1,200.00"]], "key": "total"},
  {"name": "an expected total of seven digits", "base": "lesson", "changes": [[["expected", 4, "total"], "1234567.00"], [["extracted", 4, "total"], "1234567.00"], [["practice", "extracted", 4, "total"], "1,234,567.00"]], "key": null},
  {"name": "an expected total of eight digits", "base": "lesson", "changes": [[["expected", 4, "total"], "12345678.00"], [["extracted", 4, "total"], "12345678.00"], [["practice", "extracted", 4, "total"], "12,345,678.00"]], "key": "total"},
  {"name": "an expected total of 0.00", "base": "lesson", "changes": [[["expected", 2, "total"], "0.00"], [["extracted", 2, "total"], "0.00"], [["practice", "extracted", 2, "total"], "0.00"]], "key": null},
  {"name": "an expected total with a zero in front", "base": "lesson", "changes": [[["expected", 2, "total"], "0430.00"]], "key": "total"},
  {"name": "a negative expected total", "base": "lesson", "changes": [[["expected", 3, "total"], "-59.90"]], "key": "total"},
  {"name": "an expected total with a space at its end", "base": "lesson", "changes": [[["expected", 3, "total"], "59.90 "]], "key": "expected"},
  {"name": "an expected total with three decimals", "base": "lesson", "changes": [[["expected", 3, "total"], "59.900"]], "key": "total"},
  {"name": "an extracted record that is a list", "base": "lesson", "changes": [[["extracted", 0], ["Northwind", "2026-02-03", "1200.00", "EUR", "PO-1041"]]], "key": "extracted"},
  {"name": "an extracted record that is null", "base": "lesson", "changes": [[["extracted", 1], null]], "key": "extracted"},
  {"name": "an extracted total that is a number", "base": "lesson", "changes": [[["extracted", 0, "total"], 1200]], "key": "extracted"},
  {"name": "a field nobody expects whose value is a number", "base": "lesson", "changes": [[["extracted", 3, "terms"], 30]], "key": "extracted"},
  {"name": "a field nobody expects whose value is null", "base": "lesson", "changes": [[["extracted", 3, "terms"], null], [["practice", "extracted", 3, "terms"], null]], "key": "extracted"},
  {"name": "an extracted record with no fields", "base": "lesson", "changes": [[["extracted", 0], {}], [["practice", "extracted", 0], {}]], "key": "kept"},
  {"name": "a practice without its records", "base": "lesson", "changes": [[["practice"], {}]], "key": "practice"},
  {"name": "a practice of five records", "base": "lesson", "changes": [[["practice"], {"extracted": [{"vendor": "Northwind", "date": "2026-02-03", "total": "1,200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-05-03", "total": "86.4", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-09-03", "total": "430.00", "currency": "EUR"}, {"vendor": "Harbor Co", "date": "2026-12-03", "total": "59.90", "currency": "USD", "order": "PO-1050", "terms": "net 30"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2,310.50", "currency": "USD"}]}]], "key": "practice"},
  {"name": "a practice that is a list", "base": "lesson", "changes": [[["practice"], [{"vendor": "Northwind", "date": "2026-02-03", "total": "1,200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-05-03", "total": "86.4", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-09-03", "total": "430.00", "currency": "EUR"}, {"vendor": "Harbor Co", "date": "2026-12-03", "total": "59.90", "currency": "USD", "order": "PO-1050", "terms": "net 30"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2,310.50", "currency": "USD"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "754.00", "currency": "EUR", "order": "PO-1058"}]]], "key": "practice"},
  {"name": "a practice with a second field", "base": "lesson", "changes": [[["practice"], {"extracted": [{"vendor": "Northwind", "date": "2026-02-03", "total": "1,200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-05-03", "total": "86.4", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-09-03", "total": "430.00", "currency": "EUR"}, {"vendor": "Harbor Co", "date": "2026-12-03", "total": "59.90", "currency": "USD", "order": "PO-1050", "terms": "net 30"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2,310.50", "currency": "USD"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "754.00", "currency": "EUR", "order": "PO-1058"}], "note": "totals as numbers"}]], "key": "practice"},
  {"name": "a practice that is null", "base": "lesson", "changes": [[["practice"], null]], "key": "practice"},
  {"name": "a practice record without its field that nobody expects", "base": "lesson", "changes": [[["practice", "extracted", 3, "terms"], "@gone@"]], "key": "copies"},
  {"name": "a practice record with another vendor", "base": "lesson", "changes": [[["practice", "extracted", 0, "vendor"], "Northwind Ltd"]], "key": "copies"},
  {"name": "a practice record with its order number where it was not read", "base": "lesson", "changes": [[["practice", "extracted", 2, "order"], "PO-1047"]], "key": "copies"},
  {"name": "a practice total that is a number", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], 1200]], "key": "copies"},
  {"name": "a practice record that is a list", "base": "lesson", "changes": [[["practice", "extracted", 2], ["Northwind", "2026-09-03", "430.00", "EUR"]]], "key": "copies"},
  {"name": "a practice record with its fields in another order", "base": "lesson", "changes": [[["practice", "extracted", 0], {"order": "PO-1041", "currency": "EUR", "total": "1,200.00", "date": "2026-02-03", "vendor": "Northwind"}]], "key": null},
  {"name": "a practice record of July with another note", "base": "july", "changes": [[["practice", "extracted", 1, "notes"], "urgent"]], "key": "copies"},
  {"name": "a vendor read wrong", "base": "lesson", "changes": [[["extracted", 1, "vendor"], "Lumen Lab"], [["practice", "extracted", 1, "vendor"], "Lumen Lab"]], "key": "kept"},
  {"name": "a currency read wrong", "base": "lesson", "changes": [[["extracted", 4, "currency"], "EUR"], [["practice", "extracted", 4, "currency"], "EUR"]], "key": "kept"},
  {"name": "a vendor not read", "base": "lesson", "changes": [[["extracted", 0, "vendor"], "@gone@"], [["practice", "extracted", 0, "vendor"], "@gone@"]], "key": "kept"},
  {"name": "a currency not read", "base": "lesson", "changes": [[["extracted", 5, "currency"], "@gone@"], [["practice", "extracted", 5, "currency"], "@gone@"]], "key": "kept"},
  {"name": "a vendor read in small letters", "base": "lesson", "changes": [[["extracted", 3, "vendor"], "harbor co"], [["practice", "extracted", 3, "vendor"], "harbor co"]], "key": "kept"},
  {"name": "a currency of November read wrong", "base": "november", "changes": [[["extracted", 2, "currency"], "GBP"], [["practice", "extracted", 2, "currency"], "GBP"]], "key": "kept"},
  {"name": "a date read right though its day could be read as a month", "base": "lesson", "changes": [[["extracted", 0, "date"], "2026-03-02"], [["practice", "extracted", 0, "date"], "2026-03-02"]], "key": "dates"},
  {"name": "a date read the other way round though its day could not be a month", "base": "lesson", "changes": [[["extracted", 4, "date"], "2026-16-03"], [["practice", "extracted", 4, "date"], "2026-16-03"]], "key": "dates"},
  {"name": "a date not read", "base": "lesson", "changes": [[["extracted", 0, "date"], "@gone@"], [["practice", "extracted", 0, "date"], "@gone@"]], "key": "dates"},
  {"name": "a date read with another year", "base": "lesson", "changes": [[["extracted", 4, "date"], "2025-03-16"], [["practice", "extracted", 4, "date"], "2025-03-16"]], "key": "dates"},
  {"name": "a date whose day is 12 read as it is", "base": "lesson", "changes": [[["extracted", 3, "date"], "2026-03-12"], [["practice", "extracted", 3, "date"], "2026-03-12"]], "key": "dates"},
  {"name": "a date whose day is 13 read the other way round", "base": "lesson", "changes": [[["expected", 4, "date"], "2026-03-13"], [["extracted", 4, "date"], "2026-13-03"], [["practice", "extracted", 4, "date"], "2026-13-03"]], "key": "dates"},
  {"name": "a date of November read right though its day could be read as a month", "base": "november", "changes": [[["extracted", 1, "date"], "2026-11-09"], [["practice", "extracted", 1, "date"], "2026-11-09"]], "key": "dates"},
  {"name": "a date of July read wrong though its day could not be a month", "base": "july", "changes": [[["extracted", 5, "date"], "2026-21-07"], [["practice", "extracted", 5, "date"], "2026-21-07"]], "key": "dates"},
  {"name": "an extracted total not read", "base": "lesson", "changes": [[["extracted", 5, "total"], "@gone@"], [["practice", "extracted", 5, "total"], "@gone@"]], "key": "totals"},
  {"name": "an extracted total written with a comma", "base": "lesson", "changes": [[["extracted", 0, "total"], "1,200.00"], [["practice", "extracted", 0, "total"], "1,200.00"]], "key": "totals"},
  {"name": "an extracted total with one decimal", "base": "lesson", "changes": [[["extracted", 1, "total"], "86.4"], [["practice", "extracted", 1, "total"], "86.4"]], "key": "totals"},
  {"name": "an extracted total of eight digits", "base": "lesson", "changes": [[["extracted", 5, "total"], "75400000.00"], [["practice", "extracted", 5, "total"], "75400000.00"]], "key": "totals"},
  {"name": "an extracted total with a letter O for a zero", "base": "lesson", "changes": [[["extracted", 5, "total"], "754.0O"], [["practice", "extracted", 5, "total"], "754.0O"]], "key": "totals"},
  {"name": "an extracted total of another amount, written in the practice another way", "base": "lesson", "changes": [[["extracted", 1, "total"], "68.40"], [["practice", "extracted", 1, "total"], "68.4"]], "key": null},
  {"name": "an order number read wrong", "base": "lesson", "changes": [[["extracted", 0, "order"], "PO-1014"], [["practice", "extracted", 0, "order"], "PO-1014"]], "key": "orders"},
  {"name": "an order number read with a space", "base": "lesson", "changes": [[["extracted", 1, "order"], "PO-1042 "], [["practice", "extracted", 1, "order"], "PO-1042 "]], "key": "orders"},
  {"name": "an order number not read in a record that had it", "base": "lesson", "changes": [[["extracted", 0, "order"], "@gone@"], [["practice", "extracted", 0, "order"], "@gone@"]], "key": null},
  {"name": "an order number of July read wrong", "base": "july", "changes": [[["extracted", 1, "order"], "PO-3350"], [["practice", "extracted", 1, "order"], "PO-3350"]], "key": "orders"},
  {"name": "no field that nobody expects", "base": "lesson", "changes": [[["extracted", 3, "terms"], "@gone@"], [["practice", "extracted", 3, "terms"], "@gone@"]], "key": "madeup"},
  {"name": "two fields that nobody expects, in one record", "base": "lesson", "changes": [[["extracted", 3, "note"], "paid"], [["practice", "extracted", 3, "note"], "paid"]], "key": "madeup"},
  {"name": "two fields that nobody expects, in two records", "base": "lesson", "changes": [[["extracted", 0, "note"], "paid"], [["practice", "extracted", 0, "note"], "paid"]], "key": "madeup"},
  {"name": "a field that nobody expects named in 10 letters", "base": "lesson", "changes": [[["extracted", 3, "terms"], "@gone@"], [["practice", "extracted", 3, "terms"], "@gone@"], [["extracted", 3, "conditions"], "net 30"], [["practice", "extracted", 3, "conditions"], "net 30"]], "key": null},
  {"name": "a field that nobody expects named in 11 letters", "base": "lesson", "changes": [[["extracted", 3, "terms"], "@gone@"], [["practice", "extracted", 3, "terms"], "@gone@"], [["extracted", 3, "paymentterm"], "net 30"], [["practice", "extracted", 3, "paymentterm"], "net 30"]], "key": "madeup"},
  {"name": "a field that nobody expects named in one letter", "base": "lesson", "changes": [[["extracted", 3, "terms"], "@gone@"], [["practice", "extracted", 3, "terms"], "@gone@"], [["extracted", 3, "t"], "net 30"], [["practice", "extracted", 3, "t"], "net 30"]], "key": null},
  {"name": "a field that nobody expects named with a capital letter", "base": "lesson", "changes": [[["extracted", 3, "terms"], "@gone@"], [["practice", "extracted", 3, "terms"], "@gone@"], [["extracted", 3, "Terms"], "net 30"], [["practice", "extracted", 3, "Terms"], "net 30"]], "key": "madeup"},
  {"name": "a field that nobody expects named with an underscore", "base": "lesson", "changes": [[["extracted", 3, "terms"], "@gone@"], [["practice", "extracted", 3, "terms"], "@gone@"], [["extracted", 3, "due_date"], "2026-04-11"], [["practice", "extracted", 3, "due_date"], "2026-04-11"]], "key": "madeup"},
  {"name": "a field that nobody expects named with a digit", "base": "lesson", "changes": [[["extracted", 3, "terms"], "@gone@"], [["practice", "extracted", 3, "terms"], "@gone@"], [["extracted", 3, "terms2"], "net 30"], [["practice", "extracted", 3, "terms2"], "net 30"]], "key": "madeup"},
  {"name": "a field that nobody expects named with an accent", "base": "lesson", "changes": [[["extracted", 3, "terms"], "@gone@"], [["practice", "extracted", 3, "terms"], "@gone@"], [["extracted", 3, "délai"], "30"], [["practice", "extracted", 3, "délai"], "30"]], "key": "madeup"},
  {"name": "a field that nobody expects named __proto__", "base": null, "input": {"fields": ["vendor", "date", "total", "currency", "order"], "expected": [{"vendor": "Northwind", "date": "2026-03-02", "total": "1200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-03-05", "total": "86.40", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-03-09", "total": "430.00", "currency": "EUR", "order": "PO-1047"}, {"vendor": "Harbor Co", "date": "2026-03-12", "total": "59.90", "currency": "USD", "order": "PO-1050"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2310.50", "currency": "USD", "order": "PO-1053"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "745.00", "currency": "EUR", "order": "PO-1058"}], "extracted": [{"vendor": "Northwind", "date": "2026-02-03", "total": "1200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-05-03", "total": "86.40", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-09-03", "total": "430.00", "currency": "EUR"}, {"vendor": "Harbor Co", "date": "2026-12-03", "total": "59.90", "currency": "USD", "order": "PO-1050", "__proto__": "net 30"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2310.50", "currency": "USD"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "754.00", "currency": "EUR", "order": "PO-1058"}], "practice": {"extracted": [{"vendor": "Northwind", "date": "2026-02-03", "total": "1,200.00", "currency": "EUR", "order": "PO-1041"}, {"vendor": "Lumen Labs", "date": "2026-05-03", "total": "86.4", "currency": "USD", "order": "PO-1042"}, {"vendor": "Northwind", "date": "2026-09-03", "total": "430.00", "currency": "EUR"}, {"vendor": "Harbor Co", "date": "2026-12-03", "total": "59.90", "currency": "USD", "order": "PO-1050", "__proto__": "net 30"}, {"vendor": "Lumen Labs", "date": "2026-03-16", "total": "2,310.50", "currency": "USD"}, {"vendor": "Harbor Co", "date": "2026-03-20", "total": "754.00", "currency": "EUR", "order": "PO-1058"}]}}, "key": "madeup"},
  {"name": "the field that nobody expects of July, in a second record too", "base": "july", "changes": [[["extracted", 4, "notes"], "rush"], [["practice", "extracted", 4, "notes"], "rush"]], "key": "madeup"},
  {"name": "a practice total of another amount", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], "1,300.00"]], "key": "rewritten"},
  {"name": "a practice total with a space between the thousands", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], "1 200.00"]], "key": "rewritten"},
  {"name": "a practice total with a comma in the wrong place", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], "12,00.00"]], "key": "rewritten"},
  {"name": "a practice total of three decimals", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], "1200.000"]], "key": "rewritten"},
  {"name": "a practice total with a currency sign", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], "$1200.00"]], "key": "rewritten"},
  {"name": "a practice total written with a point between the thousands and a comma before the cents", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], "1.200,00"]], "key": "rewritten"},
  {"name": "a practice total without its cents", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], "1,200"]], "key": null},
  {"name": "a practice total without its point", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], "1200"]], "key": null},
  {"name": "a practice total with a zero in front", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], "01200.00"]], "key": "rewritten"},
  {"name": "a practice total that ends in a point", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], "1200."]], "key": "rewritten"},
  {"name": "a practice total written with an exponent", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], "1.2e3"]], "key": "rewritten"},
  {"name": "a practice total with an underscore between the thousands", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], "1_200.00"]], "key": "rewritten"},
  {"name": "a practice total that is nan", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], "nan"]], "key": "rewritten"},
  {"name": "a practice total with a comma after four digits, the same amount", "base": "lesson", "changes": [[["expected", 0, "total"], "1200000.00"], [["extracted", 0, "total"], "1200000.00"], [["practice", "extracted", 0, "total"], "1200,000.00"]], "key": "rewritten"},
  {"name": "a practice total with a group of four digits, the same amount", "base": "lesson", "changes": [[["expected", 0, "total"], "12000.00"], [["extracted", 0, "total"], "12000.00"], [["practice", "extracted", 0, "total"], "1,2000.00"]], "key": "rewritten"},
  {"name": "a practice total written in Arabic-Indic digits", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], "١٢٠٠"]], "key": "rewritten"},
  {"name": "a wrong total written another way, the same amount", "base": "lesson", "changes": [[["practice", "extracted", 5, "total"], "754"]], "key": null},
  {"name": "a practice total of 0 for 0.00", "base": "lesson", "changes": [[["expected", 2, "total"], "0.00"], [["extracted", 2, "total"], "0.00"], [["practice", "extracted", 2, "total"], "0"]], "key": null},
  {"name": "a practice total of .5 for 0.50", "base": "lesson", "changes": [[["expected", 2, "total"], "0.50"], [["extracted", 2, "total"], "0.50"], [["practice", "extracted", 2, "total"], ".5"]], "key": "rewritten"},
  {"name": "a practice total of July of another amount", "base": "july", "changes": [[["practice", "extracted", 3, "total"], "415.06"]], "key": "rewritten"},
  {"name": "one wrong date", "base": "lesson", "changes": [[["expected", 1, "date"], "2026-03-15"], [["extracted", 1, "date"], "2026-03-15"], [["practice", "extracted", 1, "date"], "2026-03-15"], [["expected", 2, "date"], "2026-03-18"], [["extracted", 2, "date"], "2026-03-18"], [["practice", "extracted", 2, "date"], "2026-03-18"], [["expected", 3, "date"], "2026-03-22"], [["extracted", 3, "date"], "2026-03-22"], [["practice", "extracted", 3, "date"], "2026-03-22"]], "key": "counts"},
  {"name": "two wrong dates", "base": "lesson", "changes": [[["expected", 2, "date"], "2026-03-18"], [["extracted", 2, "date"], "2026-03-18"], [["practice", "extracted", 2, "date"], "2026-03-18"], [["expected", 3, "date"], "2026-03-22"], [["extracted", 3, "date"], "2026-03-22"], [["practice", "extracted", 3, "date"], "2026-03-22"]], "key": null},
  {"name": "no wrong date", "base": "lesson", "changes": [[["expected", 0, "date"], "2026-03-14"], [["extracted", 0, "date"], "2026-03-14"], [["practice", "extracted", 0, "date"], "2026-03-14"], [["expected", 1, "date"], "2026-03-15"], [["extracted", 1, "date"], "2026-03-15"], [["practice", "extracted", 1, "date"], "2026-03-15"], [["expected", 2, "date"], "2026-03-18"], [["extracted", 2, "date"], "2026-03-18"], [["practice", "extracted", 2, "date"], "2026-03-18"], [["expected", 3, "date"], "2026-03-22"], [["extracted", 3, "date"], "2026-03-22"], [["practice", "extracted", 3, "date"], "2026-03-22"]], "key": "counts"},
  {"name": "one missing order number", "base": "lesson", "changes": [[["extracted", 4, "order"], "PO-1053"], [["practice", "extracted", 4, "order"], "PO-1053"]], "key": "counts"},
  {"name": "no wrong total", "base": "lesson", "changes": [[["extracted", 5, "total"], "745.00"], [["practice", "extracted", 5, "total"], "745.00"]], "key": "counts"},
  {"name": "the November batch with its wrong total read right", "base": "november", "changes": [[["extracted", 3, "total"], "2208.75"], [["practice", "extracted", 3, "total"], "2208.75"]], "key": "counts"},
  {"name": "the July batch with one order number missing", "base": "july", "changes": [[["extracted", 0, "order"], "PO-3302"], [["practice", "extracted", 0, "order"], "PO-3302"], [["extracted", 3, "order"], "PO-3318"], [["practice", "extracted", 3, "order"], "PO-3318"]], "key": "counts"},
  {"name": "the November batch with one wrong date", "base": "november", "changes": [[["expected", 1, "date"], "2026-11-19"], [["extracted", 1, "date"], "2026-11-19"], [["practice", "extracted", 1, "date"], "2026-11-19"]], "key": "counts"},
  {"name": "one total written another way", "base": "lesson", "changes": [[["practice", "extracted", 1, "total"], "86.40"], [["practice", "extracted", 4, "total"], "2310.50"]], "key": "written"},
  {"name": "no total written another way", "base": "lesson", "changes": [[["practice", "extracted", 0, "total"], "1200.00"], [["practice", "extracted", 1, "total"], "86.40"], [["practice", "extracted", 4, "total"], "2310.50"]], "key": "written"},
  {"name": "two totals written another way", "base": "lesson", "changes": [[["practice", "extracted", 4, "total"], "2310.50"]], "key": null},
  {"name": "a wrong total written another way, which does not count", "base": "lesson", "changes": [[["practice", "extracted", 1, "total"], "86.40"], [["practice", "extracted", 4, "total"], "2310.50"], [["practice", "extracted", 5, "total"], "754"]], "key": "written"},
  {"name": "the November batch with one total written another way", "base": "november", "changes": [[["practice", "extracted", 5, "total"], "12.50"]], "key": "written"},
  {"name": "two records match in every field", "base": "lesson", "changes": [[["extracted", 0, "order"], "@gone@"], [["practice", "extracted", 0, "order"], "@gone@"], [["extracted", 1, "total"], "68.40"], [["practice", "extracted", 1, "total"], "68.4"], [["extracted", 4, "order"], "PO-1053"], [["practice", "extracted", 4, "order"], "PO-1053"], [["extracted", 5, "total"], "745.00"], [["practice", "extracted", 5, "total"], "745.00"]], "key": null},
  {"name": "four records of November match in every field", "base": "november", "changes": [[["extracted", 0, "order"], "@gone@"], [["practice", "extracted", 0, "order"], "@gone@"], [["extracted", 0, "total"], "381.40"], [["practice", "extracted", 0, "total"], "381.40"], [["extracted", 1, "order"], "@gone@"], [["practice", "extracted", 1, "order"], "@gone@"], [["extracted", 1, "vat"], "20%"], [["practice", "extracted", 1, "vat"], "20%"], [["extracted", 3, "total"], "2208.75"], [["practice", "extracted", 3, "total"], "2208.75"], [["extracted", 4, "order"], "PO-2231"], [["practice", "extracted", 4, "order"], "PO-2231"], [["extracted", 5, "order"], "PO-2237"], [["practice", "extracted", 5, "order"], "PO-2237"], [["extracted", 5, "vat"], "@gone@"], [["practice", "extracted", 5, "vat"], "@gone@"], [["practice", "extracted", 0, "total"], "381.4"], [["practice", "extracted", 3, "total"], "2,208.75"]], "key": null},
  {"name": "the lesson's records with their fields in another order", "base": "lesson", "changes": [[["expected", 0], {"order": "PO-1041", "currency": "EUR", "total": "1200.00", "date": "2026-03-02", "vendor": "Northwind"}], [["expected", 1], {"order": "PO-1042", "currency": "USD", "total": "86.40", "date": "2026-03-05", "vendor": "Lumen Labs"}], [["expected", 2], {"order": "PO-1047", "currency": "EUR", "total": "430.00", "date": "2026-03-09", "vendor": "Northwind"}], [["expected", 3], {"order": "PO-1050", "currency": "USD", "total": "59.90", "date": "2026-03-12", "vendor": "Harbor Co"}], [["expected", 4], {"order": "PO-1053", "currency": "USD", "total": "2310.50", "date": "2026-03-16", "vendor": "Lumen Labs"}], [["expected", 5], {"order": "PO-1058", "currency": "EUR", "total": "745.00", "date": "2026-03-20", "vendor": "Harbor Co"}], [["extracted", 0], {"order": "PO-1041", "currency": "EUR", "total": "1200.00", "date": "2026-02-03", "vendor": "Northwind"}], [["extracted", 1], {"order": "PO-1042", "currency": "USD", "total": "86.40", "date": "2026-05-03", "vendor": "Lumen Labs"}], [["extracted", 2], {"currency": "EUR", "total": "430.00", "date": "2026-09-03", "vendor": "Northwind"}], [["extracted", 3], {"terms": "net 30", "order": "PO-1050", "currency": "USD", "total": "59.90", "date": "2026-12-03", "vendor": "Harbor Co"}], [["extracted", 4], {"currency": "USD", "total": "2310.50", "date": "2026-03-16", "vendor": "Lumen Labs"}], [["extracted", 5], {"order": "PO-1058", "currency": "EUR", "total": "754.00", "date": "2026-03-20", "vendor": "Harbor Co"}]], "key": null},
  {"name": "the made-up field of July in its last record", "base": "july", "changes": [[["extracted", 1, "notes"], "@gone@"], [["practice", "extracted", 1, "notes"], "@gone@"], [["extracted", 5, "notes"], "rush"], [["practice", "extracted", 5, "notes"], "rush"]], "key": null},
  {"name": "every value at its longest", "base": null, "input": {"fields": ["vendor", "date", "total", "currency", "order"], "expected": [{"vendor": "Northwind Traders", "date": "2026-03-02", "total": "1234567.89", "currency": "Euro of the union", "order": "PO-10410000000000"}, {"vendor": "Lumen Laboratorie", "date": "2026-03-05", "total": "9999999.99", "currency": "US dollar in cash", "order": "PO-10420000000000"}, {"vendor": "Northwind Traders", "date": "2026-03-09", "total": "4300000.00", "currency": "Euro of the union", "order": "PO-10470000000000"}, {"vendor": "Harbor Company Lt", "date": "2026-03-12", "total": "5990000.90", "currency": "US dollar in cash", "order": "PO-10500000000000"}, {"vendor": "Lumen Laboratorie", "date": "2026-03-16", "total": "2310000.50", "currency": "US dollar in cash", "order": "PO-10530000000000"}, {"vendor": "Harbor Company Lt", "date": "2026-03-20", "total": "7450000.00", "currency": "Euro of the union", "order": "PO-10580000000000"}], "extracted": [{"vendor": "Northwind Traders", "date": "2026-02-03", "total": "1234567.89", "currency": "Euro of the union", "order": "PO-10410000000000"}, {"vendor": "Lumen Laboratorie", "date": "2026-05-03", "total": "9999999.99", "currency": "US dollar in cash", "order": "PO-10420000000000"}, {"vendor": "Northwind Traders", "date": "2026-09-03", "total": "4300000.00", "currency": "Euro of the union"}, {"vendor": "Harbor Company Lt", "date": "2026-12-03", "total": "5990000.90", "currency": "US dollar in cash", "order": "PO-10500000000000", "conditions": "net 30"}, {"vendor": "Lumen Laboratorie", "date": "2026-03-16", "total": "2310000.50", "currency": "US dollar in cash"}, {"vendor": "Harbor Company Lt", "date": "2026-03-20", "total": "7540000.00", "currency": "Euro of the union", "order": "PO-10580000000000"}], "practice": {"extracted": [{"vendor": "Northwind Traders", "date": "2026-02-03", "total": "1,234,567.89", "currency": "Euro of the union", "order": "PO-10410000000000"}, {"vendor": "Lumen Laboratorie", "date": "2026-05-03", "total": "9,999,999.99", "currency": "US dollar in cash", "order": "PO-10420000000000"}, {"vendor": "Northwind Traders", "date": "2026-09-03", "total": "4,300,000", "currency": "Euro of the union"}, {"vendor": "Harbor Company Lt", "date": "2026-12-03", "total": "5,990,000.9", "currency": "US dollar in cash", "order": "PO-10500000000000", "conditions": "net 30"}, {"vendor": "Lumen Laboratorie", "date": "2026-03-16", "total": "2,310,000.50", "currency": "US dollar in cash"}, {"vendor": "Harbor Company Lt", "date": "2026-03-20", "total": "7,540,000.00", "currency": "Euro of the union", "order": "PO-10580000000000"}]}}, "key": null}
]""")


def input_of(case):
    """The input of an edge case: its base with its changes made, or its whole input."""
    if case["base"] is None:
        return copy.deepcopy(case["input"])
    lesson = json.loads((FIXTURES / "records.json").read_text(encoding="utf-8"))
    november, july = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    data = copy.deepcopy({"lesson": lesson, "november": november, "july": july}[case["base"]])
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
    def test_records_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "records.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"fields": FIELDS, "expected": EXPECTED, "extracted": EXTRACTED, "practice": {"extracted": practice_answer.EXTRACTED}})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


PUBLISHED_CAPTIONS = [
    "6 invoices, and what the extractor made of them: 5 fields each, 30 fields in all.",
    "As shipped, a record counts only when every field matches. None of the 6 does: 0 percent.",
    "Field by field: 23 of the 30 expected fields are right, 5 are wrong, and 2 are missing.",
    "The table says where. The date is wrong in 4 records, the order number is missing in 2, and the total is wrong in 1.",
    "The 4 wrong dates have day and month the other way round. They are the records whose day could be read as a month.",
    "Record 4 has a field that nobody expects. Of the fields that were extracted 79.3 percent are right; of the fields that were expected, 76.7.",
    "Practice variation: totals written as 1,200.00 and 86.4. Compared as text the total is right in 2 of 6 records; compared as numbers, in 5.",
]

# The sweep of the count tests, the same in both suites: the lesson's first 0 to 8 records, with two more after its six;
# the date of its record 2 on each day from 00 to 32 of April, read as the extractor reads it; the total of its record 6
# with 0 to 9 sevens before the point, read so and in the practice; the vendor of its record 1 in 1 to 20 letters; the
# vendor of its record 4 ending in each character from 30 to 128; the order numbers of its six records kept or left out
# in each of the 64 ways; the field that nobody expects, in its record 4, named in 1 to 12 letters; the total of its
# record 1 written in the practice in each of 17 ways; the first 0 to 4 of its wrong dates moved to a day that could not
# be read as a month; and the total of its record 6, read so and in the practice, at each whole amount from 740.00 to
# 760.00.
SWEEP_MORE = [
    {"vendor": "Northwind", "date": "2026-03-24", "total": "88.00", "currency": "EUR", "order": "PO-1060"},
    {"vendor": "Lumen Labs", "date": "2026-03-27", "total": "412.30", "currency": "USD", "order": "PO-1063"},
]
SWEEP_WRITTEN = ["1200.00", "1,200.00", "1200.0", "1200", "1,200", "1,200.0", "1.200,00", "1 200.00", "12,00.00", "1200.000", "$1200.00", "1200.", "01200.00",
                 "1,2000.00", "1.2e3", "1200.50", "1,200.5"]
SWEEP_KINDS = ("counts", "april days", "total digits", "vendor lengths", "characters", "orders", "name lengths", "rewrites", "dates read right", "record 6 totals")


def sweep_input(base, change):
    """A copy of an input with one change made."""
    data = copy.deepcopy(base)
    change(data)
    return data


def sweep_read(data, place, field, value):
    """A field of record `place`, counted from 1, as read and in the practice; None leaves it out."""
    for record in (data["extracted"][place - 1], data["practice"]["extracted"][place - 1]):
        if value is None:
            record.pop(field, None)
        else:
            record[field] = value


def sweep_every(data, place, field, value):
    """A field of record `place` as expected, as read and in the practice."""
    data["expected"][place - 1][field] = value
    sweep_read(data, place, field, value)


def sweep_inputs():
    """Every input of the sweep, with its kind and what it is."""
    lesson = own_records()
    for count_ in range(0, 9):
        def cut(data, count_=count_):
            data["expected"] = (data["expected"] + copy.deepcopy(SWEEP_MORE))[:count_]
            data["extracted"] = (data["extracted"] + copy.deepcopy(SWEEP_MORE))[:count_]
            data["practice"]["extracted"] = (data["practice"]["extracted"] + copy.deepcopy(SWEEP_MORE))[:count_]
        yield "counts", f"the lesson's first {count_} records", sweep_input(lesson, cut)
    for day in range(0, 33):
        def in_april(data, day=day):
            data["expected"][1]["date"] = f"2026-04-{day:02d}"
            sweep_read(data, 2, "date", f"2026-{day:02d}-04" if 1 <= day <= 12 else f"2026-04-{day:02d}")
        yield "april days", f"record 2 on April {day:02d}", sweep_input(lesson, in_april)
    for digits in range(0, 10):
        yield "total digits", f"record 6 read with a total of {digits} sevens and two zeros", sweep_input(lesson, lambda data: sweep_read(data, 6, "total", "7" * digits + ".00"))
    for length in range(1, 21):
        yield "vendor lengths", f"record 1 from a vendor of {length} letters", sweep_input(lesson, lambda data: sweep_every(data, 1, "vendor", "NorthwindTradersLimited"[:length]))
    for code in range(30, 129):
        yield "characters", f"record 4 from a vendor ending in the character {code}", sweep_input(lesson, lambda data: sweep_every(data, 4, "vendor", "Harbor C" + chr(code)))
    for mask in range(64):
        def orders(data, mask=mask):
            for place in range(1, 7):
                sweep_read(data, place, "order", None if mask & (1 << (place - 1)) else data["expected"][place - 1]["order"])
        yield "orders", f"the order numbers left out by the mask {mask}", sweep_input(lesson, orders)
    for length in range(1, 13):
        def renamed(data, length=length):
            sweep_read(data, 4, "terms", None)
            sweep_read(data, 4, "conditionsxy"[:length], "net 30")
        yield "name lengths", f"the field that nobody expects named in {length} letters", sweep_input(lesson, renamed)
    for written in SWEEP_WRITTEN:
        yield "rewrites", f"the practice writing the total of record 1 as {written}", sweep_input(lesson, lambda data: data["practice"]["extracted"][0].update(total=written))
    for moved in range(0, 5):
        def read_right(data, moved=moved):
            for place in range(1, moved + 1):
                data["expected"][place - 1]["date"] = f"2026-03-{20 + place}"
                sweep_read(data, place, "date", f"2026-03-{20 + place}")
        yield "dates read right", f"the first {moved} wrong dates moved past the twelfth", sweep_input(lesson, read_right)
    for amount in range(740, 761):
        yield "record 6 totals", f"record 6 read with the total {amount}.00", sweep_input(lesson, lambda data: sweep_read(data, 6, "total", f"{amount}.00"))


# The geometry that sets the limits, written here again: a value is written 10 px into its column, in characters of
# 6.3 px, in a cell that ends 122 px into it; the name of the field that nobody expects is written 10 px into its column,
# in a cell that ends 78 px into it.
def value_fits(text):
    return 10 + len(text) * CHAR <= 122


def name_fits(name):
    return 10 + len(name) * CHAR <= 78


def printable(text):
    """Printable ASCII with no space at either end: what the figure's font writes 0.6 em a character."""
    return isinstance(text, str) and text != "" and all(" " <= character <= "~" for character in text) and text.strip(" ") == text


def calendar_date(text):
    """A date of the calendar written year-month-day, or None: the calendar repeats every 400 years, so that a year is
    read as the year at the same place in the cycle from 2000, which datetime holds."""
    if not (isinstance(text, str) and len(text) == 10 and text[4] == "-" and text[7] == "-"):
        return None
    parts = text[:4], text[5:7], text[8:]
    if not all(part.isascii() and part.isdigit() for part in parts):
        return None
    try:
        return datetime.date(2000 + int(parts[0]) % 400, int(parts[1]), int(parts[2]))
    except ValueError:
        return None


def amount_of(text):
    """The amount of a total as the invoices write it, at most seven digits, no zero before another digit, a point and
    two digits, as a fraction; None when it is written another way."""
    if not isinstance(text, str):
        return None
    whole, point, cents = text.partition(".")
    if not (point and len(cents) == 2 and cents.isascii() and cents.isdigit() and whole.isascii() and whole.isdigit() and len(whole) <= 7):
        return None
    if len(whole) > 1 and whole.startswith("0"):
        return None
    return Fraction(int(whole) * 100 + int(cents), 100)


def practice_amount(text):
    """The amount of a total as the practice may write it: as the invoices write it, with commas between the thousands,
    or with one zero after the point, or the point and its zeros, left off; None when it is written another way."""
    if not isinstance(text, str):
        return None
    whole, point, part = text.partition(".")
    if point and not (1 <= len(part) <= 2 and part.isascii() and part.isdigit()):
        return None
    groups = whole.split(",")
    if not all(group.isascii() and group.isdigit() for group in groups):
        return None
    if len(groups) > 1 and not (len(groups[0]) <= 3 and all(len(group) == 3 for group in groups[1:])):
        return None
    if groups[0].startswith("0") and whole != "0":
        return None
    return Fraction(int(whole.replace(",", "")) * 100 + int((part + "00")[:2]), 100)


def copied(record, original):
    """A practice record is its extracted record, with the total, if it has one, written as a text another way."""
    return (isinstance(record, dict) and ("total" in record) == ("total" in original) and isinstance(record.get("total", ""), str)
            and dict(record, total=None) == dict(original, total=None))


def read_as(want):
    """A date as the extractor reads it: with day and month the other way round when the day could be read as a month."""
    day = calendar_date(want)
    return f"{want[:4]}-{day.day:02d}-{day.month:02d}" if day.day <= 12 else want


def named_totals(data):
    """The practice totals written another way than the expected ones, and the same amount, in the order of the records."""
    return [one["total"] for want, one in zip(data["expected"], data["practice"]["extracted"])
            if one["total"] != want["total"] and practice_amount(one["total"]) == amount_of(want["total"])]


def conditions(data):
    """What must hold for the figure to draw an input, worked out another way. Each is asked only once those before it
    hold."""
    wanted = lambda: data["expected"]
    got = lambda: data["extracted"]
    copies = lambda: data["practice"]["extracted"]

    def made_up():
        return [name for record in got() for name in record if name not in FIELDS]

    def tally():
        return counts_another_way(wanted(), got(), FIELDS)[0]

    return [
        ("the input is fields, expected, extracted and practice", lambda: isinstance(data, dict) and sorted(data) == sorted(INPUT)),
        ("the five fields of the lesson, in its order, as the heads of the columns name them", lambda: data["fields"] == ["vendor", "date", "total", "currency", "order"]),
        ("six records expected and six extracted, as the title counts six invoices", lambda: all(isinstance(records, list) and len(records) == 6 for records in (wanted(), got()))),
        ("every expected record the five fields and no other, each printable ASCII that its cell holds",
         lambda: all(isinstance(record, dict) and sorted(record) == sorted(FIELDS) and all(printable(record[field]) and value_fits(record[field]) for field in FIELDS) for record in wanted())),
        ("every expected date a date of the calendar whose day is not its month",
         lambda: all(calendar_date(record["date"]) is not None and calendar_date(record["date"]).day != calendar_date(record["date"]).month for record in wanted())),
        ("every expected total as the invoices write it", lambda: all(amount_of(record["total"]) is not None for record in wanted())),
        ("every extracted record fields whose values are texts", lambda: all(isinstance(record, dict) and all(isinstance(value, str) for value in record.values()) for record in got())),
        ("the practice six extracted records", lambda: isinstance(data["practice"], dict) and list(data["practice"]) == ["extracted"] and isinstance(copies(), list) and len(copies()) == 6),
        ("each practice record its extracted record, with the total written as a text another way", lambda: all(copied(record, original) for record, original in zip(copies(), got()))),
        ("the vendor and the currency read as they were expected", lambda: all(one.get("vendor") == want["vendor"] and one.get("currency") == want["currency"] for want, one in zip(wanted(), got()))),
        ("each date read with day and month the other way round exactly when its day could be read as a month", lambda: all(one.get("date") == read_as(want["date"]) for want, one in zip(wanted(), got()))),
        ("every total read as the invoices write it, none left out", lambda: all(amount_of(one.get("total")) is not None for one in got())),
        ("every order number read as it was expected, or left out", lambda: all(one.get("order", want["order"]) == want["order"] for want, one in zip(wanted(), got()))),
        ("one field that nobody expects, named in small letters that its cell holds",
         lambda: len(made_up()) == 1 and made_up()[0].isascii() and made_up()[0].isalpha() and made_up()[0].islower() and name_fits(made_up()[0])),
        ("every practice total the amount that was read, written as it is, with commas between the thousands, or with zeros after the point left off",
         lambda: all(practice_amount(record["total"]) is not None and practice_amount(record["total"]) == amount_of(original["total"]) for record, original in zip(copies(), got()))),
        ("at least two wrong dates, two missing order numbers and one wrong total, as the captions count them",
         lambda: tally()["date"]["wrong"] >= 2 and tally()["order"]["missing"] >= 2 and tally()["total"]["wrong"] >= 1),
        ("two of the totals that are right written another way in the practice, as its caption names two", lambda: len(named_totals(data)) >= 2),
    ]


def drawable(data):
    """Whether every condition holds of an input, asked in their order."""
    return all(holds() for _, holds in conditions(data))


def tenth(share):
    """A share in percent to one decimal: the nearest tenth of the fraction it is."""
    return round(Fraction(share).limit_denominator(1000) * 1000) / 10


def trace_worked_out(data):
    """The trace, worked out another way than the walk: every verdict from the flat list of lesson_support, the table and
    the shares from it, a record whole when every one of its verdicts is right, and the practice's totals read as
    amounts."""
    wanted, got, copies = data["expected"], data["extracted"], data["practice"]["extracted"]
    flat = verdicts(wanted, got, FIELDS)
    counts, made_up = counts_another_way(wanted, got, FIELDS)
    precision, recall = shares_another_way(wanted, got, FIELDS)
    rows = [[(field, verdict) for at, field, verdict in flat if at == place] for place in range(len(wanted))]
    return {
        "fields": FIELDS,
        "records": [{"verdicts": {field: verdict for field, verdict in row if verdict != "made up"}, "madeUp": [field for field, verdict in row if verdict == "made up"],
                     "whole": all(verdict == "right" for _, verdict in row)} for row in rows],
        "counts": counts,
        "madeUp": made_up,
        "shipped": {"whole": sum(1 for row in rows if all(verdict == "right" for _, verdict in row)), "of": len(wanted)},
        "precision": tenth(precision),
        "recall": tenth(recall),
        "practice": {"asText": sum(1 for want, one in zip(wanted, copies) if one["total"] == want["total"]),
                     "asNumbers": sum(1 for want, one in zip(wanted, copies) if practice_amount(one["total"]) == amount_of(want["total"])), "of": len(wanted)},
    }


def captions_worked_out(data):
    """The seven captions, written from the trace worked out another way; what the limits fix is written as it is."""
    trace = trace_worked_out(data)
    counts, whole, practice = trace["counts"], trace["shipped"]["whole"], trace["practice"]
    summed = {name: sum(counts[field][name] for field in FIELDS) for name in ("right", "wrong", "missing")}
    place = next(at + 1 for at, record in enumerate(trace["records"]) if record["madeUp"])
    named = named_totals(data)
    return [
        "6 invoices, and what the extractor made of them: 5 fields each, 30 fields in all.",
        f"As shipped, a record counts only when every field matches. {whole or 'None'} of the 6 {'do' if whole > 1 else 'does'}: {math.floor(Fraction(100 * whole, 6) + Fraction(1, 2))} percent.",
        f"Field by field: {summed['right']} of the 30 expected fields are right, {summed['wrong']} are wrong, and {summed['missing']} are missing.",
        f"The table says where. The date is wrong in {counts['date']['wrong']} records, the order number is missing in {counts['order']['missing']}, and the total is wrong in {counts['total']['wrong']}.",
        f"The {counts['date']['wrong']} wrong dates have day and month the other way round. They are the records whose day could be read as a month.",
        f"Record {place} has a field that nobody expects. Of the fields that were extracted {trace['precision']:.1f} percent are right; of the fields that were expected, {trace['recall']:.1f}.",
        f"Practice variation: totals written as {named[0]} and {named[1]}. Compared as text the total is right in {practice['asText']} of 6 records; compared as numbers, in {practice['asNumbers']}.",
    ]


def lines_worked_out(data):
    """The four lines under the grid of the finished picture, written from the trace worked out another way."""
    trace = trace_worked_out(data)
    counts, whole, practice = trace["counts"], trace["shipped"]["whole"], trace["practice"]
    summed = {name: sum(counts[field][name] for field in FIELDS) for name in ("right", "wrong", "missing")}
    return [
        f"as shipped: {whole} of 6 records {'matches' if whole == 1 else 'match'} in every field",
        f"field by field: {summed['right']} fields are right, {summed['wrong']} are wrong, and {summed['missing']} are missing",
        f"of the fields that were extracted {trace['precision']:.1f} percent are right; of the fields that were expected, {trace['recall']:.1f} percent",
        f"practice: the total is right in {practice['asText']} of 6 records as text, and in {practice['asNumbers']} as a number",
    ]


class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further batches of six invoices that the same extractor read, and turns
    away any input it could not draw truthfully. These pin both further batches to the lesson's functions, and the
    limits to their edges."""

    def claims_hold(self, data, trace, what):
        """What the captions say of an input, checked another way: the trace is what the flat list of verdicts gives,
        every condition holds of it, and the real functions, called as the lesson calls them, do what the captions say:
        what shipped counts the records that match in every field; field by field the vendor and the currency are always
        right, the order number is right or missing and the total right or wrong; a date is wrong exactly when its day
        could be read as a month, with day and month the other way round; one field that nobody expects; the two shares;
        and in the practice the total compared as text and as a number, with the two totals the caption names written
        another way and the same number to the practice answer."""
        self.assertEqual(trace, trace_worked_out(data), what)
        for claim, holds in conditions(data):
            self.assertTrue(holds(), f"{what}: {claim}")
        wanted, got, copies = data["expected"], data["extracted"], data["practice"]["extracted"]
        counts, made_up = by_field(wanted, got, FIELDS)
        self.assertEqual(exact_shipped(wanted, got), sum(1 for want, one in zip(wanted, got) if one == want), f"{what}: what shipped")
        self.assertEqual(exact_shipped(wanted, got), trace["shipped"]["whole"], what)
        self.assertEqual([counts["vendor"]["right"], counts["currency"]["right"], counts["order"]["wrong"], counts["total"]["missing"], made_up], [6, 6, 0, 0, 1],
                         f"{what}: the table names what is wrong in the date, the order number and the total alone, and one field that nobody expects")
        self.assertTrue(counts["date"]["wrong"] >= 2 and counts["order"]["missing"] >= 2 and counts["total"]["wrong"] >= 1,
                        f"{what}: the wrong dates and the missing order numbers are counted in the plural, and a total is wrong")
        for place, (want, one) in enumerate(zip(wanted, got)):
            year, month, day = want["date"].split("-")
            self.assertEqual(one["date"] != want["date"], int(day) <= 12, f"{what}: the date of record {place + 1} is wrong exactly when its day could be read as a month")
            if one["date"] != want["date"]:
                self.assertEqual(one["date"].split("-"), [year, day, month], f"{what}: record {place + 1} has day and month the other way round")
        self.assertEqual([place + 1 for place, one in enumerate(got) if set(one) - set(FIELDS)], [next(place + 1 for place, record in enumerate(trace["records"]) if record["madeUp"])],
                         f"{what}: the record the caption names has the field that nobody expects")
        precision, recall = totals(counts, made_up)
        self.assertEqual([round(100 * precision, 1), round(100 * recall, 1)], [trace["precision"], trace["recall"]], f"{what}: the two shares")
        as_text, _ = by_field(wanted, copies, FIELDS)
        as_numbers, _ = practice_answer.by_field(wanted, copies, FIELDS)
        self.assertEqual([as_text["total"]["right"], as_numbers["total"]["right"]], [trace["practice"]["asText"], trace["practice"]["asNumbers"]], f"{what}: the total compared as text and as a number")
        named = [(want["total"], one["total"]) for want, one in zip(wanted, copies) if one["total"] != want["total"] and practice_answer.same("total", want["total"], one["total"])]
        self.assertGreaterEqual(len(named), 2, f"{what}: two totals written another way")
        self.assertEqual([written for _, written in named], written_another_way(data), f"{what}: the totals written another way, and the same number to the practice answer")
        self.assertEqual([caption for _, _, caption in captions_of(trace, data)], captions_worked_out(data), what)
        self.assertEqual(lines_of(trace), lines_worked_out(data), what)

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further batches of six invoices (alternate-inputs.json) that the same
        extractor read: six from November, where only two days could be read as a month, so that two dates are wrong and
        one record matches in every field; then six from July, where five days could be read as a month, so that five
        dates are wrong, two totals are wrong and three order numbers are missing. Each trace (alternate-traces.json) is
        what the real functions give, and the captions say what was found."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = own_records()
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own records are traced as before")
        every = [derive_trace(), *traces]
        for data, trace, what in zip([own, *inputs], every, ["the lesson", "November", "July"]):
            self.assertEqual(list(data), INPUT, what)
            self.assertEqual(limits_broken(data), [], what)
            self.claims_hold(data, trace, what)

        def places(trace, field, verdict):
            return [place + 1 for place, record in enumerate(trace["records"]) if record["verdicts"][field] == verdict]

        # The records whose dates are wrong, whose order numbers are missing and whose totals are wrong, the record with
        # the field that nobody expects and its name, the records that match in every field, the two shares, and the
        # practice: the lesson's, November's and July's.
        self.assertEqual([(places(trace, "date", "wrong"), places(trace, "order", "missing"), places(trace, "total", "wrong"),
                           [(place + 1, record["madeUp"]) for place, record in enumerate(trace["records"]) if record["madeUp"]],
                           [place + 1 for place, record in enumerate(trace["records"]) if record["whole"]], trace["precision"], trace["recall"], trace["practice"]) for trace in every], [
            ([1, 2, 3, 4], [3, 5], [6], [(4, ["terms"])], [], 79.3, 76.7, {"asText": 2, "asNumbers": 5, "of": 6}),
            ([1, 2], [5, 6], [4], [(6, ["vat"])], [3], 86.2, 83.3, {"asText": 3, "asNumbers": 5, "of": 6}),
            ([1, 2, 3, 4, 5], [1, 4, 6], [3, 5], [(2, ["notes"])], [], 71.4, 66.7, {"asText": 1, "asNumbers": 4, "of": 6})])
        # How many dates are wrong, the record with the field that nobody expects, how many totals are right as text, and
        # the share of what was extracted that is right: no two batches share one, and no vendor is in two batches.
        features = [(trace["counts"]["date"]["wrong"], next(place for place, record in enumerate(trace["records"]) if record["madeUp"]), trace["practice"]["asText"], trace["precision"])
                    for trace in every]
        for one in range(3):
            for other in range(one + 1, 3):
                for which, value in enumerate(features[one]):
                    self.assertNotEqual(value, features[other][which], f"each further input is another batch than the lesson's: {one}, {other}, {which}")
        vendors = [{record["vendor"] for record in data["expected"]} for data in [own, *inputs]]
        self.assertEqual([vendors[0] & vendors[1], vendors[0] & vendors[2], vendors[1] & vendors[2]], [set(), set(), set()], "no vendor is in two batches")
        # The records of each further batch as expected, as the figure writes what was extracted, and the totals of the
        # practice.
        self.assertEqual([[" ".join(record[field] for field in FIELDS) for record in data["expected"]] for data in inputs], [
            ["Juniper Print 2026-11-04 318.40 GBP PO-2210", "Kestrel Paper 2026-11-09 1475.00 GBP PO-2214", "Slate Works 2026-11-17 96.00 EUR PO-2219", "Juniper Print 2026-11-23 2208.75 GBP PO-2226", "Kestrel Paper 2026-11-26 540.00 GBP PO-2231", "Slate Works 2026-11-30 12.50 EUR PO-2237"],
            ["Mesa Medical 2026-07-01 2860.00 USD PO-3302", "Orchard Labs 2026-07-03 74.25 USD PO-3305", "Bluefin Supply 2026-07-08 1920.00 CAD PO-3311", "Mesa Medical 2026-07-10 415.60 USD PO-3318", "Orchard Labs 2026-07-12 3050.00 USD PO-3320", "Bluefin Supply 2026-07-21 238.90 CAD PO-3327"],
        ])
        self.assertEqual([[" ".join(record.get(field, "missing") for field in FIELDS) + "".join(f" {name}={record[name]}" for name in record if name not in FIELDS)
                           for record in data["extracted"]] for data in inputs], [
            ["Juniper Print 2026-04-11 318.40 GBP PO-2210", "Kestrel Paper 2026-09-11 1475.00 GBP PO-2214", "Slate Works 2026-11-17 96.00 EUR PO-2219", "Juniper Print 2026-11-23 2280.75 GBP PO-2226", "Kestrel Paper 2026-11-26 540.00 GBP missing", "Slate Works 2026-11-30 12.50 EUR missing vat=20%"],
            ["Mesa Medical 2026-01-07 2860.00 USD missing", "Orchard Labs 2026-03-07 74.25 USD PO-3305 notes=rush", "Bluefin Supply 2026-08-07 192.00 CAD PO-3311", "Mesa Medical 2026-10-07 415.60 USD missing", "Orchard Labs 2026-12-07 3005.00 USD PO-3320", "Bluefin Supply 2026-07-21 238.90 CAD missing"],
        ])
        self.assertEqual([[record["total"] for record in data["practice"]["extracted"]] for data in inputs], [
            ["318.40", "1,475.00", "96.00", "2,280.75", "540.00", "12.5"],
            ["2,860.00", "74.25", "192.00", "415.6", "3,005.00", "238.9"],
        ])
        self.assertEqual([caption for _, _, caption in captions_of(derive_trace())], PUBLISHED_CAPTIONS, "the lesson's own captions are as before")
        self.assertEqual([caption for _, _, caption in captions_of(derive_trace(), own)], PUBLISHED_CAPTIONS, "and so are they, given the lesson's own records")
        self.assertEqual([[caption for _, _, caption in captions_of(trace, data)] for data, trace in zip(inputs, traces)], FURTHER_CAPTIONS)
        for data, trace in zip(inputs, traces):
            for _, seconds, caption in captions_of(trace, data):
                self.assertLessEqual(len(caption) / seconds, 60)
                self.assertNotRegex(caption, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. Every limit refuses an input first, and a
        condition worked out here fails exactly where a limit does."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (166, 166))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
                self.assertEqual(drawable(data), not keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 32)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS), "every limit refuses an input first")
        # Where the two languages part, the limits refuse the input in both: a character beyond the basic plane is one in
        # Python and two in JavaScript; an Arabic-Indic digit is a digit to isdigit and no digit 0 to 9; and Python's float
        # reads Arabic-Indic digits, an exponent, an underscore between the thousands and nan, so that the practice answer,
        # as Python runs it, finds 1200 in three of them, where the model's sameNumber reads none of them.
        by_name = {name: data for name, data, _ in cases}
        self.assertEqual((len("\U0001f600"), "\u0661".isdigit(), re.fullmatch("[0-9]+", "\u0661")), (1, True, None))
        self.assertEqual([practice_answer.same("total", "1200.00", written) for written in ("\u0661\u0662\u0660\u0660", "1.2e3", "1_200.00", "nan")], [True, True, True, False])
        for name, key in (("a vendor with a character beyond the basic plane", "expected"), ("a vendor that ends in a lone surrogate", "expected"),
                          ("a date written in Arabic-Indic digits", "expected"), ("a practice total written in Arabic-Indic digits", "rewritten"),
                          ("a practice total written with an exponent", "rewritten"), ("a practice total with an underscore between the thousands", "rewritten"),
                          ("a practice total that is nan", "rewritten"), ("an input with a fifth field named __proto__", "fields"),
                          ("an expected record with a field named __proto__", "expected"), ("a field that nobody expects named __proto__", "madeup"),
                          ("an expected total that is a number", "expected"), ("an extracted total that is a number", "extracted"), ("a practice total that is a number", "copies"),
                          ("February 29 in 2000", None), ("February 29 in 2100", "date"), ("a date whose day is its month", "date")):
            self.assertEqual(limits_broken(by_name[name]), [key] if key else [], name)
        # A value is written 10 px into its column, 6.3 px a character, in a cell that ends 122 px into it: 17 characters
        # end at 117.1 and 18 at 123.4. The name of the field that nobody expects is written 10 px into its column, in a
        # cell that ends 78 px into it: 10 letters end at 73 and 11 at 79.3.
        self.assertEqual((COUNT, LONGEST, NAME, CHAR, FIELDS), (6, 17, 10, 6.3, ["vendor", "date", "total", "currency", "order"]))
        self.assertEqual([round(10 + length * CHAR, 6) for length in (17, 18, 10, 11)], [117.1, 123.4, 73.0, 79.3])
        self.assertEqual([value_fits("x" * 17), value_fits("x" * 18), name_fits("x" * 10), name_fits("x" * 11)], [True, False, True, False])
        for name, data in drawn.items():
            with self.subTest(name):
                trace = derive_trace(data)
                self.claims_hold(data, trace, name)
                self.assertTrue(all(len(caption) / seconds <= 60 for _, seconds, caption in captions_of(trace, data)), name)

    def test_every_input_the_limits_allow_is_drawn_and_every_other_is_refused(self):
        """The lesson's first 0 to 8 records, with two more after its six; the date of its record 2 on each day from 00 to
        32 of April; the total of its record 6 with 0 to 9 sevens before the point; the vendor of its record 1 in 1 to 20
        letters; the vendor of its record 4 ending in each character from 30 to 128; its order numbers kept or left out in
        each of the 64 ways; the field that nobody expects named in 1 to 12 letters; the total of its record 1 written in
        the practice in each of 17 ways; the first 0 to 4 of its wrong dates moved past the twelfth; and the total of its
        record 6 at each whole amount from 740.00 to 760.00: the limits draw exactly those every condition holds of,
        worked out here, 1, 29, 7, 17, 94, 57, 10, 6, 3 and 20 of each,
        and refuse every other. The captions of each are read at 60 characters a second at most. The node suite holds the
        model to the same counts."""
        allowed = dict.fromkeys(SWEEP_KINDS, 0)
        swept = dict.fromkeys(SWEEP_KINDS, 0)
        fastest = 0
        longest = 0
        for kind, what, data in sweep_inputs():
            swept[kind] += 1
            allow = drawable(data)
            self.assertEqual(limits_broken(data) == [], allow, what)
            if allow:
                allowed[kind] += 1
                trace = derive_trace(data)
                self.claims_hold(data, trace, what)
                fastest = max([fastest] + [len(caption) / seconds for _, seconds, caption in captions_of(trace, data)])
                longest = max([longest] + [len(line) for line in lines_worked_out(data)])
        self.assertEqual(swept, {"counts": 9, "april days": 33, "total digits": 10, "vendor lengths": 20, "characters": 99, "orders": 64, "name lengths": 12, "rewrites": 17, "dates read right": 5, "record 6 totals": 21})
        self.assertEqual((allowed, longest), ({"counts": 1, "april days": 29, "total digits": 7, "vendor lengths": 17, "characters": 94, "orders": 57, "name lengths": 10, "rewrites": 6, "dates read right": 3, "record 6 totals": 20}, 104), "the counts allowed, and the longest line under the grid in the sweep")
        self.assertLessEqual(fastest, 60)


def own_records():
    """The lesson's own input, as the fixture holds it."""
    return json.loads((FIXTURES / "records.json").read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()

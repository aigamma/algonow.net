"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every table of counts is
compared with one found another way, from one flat list with a verdict for
every field of every record (lesson_support.py). The seeded property checks
and the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, counts_another_way, expected, run_alone, run_source_alone, shares_another_way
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


def derive_trace():
    """Everything the animation shows, from the real functions: a verdict for
    every field of every record, the table of counts, what shipped, the two
    shares, and the practice variation."""
    counts, made_up = by_field(EXPECTED, EXTRACTED, FIELDS)
    precision, recall = totals(counts, made_up)
    records = []
    for place in range(len(EXPECTED)):
        want, got = EXPECTED[place], EXTRACTED[place]
        verdict = {}
        for field in FIELDS:
            verdict[field] = "missing" if field not in got else ("right" if got[field] == want[field] else "wrong")
        records.append({"verdicts": verdict, "madeUp": sorted(set(got) - set(FIELDS)), "whole": got == want})
    as_text = sum(1 for place in range(len(EXPECTED)) if practice_answer.EXTRACTED[place]["total"] == EXPECTED[place]["total"])
    practice_counts, _ = practice_answer.by_field(EXPECTED, practice_answer.EXTRACTED, FIELDS)
    return {
        "fields": FIELDS,
        "records": records,
        "counts": counts,
        "madeUp": made_up,
        "shipped": {"whole": exact_shipped(EXPECTED, EXTRACTED), "of": len(EXPECTED)},
        "precision": round(100 * precision, 1),
        "recall": round(100 * recall, 1),
        "practice": {"asText": as_text, "asNumbers": practice_counts["total"]["right"], "of": len(EXPECTED)},
    }


class AnimationFixtures(unittest.TestCase):
    def test_records_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "records.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"fields": FIELDS, "expected": EXPECTED, "extracted": EXTRACTED, "practice": {"extracted": practice_answer.EXTRACTED}})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()

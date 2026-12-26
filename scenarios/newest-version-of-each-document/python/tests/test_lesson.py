"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every choice of a newest
version is compared with one made another way, by padding every part with
zeros and comparing the texts (lesson_support.py). The seeded property checks
and the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import datetime
import json
import random
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, newest_another_way, padded, run_alone, run_source_alone
from newest_version import practice_answer
from newest_version.solution import DOCS, newest, newest_as_text, parts

NEWEST = {"refunds": "1.10", "shipping": "2.1", "privacy": "10", "warranty": "1.2.1", "gift-cards": "1.0"}
SHIPPED = {"refunds": "1.9", "shipping": "2.1", "privacy": "9", "warranty": "1.2.1", "gift-cards": "1.0"}
IN_FORCE = {"refunds": "1.9", "shipping": "2.1", "privacy": "10", "warranty": "1.2"}


def versions(best):
    return {name: entry["version"] for name, entry in best.items()}


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_ten_versions_of_five_documents(self):
        self.assertEqual(len(DOCS), 10)
        self.assertEqual([entry["doc"] for entry in DOCS], ["refunds"] * 3 + ["shipping"] * 2 + ["privacy"] * 2 + ["warranty"] * 2 + ["gift-cards"])
        self.assertEqual([entry["version"] for entry in DOCS], ["1.8", "1.9", "1.10", "2.0", "2.1", "9", "10", "1.2", "1.2.1", "1.0"])
        self.assertEqual(len({(entry["doc"], entry["version"]) for entry in DOCS}), 10, "no version of a document is there twice")
        for entry in DOCS:
            self.assertEqual(sorted(entry), ["doc", "text", "version"])
            self.assertTrue(entry["text"].endswith("."))

    def test_parts_turns_a_version_into_a_tuple_of_whole_numbers(self):
        self.assertEqual((parts("1.10"), parts("1.9"), parts("10"), parts("1.2.1"), parts("0"), parts("4.0.0.12")), ((1, 10), (1, 9), (10,), (1, 2, 1), (0,), (4, 0, 0, 12)))
        self.assertEqual((parts("007"), parts("1.010")), ((7,), (1, 10)), "zeros in front change nothing")
        self.assertEqual(parts("\uff11.\uff12"), (1, 2), "digits of another script are digits")
        self.assertTrue(all(type(part) is int for part in parts("3.14.159")) and type(parts("3")) is tuple)

    def test_a_version_that_is_not_whole_numbers_with_dots_is_refused(self):
        for version in ("1.x", "", "v2", "1..2", "1.2.", ".1", " 1.2", "1.-2", "1,2", "1.2-beta", "one", "1.\u00b2", "1.2\n", "+1.2"):
            with self.assertRaises(ValueError) as caught:
                parts(version)
            self.assertEqual(str(caught.exception), f"version {version!r} is not whole numbers with dots between them")

    def test_text_is_compared_character_by_character_and_tuples_part_by_part(self):
        self.assertTrue("1.9" > "1.10" and "9" > "10" and "2.0" > "10.0", "as text the character 9 beats the character 1")
        self.assertTrue(parts("1.9") < parts("1.10") and parts("9") < parts("10") and parts("2.0") < parts("10.0"))
        self.assertTrue(parts("1.2") < parts("1.2.1") < parts("1.3"), "one more part is later, and a larger part is later still")
        self.assertTrue(parts("2.0") > parts("2"), "a part of 0 at the end still counts as one more part")
        mixed = ["1.10", "1.9", "1.8", "2.0", "1.2.1", "1.2"]
        self.assertEqual(sorted(mixed), ["1.10", "1.2", "1.2.1", "1.8", "1.9", "2.0"])
        self.assertEqual(sorted(mixed, key=parts), ["1.2", "1.2.1", "1.8", "1.9", "1.10", "2.0"])
        self.assertEqual(sorted(mixed, key=parts), sorted(mixed, key=padded))

    def test_a_version_read_as_a_decimal_number_is_the_same_mistake(self):
        self.assertEqual(float("1.10"), 1.1)
        self.assertLess(float("1.10"), float("1.9"), "as a decimal number 1.10 is below 1.9 as well")
        self.assertEqual(int(" 12"), 12, "and int alone lets a space pass, which is why isdecimal comes first")
        self.assertFalse(" 12".isdecimal())

    def test_newest_keeps_the_highest_version_of_each_document(self):
        best = newest(DOCS)
        self.assertEqual(versions(best), NEWEST)
        self.assertEqual(list(best), ["refunds", "shipping", "privacy", "warranty", "gift-cards"], "in the order in which the documents first appear")
        self.assertEqual(best, newest_another_way(DOCS))
        self.assertTrue(all(any(entry is kept for entry in DOCS) for kept in best.values()), "the entries themselves, not copies")
        self.assertEqual(best["refunds"]["text"], "Refunds within 14 days.")
        self.assertEqual(newest([]), {})

    def test_what_shipped_keeps_an_old_version_of_two_documents(self):
        best = newest_as_text(DOCS)
        self.assertEqual(versions(best), SHIPPED)
        self.assertEqual([name for name in best if best[name]["version"] != NEWEST[name]], ["refunds", "privacy"])
        self.assertEqual(best["refunds"]["text"], "Refunds within 30 days.")

    def test_the_order_of_the_store_does_not_matter(self):
        for order in (list(reversed(DOCS)), sorted(DOCS, key=lambda entry: entry["text"]), sorted(DOCS, key=lambda entry: entry["version"])):
            self.assertEqual(versions(newest(order)), NEWEST)
        rng = random.Random(42)
        for _ in range(50):
            order = list(DOCS)
            rng.shuffle(order)
            self.assertEqual(versions(newest(order)), NEWEST)
            self.assertEqual(versions(newest_as_text(order)), SHIPPED, "what shipped is wrong in every order")

    def test_of_two_entries_with_the_same_version_the_first_is_kept(self):
        first = {"doc": "terms", "version": "2.0", "text": "first"}
        second = {"doc": "terms", "version": "2.0", "text": "second"}
        self.assertIs(newest([first, second])["terms"], first)
        self.assertIs(newest([second, first])["terms"], second)
        same = {"doc": "terms", "version": "02.00", "text": "written with zeros"}
        self.assertIs(newest([first, same])["terms"], first, "2.0 and 02.00 are the same version")

    def test_a_bad_version_stops_newest_even_when_it_is_the_only_one_of_its_document(self):
        with self.assertRaisesRegex(ValueError, r"^version 'v2' is not whole numbers with dots between them$"):
            newest([{"doc": "terms", "version": "v2", "text": ""}])
        with self.assertRaisesRegex(ValueError, r"version '1\.x'"):
            newest(DOCS + [{"doc": "refunds", "version": "1.x", "text": ""}])
        with self.assertRaisesRegex(ValueError, r"version ''"):
            newest([{"doc": "a", "version": "1", "text": ""}, {"doc": "b", "version": "", "text": ""}])
        self.assertEqual(versions(newest_as_text([{"doc": "terms", "version": "v2", "text": ""}])), {"terms": "v2"}, "what shipped takes any text")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(DOCS)
        newest(DOCS)
        newest_as_text(DOCS)
        dates = dict(practice_answer.FROM)
        practice_answer.newest_in_force(DOCS, practice_answer.FROM, practice_answer.TODAY)
        self.assertEqual((DOCS, practice_answer.FROM), (before, dates))


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its newest_in_force replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def newest_in_force(docs, dates, today):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: refunds 1.10 starts on 2027-01-01, so on 2026-12-25 the version in force is 1.9; got 1.10\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_leaves_out_what_starts_today(self):
        strict = '''def newest_in_force(docs, dates, today):
    current = []
    for entry in docs:
        if dates[(entry["doc"], entry["version"])] < today:
            current.append(entry)
    return newest(current)'''
        self.assertEqual(self.first_line_of(strict), "NOT OK: shipping 2.1 starts on 2026-12-25, which is today, so it is in force; got 2.0")

    def test_starter_check_catches_a_version_that_falls_back_to_a_version_not_yet_in_force(self):
        fallback = '''def newest_in_force(docs, dates, today):
    current = []
    for entry in docs:
        if dates[(entry["doc"], entry["version"])] <= today:
            current.append(entry)
    best = newest(current)
    for name, entry in newest(docs).items():
        if name not in best:
            best[name] = entry
    return best'''
        self.assertEqual(self.first_line_of(fallback), "NOT OK: gift-cards has no version in force before 2027-02-01, and is left out; got 1.0")

    def test_starter_check_catches_a_version_that_compares_the_versions_in_force_as_text(self):
        as_text = '''def newest_in_force(docs, dates, today):
    best = {}
    for entry in docs:
        name = entry["doc"]
        if dates[(name, entry["version"])] > today:
            continue
        if name not in best or entry["version"] > best[name]["version"]:
            best[name] = entry
    return best'''
        self.assertEqual(self.first_line_of(as_text), "NOT OK: the versions in force are refunds 1.9, shipping 2.1, privacy 10, and warranty 1.2; got {'refunds': '1.9', 'shipping': '2.1', 'privacy': '9', 'warranty': '1.2'}")

    def test_a_version_that_skips_in_one_loop_also_prints_the_expected_output(self):
        other = '''def newest_in_force(docs, dates, today):
    best = {}
    for entry in docs:
        name = entry["doc"]
        if dates[(name, entry["version"])] > today:
            continue
        if name not in best or parts(entry["version"]) > parts(best[name]["version"]):
            best[name] = entry
    return best'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_counts_only_the_versions_that_are_in_force(self):
        in_force, dates, today = practice_answer.newest_in_force, practice_answer.FROM, practice_answer.TODAY
        self.assertEqual((today, len(dates)), ("2026-12-25", 10))
        self.assertEqual(sorted(dates), sorted((entry["doc"], entry["version"]) for entry in DOCS), "every version has a date")
        self.assertEqual(versions(in_force(DOCS, dates, today)), IN_FORCE)
        self.assertEqual(in_force(DOCS, dates, today)["refunds"]["text"], "Refunds within 30 days.")
        self.assertEqual(versions(in_force(DOCS, dates, "2027-01-01")), {"refunds": "1.10", "shipping": "2.1", "privacy": "10", "warranty": "1.2.1"}, "on the day a version starts it is in force")
        self.assertEqual(versions(in_force(DOCS, dates, "2026-12-31"))["warranty"], "1.2.1")
        self.assertEqual(versions(in_force(DOCS, dates, "2027-02-01"))["gift-cards"], "1.0")
        self.assertEqual(in_force(DOCS, dates, "2024-01-01"), {}, "before the first date nothing is in force")
        self.assertEqual(versions(in_force(DOCS, dates, "2099-12-31")), NEWEST)
        with self.assertRaises(KeyError):
            in_force(DOCS + [{"doc": "terms", "version": "1", "text": ""}], dates, today)

    def test_dates_written_with_two_digits_compare_as_text_as_they_do_as_dates(self):
        days = sorted(set(practice_answer.FROM.values()) | {practice_answer.TODAY, "2026-09-25", "2026-10-01"})
        for first in days:
            for second in days:
                self.assertEqual(first < second, datetime.date.fromisoformat(first) < datetime.date.fromisoformat(second), (first, second))
        self.assertFalse("2026-9-25" < "2026-12-25", "a month written with one digit breaks it, as a version does")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def newest_in_force(docs, dates, today):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, "# Every version of every document", "TODAY = "), segment(text, "# Every version of every document", "def newest_as_text("), "the practice has the documents, parts, and newest of the worked example")


def compared(first, second):
    """How two versions are compared, step by step: as text, the characters
    up to the first two that differ, and as numbers, the parts up to the
    first two that differ. A side that has run out is written as None."""
    def steps(left, right):
        out = []
        for index in range(max(len(left), len(right))):
            a = left[index] if index < len(left) else None
            b = right[index] if index < len(right) else None
            out.append([a, b])
            if a != b:
                break
        return out
    return {"first": first, "second": second, "characters": steps(list(first), list(second)), "numbers": steps(list(parts(first)), list(parts(second))),
            "firstIsLaterAsText": first > second, "firstIsLaterAsNumbers": parts(first) > parts(second)}


def derive_trace():
    """Everything the animation needs, from the real functions: every entry
    with its version as a tuple, the choice of each rule for every document,
    the documents that shipped with an old version, the comparison of the two
    refund versions step by step, the two answers about refunds, and the
    choice of the practice answer. The animation's JavaScript port must
    reproduce this exactly."""
    shipped, best = newest_as_text(DOCS), newest(DOCS)
    in_force = practice_answer.newest_in_force(DOCS, practice_answer.FROM, practice_answer.TODAY)
    return {
        "entries": [{"doc": entry["doc"], "version": entry["version"], "parts": list(parts(entry["version"]))} for entry in DOCS],
        "documents": [{"doc": name, "shipped": shipped[name]["version"], "newest": best[name]["version"],
                       "inForce": in_force[name]["version"] if name in in_force else None} for name in best],
        "old": [name for name in best if shipped[name]["version"] != best[name]["version"]],
        "compared": compared(shipped["refunds"]["version"], best["refunds"]["version"]),
        "answers": {"shipped": shipped["refunds"]["text"], "newest": best["refunds"]["text"]},
        "today": practice_answer.TODAY,
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on documents.json and replays
    expected-trace.json; both are pinned to the lesson files here, so the
    picture cannot drift."""

    def test_documents_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "documents.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"docs": DOCS, "today": practice_answer.TODAY,
                                   "from": [{"doc": doc, "version": version, "date": date} for (doc, version), date in practice_answer.FROM.items()]})

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual(trace["old"], ["refunds", "privacy"])
        self.assertEqual(trace["compared"], {"first": "1.9", "second": "1.10", "characters": [["1", "1"], [".", "."], ["9", "1"]], "numbers": [[1, 1], [9, 10]],
                                             "firstIsLaterAsText": True, "firstIsLaterAsNumbers": False})
        self.assertEqual(trace["answers"], {"shipped": "Refunds within 30 days.", "newest": "Refunds within 14 days."})
        self.assertEqual({entry["doc"]: entry["inForce"] for entry in trace["documents"]}, {**IN_FORCE, "gift-cards": None})
        self.assertEqual(compared("1.2", "1.2.1")["numbers"], [[1, 1], [2, 2], [None, 1]], "a version that has run out of parts is the earlier one")


if __name__ == "__main__":
    unittest.main()

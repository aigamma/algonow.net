"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every choice of a newest
version is compared with one made another way, by padding every part with
zeros and comparing the texts (lesson_support.py). The last pin the page's
animation, its further inputs and the limits of what it can draw. The seeded
property checks and the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import datetime
import json
import random
import re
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


def derive_trace(data=None):
    """Everything the animation needs, from the real functions: every entry
    with its version as a tuple, the choice of each rule for every document,
    the documents that shipped with an old version, the comparison step by
    step of the two versions of the first of them (refunds in the lesson's
    store), its two answers, and the choice of the practice answer. The
    lesson's store by default, or any input of the same fields (the versions,
    today and the dates they are in force from), as the figure's further
    inputs are. The animation's JavaScript port must reproduce this exactly."""
    if data is None:
        docs, dates, today = DOCS, practice_answer.FROM, practice_answer.TODAY
    else:
        docs, today = data["docs"], data["today"]
        dates = {(entry["doc"], entry["version"]): entry["date"] for entry in data["from"]}
    shipped, best = newest_as_text(docs), newest(docs)
    in_force = practice_answer.newest_in_force(docs, dates, today)
    old = [name for name in best if shipped[name]["version"] != best[name]["version"]]
    subject = old[0]
    return {
        "entries": [{"doc": entry["doc"], "version": entry["version"], "parts": list(parts(entry["version"]))} for entry in docs],
        "documents": [{"doc": name, "shipped": shipped[name]["version"], "newest": best[name]["version"],
                       "inForce": in_force[name]["version"] if name in in_force else None} for name in best],
        "old": old,
        "compared": compared(shipped[subject]["version"], best[subject]["version"]),
        "answers": {"shipped": shipped[subject]["text"], "newest": best[subject]["text"]},
        "today": today,
    }


# The limits of the figure (newestVersionModel.js), mirrored in its order: the model refuses, with the first limit an
# input breaks, any store whose captions it cannot state truthfully or whose picture it cannot hold.
PREFIX = "these documents cannot be drawn truthfully: "
FIELDS = ["docs", "today", "from"]
ENTRY_FIELDS = ["doc", "version", "text"]
DATE_FIELDS = ["doc", "version", "date"]
ENTRIES_MAX = 18
NAME_MAX = 16
DOCUMENTS_MAX = 5
VERSION_MAX = 6
VERSIONS_MAX = 4
TEXT_MAX = 80
SUBJECT_MAX = 9
PACE = 60
NAME = re.compile(r"[a-z](?:[a-z-]*[a-z])?")
VERSION = re.compile(r"(?:0|[1-9][0-9]*)(?:\.(?:0|[1-9][0-9]*))*")
TEXT = re.compile(r"[\x21-\x7e][\x20-\x7e]*\.")
DATE = re.compile(r"(20[0-9]{2})-([0-9]{2})-([0-9]{2})")
DURATION = {"intro": 4.2, "text": 4.8, "numbers": 4.6, "shipped": 4.4, "newest": 4.2, "answers": 4.4, "practice": 4.4}
LIMITS = ["fields", "store", "entry", "name", "documents", "version", "twice", "versions", "text", "today", "dates", "old", "subject",
          "characters", "answers", "waiting", "captions pace"]
FURTHER_CAPTIONS = [
    [
        "12 versions of 5 documents are in the store. The index should hold one version of each document: the newest.",
        "What shipped compares versions as text, one character after another. The first 2 are the same, and then 7 is compared with 1. The character 7 comes later, so as text 4.7 is the later version.",
        "The worked example splits a version at its dots and makes whole numbers of the parts. Then 7 is compared with 12, and as numbers 4.12 is the later version.",
        "As shipped, 3 of 5 documents are in the index with an old version: baggage, changes, and pets.",
        "Compared as numbers, every document gets its newest version: 4.12, 3.10, 12, 2.0, and 4.1.1.",
        "For a customer that is the difference between two answers. From the old version: One bag of 23 kg is included. From the newest: Hand luggage only, and a bag of 20 kg costs 30 euros.",
        "Practice variation: a version counts only from the day it is in force. On 2027-03-01, 2 documents have a version that is not in force yet: baggage and meals.",
    ],
    [
        "10 versions of 4 documents are in the store. The index should hold one version of each document: the newest.",
        "What shipped compares versions as text, one character after another. The first 2 are the same, and then 8 is compared with 1. The character 8 comes later, so as text 5.8.1 is the later version.",
        "The worked example splits a version at its dots and makes whole numbers of the parts. Then 8 is compared with 12, and as numbers 5.12 is the later version.",
        "As shipped, 2 of 4 documents are in the index with an old version: fees and savings.",
        "Compared as numbers, every document gets its newest version: 5.12, 11, 1.1, and 7.2.",
        "For a customer that is the difference between two answers. From the old version: A transfer abroad costs 5 euros, and none within the EU. From the newest: A transfer abroad costs 3 euros.",
        "Practice variation: a version counts only from the day it is in force. On 2027-01-15, 2 documents have a version that is not in force yet: fees and loans.",
    ],
]


def keyed(value, keys):
    return isinstance(value, dict) and len(value) == len(keys) and all(key in value for key in keys)


def is_date(value):
    """A day of the calendar from 2000-01-01 to 2099-12-31, written year-month-day, as the model's isDate reads it."""
    match = DATE.fullmatch(value) if isinstance(value, str) else None
    if not match:
        return False
    try:
        datetime.date(*(int(group) for group in match.groups()))
    except ValueError:
        return False
    return True


def listed(items):
    """Items as the captions list them: a and b, or a, b, and c."""
    return f"{', '.join(items[:-1])}, and {items[-1]}" if len(items) > 2 else " and ".join(items)


def captions_of(trace):
    """The seven captions the model writes from a trace, each with its step and the seconds it lasts."""
    entries, documents, old, both, answers = trace["entries"], trace["documents"], trace["old"], trace["compared"], trace["answers"]
    last_chars, last_numbers = both["characters"][-1], both["numbers"][-1]
    waiting = [entry["doc"] for entry in documents if entry["inForce"] != entry["newest"]]
    texts = [
        ("intro", f"{len(entries)} versions of {len(documents)} documents are in the store. The index should hold one version of each document: the newest."),
        ("text", f"What shipped compares versions as text, one character after another. The first {len(both['characters']) - 1} are the same, and then "
                 f"{last_chars[0]} is compared with {last_chars[1]}. The character {last_chars[0]} comes later, so as text {both['first']} is the later version."),
        ("numbers", f"The worked example splits a version at its dots and makes whole numbers of the parts. Then {last_numbers[0]} is compared with "
                    f"{last_numbers[1]}, and as numbers {both['second']} is the later version."),
        ("shipped", f"As shipped, {len(old)} of {len(documents)} documents are in the index with an old version: {listed(old)}."),
        ("newest", f"Compared as numbers, every document gets its newest version: {listed([entry['newest'] for entry in documents])}."),
        ("answers", f"For a customer that is the difference between two answers. From the old version: {answers['shipped']} From the newest: {answers['newest']}"),
        ("practice", f"Practice variation: a version counts only from the day it is in force. On {trace['today']}, {len(waiting)} documents have a version "
                     f"that is not in force yet: {listed(waiting)}."),
    ]
    return [(kind, DURATION[kind], caption) for kind, caption in texts]


def first_broken(data):
    """The key of the first limit an input breaks, in the model's order, or None when the figure draws it."""
    if not keyed(data, FIELDS):
        return "fields"
    docs, today, dates = data["docs"], data["today"], data["from"]
    if not (isinstance(docs, list) and len(docs) <= ENTRIES_MAX):
        return "store"
    if not all(keyed(entry, ENTRY_FIELDS) for entry in docs):
        return "entry"
    if not all(isinstance(entry["doc"], str) and NAME.fullmatch(entry["doc"]) and len(entry["doc"]) <= NAME_MAX for entry in docs):
        return "name"
    names = list(dict.fromkeys(entry["doc"] for entry in docs))
    if len(names) > DOCUMENTS_MAX:
        return "documents"
    if not all(isinstance(entry["version"], str) and VERSION.fullmatch(entry["version"]) and len(entry["version"]) <= VERSION_MAX for entry in docs):
        return "version"
    keys = [(entry["doc"], entry["version"]) for entry in docs]
    if len(set(keys)) != len(keys):
        return "twice"
    if any(sum(1 for entry in docs if entry["doc"] == name) > VERSIONS_MAX for name in names):
        return "versions"
    if not all(isinstance(entry["text"], str) and TEXT.fullmatch(entry["text"]) and len(entry["text"]) <= TEXT_MAX for entry in docs):
        return "text"
    if not is_date(today):
        return "today"
    if not (isinstance(dates, list) and len(dates) == len(docs)
            and all(keyed(entry, DATE_FIELDS) and isinstance(entry["doc"], str) and isinstance(entry["version"], str)
                    and (entry["doc"], entry["version"]) in keys and is_date(entry["date"]) for entry in dates)
            and len({(entry["doc"], entry["version"]) for entry in dates}) == len(dates)):
        return "dates"
    shipped, best = newest_as_text(docs), newest(docs)
    if sum(1 for name in best if shipped[name]["version"] != best[name]["version"]) < 2:
        return "old"
    trace = derive_trace(data)
    if len(trace["old"][0]) > SUBJECT_MAX:
        return "subject"
    if len(trace["compared"]["characters"]) != 3:
        return "characters"
    if trace["answers"]["shipped"] == trace["answers"]["newest"]:
        return "answers"
    if sum(1 for entry in trace["documents"] if entry["inForce"] != entry["newest"]) < 2:
        return "waiting"
    if any(len(caption) / seconds > PACE for _, seconds, caption in captions_of(trace)):
        return "captions pace"
    return None


def limits_broken(data):
    """The key of the first limit an input breaks, which the model refuses it at, in a list; empty when it is drawn."""
    key = first_broken(data)
    return [key] if key else []


GONE = "@gone@"
# Inputs at the edges of the limits: the same list, under the same names, as the node suite's. Each is the lesson's
# input, the airline's or the bank's with changes, a path and a value each (GONE takes the name away), or a whole
# input. Each is drawn (key None), or refused at the
# first limit it breaks.
LIMIT_CASES = json.loads(r"""[
  {"name": "the lesson's documents", "base": "lesson", "changes": [], "key": null},
  {"name": "the airline's documents", "base": "airline", "changes": [], "key": null},
  {"name": "the bank's documents", "base": "bank", "changes": [], "key": null},
  {"name": "no input at all", "base": null, "changes": [], "input": null, "key": "fields"},
  {"name": "a list in place of the input", "base": null, "changes": [], "input": [], "key": "fields"},
  {"name": "an input without its dates", "base": "airline", "changes": [[["from"], "@gone@"]], "key": "fields"},
  {"name": "an input with a note besides", "base": "airline", "changes": [[["note"], "exported from the store"]], "key": "fields"},
  {"name": "an input with its dates named dates", "base": "airline", "changes": [[["dates"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]], [["from"], "@gone@"]], "key": "fields"},
  {"name": "a store written as a text", "base": "airline", "changes": [[["docs"], "baggage 4.12"]], "key": "store"},
  {"name": "a store of 18 versions", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}, {"doc": "changes", "version": "1.7", "text": "A change costs 70 euros."}, {"doc": "changes", "version": "1.8", "text": "A change costs 60 euros."}, {"doc": "pets", "version": "11", "text": "Pets up to 6 kg travel in the cabin."}, {"doc": "meals", "version": "2.1", "text": "A meal is served on flights over 2 hours."}, {"doc": "meals", "version": "2.2", "text": "A meal is served on every flight."}, {"doc": "meals", "version": "2.3", "text": "A hot meal is served on every flight."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}, {"doc": "changes", "version": "1.7", "date": "2023-01-01"}, {"doc": "changes", "version": "1.8", "date": "2024-01-01"}, {"doc": "pets", "version": "11", "date": "2026-06-01"}, {"doc": "meals", "version": "2.1", "date": "2027-06-01"}, {"doc": "meals", "version": "2.2", "date": "2027-07-01"}, {"doc": "meals", "version": "2.3", "date": "2027-08-01"}]]], "key": null},
  {"name": "a store of 19 versions", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}, {"doc": "changes", "version": "1.7", "text": "A change costs 70 euros."}, {"doc": "changes", "version": "1.8", "text": "A change costs 60 euros."}, {"doc": "pets", "version": "11", "text": "Pets up to 6 kg travel in the cabin."}, {"doc": "meals", "version": "2.1", "text": "A meal is served on flights over 2 hours."}, {"doc": "meals", "version": "2.2", "text": "A meal is served on every flight."}, {"doc": "meals", "version": "2.3", "text": "A hot meal is served on every flight."}, {"doc": "seats", "version": "4.0", "text": "A seat is given at the gate."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}, {"doc": "changes", "version": "1.7", "date": "2023-01-01"}, {"doc": "changes", "version": "1.8", "date": "2024-01-01"}, {"doc": "pets", "version": "11", "date": "2026-06-01"}, {"doc": "meals", "version": "2.1", "date": "2027-06-01"}, {"doc": "meals", "version": "2.2", "date": "2027-07-01"}, {"doc": "meals", "version": "2.3", "date": "2027-08-01"}, {"doc": "seats", "version": "4.0", "date": "2025-01-01"}]]], "key": "store"},
  {"name": "an empty store", "base": "airline", "changes": [[["docs"], []], [["from"], []]], "key": "old"},
  {"name": "a version without its text", "base": "airline", "changes": [[["docs", 0, "text"], "@gone@"]], "key": "entry"},
  {"name": "a version with a note besides", "base": "airline", "changes": [[["docs", 0, "note"], "draft"]], "key": "entry"},
  {"name": "a version that is null", "base": "airline", "changes": [[["docs", 0], null]], "key": "entry"},
  {"name": "a version written as a list", "base": "airline", "changes": [[["docs", 0], ["baggage", "4.6", "One bag."]]], "key": "entry"},
  {"name": "a document named with a capital", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "Meals", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "Meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "name"},
  {"name": "a document named with a space", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "hot meals", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "hot meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "name"},
  {"name": "a document named with a digit", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals2", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals2", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "name"},
  {"name": "a document named with a hyphen at its end", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals-", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals-", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "name"},
  {"name": "a document named with a hyphen at its start", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "-meals", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "-meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "name"},
  {"name": "a document named with an underscore", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "hot_meals", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "hot_meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "name"},
  {"name": "a document named with a letter beyond ASCII", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "repas-à-bord", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "repas-à-bord", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "name"},
  {"name": "a document named with 16 letters", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals-and-drinks", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals-and-drinks", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": null},
  {"name": "a document named with 17 letters", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "in-flight-dinners", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "in-flight-dinners", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "name"},
  {"name": "a document named with one letter", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "m", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "m", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": null},
  {"name": "a document named with nothing", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "name"},
  {"name": "a document named with a number", "base": "airline", "changes": [[["docs", 9, "doc"], 7]], "key": "name"},
  {"name": "a document named with a new line after it", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals\n", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals\n", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "name"},
  {"name": "a document named with a list", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": ["meals"], "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": ["meals"], "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "name"},
  {"name": "six documents", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}, {"doc": "lounges", "version": "1.0", "text": "A lounge is open to business class."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}, {"doc": "lounges", "version": "1.0", "date": "2026-01-01"}]]], "key": "documents"},
  {"name": "the bank's documents with a fifth", "base": "bank", "changes": [[["docs"], [{"doc": "fees", "version": "5.8", "text": "A transfer abroad costs 5 euros."}, {"doc": "fees", "version": "5.8.1", "text": "A transfer abroad costs 5 euros, and none within the EU."}, {"doc": "fees", "version": "5.12", "text": "A transfer abroad costs 3 euros."}, {"doc": "savings", "version": "2", "text": "Savings earn 1.5% a year."}, {"doc": "savings", "version": "3", "text": "Savings earn 2% a year."}, {"doc": "savings", "version": "10", "text": "Savings earn 2.5% a year."}, {"doc": "savings", "version": "11", "text": "Savings earn 3% a year."}, {"doc": "loans", "version": "1.0", "text": "Loans go up to 20,000 euros."}, {"doc": "loans", "version": "1.1", "text": "Loans go up to 25,000 euros."}, {"doc": "cards", "version": "7.2", "text": "A lost card is blocked within an hour."}, {"doc": "mortgages", "version": "3.1", "text": "A mortgage runs up to 30 years."}]], [["from"], [{"doc": "fees", "version": "5.8", "date": "2024-03-01"}, {"doc": "fees", "version": "5.8.1", "date": "2025-07-01"}, {"doc": "fees", "version": "5.12", "date": "2027-02-01"}, {"doc": "savings", "version": "2", "date": "2023-01-01"}, {"doc": "savings", "version": "3", "date": "2024-01-01"}, {"doc": "savings", "version": "10", "date": "2025-01-01"}, {"doc": "savings", "version": "11", "date": "2026-01-01"}, {"doc": "loans", "version": "1.0", "date": "2025-01-01"}, {"doc": "loans", "version": "1.1", "date": "2027-03-01"}, {"doc": "cards", "version": "7.2", "date": "2026-01-01"}, {"doc": "mortgages", "version": "3.1", "date": "2026-01-01"}]]], "key": null},
  {"name": "a version with a 0 in front", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "02.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "02.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "version"},
  {"name": "a version of 0", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": null},
  {"name": "a version of two parts of 0", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "0.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "0.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": null},
  {"name": "a version with a part written 00", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "2.00", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.00", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "version"},
  {"name": "a version with two dots together", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "2..0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2..0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "version"},
  {"name": "a version that ends with a dot", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "2.0.", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.0.", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "version"},
  {"name": "a version that starts with a dot", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": ".2", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": ".2", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "version"},
  {"name": "a version with a letter", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "2.0a", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.0a", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "version"},
  {"name": "a version with a v in front", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "v2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "v2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "version"},
  {"name": "a version with a space after it", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "2.0 ", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.0 ", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "version"},
  {"name": "a version with digits of another script", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "２.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "２.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "version"},
  {"name": "an empty version", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "version"},
  {"name": "a version written as a number", "base": "airline", "changes": [[["docs", 9, "version"], 2.5]], "key": "version"},
  {"name": "a version written as true", "base": "airline", "changes": [[["docs", 9, "version"], true]], "key": "version"},
  {"name": "a version with a new line after it", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "2.0\n", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.0\n", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "version"},
  {"name": "a version of 6 characters", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.10", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.10", "date": "2027-03-01"}]]], "key": null},
  {"name": "a version of 7 characters", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.100", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.100", "date": "2027-03-01"}]]], "key": "version"},
  {"name": "a version shared by two documents", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "4.1", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "4.1", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": null},
  {"name": "a version in the store twice", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}, {"doc": "pets", "version": "9", "text": "Pets up to 9 kg travel in the cabin."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}, {"doc": "pets", "version": "9", "date": "2025-03-01"}]]], "key": "twice"},
  {"name": "a document with 5 versions", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}, {"doc": "baggage", "version": "4.14", "text": "Hand luggage only."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}, {"doc": "baggage", "version": "4.14", "date": "2027-06-01"}]]], "key": "versions"},
  {"name": "a document with its versions in another order", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": null},
  {"name": "a document whose versions are apart in the store", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": null},
  {"name": "a text without a period at its end", "base": "airline", "changes": [[["docs", 9, "text"], "A meal is served on flights over 3 hours"]], "key": "text"},
  {"name": "a text with a space in front", "base": "airline", "changes": [[["docs", 9, "text"], " A meal is served on flights over 3 hours."]], "key": "text"},
  {"name": "a text with a new line inside", "base": "airline", "changes": [[["docs", 9, "text"], "A meal is served\non flights over 3 hours."]], "key": "text"},
  {"name": "a text with a letter beyond ASCII", "base": "airline", "changes": [[["docs", 9, "text"], "A meal is served à bord."]], "key": "text"},
  {"name": "a text written as a number", "base": "airline", "changes": [[["docs", 9, "text"], 3]], "key": "text"},
  {"name": "an empty text", "base": "airline", "changes": [[["docs", 9, "text"], ""]], "key": "text"},
  {"name": "a text that is only a period", "base": "airline", "changes": [[["docs", 9, "text"], "."]], "key": "text"},
  {"name": "the answers of the document compared of 80 characters each", "base": "airline", "changes": [[["docs", 1, "text"], "One bag of 23 kg is included in every fare, and each further bag costs 40 euros."], [["docs", 3, "text"], "Only hand luggage is included in the light fares; a bag of 20 kg costs 30 euros."]], "key": null},
  {"name": "a text of 81 characters", "base": "airline", "changes": [[["docs", 9, "text"], "A meal is served on flights over 3 hours, and a snack on all the shorter flights."]], "key": "text"},
  {"name": "a text written as a list", "base": "airline", "changes": [[["docs", 9, "text"], ["A meal is served on flights over 3 hours."]]], "key": "text"},
  {"name": "a text with a new line after its period", "base": "airline", "changes": [[["docs", 9, "text"], "A meal is served on flights over 3 hours.\n"]], "key": "text"},
  {"name": "today written with a month of one digit", "base": "airline", "changes": [[["today"], "2027-3-01"]], "key": "today"},
  {"name": "today in 1999", "base": "airline", "changes": [[["today"], "1999-12-31"]], "key": "today"},
  {"name": "today in 2100", "base": "airline", "changes": [[["today"], "2100-01-01"]], "key": "today"},
  {"name": "today on the 29th of February of 2027", "base": "airline", "changes": [[["today"], "2027-02-29"]], "key": "today"},
  {"name": "today on the 31st of April", "base": "airline", "changes": [[["today"], "2027-04-31"]], "key": "today"},
  {"name": "today in a 13th month", "base": "airline", "changes": [[["today"], "2027-13-01"]], "key": "today"},
  {"name": "today written as a number", "base": "airline", "changes": [[["today"], 20270301]], "key": "today"},
  {"name": "today with a time", "base": "airline", "changes": [[["today"], "2027-03-01T09:00"]], "key": "today"},
  {"name": "today with a new line after it", "base": "airline", "changes": [[["today"], "2027-03-01\n"]], "key": "today"},
  {"name": "today written as true", "base": "airline", "changes": [[["today"], true]], "key": "today"},
  {"name": "today written as a list", "base": "airline", "changes": [[["today"], ["2027-03-01"]]], "key": "today"},
  {"name": "today written with a weekday in front", "base": "airline", "changes": [[["today"], "Mon 2027-03-01"]], "key": "today"},
  {"name": "the bank on the last day of 2099", "base": "bank", "changes": [[["today"], "2099-12-31"]], "key": "waiting"},
  {"name": "the bank on a leap day", "base": "bank", "changes": [[["today"], "2024-02-29"]], "key": null},
  {"name": "the bank on the first day of 2000", "base": "bank", "changes": [[["today"], "2000-01-01"]], "key": null},
  {"name": "a version without a date", "base": "airline", "changes": [[["from"], [{"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "dates"},
  {"name": "a date for a version that is not in the store", "base": "airline", "changes": [[["from", 0, "version"], "4.5"]], "key": "dates"},
  {"name": "two dates for one version", "base": "airline", "changes": [[["from", 1], {"doc": "baggage", "version": "4.6", "date": "2024-01-01"}]], "key": "dates"},
  {"name": "a date with a month of one digit", "base": "airline", "changes": [[["from", 9, "date"], "2027-5-01"]], "key": "dates"},
  {"name": "a date in 1999", "base": "airline", "changes": [[["from", 9, "date"], "1999-05-01"]], "key": "dates"},
  {"name": "a date on the last day of 2099", "base": "airline", "changes": [[["from", 9, "date"], "2099-12-31"]], "key": null},
  {"name": "a date with a note besides", "base": "airline", "changes": [[["from", 0, "note"], "approved"]], "key": "dates"},
  {"name": "a date that is null", "base": "airline", "changes": [[["from", 0], null]], "key": "dates"},
  {"name": "dates written as a text", "base": "airline", "changes": [[["from"], "2027-03-01"]], "key": "dates"},
  {"name": "dates written as a text of twelve characters", "base": "airline", "changes": [[["from"], "2027-03-01 !"]], "key": "dates"},
  {"name": "a date whose doc is a list", "base": "airline", "changes": [[["from", 0, "doc"], ["baggage"]]], "key": "dates"},
  {"name": "a date whose version is a list", "base": "airline", "changes": [[["from", 0, "version"], ["4.6"]]], "key": "dates"},
  {"name": "the dates in another order", "base": "airline", "changes": [[["from"], [{"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.6", "date": "2024-01-01"}]]], "key": null},
  {"name": "one document with an old version", "base": "bank", "changes": [[["docs"], [{"doc": "fees", "version": "5.8", "text": "A transfer abroad costs 5 euros."}, {"doc": "fees", "version": "5.8.1", "text": "A transfer abroad costs 5 euros, and none within the EU."}, {"doc": "fees", "version": "5.12", "text": "A transfer abroad costs 3 euros."}, {"doc": "savings", "version": "2", "text": "Savings earn 1.5% a year."}, {"doc": "savings", "version": "3", "text": "Savings earn 2% a year."}, {"doc": "loans", "version": "1.0", "text": "Loans go up to 20,000 euros."}, {"doc": "loans", "version": "1.1", "text": "Loans go up to 25,000 euros."}, {"doc": "cards", "version": "7.2", "text": "A lost card is blocked within an hour."}]], [["from"], [{"doc": "fees", "version": "5.8", "date": "2024-03-01"}, {"doc": "fees", "version": "5.8.1", "date": "2025-07-01"}, {"doc": "fees", "version": "5.12", "date": "2027-02-01"}, {"doc": "savings", "version": "2", "date": "2023-01-01"}, {"doc": "savings", "version": "3", "date": "2024-01-01"}, {"doc": "loans", "version": "1.0", "date": "2025-01-01"}, {"doc": "loans", "version": "1.1", "date": "2027-03-01"}, {"doc": "cards", "version": "7.2", "date": "2026-01-01"}]]], "key": "old"},
  {"name": "no document with an old version", "base": "bank", "changes": [[["docs"], [{"doc": "fees", "version": "5.8", "text": "A transfer abroad costs 5 euros."}, {"doc": "fees", "version": "5.8.1", "text": "A transfer abroad costs 5 euros, and none within the EU."}, {"doc": "savings", "version": "2", "text": "Savings earn 1.5% a year."}, {"doc": "savings", "version": "3", "text": "Savings earn 2% a year."}, {"doc": "loans", "version": "1.0", "text": "Loans go up to 20,000 euros."}, {"doc": "loans", "version": "1.1", "text": "Loans go up to 25,000 euros."}, {"doc": "cards", "version": "7.2", "text": "A lost card is blocked within an hour."}]], [["from"], [{"doc": "fees", "version": "5.8", "date": "2024-03-01"}, {"doc": "fees", "version": "5.8.1", "date": "2025-07-01"}, {"doc": "savings", "version": "2", "date": "2023-01-01"}, {"doc": "savings", "version": "3", "date": "2024-01-01"}, {"doc": "loans", "version": "1.0", "date": "2025-01-01"}, {"doc": "loans", "version": "1.1", "date": "2027-03-01"}, {"doc": "cards", "version": "7.2", "date": "2026-01-01"}]]], "key": "old"},
  {"name": "a document compared named with 9 letters", "base": "bank", "changes": [[["docs"], [{"doc": "transfers", "version": "5.8", "text": "A transfer abroad costs 5 euros."}, {"doc": "transfers", "version": "5.8.1", "text": "A transfer abroad costs 5 euros, and none within the EU."}, {"doc": "transfers", "version": "5.12", "text": "A transfer abroad costs 3 euros."}, {"doc": "savings", "version": "2", "text": "Savings earn 1.5% a year."}, {"doc": "savings", "version": "3", "text": "Savings earn 2% a year."}, {"doc": "savings", "version": "10", "text": "Savings earn 2.5% a year."}, {"doc": "savings", "version": "11", "text": "Savings earn 3% a year."}, {"doc": "loans", "version": "1.0", "text": "Loans go up to 20,000 euros."}, {"doc": "loans", "version": "1.1", "text": "Loans go up to 25,000 euros."}, {"doc": "cards", "version": "7.2", "text": "A lost card is blocked within an hour."}]], [["from"], [{"doc": "transfers", "version": "5.8", "date": "2024-03-01"}, {"doc": "transfers", "version": "5.8.1", "date": "2025-07-01"}, {"doc": "transfers", "version": "5.12", "date": "2027-02-01"}, {"doc": "savings", "version": "2", "date": "2023-01-01"}, {"doc": "savings", "version": "3", "date": "2024-01-01"}, {"doc": "savings", "version": "10", "date": "2025-01-01"}, {"doc": "savings", "version": "11", "date": "2026-01-01"}, {"doc": "loans", "version": "1.0", "date": "2025-01-01"}, {"doc": "loans", "version": "1.1", "date": "2027-03-01"}, {"doc": "cards", "version": "7.2", "date": "2026-01-01"}]]], "key": null},
  {"name": "a document compared named with 10 letters", "base": "bank", "changes": [[["docs"], [{"doc": "wire-costs", "version": "5.8", "text": "A transfer abroad costs 5 euros."}, {"doc": "wire-costs", "version": "5.8.1", "text": "A transfer abroad costs 5 euros, and none within the EU."}, {"doc": "wire-costs", "version": "5.12", "text": "A transfer abroad costs 3 euros."}, {"doc": "savings", "version": "2", "text": "Savings earn 1.5% a year."}, {"doc": "savings", "version": "3", "text": "Savings earn 2% a year."}, {"doc": "savings", "version": "10", "text": "Savings earn 2.5% a year."}, {"doc": "savings", "version": "11", "text": "Savings earn 3% a year."}, {"doc": "loans", "version": "1.0", "text": "Loans go up to 20,000 euros."}, {"doc": "loans", "version": "1.1", "text": "Loans go up to 25,000 euros."}, {"doc": "cards", "version": "7.2", "text": "A lost card is blocked within an hour."}]], [["from"], [{"doc": "wire-costs", "version": "5.8", "date": "2024-03-01"}, {"doc": "wire-costs", "version": "5.8.1", "date": "2025-07-01"}, {"doc": "wire-costs", "version": "5.12", "date": "2027-02-01"}, {"doc": "savings", "version": "2", "date": "2023-01-01"}, {"doc": "savings", "version": "3", "date": "2024-01-01"}, {"doc": "savings", "version": "10", "date": "2025-01-01"}, {"doc": "savings", "version": "11", "date": "2026-01-01"}, {"doc": "loans", "version": "1.0", "date": "2025-01-01"}, {"doc": "loans", "version": "1.1", "date": "2027-03-01"}, {"doc": "cards", "version": "7.2", "date": "2026-01-01"}]]], "key": "subject"},
  {"name": "versions that differ as text at the first character", "base": "bank", "changes": [[["docs"], [{"doc": "savings", "version": "2", "text": "Savings earn 1.5% a year."}, {"doc": "savings", "version": "3", "text": "Savings earn 2% a year."}, {"doc": "savings", "version": "10", "text": "Savings earn 2.5% a year."}, {"doc": "savings", "version": "11", "text": "Savings earn 3% a year."}, {"doc": "fees", "version": "5.8", "text": "A transfer abroad costs 5 euros."}, {"doc": "fees", "version": "5.8.1", "text": "A transfer abroad costs 5 euros, and none within the EU."}, {"doc": "fees", "version": "5.12", "text": "A transfer abroad costs 3 euros."}, {"doc": "loans", "version": "1.0", "text": "Loans go up to 20,000 euros."}, {"doc": "loans", "version": "1.1", "text": "Loans go up to 25,000 euros."}, {"doc": "cards", "version": "7.2", "text": "A lost card is blocked within an hour."}]], [["from"], [{"doc": "savings", "version": "2", "date": "2023-01-01"}, {"doc": "savings", "version": "3", "date": "2024-01-01"}, {"doc": "savings", "version": "10", "date": "2025-01-01"}, {"doc": "savings", "version": "11", "date": "2026-01-01"}, {"doc": "fees", "version": "5.8", "date": "2024-03-01"}, {"doc": "fees", "version": "5.8.1", "date": "2025-07-01"}, {"doc": "fees", "version": "5.12", "date": "2027-02-01"}, {"doc": "loans", "version": "1.0", "date": "2025-01-01"}, {"doc": "loans", "version": "1.1", "date": "2027-03-01"}, {"doc": "cards", "version": "7.2", "date": "2026-01-01"}]]], "key": "characters"},
  {"name": "versions that differ as text at the fourth character", "base": "bank", "changes": [[["docs"], [{"doc": "fees", "version": "10.8", "text": "A transfer abroad costs 5 euros."}, {"doc": "fees", "version": "10.8.1", "text": "A transfer abroad costs 5 euros, and none within the EU."}, {"doc": "fees", "version": "10.12", "text": "A transfer abroad costs 3 euros."}, {"doc": "savings", "version": "2", "text": "Savings earn 1.5% a year."}, {"doc": "savings", "version": "3", "text": "Savings earn 2% a year."}, {"doc": "savings", "version": "10", "text": "Savings earn 2.5% a year."}, {"doc": "savings", "version": "11", "text": "Savings earn 3% a year."}, {"doc": "loans", "version": "1.0", "text": "Loans go up to 20,000 euros."}, {"doc": "loans", "version": "1.1", "text": "Loans go up to 25,000 euros."}, {"doc": "cards", "version": "7.2", "text": "A lost card is blocked within an hour."}]], [["from"], [{"doc": "fees", "version": "10.8", "date": "2024-03-01"}, {"doc": "fees", "version": "10.8.1", "date": "2025-07-01"}, {"doc": "fees", "version": "10.12", "date": "2027-02-01"}, {"doc": "savings", "version": "2", "date": "2023-01-01"}, {"doc": "savings", "version": "3", "date": "2024-01-01"}, {"doc": "savings", "version": "10", "date": "2025-01-01"}, {"doc": "savings", "version": "11", "date": "2026-01-01"}, {"doc": "loans", "version": "1.0", "date": "2025-01-01"}, {"doc": "loans", "version": "1.1", "date": "2027-03-01"}, {"doc": "cards", "version": "7.2", "date": "2026-01-01"}]]], "key": "characters"},
  {"name": "versions that differ as text at the second character", "base": "bank", "changes": [[["docs"], [{"doc": "fees", "version": "18", "text": "A transfer abroad costs 5 euros."}, {"doc": "fees", "version": "19", "text": "A transfer abroad costs 5 euros, and none within the EU."}, {"doc": "fees", "version": "100", "text": "A transfer abroad costs 3 euros."}, {"doc": "savings", "version": "2", "text": "Savings earn 1.5% a year."}, {"doc": "savings", "version": "3", "text": "Savings earn 2% a year."}, {"doc": "savings", "version": "10", "text": "Savings earn 2.5% a year."}, {"doc": "savings", "version": "11", "text": "Savings earn 3% a year."}, {"doc": "loans", "version": "1.0", "text": "Loans go up to 20,000 euros."}, {"doc": "loans", "version": "1.1", "text": "Loans go up to 25,000 euros."}, {"doc": "cards", "version": "7.2", "text": "A lost card is blocked within an hour."}]], [["from"], [{"doc": "fees", "version": "18", "date": "2024-03-01"}, {"doc": "fees", "version": "19", "date": "2025-07-01"}, {"doc": "fees", "version": "100", "date": "2027-02-01"}, {"doc": "savings", "version": "2", "date": "2023-01-01"}, {"doc": "savings", "version": "3", "date": "2024-01-01"}, {"doc": "savings", "version": "10", "date": "2025-01-01"}, {"doc": "savings", "version": "11", "date": "2026-01-01"}, {"doc": "loans", "version": "1.0", "date": "2025-01-01"}, {"doc": "loans", "version": "1.1", "date": "2027-03-01"}, {"doc": "cards", "version": "7.2", "date": "2026-01-01"}]]], "key": "characters"},
  {"name": "the document compared with versions of 6 characters", "base": "bank", "changes": [[["docs"], [{"doc": "fees", "version": "5.8", "text": "A transfer abroad costs 5 euros."}, {"doc": "fees", "version": "5.9.10", "text": "A transfer abroad costs 5 euros, and none within the EU."}, {"doc": "fees", "version": "5.10.1", "text": "A transfer abroad costs 3 euros."}, {"doc": "savings", "version": "2", "text": "Savings earn 1.5% a year."}, {"doc": "savings", "version": "3", "text": "Savings earn 2% a year."}, {"doc": "savings", "version": "10", "text": "Savings earn 2.5% a year."}, {"doc": "savings", "version": "11", "text": "Savings earn 3% a year."}, {"doc": "loans", "version": "1.0", "text": "Loans go up to 20,000 euros."}, {"doc": "loans", "version": "1.1", "text": "Loans go up to 25,000 euros."}, {"doc": "cards", "version": "7.2", "text": "A lost card is blocked within an hour."}]], [["from"], [{"doc": "fees", "version": "5.8", "date": "2024-03-01"}, {"doc": "fees", "version": "5.9.10", "date": "2025-07-01"}, {"doc": "fees", "version": "5.10.1", "date": "2027-02-01"}, {"doc": "savings", "version": "2", "date": "2023-01-01"}, {"doc": "savings", "version": "3", "date": "2024-01-01"}, {"doc": "savings", "version": "10", "date": "2025-01-01"}, {"doc": "savings", "version": "11", "date": "2026-01-01"}, {"doc": "loans", "version": "1.0", "date": "2025-01-01"}, {"doc": "loans", "version": "1.1", "date": "2027-03-01"}, {"doc": "cards", "version": "7.2", "date": "2026-01-01"}]]], "key": null},
  {"name": "the document compared with versions of one part", "base": "bank", "changes": [[["docs"], [{"doc": "fees", "version": "120", "text": "A transfer abroad costs 5 euros."}, {"doc": "fees", "version": "129", "text": "A transfer abroad costs 5 euros, and none within the EU."}, {"doc": "fees", "version": "1200", "text": "A transfer abroad costs 3 euros."}, {"doc": "savings", "version": "2", "text": "Savings earn 1.5% a year."}, {"doc": "savings", "version": "3", "text": "Savings earn 2% a year."}, {"doc": "savings", "version": "10", "text": "Savings earn 2.5% a year."}, {"doc": "savings", "version": "11", "text": "Savings earn 3% a year."}, {"doc": "loans", "version": "1.0", "text": "Loans go up to 20,000 euros."}, {"doc": "loans", "version": "1.1", "text": "Loans go up to 25,000 euros."}, {"doc": "cards", "version": "7.2", "text": "A lost card is blocked within an hour."}]], [["from"], [{"doc": "fees", "version": "120", "date": "2024-03-01"}, {"doc": "fees", "version": "129", "date": "2025-07-01"}, {"doc": "fees", "version": "1200", "date": "2027-02-01"}, {"doc": "savings", "version": "2", "date": "2023-01-01"}, {"doc": "savings", "version": "3", "date": "2024-01-01"}, {"doc": "savings", "version": "10", "date": "2025-01-01"}, {"doc": "savings", "version": "11", "date": "2026-01-01"}, {"doc": "loans", "version": "1.0", "date": "2025-01-01"}, {"doc": "loans", "version": "1.1", "date": "2027-03-01"}, {"doc": "cards", "version": "7.2", "date": "2026-01-01"}]]], "key": null},
  {"name": "two versions of the document compared that say the same", "base": "bank", "changes": [[["docs", 2, "text"], "A transfer abroad costs 5 euros, and none within the EU."]], "key": "answers"},
  {"name": "one document waiting", "base": "bank", "changes": [[["today"], "2027-02-15"]], "key": "waiting"},
  {"name": "no document waiting", "base": "bank", "changes": [[["today"], "2027-12-31"]], "key": "waiting"},
  {"name": "the lesson's documents a week later", "base": "lesson", "changes": [[["today"], "2027-01-01"]], "key": "waiting"}
]""")


def input_of(case):
    """The input of an edge case: its base with its changes made, or its whole input."""
    if case["base"] is None:
        return copy.deepcopy(case["input"])
    lesson = json.loads((FIXTURES / "documents.json").read_text(encoding="utf-8"))
    airline, bank = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    data = copy.deepcopy({"lesson": lesson, "airline": airline, "bank": bank}[case["base"]])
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


PUBLISHED_CAPTIONS = [
    "10 versions of 5 documents are in the store. The index should hold one version of each document: the newest.",
    "What shipped compares versions as text, one character after another. The first 2 are the same, and then 9 is compared with 1. "
    "The character 9 comes later, so as text 1.9 is the later version.",
    "The worked example splits a version at its dots and makes whole numbers of the parts. Then 9 is compared with 10, and as numbers 1.10 is the later version.",
    "As shipped, 2 of 5 documents are in the index with an old version: refunds and privacy.",
    "Compared as numbers, every document gets its newest version: 1.10, 2.1, 10, 1.2.1, and 1.0.",
    "For a customer that is the difference between two answers. From the old version: Refunds within 30 days. From the newest: Refunds within 14 days.",
    "Practice variation: a version counts only from the day it is in force. On 2026-12-25, 3 documents have a version that is not in force yet: "
    "refunds, warranty, and gift-cards.",
]


class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further stores, and turns away any store it could not draw truthfully.
    These pin both further stores to the lesson's functions, and the limits to their edges."""

    def claims_hold(self, data, trace, what):
        """What the captions say of a store, checked another way (lesson_support): the newest version of each document
        is the one whose parts padded with zeros make the largest text; what shipped is the largest version as plain
        text; the documents that shipped with an old version are those where the two differ, and the first of them is
        the one compared and quoted; its two versions are the same in their first two characters, and the third of
        the version that shipped is the later; and the version in force is the newest whose date, read as a day of the
        calendar, is not after today."""
        docs = data["docs"]
        names = list(dict.fromkeys(entry["doc"] for entry in docs))
        best = newest_another_way(docs)
        shipped = {name: max((entry for entry in docs if entry["doc"] == name), key=lambda entry: entry["version"]) for name in names}
        today = datetime.date.fromisoformat(data["today"])
        dates = {(entry["doc"], entry["version"]): datetime.date.fromisoformat(entry["date"]) for entry in data["from"]}
        live = {name: [entry for entry in docs if entry["doc"] == name and dates[(name, entry["version"])] <= today] for name in names}
        in_force = {name: max(live[name], key=lambda entry: padded(entry["version"]))["version"] if live[name] else None for name in names}
        self.assertEqual([entry["doc"] for entry in trace["documents"]], names, f"{what}: the documents in the order they first appear")
        self.assertEqual([entry["newest"] for entry in trace["documents"]], [best[name]["version"] for name in names], f"{what}: the newest, padded")
        self.assertEqual([entry["shipped"] for entry in trace["documents"]], [shipped[name]["version"] for name in names], f"{what}: what shipped, as text")
        self.assertEqual([entry["inForce"] for entry in trace["documents"]], [in_force[name] for name in names], f"{what}: in force by the calendar")
        old = [name for name in names if shipped[name]["version"] != best[name]["version"]]
        self.assertEqual(trace["old"], old, f"{what}: the documents with an old version")
        first, second = shipped[old[0]]["version"], best[old[0]]["version"]
        self.assertEqual((trace["compared"]["first"], trace["compared"]["second"]), (first, second), f"{what}: the first old document is compared")
        self.assertEqual((first[:2], first[2] > second[2]), (second[:2], True), f"{what}: the same two characters, then a later one in what shipped")
        self.assertEqual(trace["answers"], {"shipped": shipped[old[0]]["text"], "newest": best[old[0]]["text"]}, f"{what}: the two answers")
        self.assertNotEqual(trace["answers"]["shipped"], trace["answers"]["newest"], f"{what}: two different answers")

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further stores (alternate-inputs.json): an airline's policies, twelve
        versions of five documents on 2027-03-01, and a bank's terms, ten versions of four documents on 2027-01-15.
        Each trace (alternate-traces.json) is what the real functions give with the store, its dates and its day; each
        store reads as one does, the versions of a document coming into force in the order of their numbers; and the
        captions say what was found."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = json.loads((FIXTURES / "documents.json").read_text(encoding="utf-8"))
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own documents are traced as before")
        for data, trace in zip([own, *inputs], [derive_trace(), *traces]):
            self.assertEqual(limits_broken(data), [])
            dates = {(entry["doc"], entry["version"]): entry["date"] for entry in data["from"]}
            for name in dict.fromkeys(entry["doc"] for entry in data["docs"]):
                mine = sorted((entry["version"] for entry in data["docs"] if entry["doc"] == name), key=parts)
                self.assertEqual([dates[(name, version)] for version in mine], sorted(dates[(name, version)] for version in mine), f"{name}: in force in the order of its numbers")
            self.claims_hold(data, trace, " ".join(trace["old"]))
        self.assertEqual([(data["today"], trace["old"], trace["compared"]["first"], trace["compared"]["second"],
                           [(entry["doc"], entry["shipped"], entry["newest"], entry["inForce"]) for entry in trace["documents"]]) for data, trace in zip(inputs, traces)],
                         [("2027-03-01", ["baggage", "changes", "pets"], "4.7", "4.12",
                           [("baggage", "4.7", "4.12", "4.10"), ("changes", "3.8", "3.10", "3.10"), ("pets", "9", "12", "12"), ("meals", "2.0", "2.0", None), ("seats", "4.1.1", "4.1.1", "4.1.1")]),
                          ("2027-01-15", ["fees", "savings"], "5.8.1", "5.12",
                           [("fees", "5.8.1", "5.12", "5.8.1"), ("savings", "3", "11", "11"), ("loans", "1.1", "1.1", "1.0"), ("cards", "7.2", "7.2", "7.2")])])
        self.assertEqual([trace["compared"]["numbers"] for trace in traces], [[[4, 4], [7, 12]], [[5, 5], [8, 12]]])
        self.assertEqual([[caption for _, _, caption in captions_of(trace)] for trace in traces], FURTHER_CAPTIONS)
        self.assertEqual([caption for _, _, caption in captions_of(derive_trace())], PUBLISHED_CAPTIONS, "the lesson's own captions are as before")
        for trace in traces:
            for _, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, 60)
                self.assertNotRegex(caption, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. One limit stands behind the others and refuses
        nothing they let through, as the next test shows."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (106, 106))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 21)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS) - {"captions pace"}, "every limit but one refuses an input first")
        # Where the two languages part, the limits refuse the input in both. isdecimal takes the digits of other
        # scripts, which [0-9] in JavaScript does not; True is the number 1 in Python, and in JavaScript no text; and
        # Python's $ matches before a new line at the end, where JavaScript's does not, nor fullmatch.
        by_name = {name: data for name, data, _ in cases}
        self.assertEqual(("\uff12".isdecimal(), True == 1, isinstance(True, str), bool(re.match(r"[a-z]+$", "meals\n")), bool(re.fullmatch(r"[a-z]+", "meals\n"))),
                         (True, True, False, True, False))
        for name, key in (("a version with digits of another script", "version"), ("a version written as true", "version"), ("today written as true", "today"),
                          ("a document named with a new line after it", "name"), ("a version with a new line after it", "version"),
                          ("today with a new line after it", "today"), ("a text with a new line after its period", "text")):
            self.assertEqual(limits_broken(by_name[name]), [key], name)
        for name, data in drawn.items():
            with self.subTest(name):
                self.claims_hold(data, derive_trace(data), name)

    def test_the_limit_that_stands_behind_the_others_refuses_nothing_they_let_through(self):
        """The model checks that no caption is read faster than 60 characters a second, and that cannot refuse a store
        the other limits let through. What a caption writes besides the lesson's words is then at most 18 versions and
        5 documents; two versions of at most 6 characters, the two characters before the pair that decides, and that
        pair, one character each; two numbers of at most 6 digits; at most 5 names of at most 16 letters, the one
        compared of at most 9; at most 5 versions; a day; and two answers of at most 80 characters. With each at its
        widest, the captions would be read at no more than 58.86 characters a second, the answers' the fastest, then
        the practice's at 51.14."""
        names = ["transfers", *[letter * 16 for letter in "abcd"]]
        widest = {"entries": [{}] * 18, "documents": [{"doc": name, "newest": "4.1.10", "inForce": None} for name in names], "old": names,
                  "compared": {"first": "4.9.10", "second": "4.10.1", "characters": [["4", "4"], [".", "."], ["9", "1"]], "numbers": [[999999, 999999]]},
                  "answers": {"shipped": "x" * 80, "newest": "y" * 80}, "today": "2027-12-31"}
        paces = {kind: len(caption) / seconds for kind, seconds, caption in captions_of(widest)}
        self.assertEqual(sorted(paces, key=paces.get)[-2:], ["practice", "answers"])
        self.assertEqual((round(paces["answers"], 2), round(paces["practice"], 2)), (58.86, 51.14))
        self.assertLess(max(paces.values()), PACE)
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        for name, data in [*[(f"further input {index}", data) for index, data in enumerate(inputs, 2)], *[(name, data) for name, data, keys in limit_cases() if not keys]]:
            trace = derive_trace(data)
            both = trace["compared"]
            self.assertTrue(len(trace["entries"]) <= 18 and len(trace["documents"]) <= 5 and len(trace["old"][0]) <= 9, name)
            self.assertTrue(all(len(entry["doc"]) <= 16 and len(entry["newest"]) <= 6 for entry in trace["documents"]), name)
            self.assertTrue(len(both["first"]) <= 6 and len(both["characters"]) == 3 and all(len(str(part)) <= 6 for part in both["numbers"][-1]), name)
            self.assertTrue(len(trace["answers"]["shipped"]) <= 80 and len(trace["answers"]["newest"]) <= 80 and len(trace["today"]) == 10, name)
            for kind, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, paces[kind] + 1e-9, f"{name}, {kind}")


if __name__ == "__main__":
    unittest.main()

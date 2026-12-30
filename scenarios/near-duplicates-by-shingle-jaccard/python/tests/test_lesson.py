"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly. Expectations are exact: the
texts are fixed and nothing is random; similarities are rational numbers and
are compared with exact fractions. Independent arithmetic rebuilds the shared
and union counts from the inclusion-exclusion identity, and the exact-match
baseline is the dedupe that shipped."""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from fractions import Fraction
from pathlib import Path

from shingle_dedupe import practice_answer
from shingle_dedupe.solution import RECORDS, SHINGLE, THRESHOLD, jaccard, near_duplicates, shingles, words_of

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "shingle_dedupe"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"


def run_alone(name):
    """Copy one lesson file by itself into an empty directory and run it with
    python -I -S and a minimal environment: no package, no import path, no siblings."""
    keep = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
    env = {key: value for key, value in os.environ.items() if key.upper() in keep}
    with tempfile.TemporaryDirectory() as empty:
        shutil.copyfile(PACKAGE / name, Path(empty) / name)
        return subprocess.run([sys.executable, "-I", "-S", name], cwd=empty, env=env,
                              capture_output=True, text=True, timeout=60)


def expected(name):
    return (FIXTURES / name).read_text(encoding="utf-8")


def pair_table(records, shingle_function, size, threshold=THRESHOLD):
    sets = {record["id"]: shingle_function(record["text"], size) for record in records}
    pairs = []
    for i in range(len(records)):
        for j in range(i + 1, len(records)):
            a, b = sets[records[i]["id"]], sets[records[j]["id"]]
            pairs.append({"a": records[i]["id"], "b": records[j]["id"], "shared": len(a & b), "union": len(a | b),
                          "jaccard": round(jaccard(a, b), 6), "flagged": jaccard(a, b) >= threshold})
    return sets, pairs


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_words_are_lowercased_and_stripped_of_punctuation(self):
        self.assertEqual(words_of("Restart the worker, then set"), ["restart", "the", "worker", "then", "set"])
        self.assertEqual(words_of("  Rotate the API key!  "), ["rotate", "the", "api", "key"])
        self.assertEqual(words_of("--- ..."), [])
        self.assertEqual(len(words_of(RECORDS[0]["text"])), 15)

    def test_shingle_sets_have_the_expected_sizes_and_members(self):
        sets = {record["id"]: shingles(record["text"], SHINGLE) for record in RECORDS}
        self.assertEqual({key: len(value) for key, value in sets.items()}, {"r1": 13, "r2": 13, "r3": 11, "r4": 14, "r5": 4})
        self.assertIn(("set", "the", "timeout"), sets["r1"])
        self.assertIn(("please", "restart", "the"), sets["r4"])
        self.assertTrue(sets["r1"] <= sets["r4"], "r4 is r1 with one word in front, so it holds every shingle of r1")
        self.assertEqual(sets["r4"] - sets["r1"], {("please", "restart", "the")})
        self.assertEqual(sets["r1"] - sets["r2"], {("and", "confirm", "the"), ("confirm", "the", "alert"), ("seconds", "and", "confirm")})
        self.assertEqual(shingles("one two", 3), set(), "fewer words than the shingle size gives no shingles")

    def test_jaccard_matches_exact_fractions_and_inclusion_exclusion(self):
        sets, pairs = pair_table(RECORDS, shingles, SHINGLE)
        by_pair = {(pair["a"], pair["b"]): pair for pair in pairs}
        self.assertEqual((by_pair[("r1", "r2")]["shared"], by_pair[("r1", "r2")]["union"]), (10, 16))
        self.assertEqual((by_pair[("r1", "r4")]["shared"], by_pair[("r1", "r4")]["union"]), (13, 14))
        self.assertEqual((by_pair[("r1", "r5")]["shared"], by_pair[("r1", "r5")]["union"]), (4, 13))
        self.assertEqual(by_pair[("r1", "r3")]["shared"], 0)
        for pair in pairs:
            a, b = sets[pair["a"]], sets[pair["b"]]
            self.assertEqual(pair["union"], len(a) + len(b) - pair["shared"], "inclusion-exclusion")
            self.assertAlmostEqual(jaccard(a, b), float(Fraction(pair["shared"], pair["union"])), places=12)
            self.assertAlmostEqual(jaccard(a, b), jaccard(b, a), places=12, msg="symmetric")
        self.assertEqual(jaccard(sets["r1"], sets["r1"]), 1.0)
        self.assertEqual(jaccard(sets["r1"], sets["r3"]), 0.0)
        self.assertAlmostEqual(jaccard(sets["r1"], sets["r2"]), float(Fraction(5, 8)), places=12)

    def test_decisions_keep_the_first_of_each_group(self):
        decisions = near_duplicates(RECORDS, SHINGLE, THRESHOLD)
        self.assertEqual([(d[0], d[1], d[2]) for d in decisions],
                         [("r1", "kept", None), ("r2", "dropped", "r1"), ("r3", "kept", None), ("r4", "dropped", "r1"), ("r5", "kept", None)])
        self.assertAlmostEqual(decisions[1][3], float(Fraction(5, 8)), places=12)
        self.assertAlmostEqual(decisions[3][3], float(Fraction(13, 14)), places=12)
        self.assertAlmostEqual(decisions[4][3], float(Fraction(4, 13)), places=12, msg="r5's best match among the kept is r1, below the threshold")
        self.assertEqual(decisions[0][3], 0.0, "nothing kept yet")

    def test_threshold_and_order_change_the_groups(self):
        strict = near_duplicates(RECORDS, SHINGLE, 0.95)
        self.assertEqual([d[1] for d in strict], ["kept"] * 5, "at 0.95 even r4 at 0.93 survives")
        loose = near_duplicates(RECORDS, SHINGLE, 0.3)
        self.assertEqual([(d[0], d[1], d[2]) for d in loose],
                         [("r1", "kept", None), ("r2", "dropped", "r1"), ("r3", "kept", None), ("r4", "dropped", "r1"), ("r5", "dropped", "r1")])
        reversed_records = list(reversed(RECORDS))
        backwards = near_duplicates(reversed_records, SHINGLE, THRESHOLD)
        self.assertEqual([(d[0], d[1], d[2]) for d in backwards],
                         [("r5", "kept", None), ("r4", "kept", None), ("r3", "kept", None), ("r2", "dropped", "r4"), ("r1", "dropped", "r4")],
                         "the first record seen is the one kept, so order decides which copy survives")

    def test_invalid_input_is_rejected_and_input_unchanged(self):
        with self.assertRaises(ValueError) as caught:
            near_duplicates([{"id": "r9", "text": "Restart it."}], SHINGLE, THRESHOLD)
        self.assertIn("r9 is too short", str(caught.exception))
        self.assertEqual(near_duplicates([], SHINGLE, THRESHOLD), [])
        copy = [dict(record) for record in RECORDS]
        near_duplicates(RECORDS, SHINGLE, THRESHOLD)
        self.assertEqual(RECORDS, copy)


class PracticeVariation(unittest.TestCase):
    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: expected 79 character shingles"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_uses_character_windows_over_the_normalized_text(self):
        sets = {record["id"]: practice_answer.shingles(record["text"], practice_answer.SHINGLE) for record in RECORDS}
        self.assertEqual({key: len(value) for key, value in sets.items()}, {"r1": 79, "r2": 77, "r3": 61, "r4": 86, "r5": 29})
        self.assertIn("resta", sets["r1"])
        self.assertIn("t the", sets["r1"], "windows cross word boundaries over single spaces")
        self.assertEqual(practice_answer.shingles("Ok.", 5), set())
        self.assertAlmostEqual(jaccard(sets["r1"], sets["r2"]), float(Fraction(69, 87)), places=12)
        self.assertAlmostEqual(jaccard(sets["r1"], sets["r4"]), float(Fraction(79, 86)), places=12)
        decisions = practice_answer.near_duplicates(RECORDS, practice_answer.SHINGLE, THRESHOLD)
        self.assertEqual([(d[0], d[1], d[2]) for d in decisions],
                         [("r1", "kept", None), ("r2", "dropped", "r1"), ("r3", "kept", None), ("r4", "dropped", "r1"), ("r5", "kept", None)])

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        self.assertEqual(segment(answer, "RECORDS = [", "# --- answer begins ---"), segment(starter, "RECORDS = [", "def shingles"))
        self.assertEqual(segment(answer, "def jaccard"), segment(starter, "def jaccard"))


def derive_trace(records=RECORDS, size=SHINGLE, threshold=THRESHOLD, practice_size=practice_answer.SHINGLE):
    """Every shingle count, pair similarity, and decision of the real functions,
    for word shingles and for the practice's character shingles. The
    animation's JavaScript port must reproduce this exactly (six decimals).
    The lesson's records and settings by default; the figure's further inputs
    pass their own."""
    sets, pairs = pair_table(records, shingles, size, threshold)
    decisions = [{"id": d[0], "action": d[1], "match": d[2], "score": round(d[3], 6)} for d in near_duplicates(records, size, threshold)]
    char_sets, char_pairs = pair_table(records, practice_answer.shingles, practice_size, threshold)
    char_decisions = [{"id": d[0], "action": d[1], "match": d[2], "score": round(d[3], 6)}
                      for d in practice_answer.near_duplicates(records, practice_size, threshold)]
    return {
        "records": [{"id": r["id"], "text": r["text"], "words": len(words_of(r["text"])), "shingles": len(sets[r["id"]])} for r in records],
        "size": size,
        "threshold": threshold,
        "pairs": pairs,
        "decisions": decisions,
        "kept": sum(1 for d in decisions if d["action"] == "kept"),
        "practice": {"size": practice_size, "records": [{"id": r["id"], "shingles": len(char_sets[r["id"]])} for r in records],
                     "pairs": char_pairs, "decisions": char_decisions, "kept": sum(1 for d in char_decisions if d["action"] == "kept")},
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on records.json and replays expected-trace.json;
    after each rest it plays the further inputs of alternate-inputs.json and
    replays alternate-traces.json. All are pinned to the lesson files here, so
    the picture cannot drift."""

    def test_records_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "records.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture["records"], RECORDS)
        self.assertEqual(practice_answer.RECORDS, RECORDS)
        self.assertEqual((fixture["size"], fixture["threshold"], fixture["practice_size"]), (SHINGLE, THRESHOLD, practice_answer.SHINGLE))

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual([pair["jaccard"] for pair in trace["pairs"]][:4], [0.625, 0.0, 0.928571, 0.307692])
        self.assertEqual([d["action"] for d in trace["decisions"]], ["kept", "dropped", "kept", "dropped", "kept"])
        self.assertEqual(trace["practice"]["pairs"][0]["jaccard"], 0.793103)
        self.assertEqual(trace["practice"]["records"][0]["shingles"], 79)

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure plays two further sets of five support answers. Each
        stored trace is what these functions derive, and each set keeps every caption true:
        ids r1 to r5, no two the same after normalization, so exact matching keeps all five;
        after r1 one record of each kind the intro names, r2 being r1 with one word changed;
        every dropped record a near-copy of r1, each walk with one best match; character
        shingles that raise r1 versus r2 and keep the same records; the shingles of r1 that
        r2 lacks being exactly those over the changed word, `size` word shingles and a
        smaller share of its character shingles; the changed word in view in both truncated
        texts; and no similarity the figure prints with two decimals on a rounding tie or on
        the other side of the threshold. One set has a threshold of its own and keeps its
        fragment; the other has a shingle size and a kept count of its own, and its fragment,
        whose shingles are all r1's, is long enough to go with the near-copies."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual((len(inputs), len(traces)), (2, 2))
        n = practice_answer.SHINGLE
        settings = []
        fragments = []
        for data, stored in zip(inputs, traces):
            records, size, threshold = data["records"], data["size"], data["threshold"]
            self.assertEqual(data["practice_size"], n)
            self.assertEqual(stored, derive_trace(records, size, threshold, n))
            self.assertEqual([r["id"] for r in records], ["r1", "r2", "r3", "r4", "r5"], "the matrix places a cell by the ids' numbers")
            normalized = [" ".join(words_of(r["text"])) for r in records]
            self.assertEqual(len(set(normalized)), 5, "exact matching after normalization keeps all five")
            # What each record is to r1, in the order the figure's kindsOf tests it.
            base = words_of(records[0]["text"])
            kinds = []
            for record in records[1:]:
                own = words_of(record["text"])
                if len(own) == len(base) and sum(x != y for x, y in zip(own, base)) == 1:
                    kinds.append("one word changed")
                elif own[1:] == base:
                    kinds.append("a word in front")
                elif len(own) < len(base) and f" {' '.join(own)} " in f" {' '.join(base)} ":
                    kinds.append("a fragment")
                elif not shingles(record["text"], size) & shingles(records[0]["text"], size):
                    kinds.append("unrelated")
                else:
                    kinds.append(None)
            self.assertEqual(kinds[0], "one word changed")
            self.assertEqual(sorted(kinds), ["a fragment", "a word in front", "one word changed", "unrelated"])
            dropped = [d for d in stored["decisions"] if d["action"] == "dropped"]
            self.assertTrue(len(dropped) >= 2 and all(d["match"] == "r1" for d in dropped), "the near-copies of r1")
            # A fragment's shingles are all r1's, so a dropped one holds that many of r1's shingles, as the outro says.
            fragment = records[1 + kinds.index("a fragment")]
            self.assertLessEqual(shingles(fragment["text"], size), shingles(records[0]["text"], size))
            fragments.append(any(d["id"] == fragment["id"] for d in dropped))
            # Exact similarities, word and character: no two-decimal tie within 1e-4, the printed side of the threshold true.
            limit = Fraction(threshold).limit_denominator(1000)
            for function, width in ((shingles, size), (practice_answer.shingles, n)):
                sets = [function(r["text"], width) for r in records]
                for i in range(5):
                    for j in range(i + 1, 5):
                        value = Fraction(len(sets[i] & sets[j]), len(sets[i] | sets[j]))
                        hundredths = value * 100
                        self.assertGreater(abs(hundredths - hundredths.numerator // hundredths.denominator - Fraction(1, 2)), Fraction(1, 10000))
                        self.assertEqual(value >= limit, Fraction(str(round(float(value), 2))) >= limit)
            for run in (stored, stored["practice"]):
                kept = []
                for decision in run["decisions"]:
                    scores = [pair["jaccard"] for pair in run["pairs"] if pair["a"] in kept and pair["b"] == decision["id"]]
                    if len(scores) > 1:
                        self.assertEqual(scores.count(max(scores)), 1, f"{decision['id']} has one best match")
                    if decision["action"] == "kept":
                        kept.append(decision["id"])
            # The practice: r1 versus r2 rises at two decimals, and the same records are kept, the dropped ones copies of r1.
            practice = stored["practice"]
            self.assertGreater(round(practice["pairs"][0]["jaccard"], 2), round(stored["pairs"][0]["jaccard"], 2))
            self.assertEqual([d["action"] for d in practice["decisions"]], [d["action"] for d in stored["decisions"]])
            self.assertTrue(all(d["match"] == "r1" for d in practice["decisions"] if d["action"] == "dropped"))
            # The changed word: r1's shingles that r2 lacks are exactly those over it, and the characters that differ are the word.
            changed = words_of(records[1]["text"])
            at = next(k for k, (x, y) in enumerate(zip(base, changed)) if x != y)
            over = {tuple(base[k:k + size]) for k in range(len(base) - size + 1) if k <= at < k + size}
            rest = {tuple(base[k:k + size]) for k in range(len(base) - size + 1) if not k <= at < k + size}
            self.assertEqual((len(over), over & rest), (size, set()))
            self.assertEqual(shingles(records[0]["text"], size) - shingles(records[1]["text"], size), over)
            one, two = normalized[0], normalized[1]
            start = len(" ".join(base[:at])) + (1 if at else 0)
            stop = start + len(base[at])
            prefix = next(k for k, (x, y) in enumerate(zip(one, two)) if x != y)
            suffix = next(k for k, (x, y) in enumerate(zip(reversed(one), reversed(two))) if x != y)
            self.assertEqual((prefix, len(one) - suffix), (start, stop))
            over_chars = {one[k:k + n] for k in range(len(one) - n + 1) if k < stop and k + n > start}
            rest_chars = {one[k:k + n] for k in range(len(one) - n + 1) if not (k < stop and k + n > start)}
            self.assertEqual(over_chars & rest_chars, set())
            self.assertEqual(practice_answer.shingles(records[0]["text"], n) - practice_answer.shingles(records[1]["text"], n), over_chars)
            self.assertEqual(stored["records"][0]["shingles"] - stored["pairs"][0]["shared"], size)
            self.assertEqual(practice["records"][0]["shingles"] - practice["pairs"][0]["shared"], len(over_chars))
            self.assertLess(Fraction(len(over_chars), practice["records"][0]["shingles"]), Fraction(size, stored["records"][0]["shingles"]), "but in only")
            for record, word in ((records[0], base[at]), (records[1], changed[at])):
                self.assertLessEqual(record["text"].lower().find(word) + len(word), 57, "the change shows before the text is cut")
            settings.append((size, threshold, stored["kept"]))
        lesson_kept = sum(1 for d in near_duplicates(RECORDS, SHINGLE, THRESHOLD) if d[1] == "kept")
        self.assertTrue(any(t != THRESHOLD for _, t, _ in settings) and any(z != SHINGLE for z, _, _ in settings))
        self.assertTrue(any(k != lesson_kept for _, _, k in settings), "a kept count other than the lesson's")
        self.assertEqual(fragments, [False, True], "one fragment stays, as the lesson's does, and one is long enough to go")


class WhatShippedOnTheSameRecords(unittest.TestCase):
    """The evaluation that separates the repair from the bug, on the five records."""

    def test_exact_match_after_normalization_keeps_every_record(self):
        seen = set()
        kept = []
        for record in RECORDS:
            key = " ".join(words_of(record["text"]))
            if key not in seen:
                seen.add(key)
                kept.append(record["id"])
        self.assertEqual(kept, ["r1", "r2", "r3", "r4", "r5"], "no two texts are identical, so exact matching removed nothing")

    def test_shingle_jaccard_finds_the_two_near_copies(self):
        decisions = near_duplicates(RECORDS, SHINGLE, THRESHOLD)
        self.assertEqual([d[0] for d in decisions if d[1] == "dropped"], ["r2", "r4"])
        self.assertEqual(sum(1 for d in decisions if d[1] == "kept"), 3)

    def test_a_fragment_and_an_unrelated_record_stay_below_the_threshold(self):
        _, pairs = pair_table(RECORDS, shingles, SHINGLE)
        by_pair = {(pair["a"], pair["b"]): pair["jaccard"] for pair in pairs}
        self.assertLess(by_pair[("r1", "r5")], THRESHOLD, "a fragment shares shingles but not enough of the union")
        self.assertEqual(by_pair[("r1", "r3")], 0.0)
        self.assertEqual([pair for pair in pairs if pair["flagged"]], [pair for pair in pairs if pair["jaccard"] >= THRESHOLD])
        self.assertEqual(sum(1 for pair in pairs if pair["flagged"]), 3)


if __name__ == "__main__":
    unittest.main()

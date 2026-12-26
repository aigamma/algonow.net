"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the shares are compared with
ones made by counting the edges that a length has reached, and the index with
the sum of two relative entropies (lesson_support.py). The seeded property
checks and the measurement of what shipped live beside this file in
test_measurements.py."""
import bisect
import copy
import json
import math
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, psi_another_way, run_alone, run_source_alone, shares_another_way
from bin_drift import practice_answer, starter
from bin_drift.solution import EDGES, FLOOR, LIVE, MEAN_LIMIT, PSI_LIMIT, TRAINING, mean, means_apart, names, parts, psi, shares, verdict

BEFORE = [0.1, 0.3, 0.4, 0.15, 0.05]
NOW = [0.35, 0.15, 0.1, 0.1, 0.3]
PARTS = [0.313191, 0.103972, 0.415888, 0.020273, 0.44794]


def spread_out(counts):
    """A dictionary of lengths and counts as a plain list of lengths."""
    return [length for length, count in counts.items() for _ in range(count)]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_2000_training_prompts_and_200_live_prompts(self):
        self.assertEqual([sum(TRAINING.values()), sum(LIVE.values()), len(TRAINING), len(LIVE), EDGES, MEAN_LIMIT, PSI_LIMIT, FLOOR], [2000, 200, 10, 10, [100, 200, 300, 400], 0.10, 0.25, 0.001])
        self.assertTrue(all(length % 10 == 0 and count > 0 for counts in (TRAINING, LIVE) for length, count in counts.items()), "lengths rounded to ten tokens")
        self.assertEqual([list(TRAINING) == sorted(TRAINING), list(LIVE) == sorted(LIVE), 400 in LIVE], [True, True, True], "one live length lies on an edge")

    def test_bisect_gives_the_bin_of_a_length_and_a_dictionary_counts_as_often_as_it_says(self):
        places = [bisect.bisect_right([100, 200, 300, 400], length) for length in (0, 99, 100, 199, 200, 399, 400, 5000)]
        total = 0
        for length, count in {10: 1, 20: 3}.items():
            total += length * count
        pairs = list(zip([100, 200, 300], [100, 200, 300][1:]))
        self.assertEqual([places, total, sum({10: 1, 20: 3}.values()), [0] * 3, pairs, max(0.0, 0.001), max(0.4, 0.001), math.log(1.0)],
                         [[0, 0, 1, 1, 2, 3, 4, 4], 70, 4, [0, 0, 0], [(100, 200), (200, 300)], 0.001, 0.4, 0.0],
                         "bisect_right gives the number of edges that a length has reached, so a length on an edge is in the bin that starts there")
        self.assertEqual([f"{0.009528:.1%}", f"{0.35:<7.0%}|", f"{0.05:<10.0%}|", f"{0.10:.0%}", f"{1.301264:.3f}", f"{220.4:.1f}"], ["1.0%", "35%    |", "5%        |", "10%", "1.301", "220.4"])

    def test_mean_counts_every_length_as_often_as_it_occurs(self):
        self.assertEqual([mean(TRAINING), mean(LIVE), mean({10: 1, 20: 3}), mean({7: 5})], [220.4, 222.5, 17.5, 7.0])
        for counts in (TRAINING, LIVE, {10: 1, 20: 3}):
            plain = spread_out(counts)
            self.assertAlmostEqual(mean(counts), sum(plain) / len(plain), places=9)

    def test_what_shipped_compares_two_means_and_sees_nothing(self):
        apart = means_apart(TRAINING, LIVE)
        self.assertEqual([round(apart, 6), verdict(apart, MEAN_LIMIT), means_apart(TRAINING, TRAINING)], [0.009528, "no alert", 0.0], "the means are 1% apart, and the limit is 10%")
        self.assertEqual([round(means_apart({100: 1}, {120: 1}), 6), round(means_apart({120: 1}, {100: 1}), 6), round(means_apart({100: 1}, {80: 1}), 6)], [0.2, 0.166667, 0.2], "a share of the training mean, above or below it")

    def test_shares_puts_every_prompt_into_the_bin_of_its_length(self):
        self.assertEqual([shares(TRAINING, EDGES), shares(LIVE, EDGES)], [BEFORE, NOW])
        for counts in (TRAINING, LIVE):
            self.assertEqual(shares(counts, EDGES), shares_another_way(spread_out(counts), EDGES))
            self.assertAlmostEqual(sum(shares(counts, EDGES)), 1.0, places=12)
        on_edges = {0: 1, 99: 1, 100: 1, 199: 1, 200: 1, 400: 1, 5000: 1}
        self.assertEqual([shares(on_edges, EDGES), shares({5: 3}, []), shares({5: 3, 50: 1}, [10]), shares({50: 1, 5: 3}, [10])], [[2 / 7, 2 / 7, 1 / 7, 0.0, 2 / 7], [1.0], [0.75, 0.25], [0.75, 0.25]],
                         "a length on an edge belongs to the bin that starts there, and a bin can be empty")
        self.assertEqual(shares({length: count * 7 for length, count in TRAINING.items()}, EDGES), BEFORE, "seven times as many prompts of every length give the same shares")

    def test_parts_is_the_difference_of_two_shares_times_the_logarithm_of_their_ratio(self):
        self.assertEqual([round(part, 6) for part in parts(BEFORE, NOW)], PARTS)
        self.assertAlmostEqual(parts(BEFORE, NOW)[0], (0.35 - 0.10) * math.log(0.35 / 0.10), places=12)
        self.assertEqual([parts(BEFORE, BEFORE), parts([], []), len(parts(BEFORE, NOW))], [[0.0] * 5, [], 5])
        for one, other in ((BEFORE, NOW), (NOW, BEFORE), ([0.2, 0.8], [0.4, 0.6]), ([0.0, 1.0], [0.3, 0.7])):
            self.assertTrue(all(part >= 0 for part in parts(one, other)), "a bin never takes anything away from the index")

    def test_psi_is_zero_for_equal_shares_and_the_same_both_ways_round(self):
        self.assertEqual([round(psi(BEFORE, NOW), 6), psi(BEFORE, BEFORE), psi(NOW, NOW), round(psi([0.2, 0.8], [0.4, 0.6]), 6)], [1.301264, 0.0, 0.0, 0.196166])
        for one, other in ((BEFORE, NOW), ([0.2, 0.8], [0.4, 0.6]), ([0.0, 1.0], [0.3, 0.7]), ([0.25] * 4, [0.1, 0.2, 0.3, 0.4])):
            self.assertAlmostEqual(psi(one, other), psi(other, one), places=12)
            self.assertAlmostEqual(psi(one, other), psi_another_way(one, other), places=12)
        self.assertEqual(verdict(psi(BEFORE, NOW), PSI_LIMIT), "alert")

    def test_an_empty_bin_counts_as_the_floor(self):
        self.assertEqual([[round(part, 6) for part in parts([0.5, 0.5], [1.0, 0.0])], [round(part, 6) for part in parts([1.0, 0.0], [0.5, 0.5])], round(psi([0.5, 0.5], [1.0, 0.0]), 6), psi([0.0, 1.0], [0.0, 1.0]), round(psi([0.1, 0.9], [0.0, 1.0]), 6)],
                         [[0.346574, 3.101089], [0.346574, 3.101089], 3.447663, 0.0, 0.466448], "no error for a share of 0, on either side, and nothing for a bin that is empty in both sets")
        self.assertEqual([round(psi_another_way([0.5, 0.5], [1.0, 0.0], floor=0.0001), 6), round(psi_another_way([0.5, 0.5], [1.0, 0.0]), 6)], [4.604318, 3.447663], "the floor is a choice: a lower one makes an empty bin count more")
        self.assertEqual(parts([0.002, 0.998], [0.004, 0.996])[0], (0.004 - 0.002) * math.log(0.004 / 0.002), "a share above the floor is not changed by it")

    def test_the_index_and_the_mean_see_different_changes(self):
        inside = {length + 20 if 200 <= length < 280 else length: count for length, count in TRAINING.items()}
        self.assertEqual([shares(inside, EDGES), psi(BEFORE, shares(inside, EDGES)), round(means_apart(TRAINING, inside), 6)], [BEFORE, 0.0, 0.036298], "a change inside one bin is invisible to the index")
        longer = {length + 30: count for length, count in TRAINING.items()}
        apart = means_apart(TRAINING, longer)
        index = psi(BEFORE, shares(longer, EDGES))
        self.assertEqual([round(apart, 6), verdict(apart, MEAN_LIMIT), round(index, 6), verdict(index, PSI_LIMIT)], [0.136116, "alert", 0.17408, "no alert"], "every prompt 30 tokens longer: the mean is over its limit, and the index is under its own")
        self.assertEqual([verdict(means_apart(TRAINING, LIVE), MEAN_LIMIT), verdict(psi(BEFORE, NOW), PSI_LIMIT)], ["no alert", "alert"], "and the day of the lesson the other way round")

    def test_names_puts_the_bins_into_words_and_verdict_alerts_above_the_limit(self):
        self.assertEqual([names(EDGES), names([100]), names([10, 20])], [["under 100", "100 to 199", "200 to 299", "300 to 399", "400 and up"], ["under 100", "100 and up"], ["under 10", "10 to 19", "20 and up"]])
        self.assertEqual([verdict(0.25, 0.25), verdict(0.2501, 0.25), verdict(0.0, 0.1), verdict(1.3, 0.25)], ["no alert", "alert", "no alert", "alert"], "a value on the limit is not over it")
        self.assertEqual(len(names(EDGES)), len(shares(TRAINING, EDGES)))

    def test_inputs_are_not_modified(self):
        before = [copy.deepcopy(TRAINING), copy.deepcopy(LIVE), list(EDGES)]
        training, live, edges = copy.deepcopy(TRAINING), copy.deepcopy(LIVE), list(EDGES)
        one = shares(training, edges)
        other = shares(live, edges)
        parts(one, other).append(99)
        psi(one, other)
        mean(training)
        means_apart(training, live)
        names(edges).append("changed")
        shares(training, edges).append(99)
        self.assertEqual([[training, live, edges], [TRAINING, LIVE, EDGES], one, other], [before, before, BEFORE, NOW], "the functions build new lists and change neither the counts nor the edges nor the shares")


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its shares_by_name replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def shares_by_name(expected, actual):")
        end = source.index("def verdict(value, limit):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: a name that only the live data has is a bin too: ja, at 0.0 and 0.3; got (['de', 'en'], [0.1, 0.9], [0.1, 0.6])\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        found, before, now = starter.shares_by_name(starter.TRAINING, starter.LIVE)
        self.assertEqual([found, round(starter.psi(before, now), 6), starter.verdict(starter.psi(before, now), starter.PSI_LIMIT)], [["de", "en", "fr"], 0.024754, "no alert"], "as shipped the new language is not counted, and the index is 0.025")

    def test_starter_check_catches_a_version_that_gives_a_missing_name_the_floor(self):
        body = '''def shares_by_name(expected, actual):
    names = sorted(set(expected) | set(actual))
    before = []
    now = []
    for name in names:
        before.append(max(expected.get(name, 0) / sum(expected.values()), FLOOR))
        now.append(max(actual.get(name, 0) / sum(actual.values()), FLOOR))
    return names, before, now'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a name that only the live data has is a bin too: ja, at 0.0 and 0.3; got (['de', 'en', 'ja'], [0.1, 0.9, 0.001], [0.1, 0.6, 0.3])")

    def test_starter_check_catches_a_version_that_takes_the_names_of_the_live_data_only(self):
        body = '''def shares_by_name(expected, actual):
    names = sorted(actual)
    before = []
    now = []
    for name in names:
        before.append(expected.get(name, 0) / sum(expected.values()))
        now.append(actual[name] / sum(actual.values()))
    return names, before, now'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a name that only the training data has is a bin too: de, at 0.2 and 0.0; got (['en'], [0.8], [1.0])")

    def test_starter_check_catches_a_version_that_keeps_the_order_of_the_counts(self):
        body = '''def shares_by_name(expected, actual):
    names = list(expected)
    for name in actual:
        if name not in names:
            names.append(name)
    before = []
    now = []
    for name in names:
        before.append(expected.get(name, 0) / sum(expected.values()))
        now.append(actual.get(name, 0) / sum(actual.values()))
    return names, before, now'''
        self.assertEqual(self.first_line_of(body), "NOT OK: the names stand in the order of the alphabet, whatever the order of the counts; got (['en', 'de'], [0.5, 0.5], [0.8, 0.2])")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def shares_by_name(expected, actual):
    names = list(expected)
    for name in actual:
        if name not in expected:
            names.append(name)
    names.sort()
    total_before = sum(expected.values())
    total_now = sum(actual.values())
    before = []
    now = []
    for name in names:
        before.append((expected[name] if name in expected else 0) / total_before)
        now.append((actual[name] if name in actual else 0) / total_now)
    return names, before, now'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_makes_a_bin_of_every_name_in_either_set(self):
        shares_by_name = practice_answer.shares_by_name
        self.assertEqual([practice_answer.TRAINING, practice_answer.LIVE, practice_answer.FLOOR, practice_answer.PSI_LIMIT], [{"de": 400, "en": 1400, "fr": 200}, {"de": 34, "en": 120, "fr": 16, "ja": 30}, FLOOR, PSI_LIMIT])
        found, before, now = shares_by_name(practice_answer.TRAINING, practice_answer.LIVE)
        self.assertEqual([found, before, now, [round(part, 6) for part in practice_answer.parts(before, now)], round(practice_answer.psi(before, now), 6)],
                         [["de", "en", "fr", "ja"], [0.2, 0.7, 0.1, 0.0], [0.17, 0.6, 0.08, 0.15], [0.004876, 0.015415, 0.004463, 0.746585], 0.771338], "the language that only the live data has adds 0.747 of 0.771")
        self.assertEqual([shares_by_name({"de": 20, "en": 80}, {"en": 100}), shares_by_name({"en": 50, "de": 50}, {"de": 20, "en": 80}), shares_by_name({"en": 3}, {"en": 9}), shares_by_name({"b": 1}, {"a": 1})],
                         [(["de", "en"], [0.2, 0.8], [0.0, 1.0]), (["de", "en"], [0.5, 0.5], [0.2, 0.8]), (["en"], [1.0], [1.0]), (["a", "b"], [0.0, 1.0], [1.0, 0.0])])
        for expected_counts, actual_counts in ((practice_answer.TRAINING, practice_answer.LIVE), ({"x": 3, "y": 5}, {"y": 2, "z": 6})):
            found, before, now = shares_by_name(expected_counts, actual_counts)
            turned, now_again, before_again = shares_by_name(actual_counts, expected_counts)
            self.assertEqual([found, before, now, len(before), len(now)], [turned, before_again, now_again, len(found), len(found)], "the three lists are in step, and the same names come out both ways round")
            self.assertAlmostEqual(sum(before), 1.0, places=12)
            self.assertAlmostEqual(sum(now), 1.0, places=12)
        self.assertEqual([practice_answer.parts(BEFORE, NOW) == parts(BEFORE, NOW), practice_answer.psi(BEFORE, NOW) == psi(BEFORE, NOW), practice_answer.verdict(0.3, 0.25)], [True, True, "alert"], "the practice has the index of the worked example")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import math"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def shares_by_name(expected, actual):"))
        self.assertEqual(segment(answer, "def verdict(value, limit):"), segment(source, "def verdict(value, limit):"))
        self.assertEqual(segment(source, "def parts(", "def shares_by_name("), segment(text, "def parts(", "def names("), "the practice has the index of the worked example")
        self.assertEqual(segment(source, "def verdict(", 'if __name__ == "__main__":'), segment(text, "def verdict(", 'if __name__ == "__main__":'), "and its verdict")
        self.assertIn('    """Your change goes here. As shipped: the names of the training data only."""\n    names = sorted(expected)\n', source)


def derive_trace():
    """Everything the animation shows, from the real functions: the sizes
    and the means of the two sets and what shipped says, the bins with
    the two shares and the part of each, the index and its verdict, and
    the practice variation."""
    before = shares(TRAINING, EDGES)
    now = shares(LIVE, EDGES)
    apart = means_apart(TRAINING, LIVE)
    index = psi(before, now)
    found, one, other = practice_answer.shares_by_name(practice_answer.TRAINING, practice_answer.LIVE)
    shipped = starter.shares_by_name(starter.TRAINING, starter.LIVE)
    return {"sizes": [sum(TRAINING.values()), sum(LIVE.values())], "means": [mean(TRAINING), mean(LIVE)], "apart": round(apart, 6), "meanLimit": MEAN_LIMIT, "meanAlert": apart > MEAN_LIMIT,
            "bins": names(EDGES), "training": before, "live": now, "parts": [round(part, 6) for part in parts(before, now)], "psi": round(index, 6), "psiLimit": PSI_LIMIT, "psiAlert": index > PSI_LIMIT,
            "practice": {"names": found, "training": one, "live": other, "parts": [round(part, 6) for part in practice_answer.parts(one, other)], "psi": round(practice_answer.psi(one, other), 6),
                         "shipped": round(starter.psi(shipped[1], shipped[2]), 6)}}


class AnimationFixtures(unittest.TestCase):
    def test_lengths_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "lengths.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"training": [[length, count] for length, count in TRAINING.items()], "live": [[length, count] for length, count in LIVE.items()], "edges": EDGES, "meanLimit": MEAN_LIMIT, "psiLimit": PSI_LIMIT, "floor": FLOOR,
                                "practice": {"training": [[name, count] for name, count in practice_answer.TRAINING.items()], "live": [[name, count] for name, count in practice_answer.LIVE.items()]}})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([trace["sizes"], trace["means"], trace["apart"], trace["meanAlert"], trace["training"], trace["live"], trace["parts"], trace["psi"], trace["psiAlert"], trace["practice"]["psi"], trace["practice"]["shipped"]],
                         [[2000, 200], [220.4, 222.5], 0.009528, False, BEFORE, NOW, PARTS, 1.301264, True, 0.771338, 0.024754])


if __name__ == "__main__":
    unittest.main()

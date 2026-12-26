"""Seeded property checks, and the measurement of what shipped.

The properties run both keys on hundreds of seeded random series of runs,
and compare every run with the same run with no cache at all. The
measurement labels 2,000 prompts twelve times in a year in which the
teacher and the instruction change, with a stand-in teacher whose answers
depend on both for a share of the prompts, and pins what the lesson page
reports."""
import json
import random
import unittest
from unittest import mock

from lesson_support import YEAR, measured_teacher, without_a_cache, year_of_prompts
from label_cache import practice_answer, solution
from label_cache.solution import NEW, OLD, PROMPTS, RUNS, key_complete, key_shipped, label_all, teacher


class Properties(unittest.TestCase):
    def test_random_series_of_runs_give_the_labels_of_runs_without_a_cache(self):
        rng = random.Random(5902)
        wrong_runs = runs = asked = 0
        for _ in range(300):
            cache, shipped, seen = {}, {}, set()
            for _ in range(rng.randint(1, 6)):
                model, instruction = rng.choice(["teacher-v1", "teacher-v2"]), rng.choice([OLD, NEW])
                prompts = rng.sample(PROMPTS, rng.randint(1, 12))
                want = without_a_cache(teacher, prompts, model, instruction)
                calls = []
                self.assertEqual(label_all(prompts, model, instruction, cache, key_complete, calls), want)
                new = {(model, instruction, prompt) for prompt in prompts} - seen
                self.assertEqual(len(calls), len(new), "with the rule the teacher is asked for what it was never asked before, and for nothing else")
                seen |= new
                asked += len(calls)
                runs += 1
                wrong_runs += label_all(prompts, model, instruction, shipped, key_shipped, []) != want
            self.assertEqual(len(cache), len(seen))
        self.assertEqual([runs, wrong_runs, asked], [1_094, 425, 5_651])

    def test_the_practice_answer_gives_two_requests_two_keys(self):
        rng = random.Random(5903)
        parts = ["a", "b", "ab", "", " ", "|", 'a"', '"b', "a|b", "a b", "caf\u00e9", "\\", "a\\", ","]
        shared = 0
        for _ in range(5_000):
            one = (rng.choice(parts), rng.choice(parts), rng.choice(parts))
            other = (rng.choice(parts), rng.choice(parts), rng.choice(parts))
            self.assertEqual(practice_answer.text_key(*one) == practice_answer.text_key(*other), one == other, (one, other))
            self.assertEqual(json.loads(practice_answer.text_key(*one)), list(one))
            shared += one != other and practice_answer.text_key_shipped(*one) == practice_answer.text_key_shipped(*other)
        self.assertEqual(shared, 4, "as shipped, two requests that differ share a key in 4 of 5,000 pairs: seldom enough to go unnoticed")


class Measurement(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.prompts = year_of_prompts()
        cls.want = {config: without_a_cache(measured_teacher, cls.prompts, *config) for config in set(YEAR["runs"])}

    def year(self, make_key, empty_on_change=False):
        """Label the prompts twelve times with one key. Returns the calls and the stale labels of every run, and the cache."""
        cache, last, rows = {}, None, []
        with mock.patch.object(solution, "teacher", measured_teacher):
            for config in YEAR["runs"]:
                if empty_on_change and config != last:
                    cache.clear()
                last = config
                calls = []
                labels = label_all(self.prompts, config[0], config[1], cache, make_key, calls)
                rows.append((len(calls), sum(1 for label, want in zip(labels, self.want[config]) if label != want)))
        return rows, cache

    def test_the_year_is_2_000_prompts_labeled_twelve_times_in_five_configurations(self):
        self.assertEqual([len(self.prompts), len(YEAR["runs"]), len(set(YEAR["runs"]))], [2_000, 12, 5])
        changes = sum(1 for place, config in enumerate(YEAR["runs"]) if place == 0 or config != YEAR["runs"][place - 1])
        self.assertEqual(changes, 7, "the configuration changes seven times, and once it goes back to an earlier one")
        first = self.want[("v1", "i1")]
        differ = {config: sum(1 for one, other in zip(first, labels) if one != other) for config, labels in self.want.items()}
        self.assertEqual(differ, {("v1", "i1"): 0, ("v1", "i2"): 382, ("v2", "i2"): 797, ("v2", "i3"): 783, ("v3", "i3"): 767})

    def test_as_shipped_the_teacher_is_asked_once_and_the_labels_go_stale(self):
        rows, cache = self.year(key_shipped)
        self.assertEqual([calls for calls, stale in rows], [2_000] + [0] * 11)
        self.assertEqual([stale for calls, stale in rows], [0, 0, 382, 382, 797, 797, 382, 797, 783, 783, 767, 767])
        self.assertEqual(len(cache), 2_000)
        self.assertEqual([round(100 * 797 / 2_000), round(100 * 767 / 2_000)], [40, 38], "from the fifth run on, about four labels in ten are not the teacher's: 38 percent at the end of the year")

    def test_with_the_rule_each_configuration_is_paid_for_once_and_no_label_is_stale(self):
        rows, cache = self.year(key_complete)
        self.assertEqual([calls for calls, stale in rows], [2_000, 0, 2_000, 0, 2_000, 0, 0, 0, 2_000, 0, 2_000, 0])
        self.assertEqual(sum(stale for calls, stale in rows), 0)
        self.assertEqual([sum(calls for calls, stale in rows), len(cache)], [10_000, 10_000])

    def test_emptying_the_cache_on_every_change_pays_again_for_going_back(self):
        rows, cache = self.year(key_complete, empty_on_change=True)
        self.assertEqual([calls for calls, stale in rows], [2_000, 0, 2_000, 0, 2_000, 0, 2_000, 2_000, 2_000, 0, 2_000, 0])
        self.assertEqual([sum(calls for calls, stale in rows), sum(stale for calls, stale in rows), len(cache)], [14_000, 0, 2_000])
        self.assertEqual(len(YEAR["runs"]) * len(self.prompts), 24_000, "and with no cache at all the year is 24,000 calls")

    def test_the_twelve_prompts_of_the_lesson_in_numbers(self):
        old_cache, new_cache, old_calls, new_calls = {}, {}, [], []
        for model, instruction in RUNS:
            old = label_all(PROMPTS, model, instruction, old_cache, key_shipped, old_calls)
            new = label_all(PROMPTS, model, instruction, new_cache, key_complete, new_calls)
        want = without_a_cache(teacher, PROMPTS, *RUNS[-1])
        self.assertEqual([len(old_calls), len(new_calls), len(old_cache), len(new_cache)], [12, 24, 12, 24])
        self.assertEqual([sum(1 for one, other in zip(old, want) if one != other), new == want], [5, True])
        self.assertEqual(round(100 * 5 / 12, 1), 41.7)


if __name__ == "__main__":
    unittest.main()

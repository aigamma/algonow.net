"""Seeded property checks, and the measurement of what shipped.

The properties run the lesson's own functions on labeling jobs that are killed
at random calls, some of them in the middle of a line, and compare the file at
the end with labels worked out another way. The measurement is a hundred such
jobs of a thousand prompts each (lesson_support.job), in which every call may
be the one during which the run is killed, one time in four hundred. The
numbers on the lesson page are the ones pinned here."""
import os
import random
import tempfile
import unittest

from lesson_support import JOB, job, label_another_way, random_prompts, read_another_way, write_text
from labeling_resume import practice_answer
from labeling_resume.solution import PROMPTS, finished, label_all, label_all_shipped


def answers_of(prompts):
    return {prompt["id"]: label_another_way(prompt["text"]) for prompt in prompts}


class Properties(unittest.TestCase):
    def test_killed_at_random_the_rule_ends_with_every_label_and_one_lost_call_a_kill(self):
        rng = random.Random(5311)
        runs_of_all = calls_of_all = cut_lines = 0
        for _ in range(300):
            prompts = random_prompts(rng, rng.randint(1, 60))
            runs, calls, text = job(label_all, prompts, rng, rng.choice([3, 8, 20, 60]), True)
            labels, broken, whole = read_another_way(text)
            self.assertEqual(labels, answers_of(prompts), "every prompt has its label at the end")
            self.assertTrue(whole)
            self.assertEqual(calls, len(prompts) + runs - 1, "a kill costs the one call it came in, and nothing else")
            self.assertEqual(text.count("\n") - broken, len(prompts), "and no prompt has two records")
            runs_of_all += runs
            calls_of_all += calls
            cut_lines += broken
        self.assertEqual((runs_of_all, calls_of_all, cut_lines), (1915, 10362, 806), "runs, calls, and lines that were cut off, over 300 jobs")

    def test_killed_at_random_what_shipped_ends_with_every_label_too_and_pays_for_it(self):
        rng = random.Random(5312)
        runs_of_all = calls_of_all = prompts_of_all = 0
        for _ in range(300):
            prompts = random_prompts(rng, rng.randint(1, 30))
            runs, calls, text = job(label_all_shipped, prompts, rng, rng.choice([8, 20, 60]), False)
            self.assertEqual(read_another_way(text), (answers_of(prompts), 0, True))
            self.assertGreaterEqual(calls, len(prompts) + runs - 1)
            runs_of_all += runs
            calls_of_all += calls
            prompts_of_all += len(prompts)
        self.assertEqual((runs_of_all, calls_of_all), (2105, 17727))
        self.assertGreater(calls_of_all, 3 * prompts_of_all, "more than three calls a label")

    def test_the_practice_answer_reads_random_files_as_another_way_does(self):
        rng = random.Random(5313)
        with tempfile.TemporaryDirectory() as folder:
            path = os.path.join(folder, "labels.jsonl")
            differing = 0
            for _ in range(500):
                lines = []
                for _ in range(rng.randint(0, 14)):
                    kind = rng.random()
                    name = f"p{rng.randint(1, 6):02d}"
                    if kind < 0.6:
                        lines.append('{"id": "%s", "label": "%s", "teacher": "%s"}' % (name, rng.choice(["a", "b", "c"]), rng.choice(["t1", "t2", "t3"])))
                    elif kind < 0.75:
                        lines.append('{"id": "%s", "label": "%s"}' % (name, rng.choice(["a", "b"])))
                    elif kind < 0.9:
                        lines.append(rng.choice(['{"id": "%s", "lab' % name, "{}", "7", '{"id": "%s"}' % name, ""]))
                    else:
                        lines.append('{"id": "%s", "label": "x", "teacher": null}' % name)
                text = "\n".join(lines) + (rng.choice(["", "\n"]) if lines else "")
                write_text(path, text)
                for teacher in ("t1", "t2", "t3", "t4", None):
                    self.assertEqual(practice_answer.finished_by(path, teacher), read_another_way(text, teacher=teacher), (text, teacher))
                self.assertEqual(practice_answer.finished(path), read_another_way(text))
                differing += 1 if practice_answer.finished_by(path, "t2")[0] != practice_answer.finished(path)[0] else 0
            self.assertEqual(differing, 442, "the files in which the records of one teacher are not the records of all")


class WhatShipped(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.prompts = random_prompts(random.Random(JOB["seed"]), JOB["prompts"])
        cls.answers = answers_of(cls.prompts)
        cls.old = [job(label_all_shipped, cls.prompts, random.Random(6000 + number), JOB["calls_between_kills"], False) for number in range(JOB["jobs"])]
        cls.new = [job(label_all, cls.prompts, random.Random(6000 + number), JOB["calls_between_kills"], True) for number in range(JOB["jobs"])]

    def test_the_simulated_jobs_are_a_hundred_of_a_thousand_prompts_each(self):
        self.assertEqual((len(self.old), len(self.new), len(self.prompts), len(self.answers)), (100, 100, 1000, 1000))
        counts = {label: sum(1 for value in self.answers.values() if value == label) for label in sorted(set(self.answers.values()))}
        self.assertEqual(sum(counts.values()), 1000)
        self.assertEqual(sorted(counts), ["billing", "export", "login", "other", "plan", "refund"])
        for runs, calls, text in self.old + self.new:
            self.assertEqual(read_another_way(text)[0], self.answers, "every job ends with every label, either way")

    def test_as_shipped_100000_labels_take_430537_calls(self):
        calls = sorted(job_calls for runs, job_calls, text in self.old)
        self.assertEqual((sum(calls), sum(runs for runs, job_calls, text in self.old)), (430537, 1138))
        self.assertEqual((calls[0], calls[50], calls[-1]), (1000, 3584, 21729), "the cheapest job, the one in the middle, and the dearest")
        self.assertEqual(sum(1 for runs, job_calls, text in self.old if runs == 1), 9, "nine jobs of a hundred were never killed")
        self.assertEqual(round(sum(calls) / 100000, 2), 4.31, "calls for a label")

    def test_with_the_rule_they_take_100250(self):
        calls = [job_calls for runs, job_calls, text in self.new]
        runs = sum(job_runs for job_runs, job_calls, text in self.new)
        self.assertEqual((sum(calls), runs, max(calls)), (100250, 350, 1007))
        self.assertEqual(sum(calls), 100000 + runs - len(self.new), "one call for every label, and one for every kill")
        self.assertEqual(sum(read_another_way(text)[1] for job_runs, job_calls, text in self.new), 117, "lines that a kill cut off, each of them read as no record")
        for job_runs, job_calls, text in self.new:
            self.assertEqual(text.count("\n") - read_another_way(text)[1], 1000, "no prompt has two records")

    def test_the_eight_prompts_of_the_lesson_in_numbers(self):
        with tempfile.TemporaryDirectory() as folder:
            totals = []
            for kill_at in range(1, 9):
                old_path, new_path = os.path.join(folder, f"old{kill_at}.jsonl"), os.path.join(folder, f"new{kill_at}.jsonl")
                calls = {}
                for name, label, path in (("old", label_all_shipped, old_path), ("new", label_all, new_path)):
                    first, second = {"calls": 0, "kill_at": kill_at}, {"calls": 0, "kill_at": 0}
                    try:
                        label(PROMPTS, path, first)
                    except ConnectionError:
                        pass
                    label(PROMPTS, path, second)
                    calls[name] = first["calls"] + second["calls"]
                self.assertEqual(finished(old_path)[0], finished(new_path)[0])
                totals.append((calls["old"], calls["new"]))
        self.assertEqual(totals, [(9, 9), (10, 9), (11, 9), (12, 9), (13, 9), (14, 9), (15, 9), (16, 9)], "killed during call 1 to 8: as shipped the bill grows with every call made before the kill")


if __name__ == "__main__":
    unittest.main()

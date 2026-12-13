import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

from cue_window import solution as s, practice_answer as p

ROOT = Path(__file__).resolve().parents[1]
F = ROOT / "fixtures"
SRC = ROOT / "src" / "cue_window"
data = json.loads((F / "input.json").read_text(encoding="utf8"))
trace = json.loads((F / "expected-trace.json").read_text(encoding="utf8"))


def alone(name):
    with tempfile.TemporaryDirectory() as directory:
        script = shutil.copy(SRC / (name + ".py"), directory)
        return subprocess.run([sys.executable, "-I", "-S", script],
                              cwd=directory, capture_output=True, text=True, timeout=5)


class LessonTests(unittest.TestCase):
    def test_runs_alone(self):
        for filename, expected in [("solution", "expected-output"), ("practice_answer", "expected-practice-output")]:
            result = alone(filename)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(result.stderr, "")
            self.assertEqual(result.stdout, (F / (expected + ".txt")).read_text(encoding="utf8"))

    def test_unfinished(self):
        result = alone("starter")
        self.assertEqual(result.returncode, 1)
        self.assertIn("NotImplementedError: Complete the practice change.", result.stderr)
        def outside(name):
            text = (SRC / (name + ".py")).read_text(encoding="utf8")
            text = text.replace("# --- practice", "# --- answer")
            return text.split("# --- answer begins ---")[0], text.split("# --- answer ends ---")[1]
        self.assertEqual(outside("starter"), outside("practice_answer"))

    def test_trace(self):
        self.assertEqual(data["cue"], list(s.CUE))
        self.assertEqual(data["clips"], [list(c) for c in s.CLIPS])
        cue = set(range(*s.CUE))
        self.assertEqual(trace, [
            {"overlap": len(cue.intersection(range(*clip))), "status": s.coverage(s.CUE, clip)}
            for clip in s.CLIPS
        ])

    def test_touching(self):
        for clip in ((5, 12), (18, 22), (30, 42)):
            self.assertEqual(s.coverage(s.CUE, clip), "miss")
        self.assertEqual(s.coverage(s.CUE, (17, 22)), "partial")

    def test_bad_times(self):
        for bad in ((0, 0), (19, 18)):
            for fn in (s.coverage, p.coverage):
                with self.assertRaises(ValueError):
                    fn(bad, (10, 21))
                with self.assertRaises(ValueError):
                    fn((10, 21), bad)

    def test_whole_seconds(self):
        from itertools import combinations
        for cue in combinations(range(9), 2):
            for clip in combinations(range(9), 2):
                a, b = set(range(*cue)), set(range(*clip))
                expected = "miss" if not a & b else "whole" if a <= b else "partial"
                self.assertEqual(s.coverage(cue, clip), expected)
                if expected == "whole" and clip[0] == cue[0]:
                    expected = "no lead-in"
                self.assertEqual(p.coverage(cue, clip), expected)

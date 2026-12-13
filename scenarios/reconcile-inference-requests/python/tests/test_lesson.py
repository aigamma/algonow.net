import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

from attempts import solution as s, practice_answer as p

ROOT = Path(__file__).resolve().parents[1]
F = ROOT / "fixtures"
SRC = ROOT / "src" / "attempts"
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
        self.assertEqual(data, dict(gateway=s.GATEWAY, server=s.SERVER))
        steps = [s.reconcile(s.GATEWAY[:i], []) for i in range(1, 5)]
        steps += [s.reconcile(s.GATEWAY, s.SERVER[:i]) for i in range(1, 5)]
        self.assertEqual(steps, trace)

    def test_cancellation(self):
        self.assertEqual(len(s.GATEWAY), len(s.SERVER))
        self.assertEqual(set(s.GATEWAY), set(s.SERVER))
        self.assertEqual(sum(trace[-1].values()), 0)
        self.assertEqual(p.reconcile(s.GATEWAY, s.SERVER), {"A": 1, "B": -1})

    def test_one_side(self):
        self.assertEqual(s.reconcile([], ["new", "new"]), {"new": -2})
        self.assertEqual(p.reconcile(["Y"], ["X"]), {"Y": 1, "X": -1})

    def test_exhaustive(self):
        from itertools import product
        logs = [list(xs) for n in range(5) for xs in product("ab", repeat=n)]
        for a in logs:
            for b in logs:
                expected = {x: a.count(x) - b.count(x) for x in set(a + b)}
                self.assertEqual(s.reconcile(a, b), expected)
                self.assertEqual(p.reconcile(a, b), {k: v for k, v in expected.items() if v})

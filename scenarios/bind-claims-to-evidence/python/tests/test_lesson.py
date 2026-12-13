import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

from fact_binding import solution as s, practice_answer as p

ROOT = Path(__file__).resolve().parents[1]
F = ROOT / "fixtures"
SRC = ROOT / "src" / "fact_binding"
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
        self.assertEqual(data["evidence"], {k: list(v) for k, v in s.RECORDS.items()})
        self.assertEqual(data["claims"], [list(c) for c in s.CLAIMS])
        self.assertEqual(trace, s.check(s.RECORDS, s.CLAIMS))

    def test_false_join(self):
        for ref, *claim in s.CLAIMS[1:3]:
            for i, field in enumerate(claim):
                self.assertTrue(any(row[i] == field for row in s.RECORDS.values()))
            self.assertNotIn(tuple(claim), s.RECORDS.values())
            self.assertEqual(s.check(s.RECORDS, [(ref, *claim)]), ["mismatch"])

    def test_unknown(self):
        claims = [s.CLAIMS[-1], ("x", "Oak", "closed", 8)]
        self.assertEqual(s.check(s.RECORDS, claims), ["unknown", "unknown"])
        self.assertEqual(p.check(s.RECORDS, claims), ["wrong citation", "unknown"])
        self.assertEqual(p.check({}, claims), ["unknown", "unknown"])
        self.assertEqual(s.check(s.RECORDS, []), [])

    def test_exact(self):
        from itertools import product
        for ref, name, metric, n in product(s.RECORDS, ["Oak", "Elm"], ["resolved", "opened"], [30, 90]):
            expected = "supported" if (name, metric, n) == s.RECORDS[ref] else "mismatch"
            for fn in (s.check, p.check):
                self.assertEqual(fn(s.RECORDS, [(ref, name, metric, n)]), [expected])

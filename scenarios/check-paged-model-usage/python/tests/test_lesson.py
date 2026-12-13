import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

from usage_pages import solution as s, practice_answer as p

ROOT = Path(__file__).resolve().parents[1]
F = ROOT / "fixtures"
SRC = ROOT / "src" / "usage_pages"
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
        from contextlib import redirect_stdout
        from io import StringIO
        calls = []
        class Source:
            def __getitem__(self, request):
                page = s.ROWS[request]
                calls.append(dict(offset=request.start, ids=[k for k, _ in page],
                                  total=sum(v for _, v in s.ROWS[:request.stop]),
                                  done=len(page) < data["limit"]))
                return page
        self.assertEqual(data["rows"], [list(r) for r in s.ROWS])
        with redirect_stdout(StringIO()):
            self.assertEqual(s.usage(Source(), data["limit"], data["receipt"]), 50)
        self.assertEqual(calls, trace)

    def test_receipts(self):
        for fn in (s.usage, p.usage):
            for limit in (0, -1):
                with self.assertRaisesRegex(ValueError, "positive"):
                    fn([], limit, 0)
            with self.assertRaisesRegex(ValueError, "Receipts disagree"):
                fn(s.ROWS, 2, 20)

    def test_same_amount(self):
        self.assertEqual(s.usage(p.ROWS, 2, 50), 50)
        self.assertEqual(p.ROWS[1], p.ROWS[-1])
        with self.assertRaisesRegex(ValueError, "Repeated row"):
            p.usage(p.ROWS, 2, 50)
        with self.assertRaisesRegex(ValueError, "Repeated row"):
            p.usage([("a", 3), ("a", 4)], 3, 7)

    def test_page_sizes(self):
        from contextlib import redirect_stdout
        from io import StringIO
        for fn in (s.usage, p.usage):
            for limit in range(1, 7):
                for size in range(5):
                    total = sum(price for _, price in s.ROWS[:size])
                    output = StringIO()
                    with redirect_stdout(output):
                        self.assertEqual(fn(s.ROWS[:size], limit, total), total)
                    self.assertEqual(len(output.getvalue().splitlines()), size // limit + 1)

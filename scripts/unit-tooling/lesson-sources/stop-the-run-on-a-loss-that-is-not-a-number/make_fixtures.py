"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, subprocess, sys
root = pathlib.Path('scenarios/stop-the-run-on-a-loss-that-is-not-a-number/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
fixtures = root / 'fixtures'
fixtures.mkdir(exist_ok=True)
from finite_loss.solution import LIMIT, LOSSES
from finite_loss import practice_answer
from lesson_support import as_text
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    out = subprocess.run([sys.executable, '-I', '-S', str(root / 'src' / 'finite_loss' / name)], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0 and out.stderr == '', out.stderr
    (fixtures / target).write_bytes(out.stdout.replace('\r\n', '\n').encode('utf-8'))
data = {"losses": as_text(LOSSES), "limit": LIMIT, "practice": as_text(practice_answer.LOSSES)}
(fixtures / 'losses.json').write_bytes((json.dumps(data, indent=1, allow_nan=False) + '\n').encode('utf-8'))
import test_lesson
trace = test_lesson.derive_trace()
(fixtures / 'expected-trace.json').write_bytes((json.dumps(trace, indent=1, allow_nan=False) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fixtures.iterdir()))

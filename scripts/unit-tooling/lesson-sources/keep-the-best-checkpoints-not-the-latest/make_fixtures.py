"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, math, pathlib, subprocess, sys
root = pathlib.Path('scenarios/keep-the-best-checkpoints-not-the-latest/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
fixtures = root / 'fixtures'
fixtures.mkdir(exist_ok=True)
from best_checkpoints import practice_answer
from best_checkpoints.solution import CHECKPOINTS, KEEP
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    out = subprocess.run([sys.executable, '-I', '-S', str(root / 'src' / 'best_checkpoints' / name)], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0 and out.stderr == '', out.stderr
    (fixtures / target).write_bytes(out.stdout.replace('\r\n', '\n').encode('utf-8'))
run_of_practice = [{"step": c["step"], "loss": None if math.isnan(c["loss"]) else c["loss"]} for c in practice_answer.RUN]
data = {"keep": KEEP, "checkpoints": CHECKPOINTS, "practice": {"keep": practice_answer.KEEP, "run": run_of_practice}}
(fixtures / 'checkpoints.json').write_bytes((json.dumps(data, indent=1, allow_nan=False) + '\n').encode('utf-8'))
import test_lesson
trace = test_lesson.derive_trace()
(fixtures / 'expected-trace.json').write_bytes((json.dumps(trace, indent=1, allow_nan=False) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fixtures.iterdir()))

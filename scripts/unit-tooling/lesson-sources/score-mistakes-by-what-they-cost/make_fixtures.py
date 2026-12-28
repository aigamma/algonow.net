"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, subprocess, sys
root = pathlib.Path('scenarios/score-mistakes-by-what-they-cost/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
fixtures = root / 'fixtures'
fixtures.mkdir(exist_ok=True)
from mistake_cost.solution import COST, MODELS, QUEUES, TRUTH
from mistake_cost import practice_answer
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    out = subprocess.run([sys.executable, '-I', '-S', str(root / 'src' / 'mistake_cost' / name)], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0 and out.stderr == '', out.stderr
    (fixtures / target).write_bytes(out.stdout.replace('\r\n', '\n').encode('utf-8'))
data = {"queues": QUEUES, "cost": [[true, queue, minutes] for (true, queue), minutes in COST.items()], "truth": TRUTH, "models": MODELS, "chances": practice_answer.TICKETS}
(fixtures / 'tickets.json').write_bytes((json.dumps(data, indent=1) + '\n').encode('utf-8'))
import test_lesson
trace = test_lesson.derive_trace()
(fixtures / 'expected-trace.json').write_bytes((json.dumps(trace, indent=1) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fixtures.iterdir()))

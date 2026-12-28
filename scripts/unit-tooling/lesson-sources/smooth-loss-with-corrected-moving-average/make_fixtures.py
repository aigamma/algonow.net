import json, pathlib, subprocess, sys
root = pathlib.Path('scenarios/smooth-loss-with-corrected-moving-average/python')
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
fixtures = root / 'fixtures'
fixtures.mkdir(exist_ok=True)
from loss_average import practice_answer
from loss_average.solution import BETA, LOSSES
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    out = subprocess.run([sys.executable, '-I', '-S', str(root / 'src' / 'loss_average' / name)], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0 and out.stderr == '', out.stderr
    (fixtures / target).write_bytes(out.stdout.replace('\r\n', '\n').encode('utf-8'))
data = {"beta": BETA, "losses": LOSSES, "tolerance": 0.05, "betas": [0.9, 0.99], "run": practice_answer.RUN, "factor": practice_answer.FACTOR}
(fixtures / 'losses.json').write_bytes((json.dumps(data, indent=1) + '\n').encode('utf-8'))
import test_lesson
trace = test_lesson.derive_trace()
(fixtures / 'expected-trace.json').write_bytes((json.dumps(trace, indent=1) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fixtures.iterdir()))
print(json.dumps(trace)[:600])

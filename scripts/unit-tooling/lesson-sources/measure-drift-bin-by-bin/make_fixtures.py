"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, subprocess, sys
root = pathlib.Path('scenarios/measure-drift-bin-by-bin/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
fixtures = root / 'fixtures'
fixtures.mkdir(exist_ok=True)
from bin_drift.solution import EDGES, FLOOR, LIVE, MEAN_LIMIT, PSI_LIMIT, TRAINING
from bin_drift import practice_answer
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    out = subprocess.run([sys.executable, '-I', '-S', str(root / 'src' / 'bin_drift' / name)], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0 and out.stderr == '', out.stderr
    (fixtures / target).write_bytes(out.stdout.replace('\r\n', '\n').encode('utf-8'))
data = {"training": [[length, count] for length, count in TRAINING.items()], "live": [[length, count] for length, count in LIVE.items()], "edges": EDGES, "meanLimit": MEAN_LIMIT, "psiLimit": PSI_LIMIT, "floor": FLOOR,
        "practice": {"training": [[name, count] for name, count in practice_answer.TRAINING.items()], "live": [[name, count] for name, count in practice_answer.LIVE.items()]}}
(fixtures / 'lengths.json').write_bytes((json.dumps(data, indent=1) + '\n').encode('utf-8'))
import test_lesson
trace = test_lesson.derive_trace()
(fixtures / 'expected-trace.json').write_bytes((json.dumps(trace, indent=1) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fixtures.iterdir()))

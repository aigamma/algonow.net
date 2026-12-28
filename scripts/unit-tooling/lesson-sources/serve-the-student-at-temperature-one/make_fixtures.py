"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, subprocess, sys
root = pathlib.Path('scenarios/serve-the-student-at-temperature-one/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
fixtures = root / 'fixtures'
fixtures.mkdir(exist_ok=True)
from serving_temperature.solution import LABELS, LEAST, SCORES, TRAINED_AT
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    out = subprocess.run([sys.executable, '-I', '-S', str(root / 'src' / 'serving_temperature' / name)], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0 and out.stderr == '', out.stderr
    (fixtures / target).write_bytes(out.stdout.replace('\r\n', '\n').encode('utf-8'))
import test_lesson
data = {"trainedAt": TRAINED_AT, "least": LEAST, "labels": list(LABELS), "scores": SCORES, "practice": {"scores": [2.0, 1.0]}}
(fixtures / 'scores.json').write_bytes((json.dumps(data, indent=1) + '\n').encode('utf-8'))
trace = test_lesson.derive_trace()
(fixtures / 'expected-trace.json').write_bytes((json.dumps(trace, indent=1) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fixtures.iterdir()))

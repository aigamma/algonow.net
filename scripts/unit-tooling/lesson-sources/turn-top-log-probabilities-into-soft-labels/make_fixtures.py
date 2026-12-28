"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, subprocess, sys
root = pathlib.Path('scenarios/turn-top-log-probabilities-into-soft-labels/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
fixtures = root / 'fixtures'
fixtures.mkdir(exist_ok=True)
from logprob_labels.solution import LABELS, LEAST, TOP
from logprob_labels import practice_answer
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    out = subprocess.run([sys.executable, '-I', '-S', str(root / 'src' / 'logprob_labels' / name)], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0 and out.stderr == '', out.stderr
    (fixtures / target).write_bytes(out.stdout.replace('\r\n', '\n').encode('utf-8'))
import test_lesson
data = {"labels": list(LABELS), "least": LEAST, "top": {name: [list(pair) for pair in top] for name, top in TOP.items()},
        "practice": {"labels": list(practice_answer.LABELS), "cut": [list(pair) for pair in practice_answer.CUT]}}
(fixtures / 'answers.json').write_bytes((json.dumps(data, indent=1) + '\n').encode('utf-8'))
trace = test_lesson.derive_trace()
(fixtures / 'expected-trace.json').write_bytes((json.dumps(trace, indent=1) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fixtures.iterdir()))

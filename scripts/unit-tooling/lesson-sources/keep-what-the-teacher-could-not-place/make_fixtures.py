"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, subprocess, sys
root = pathlib.Path('scenarios/keep-what-the-teacher-could-not-place/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
fixtures = root / 'fixtures'
fixtures.mkdir(exist_ok=True)
from other_class import solution, starter
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    out = subprocess.run([sys.executable, '-I', '-S', str(root / 'src' / 'other_class' / name)], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0 and out.stderr == '', out.stderr
    assert out.stdout.isascii(), name
    (fixtures / target).write_bytes(out.stdout.replace('\r\n', '\n').encode('utf-8'))
import trace_support
data = {"queues": solution.QUEUES, "other": solution.OTHER, "answers": [list(pair) for pair in solution.ANSWERS], "tickets": solution.TICKETS, "practice": {"answers": [list(pair) for pair in starter.ANSWERS], "tickets": starter.TICKETS}}
(fixtures / 'answers.json').write_bytes((json.dumps(data) + '\n').encode('utf-8'))
(fixtures / 'placing.json').write_bytes((json.dumps(trace_support.derive_placing()) + '\n').encode('utf-8'))
trace = trace_support.derive_trace()
(fixtures / 'expected-trace.json').write_bytes((json.dumps(trace, indent=1) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fixtures.iterdir()))

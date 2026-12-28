"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, subprocess, sys
root = pathlib.Path('scenarios/grade-an-agent-by-the-state-it-leaves/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
fixtures = root / 'fixtures'
fixtures.mkdir(exist_ok=True)
from end_state import solution, starter
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    out = subprocess.run([sys.executable, '-I', '-S', str(root / 'src' / 'end_state' / name)], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0 and out.stderr == '', out.stderr
    (fixtures / target).write_bytes(out.stdout.replace('\r\n', '\n').encode('utf-8'))
import lesson_support, trace_support
data = {"task": solution.TASK, "start": lesson_support.plain(solution.START), "reference": [list(call) for call in solution.REFERENCE],
        "runs": {name: [list(call) for call in calls] for name, calls in solution.RUNS.items()},
        "practice": {"task": starter.TASK, "start": lesson_support.plain(starter.START), "reference": [list(call) for call in starter.REFERENCE],
                     "runs": {name: [list(call) for call in calls] for name, calls in starter.RUNS.items()}}}
(fixtures / 'runs.json').write_bytes((json.dumps(data, indent=1) + '\n').encode('utf-8'))
trace = trace_support.derive_trace()
(fixtures / 'expected-trace.json').write_bytes((json.dumps(trace, indent=1) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fixtures.iterdir()))

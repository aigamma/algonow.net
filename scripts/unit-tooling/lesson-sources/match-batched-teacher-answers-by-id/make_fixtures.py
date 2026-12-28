"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, subprocess, sys
root = pathlib.Path('scenarios/match-batched-teacher-answers-by-id/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
fixtures = root / 'fixtures'
fixtures.mkdir(exist_ok=True)
from by_id import solution, practice_answer
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    out = subprocess.run([sys.executable, '-I', '-S', str(root / 'src' / 'by_id' / name)], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0 and out.stderr == '', out.stderr
    (fixtures / target).write_bytes(out.stdout.replace('\r\n', '\n').encode('utf-8'))
import trace_support
data = {"labels": solution.LABELS, "size": solution.SIZE, "rounds": solution.ROUNDS, "tickets": [list(ticket) for ticket in solution.TICKETS], "says": solution.SAYS,
        "skips": {str(call): name for call, name in solution.SKIPS.items()}, "preface": {str(call): line for call, line in solution.PREFACE.items()},
        "practice": {"tickets": [list(ticket) for ticket in practice_answer.TICKETS], "says": practice_answer.SAYS, "twice": {str(call): list(pair) for call, pair in practice_answer.TWICE.items()}}}
(fixtures / 'tickets.json').write_bytes((json.dumps(data, indent=1) + '\n').encode('utf-8'))
trace = trace_support.derive_trace()
(fixtures / 'expected-trace.json').write_bytes((json.dumps(trace, indent=1) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fixtures.iterdir()))

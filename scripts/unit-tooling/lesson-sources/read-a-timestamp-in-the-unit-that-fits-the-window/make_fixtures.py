"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, subprocess, sys
root = pathlib.Path('scenarios/read-a-timestamp-in-the-unit-that-fits-the-window/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
fixtures = root / 'fixtures'
fixtures.mkdir(exist_ok=True)
from stamp_units import solution, starter
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    out = subprocess.run([sys.executable, '-I', '-S', str(root / 'src' / 'stamp_units' / name)], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0 and out.stderr == '', out.stderr
    assert out.stdout.isascii(), name
    (fixtures / target).write_bytes(out.stdout.replace('\r\n', '\n').encode('utf-8'))
import trace_support
data = {"day": solution.DAY, "start": solution.START, "batch": solution.BATCH, "end": solution.END, "units": [list(unit) for unit in solution.UNITS], "events": [list(event) for event in solution.EVENTS],
        "practice": [list(event) for event in starter.EVENTS]}
(fixtures / 'events.json').write_bytes((json.dumps(data, allow_nan=False) + '\n').encode('utf-8'))
(fixtures / 'stamps.json').write_bytes((json.dumps(trace_support.derive_checking(), allow_nan=False) + '\n').encode('utf-8'))
trace = trace_support.derive_trace()
(fixtures / 'expected-trace.json').write_bytes((json.dumps(trace, indent=1, allow_nan=False) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fixtures.iterdir()))

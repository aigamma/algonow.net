"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, subprocess, sys
root = pathlib.Path('scenarios/mix-old-examples-into-the-new-fine-tuning-set/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
fixtures = root / 'fixtures'
fixtures.mkdir(exist_ok=True)
from old_and_new import solution, starter
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    out = subprocess.run([sys.executable, '-I', '-S', str(root / 'src' / 'old_and_new' / name)], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0 and out.stderr == '', out.stderr
    (fixtures / target).write_bytes(out.stdout.replace('\r\n', '\n').encode('utf-8'))
import trace_support
data = {"old": [list(example) for example in solution.OLD], "new": [list(example) for example in solution.NEW], "rounds": solution.ROUNDS, "rate": solution.RATE, "every": solution.EVERY, "word": trace_support.WORD,
        "practice": {"old": [list(example) for example in starter.OLD], "new": [list(example) for example in starter.NEW], "rounds": starter.ROUNDS, "rate": starter.RATE, "every": starter.EVERY, "shown": trace_support.SHOWN}}
(fixtures / 'tickets.json').write_bytes((json.dumps(data) + '\n').encode('utf-8'))
trace = trace_support.derive_trace()
(fixtures / 'expected-trace.json').write_bytes((json.dumps(trace, indent=1) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fixtures.iterdir()))

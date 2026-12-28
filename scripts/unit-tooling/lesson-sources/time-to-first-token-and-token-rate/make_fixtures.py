"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, subprocess, sys
root = pathlib.Path('scenarios/time-to-first-token-and-token-rate/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
fixtures = root / 'fixtures'
fixtures.mkdir(exist_ok=True)
from stream_timing.solution import LIMIT_FIRST, LIMIT_RATE, LIMIT_TOTAL, REQUESTS
from stream_timing import practice_answer
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    out = subprocess.run([sys.executable, '-I', '-S', str(root / 'src' / 'stream_timing' / name)], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0 and out.stderr == '', out.stderr
    (fixtures / target).write_bytes(out.stdout.replace('\r\n', '\n').encode('utf-8'))
data = {"limits": {"total": LIMIT_TOTAL, "first": LIMIT_FIRST, "rate": LIMIT_RATE, "gap": practice_answer.LIMIT_GAP},
        "requests": [[name, sent, [list(chunk) for chunk in chunks]] for name, sent, chunks in REQUESTS]}
(fixtures / 'requests.json').write_bytes((json.dumps(data, indent=1) + '\n').encode('utf-8'))
import test_lesson
trace = test_lesson.derive_trace()
(fixtures / 'expected-trace.json').write_bytes((json.dumps(trace, indent=1) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fixtures.iterdir()))

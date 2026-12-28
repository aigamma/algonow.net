"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, subprocess, sys
root = pathlib.Path('scenarios/cut-a-stalled-stream-with-an-idle-timeout/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
fixtures = root / 'fixtures'
fixtures.mkdir(exist_ok=True)
from idle_timeout.solution import IDLE, STREAMS, TOTAL
from idle_timeout import practice_answer
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    out = subprocess.run([sys.executable, '-I', '-S', str(root / 'src' / 'idle_timeout' / name)], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0 and out.stderr == '', out.stderr
    (fixtures / target).write_bytes(out.stdout.replace('\r\n', '\n').encode('utf-8'))
data = {"streams": [[name, times, done] for name, (times, done) in STREAMS.items()], "total": TOTAL, "idle": IDLE,
        "practice": {"streams": [[name, times, done] for name, (times, done) in practice_answer.STREAMS.items()], "total": practice_answer.TOTAL, "idle": practice_answer.IDLE, "first": practice_answer.FIRST}}
(fixtures / 'streams.json').write_bytes((json.dumps(data, indent=1) + '\n').encode('utf-8'))
import test_lesson
trace = test_lesson.derive_trace()
(fixtures / 'expected-trace.json').write_bytes((json.dumps(trace, indent=1) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fixtures.iterdir()))

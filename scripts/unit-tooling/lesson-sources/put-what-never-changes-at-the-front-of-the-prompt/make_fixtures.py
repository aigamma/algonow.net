"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, subprocess, sys
root = pathlib.Path('scenarios/put-what-never-changes-at-the-front-of-the-prompt/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
fixtures = root / 'fixtures'
fixtures.mkdir(exist_ok=True)
from stable_front.solution import LIFETIME, READ, REQUESTS, STABLE, WRITE
from stable_front import practice_answer
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    out = subprocess.run([sys.executable, '-I', '-S', str(root / 'src' / 'stable_front' / name)], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0 and out.stderr == '', out.stderr
    (fixtures / target).write_bytes(out.stdout.replace('\r\n', '\n').encode('utf-8'))
import test_lesson
data = {"write": WRITE, "read": READ, "lifetime": LIFETIME, "stable": [list(block) for block in STABLE], "requests": [list(request) for request in REQUESTS],
        "practice": {"minimum": practice_answer.MINIMUM, "short": [list(block) for block in practice_answer.SHORT], "longer": [list(block) for block in practice_answer.LONGER]}}
(fixtures / 'requests.json').write_bytes((json.dumps(data, indent=1) + '\n').encode('utf-8'))
trace = test_lesson.derive_trace()
(fixtures / 'expected-trace.json').write_bytes((json.dumps(trace, indent=1) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fixtures.iterdir()))

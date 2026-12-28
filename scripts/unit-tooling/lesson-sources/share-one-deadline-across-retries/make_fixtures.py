import json, pathlib, sys
sys.path.insert(0, 'tests'); sys.path.insert(0, 'src')
from shared_deadline import practice_answer
from shared_deadline.solution import ATTEMPT_TIMEOUT, DEADLINE, FIRST_WAIT, REQUESTS
from lesson_support import run_alone
import test_lesson
fx = pathlib.Path('fixtures')
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    result = run_alone(name)
    assert result.returncode == 0 and result.stderr == '', result.stderr
    (fx / target).write_bytes(result.stdout.replace('\r\n', '\n').encode('utf-8'))
data = {"timeout": ATTEMPT_TIMEOUT, "firstWait": FIRST_WAIT, "deadline": DEADLINE, "reserve": practice_answer.RESERVE, "requests": [{"name": name, "attempts": attempts} for name, attempts in REQUESTS.items()]}
(fx / 'requests.json').write_bytes((json.dumps(data, indent=1) + '\n').encode('utf-8'))
(fx / 'expected-trace.json').write_bytes((json.dumps(test_lesson.derive_trace(), indent=1) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fx.iterdir()))

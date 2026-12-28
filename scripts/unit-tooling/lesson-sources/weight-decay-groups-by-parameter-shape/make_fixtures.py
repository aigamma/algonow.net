import json, pathlib, sys
sys.path.insert(0, 'tests'); sys.path.insert(0, 'src')
from decay_groups.solution import DECAY, NO_DECAY_NAMES, PARAMETERS, RATE, STEPS
from lesson_support import run_alone
import test_lesson
fx = pathlib.Path('fixtures')
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    result = run_alone(name)
    assert result.returncode == 0 and result.stderr == '', result.stderr
    (fx / target).write_bytes(result.stdout.replace('\r\n', '\n').encode('utf-8'))
data = {"pieces": NO_DECAY_NAMES, "rate": RATE, "decay": DECAY, "steps": STEPS, "parameters": [{"name": name, "shape": list(shape)} for name, shape in PARAMETERS.items()]}
(fx / 'parameters.json').write_bytes((json.dumps(data, indent=1) + '\n').encode('utf-8'))
(fx / 'expected-trace.json').write_bytes((json.dumps(test_lesson.derive_trace(), indent=1) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fx.iterdir()))

import json, pathlib, sys
sys.path.insert(0, 'tests'); sys.path.insert(0, 'src')
from rouge_l.solution import CANDIDATES, REFERENCE
from lesson_support import run_alone
import test_lesson
fx = pathlib.Path('fixtures')
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    result = run_alone(name)
    assert result.returncode == 0 and result.stderr == '', result.stderr
    (fx / target).write_bytes(result.stdout.replace('\r\n', '\n').encode('utf-8'))
data = {"reference": REFERENCE, "candidates": [{"name": name, "text": text} for name, text in CANDIDATES], "focus": "jumbled"}
(fx / 'texts.json').write_bytes((json.dumps(data, indent=1) + '\n').encode('utf-8'))
(fx / 'expected-trace.json').write_bytes((json.dumps(test_lesson.derive_trace(), indent=1) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fx.iterdir()))

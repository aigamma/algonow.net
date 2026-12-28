import json, pathlib, sys
sys.path.insert(0, 'tests'); sys.path.insert(0, 'src')
from newest_version import practice_answer
from newest_version.solution import DOCS
from lesson_support import run_alone
import test_lesson
fx = pathlib.Path('fixtures')
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    result = run_alone(name)
    assert result.returncode == 0 and result.stderr == '', result.stderr
    (fx / target).write_bytes(result.stdout.replace('\r\n', '\n').encode('utf-8'))
data = {"docs": DOCS, "today": practice_answer.TODAY, "from": [{"doc": doc, "version": version, "date": date} for (doc, version), date in practice_answer.FROM.items()]}
(fx / 'documents.json').write_bytes((json.dumps(data, indent=1) + '\n').encode('utf-8'))
(fx / 'expected-trace.json').write_bytes((json.dumps(test_lesson.derive_trace(), indent=1) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fx.iterdir()))

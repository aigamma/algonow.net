import json, pathlib, sys
sys.path.insert(0, 'tests'); sys.path.insert(0, 'src')
from shuffle_buffer import practice_answer
from shuffle_buffer.solution import BATCH, BUFFER, FILES, SEED, in_order, shuffled
from lesson_support import Recording, run_alone
import test_lesson
fx = pathlib.Path('fixtures')
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    result = run_alone(name)
    assert result.returncode == 0 and result.stderr == '', result.stderr
    (fx / target).write_bytes(result.stdout.replace('\r\n', '\n').encode('utf-8'))
first, second = Recording(SEED), Recording(SEED)
list(shuffled(in_order(FILES), BUFFER, first))
list(shuffled(practice_answer.interleaved(FILES), BUFFER, second))
data = {"files": FILES, "size": BUFFER, "batch": BATCH, "seed": SEED, "draws": {"spots": first.spots, "order": first.order}, "practiceDraws": {"spots": second.spots, "order": second.order}}
(fx / 'tickets.json').write_bytes((json.dumps(data, indent=1) + '\n').encode('utf-8'))
(fx / 'expected-trace.json').write_bytes((json.dumps(test_lesson.derive_trace(), indent=1) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fx.iterdir()))

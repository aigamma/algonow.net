import hashlib, json, pathlib, subprocess, sys
root = pathlib.Path('scenarios/pack-shards-under-a-byte-limit/python')
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
fixtures = root / 'fixtures'
fixtures.mkdir(exist_ok=True)
from shard_packing.solution import LIMIT, RECORDS, pack
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    out = subprocess.run([sys.executable, '-I', '-S', str(root / 'src' / 'shard_packing' / name)], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0 and out.stderr == '', out.stderr
    assert out.stdout.isascii()
    (fixtures / target).write_bytes(out.stdout.replace('\r\n', '\n').encode('utf-8'))
data = {"limit": LIMIT, "records": RECORDS, "digests": [hashlib.sha256(shard).hexdigest() for shard in pack(RECORDS, LIMIT)[0]]}
(fixtures / 'records.json').write_bytes((json.dumps(data, indent=1, ensure_ascii=False) + '\n').encode('utf-8'))
import test_lesson
trace = test_lesson.derive_trace()
(fixtures / 'expected-trace.json').write_bytes((json.dumps(trace, indent=1) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fixtures.iterdir()))
print(json.dumps(trace)[:700])

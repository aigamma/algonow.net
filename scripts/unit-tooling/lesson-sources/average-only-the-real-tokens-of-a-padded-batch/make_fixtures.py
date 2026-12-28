"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, subprocess, sys
root = pathlib.Path('scenarios/average-only-the-real-tokens-of-a-padded-batch/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
fixtures = root / 'fixtures'
fixtures.mkdir(exist_ok=True)
from masked_mean import solution, starter
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    out = subprocess.run([sys.executable, '-I', '-S', str(root / 'src' / 'masked_mean' / name)], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0 and out.stderr == '', out.stderr
    assert out.stdout.isascii(), name
    (fixtures / target).write_bytes(out.stdout.replace('\r\n', '\n').encode('utf-8'))
import trace_support
data = {"pad": list(solution.PAD), "batch": [[name, [list(vector) for vector in vectors], list(mask)] for name, vectors, mask in solution.BATCH], "query": [list(vector) for vector in solution.QUERY],
        "practice": {"vectors": [[name, list(vector)] for name, vector in starter.VECTORS.items()], "query": list(starter.QUERY)}}
(fixtures / 'batch.json').write_bytes((json.dumps(data, allow_nan=False) + '\n').encode('utf-8'))
(fixtures / 'checks.json').write_bytes((json.dumps(trace_support.derive_checking(), allow_nan=False) + '\n').encode('utf-8'))
trace = trace_support.derive_trace()
(fixtures / 'expected-trace.json').write_bytes((json.dumps(trace, indent=1, allow_nan=False) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fixtures.iterdir()))

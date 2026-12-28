"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, subprocess, sys
root = pathlib.Path('scenarios/measure-what-an-approximate-index-loses/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
fixtures = root / 'fixtures'
fixtures.mkdir(exist_ok=True)
from approximate_index.solution import CENTERS, CHUNKS, K, QUERIES, TARGET
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    out = subprocess.run([sys.executable, '-I', '-S', str(root / 'src' / 'approximate_index' / name)], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0 and out.stderr == '', out.stderr
    (fixtures / target).write_bytes(out.stdout.replace('\r\n', '\n').encode('utf-8'))
import test_lesson
data = {"k": K, "target": TARGET, "chunks": [[name, list(vector)] for name, vector in CHUNKS], "centers": [list(center) for center in CENTERS], "queries": [[name, list(vector)] for name, vector in QUERIES], "practice": {"query": "q4"}}
(fixtures / 'vectors.json').write_bytes((json.dumps(data, indent=1) + '\n').encode('utf-8'))
trace = test_lesson.derive_trace()
(fixtures / 'expected-trace.json').write_bytes((json.dumps(trace, indent=1) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fixtures.iterdir()))

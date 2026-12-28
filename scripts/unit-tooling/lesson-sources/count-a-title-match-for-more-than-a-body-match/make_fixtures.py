"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, subprocess, sys
root = pathlib.Path('scenarios/count-a-title-match-for-more-than-a-body-match/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
fixtures = root / 'fixtures'
fixtures.mkdir(exist_ok=True)
from title_weight import solution, starter
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    out = subprocess.run([sys.executable, '-I', '-S', str(root / 'src' / 'title_weight' / name)], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0 and out.stderr == '', out.stderr
    assert out.stdout.isascii(), name
    (fixtures / target).write_bytes(out.stdout.replace('\r\n', '\n').encode('utf-8'))
import trace_support
data = {"query": solution.QUERY, "weight": solution.WEIGHT, "pages": solution.PAGES, "practice": {"query": starter.QUERY, "weights": starter.WEIGHTS, "pages": starter.PAGES}}
(fixtures / 'pages.json').write_bytes((json.dumps(data) + '\n').encode('utf-8'))
(fixtures / 'scoring.json').write_bytes((json.dumps(trace_support.derive_scoring()) + '\n').encode('utf-8'))
trace = trace_support.derive_trace()
(fixtures / 'expected-trace.json').write_bytes((json.dumps(trace, indent=1) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fixtures.iterdir()))

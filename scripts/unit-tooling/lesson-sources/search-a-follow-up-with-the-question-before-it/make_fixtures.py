"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, subprocess, sys
root = pathlib.Path('scenarios/search-a-follow-up-with-the-question-before-it/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
fixtures = root / 'fixtures'
fixtures.mkdir(exist_ok=True)
from follow_up import solution, starter
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    out = subprocess.run([sys.executable, '-I', '-S', str(root / 'src' / 'follow_up' / name)], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0 and out.stderr == '', out.stderr
    (fixtures / target).write_bytes(out.stdout.replace('\r\n', '\n').encode('utf-8'))
import trace_support
data = {"k": solution.K, "stop": sorted(solution.STOP), "pages": [list(page) for page in solution.PAGES], "questions": [list(pair) for pair in solution.QUESTIONS],
        "practice": {"pages": [list(page) for page in starter.PAGES[len(solution.PAGES):]], "questions": [list(pair) for pair in starter.QUESTIONS], "next": list(starter.NEXT)}}
(fixtures / 'conversation.json').write_bytes((json.dumps(data, indent=1) + '\n').encode('utf-8'))
trace = trace_support.derive_trace()
(fixtures / 'expected-trace.json').write_bytes((json.dumps(trace, indent=1) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fixtures.iterdir()))

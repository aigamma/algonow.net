"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, subprocess, sys
root = pathlib.Path('scenarios/score-a-probability-with-the-brier-score/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
fixtures = root / 'fixtures'
fixtures.mkdir(exist_ok=True)
from brier_score import solution, starter
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    out = subprocess.run([sys.executable, '-I', '-S', str(root / 'src' / 'brier_score' / name)], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0 and out.stderr == '', out.stderr
    (fixtures / target).write_bytes(out.stdout.replace('\r\n', '\n').encode('utf-8'))
import trace_support
data = {"urgent": list(solution.URGENT), "models": {name: list(said) for name, said in solution.MODELS.items()}, "bar": trace_support.BAR,
        "practice": {"urgent": list(starter.URGENT), "models": {name: list(said) for name, said in starter.MODELS.items()}}}
(fixtures / 'tickets.json').write_bytes((json.dumps(data) + '\n').encode('utf-8'))
trace = trace_support.derive_trace()
(fixtures / 'expected-trace.json').write_bytes((json.dumps(trace, indent=1) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fixtures.iterdir()))

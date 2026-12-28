"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, random, subprocess, sys
root = pathlib.Path('scenarios/split-by-time-so-evaluation-is-the-future/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
fixtures = root / 'fixtures'
fixtures.mkdir(exist_ok=True)
from time_split import practice_answer
from time_split.solution import CUTOFF, SEED, SHARE, TICKETS
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    out = subprocess.run([sys.executable, '-I', '-S', str(root / 'src' / 'time_split' / name)], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0 and out.stderr == '', out.stderr
    (fixtures / target).write_bytes(out.stdout.replace('\r\n', '\n').encode('utf-8'))
shuffled = list(TICKETS)
random.Random(SEED).shuffle(shuffled)
data = {"share": SHARE, "seed": SEED, "cutoff": CUTOFF, "tickets": TICKETS, "shuffled": [t["id"] for t in shuffled],
        "practice": {"share": practice_answer.SHARE, "run": practice_answer.RUN}}
(fixtures / 'tickets.json').write_bytes((json.dumps(data, indent=1) + '\n').encode('utf-8'))
import test_lesson
trace = test_lesson.derive_trace()
(fixtures / 'expected-trace.json').write_bytes((json.dumps(trace, indent=1) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fixtures.iterdir()))

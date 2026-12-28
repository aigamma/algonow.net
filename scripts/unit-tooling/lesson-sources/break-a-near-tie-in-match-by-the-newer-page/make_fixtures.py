"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, subprocess, sys
root = pathlib.Path('scenarios/break-a-near-tie-in-match-by-the-newer-page/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
fixtures = root / 'fixtures'
fixtures.mkdir(exist_ok=True)
from near_tie.solution import FOUND, MARGIN, RIGHT
from near_tie import practice_answer
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    out = subprocess.run([sys.executable, '-I', '-S', str(root / 'src' / 'near_tie' / name)], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0 and out.stderr == '', out.stderr
    (fixtures / target).write_bytes(out.stdout.replace('\r\n', '\n').encode('utf-8'))
import test_lesson
data = {"margin": MARGIN, "found": [[question, [[page, published.isoformat(), match] for page, published, match in found], RIGHT[question]] for question, found in FOUND.items()],
        "practice": {"reviewed": [[page, reviewed.isoformat()] for found in practice_answer.FOUND.values() for page, published, reviewed, match in found if reviewed is not None],
                     "more": [[question, [[page, published.isoformat(), match] for page, published, reviewed, match in found], practice_answer.RIGHT[question]] for question, found in practice_answer.FOUND.items() if question not in FOUND]}}
(fixtures / 'found.json').write_bytes((json.dumps(data, indent=1) + '\n').encode('utf-8'))
trace = test_lesson.derive_trace()
(fixtures / 'expected-trace.json').write_bytes((json.dumps(trace, indent=1) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fixtures.iterdir()))

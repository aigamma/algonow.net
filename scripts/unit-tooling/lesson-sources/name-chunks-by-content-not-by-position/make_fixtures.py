"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, subprocess, sys
root = pathlib.Path('scenarios/name-chunks-by-content-not-by-position/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
fixtures = root / 'fixtures'
fixtures.mkdir(exist_ok=True)
from chunk_ids import practice_answer
from chunk_ids.solution import AFTER, BEFORE, DOCUMENT, GOLD, id_by_content
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    out = subprocess.run([sys.executable, '-I', '-S', str(root / 'src' / 'chunk_ids' / name)], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0 and out.stderr == '', out.stderr
    (fixtures / target).write_bytes(out.stdout.replace('\r\n', '\n').encode('utf-8'))
texts = BEFORE + AFTER + practice_answer.CHUNKS
data = {"document": DOCUMENT, "before": BEFORE, "after": AFTER, "gold": [list(pair) for pair in GOLD], "practice": {"chunks": practice_answer.CHUNKS},
        "digests": {" ".join(text.split()): id_by_content("", 0, text)[1:] for text in texts}}
(fixtures / 'chunks.json').write_bytes((json.dumps(data, indent=1) + '\n').encode('utf-8'))
import test_lesson
trace = test_lesson.derive_trace()
(fixtures / 'expected-trace.json').write_bytes((json.dumps(trace, indent=1) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fixtures.iterdir()))

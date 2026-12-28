"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, random, subprocess, sys
root = pathlib.Path('scenarios/evaluate-with-dropout-switched-off/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
fixtures = root / 'fixtures'
fixtures.mkdir(exist_ok=True)
from eval_mode.solution import EXAMPLES, MODEL
from lesson_support import stays
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    out = subprocess.run([sys.executable, '-I', '-S', str(root / 'src' / 'eval_mode' / name)], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0 and out.stderr == '', out.stderr
    (fixtures / target).write_bytes(out.stdout.replace('\r\n', '\n').encode('utf-8'))
kept = {}
for seed in (1, 2, 3):
    names = random.Random(seed)
    kept[str(seed)] = [stays(len(inputs), MODEL["rate"], names) for inputs, label in EXAMPLES]
data = {"weights": MODEL["weights"], "rate": MODEL["rate"], "examples": [[inputs, label] for inputs, label in EXAMPLES], "kept": kept}
(fixtures / 'model.json').write_bytes((json.dumps(data, indent=1) + '\n').encode('utf-8'))
import test_lesson
trace = test_lesson.derive_trace()
(fixtures / 'expected-trace.json').write_bytes((json.dumps(trace, indent=1) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fixtures.iterdir()))

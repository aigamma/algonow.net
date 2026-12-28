"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, subprocess, sys
root = pathlib.Path('scenarios/soften-the-training-target-so-a-model-is-not-too-sure/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
fixtures = root / 'fixtures'
fixtures.mkdir(exist_ok=True)
from soft_target import solution, starter
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    out = subprocess.run([sys.executable, '-I', '-S', str(root / 'src' / 'soft_target' / name)], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0 and out.stderr == '', out.stderr
    assert out.stdout.isascii(), name
    (fixtures / target).write_bytes(out.stdout.replace('\r\n', '\n').encode('utf-8'))
import trace_support
data = {"classes": solution.CLASSES, "soft": solution.SOFT, "sure": list(solution.SURE), "steps": list(solution.STEPS), "rate": solution.RATE, "gaps": trace_support.GAPS, "practice": {"tickets": starter.TICKETS, "soft": starter.SOFT}}
(fixtures / 'targets.json').write_bytes((json.dumps(data) + '\n').encode('utf-8'))
(fixtures / 'training.json').write_bytes((json.dumps(trace_support.derive_training()) + '\n').encode('utf-8'))
trace = trace_support.derive_trace()
(fixtures / 'expected-trace.json').write_bytes((json.dumps(trace, indent=1) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fixtures.iterdir()))

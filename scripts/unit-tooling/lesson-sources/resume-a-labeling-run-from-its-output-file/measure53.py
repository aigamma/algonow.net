"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory.
Prints every number that the measurement tests will pin."""
import os, pathlib, random, sys, tempfile
root = pathlib.Path('scenarios/resume-a-labeling-run-from-its-output-file/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
from lesson_support import JOB, job, label_another_way, random_prompts, read_another_way, read_text, write_text
from labeling_resume import practice_answer
from labeling_resume.solution import PROMPTS, finished, label_all, label_all_shipped, teacher

for seed in (JOB["seed"], 5302, 5303):
    rng = random.Random(seed)
    prompts = random_prompts(rng, JOB["prompts"])
    answers = {p["id"]: label_another_way(p["text"]) for p in prompts}
    old = job(label_all_shipped, prompts, random.Random(seed + 1000), JOB["calls_between_kills"], False)
    new = job(label_all, prompts, random.Random(seed + 1000), JOB["calls_between_kills"], True)
    for name, (runs, calls, text) in (('as shipped', old), ('with the rule', new)):
        labels, broken, whole = read_another_way(text)
        print(f"seed {seed} {name:<14} runs {runs:>3} calls {calls:>6} | labels {len(labels)} right {labels == answers} | lines {text.count(chr(10))} broken {broken} whole {whole} | calls per label {calls / len(labels):.3f}")
labels = {}
for p in PROMPTS:
    labels[p["id"]] = label_another_way(p["text"])
print('lesson labels another way:', labels)
print('label counts in the simulated prompts:', {label: sum(1 for p in prompts if label_another_way(p["text"]) == label) for label in sorted(set(answers.values()))})

# property: random kill points and cut lines
rng = random.Random(5311)
runs_total = calls_total = lost = jobs = cut = 0
for _ in range(300):
    prompts = random_prompts(rng, rng.randint(1, 60))
    answers = {p["id"]: label_another_way(p["text"]) for p in prompts}
    runs, calls, text = job(label_all, prompts, rng, rng.choice([3, 8, 20, 60]), True)
    got, broken, whole = read_another_way(text)
    assert got == answers and whole, (got, answers)
    assert calls == len(prompts) + runs - 1, (calls, len(prompts), runs)
    assert [line for line in text.split("\n") if line.startswith('{"id": "s') and line.endswith('}')].__len__() == len(prompts)
    jobs += 1; runs_total += runs; calls_total += calls; cut += broken
print('property jobs', jobs, 'runs', runs_total, 'calls', calls_total, 'cut lines', cut)

rng = random.Random(5312)
old_runs = old_calls = 0
for _ in range(300):
    prompts = random_prompts(rng, rng.randint(1, 30))
    runs, calls, text = job(label_all_shipped, prompts, rng, rng.choice([8, 20, 60]), False)
    got, broken, whole = read_another_way(text)
    assert got == {p["id"]: label_another_way(p["text"]) for p in prompts} and broken == 0
    old_runs += runs; old_calls += calls
print('as shipped property jobs: runs', old_runs, 'calls', old_calls)

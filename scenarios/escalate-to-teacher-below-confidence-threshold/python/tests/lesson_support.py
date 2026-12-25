"""Shared by the lesson's two test modules: run one file alone in an empty
directory, a second implementation of the cascade (it builds the list of
returned answers first and counts afterwards), brute-force choices over every
candidate threshold, and seeded random sets of audited requests."""
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "teacher_cascade"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}


def run_in_empty_directory(name, place):
    """Run one file by itself with python -I -S and a minimal environment: no
    package, no import path, no siblings. `place` puts the file there."""
    env = {key: value for key, value in os.environ.items() if key.upper() in KEEP}
    with tempfile.TemporaryDirectory() as empty:
        place(Path(empty) / name)
        return subprocess.run([sys.executable, "-I", "-S", name], cwd=empty, env=env,
                              capture_output=True, text=True, timeout=60)


def run_alone(name):
    """Copy one lesson file by itself into an empty directory and run it there."""
    return run_in_empty_directory(name, lambda target: shutil.copyfile(PACKAGE / name, target))


def run_source_alone(source):
    """Run an edited copy of a lesson file by itself in an empty directory."""
    return run_in_empty_directory("lesson.py", lambda target: target.write_text(source, encoding="utf-8", newline="\n"))


def expected(name):
    return (FIXTURES / name).read_text(encoding="utf-8")


def oracle_cascade(requests, threshold, student_cost=1.0, teacher_cost=10.0):
    """The cascade written another way: who answers each request, then counts."""
    by_teacher = [request["confidence"] <= threshold for request in requests]
    answers = [request["teacher_right"] if escalate else request["student_right"] for request, escalate in zip(requests, by_teacher)]
    return {"threshold": threshold, "escalated": sum(by_teacher), "accuracy": sum(answers) / len(requests),
            "cost": student_cost + teacher_cost * sum(by_teacher) / len(requests)}


def candidates(requests):
    return [0.0] + sorted({request["confidence"] for request in requests})


def cheapest_reaching(requests, target):
    """Brute force: every candidate, keep those that reach the target, take the cheapest (lowest threshold on a tie)."""
    reaching = [oracle_cascade(requests, threshold) for threshold in candidates(requests)]
    reaching = [result for result in reaching if result["accuracy"] >= target]
    return min(reaching, key=lambda result: (result["cost"], result["threshold"])) if reaching else None


def best_within(requests, budget):
    """Brute force: every candidate within the budget, the most accurate, the cheapest on a tie."""
    affordable = [oracle_cascade(requests, threshold) for threshold in candidates(requests)]
    affordable = [result for result in affordable if result["cost"] <= budget]
    return min(affordable, key=lambda result: (-result["accuracy"], result["cost"])) if affordable else None


def random_requests(rng):
    """One to fourteen audited requests with confidences in steps of 0.05,
    a student that is right more often when it is sure, and a teacher that is
    usually right."""
    requests = []
    for index in range(rng.randint(1, 14)):
        confidence = rng.randint(1, 20) / 20
        requests.append({"id": f"r{index}", "confidence": confidence,
                         "student_right": rng.random() < confidence, "teacher_right": rng.random() < 0.85})
    return requests

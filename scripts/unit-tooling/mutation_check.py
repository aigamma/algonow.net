"""Check that a lesson's tests notice when its code is wrong.

    python scripts/unit-tooling/mutation_check.py <slug> <mutations.json> [--timeout 60]

mutations.json is a list of objects, each one small change to a lesson file:

    {"file": "solution.py", "old": "if loss < best_loss:", "new": "if loss <= best_loss:", "what": "an equal loss counts"}

`file` is relative to scenarios/<slug>/python/src/<package>/, and `old` has to
occur exactly once in it. For each change the file is edited, the lesson's
whole Python suite is run, and the file is put back. A change is CAUGHT when
a test of the lesson's behavior fails. It SURVIVED when the suite still
passes, or when the only test that failed is the one that compares the text of
the practice files with the solution: that test notices any edit, even to a
comment, and says nothing about behavior. It HUNG when the suite does not
finish in time: the changed code never returns, or a test loops for ever on
wrong code, which is a defect of the test.

The exit code is 0 only when every change was caught and every lesson file is
byte for byte what it was. Three things make an interrupted run safe: a file
is restored in a `finally`; every run of the suite has a time limit; and the
original text is first written to build/mutation-journal.json, so that the
next start puts it back even if this process was killed in between. (On
2026-12-25 a hand-written version hung on an unbounded loop in a test, was
killed, and left a lesson file edited.)
"""
import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
JOURNAL = ROOT / "build" / "mutation-journal.json"
TEXT_ONLY = "differ_only_inside_the_marked_region"      # the test that compares file text, not behavior


def restore_from_journal():
    """Put back the file a killed run left edited, if there is one."""
    if not JOURNAL.exists():
        return
    entry = json.loads(JOURNAL.read_text(encoding="utf-8"))
    Path(entry["path"]).write_text(entry["original"], encoding="utf-8", newline="\n")
    JOURNAL.unlink()
    print(f"restored {entry['path']} from an interrupted run")


def digest(package):
    return {path.name: hashlib.sha256(path.read_bytes()).hexdigest() for path in sorted(package.glob("*.py"))}


def run_suite(python_dir, timeout):
    """For the lesson's whole suite: 'OK', 'HUNG', or 'FAILED: <last line>',
    and with it the names of the tests that failed."""
    for cache in python_dir.rglob("__pycache__"):
        shutil.rmtree(cache, ignore_errors=True)
    env = dict(os.environ, PYTHONPATH="src", PYTHONDONTWRITEBYTECODE="1")
    command = [sys.executable, "-m", "unittest", "discover", "-s", "tests", "-p", "test_*.py"]
    windows = os.name == "nt"
    process = subprocess.Popen(command, cwd=python_dir, env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
                               creationflags=subprocess.CREATE_NEW_PROCESS_GROUP if windows else 0, start_new_session=not windows)
    try:
        _, errors = process.communicate(timeout=timeout)
    except subprocess.TimeoutExpired:
        stop_tree(process)
        return "HUNG", []
    last = (errors.strip().splitlines() or ["no output"])[-1]
    failed = re.findall(r"^(?:FAIL|ERROR): (\w+)", errors, re.M)
    return ("OK" if process.returncode == 0 else f"FAILED: {last}"), failed


def stop_tree(process):
    """End the suite and every lesson file it started: a test that hangs has
    usually started a lesson file that hangs too, and that one would live on."""
    if os.name == "nt":
        subprocess.run(["taskkill", "/F", "/T", "/PID", str(process.pid)], capture_output=True)
    else:
        import signal
        os.killpg(process.pid, signal.SIGKILL)
    process.communicate()


def main():
    parser = argparse.ArgumentParser(description="Run a lesson's tests against small wrong versions of its code.")
    parser.add_argument("slug")
    parser.add_argument("mutations", type=Path)
    parser.add_argument("--timeout", type=float, default=60.0, help="seconds allowed for one run of the suite")
    options = parser.parse_args()

    restore_from_journal()
    python_dir = ROOT / "scenarios" / options.slug / "python"
    packages = [path for path in (python_dir / "src").iterdir() if path.is_dir() and not path.name.startswith("__")]
    if len(packages) != 1:
        sys.exit(f"expected one package under {python_dir / 'src'}, found {len(packages)}")
    package = packages[0]
    mutations = json.loads(options.mutations.read_text(encoding="utf-8"))
    # Every change is checked before anything runs, so that a slip in the
    # list costs no run: the text to replace has to occur exactly once.
    unusable = []
    for mutation in mutations:
        found = (package / mutation["file"]).read_text(encoding="utf-8").count(mutation["old"])
        if found != 1:
            unusable.append(f"{mutation['what']}: the text to replace occurs {found} times in {mutation['file']}, not once")
    if unusable:
        sys.exit("\n".join(unusable))

    before = digest(package)
    baseline, _ = run_suite(python_dir, options.timeout)
    print(f"baseline: {baseline}")
    if baseline != "OK":
        sys.exit("the suite has to pass before anything is changed")

    verdicts = []
    for mutation in mutations:
        path = package / mutation["file"]
        original = path.read_text(encoding="utf-8")
        JOURNAL.parent.mkdir(parents=True, exist_ok=True)
        JOURNAL.write_text(json.dumps({"path": str(path), "original": original}), encoding="utf-8")
        try:
            path.write_text(original.replace(mutation["old"], mutation["new"]), encoding="utf-8", newline="\n")
            outcome, failed = run_suite(python_dir, options.timeout)
        finally:
            path.write_text(original, encoding="utf-8", newline="\n")
            JOURNAL.unlink()
        behavior = [name for name in failed if TEXT_ONLY not in name]
        verdict = "HUNG" if outcome == "HUNG" else ("CAUGHT" if behavior else "SURVIVED")
        verdicts.append(verdict)
        note = f"  ({len(behavior)} tests of behavior failed)" if verdict == "CAUGHT" else ("  (only the comparison of file text noticed)" if failed else "")
        print(f"{verdict:<9}{mutation['what']}{note}")

    restored = digest(package) == before
    after, _ = run_suite(python_dir, options.timeout)
    print(f"files restored byte for byte: {restored}; suite afterwards: {after}")
    caught = verdicts.count("CAUGHT")
    print(f"{caught} of {len(verdicts)} changes caught, {verdicts.count('SURVIVED')} survived, {verdicts.count('HUNG')} hung")
    if caught != len(verdicts) or not restored or after != "OK":
        sys.exit(1)


if __name__ == "__main__":
    main()

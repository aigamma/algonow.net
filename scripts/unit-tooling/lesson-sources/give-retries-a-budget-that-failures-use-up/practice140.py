"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/give-retries-a-budget-that-failures-use-up/python/src/retry_budget')

top = '''import sys

ATTEMPTS = 3          # a request is tried three times at the most
MAX_TOKENS = 4        # the budget when all is well
BACK = 0.5            # what a call that succeeds gives back

REQUESTS = ["r01", "r02", "r03", "r04", "r05", "r06", "r07", "r08", "r09", "r10", "r11", "r12"]
REFUSED = ["r02", "r04", "r05", "r06"]   # the request itself is wrong: it is refused every time
ONCE = ["r03", "r08"]                    # the first try fails by chance


def backend(request, attempt):
    """A stand-in for the model backend. It gives "answered", "refused"
    for a request that is wrong in itself, or "failed" for trouble of its
    own."""
    if request in REFUSED:
        return "refused"
    if request in ONCE and attempt == 1:
        return "failed"
    return "answered"


def settle(tokens, answered):
    """The budget after one call: half a token back for a call that was
    answered, never over the maximum, and one token less for a call that
    failed, never under zero."""
    if answered:
        return min(MAX_TOKENS, tokens + BACK)
    return max(0, tokens - 1)


def may_retry(tokens):
    """A retry is sent only while the budget is over half of its maximum."""
    return tokens > MAX_TOKENS / 2


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The backend can now say that a request is refused: it is too long, or it
has no text. Such a request is wrong in itself, and no retry will change
that. As the file is written, a refusal counts like any failed call: it
takes a token, and it may be tried again. So refused requests use the
budget up, and then a call that fails by chance is not tried again.
Change run so that a refused request is not tried again and leaves the
budget as it is.

Expected: 8 of the 8 requests that can be answered are answered, in 14 calls
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: a refused request is not tried
again, and it leaves the budget as it is. Everything outside the marked
region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def run(requests):
    """Your change goes here. As shipped: every call that is not answered
    takes a token and may be tried again. The calls that were made, each
    with the budget after it: (request, try, what the backend said, tokens)."""
    calls, tokens = [], MAX_TOKENS
    for request in requests:
        attempt = 1
        while True:
            said = backend(request, attempt)
            tokens = settle(tokens, said == "answered")
            calls.append((request, attempt, said, tokens))
            if said == "answered" or attempt == ATTEMPTS or not may_retry(tokens):
                break
            attempt += 1
    return calls


'''
answer = '''# --- answer begins ---
def run(requests):
    """A refused request is not tried again and leaves the budget as it
    is; every other call settles the budget as before. The calls that were
    made, each with the budget after it: (request, try, what the backend
    said, tokens)."""
    calls, tokens = [], MAX_TOKENS
    for request in requests:
        attempt = 1
        while True:
            said = backend(request, attempt)
            if said != "refused":
                tokens = settle(tokens, said == "answered")
            calls.append((request, attempt, said, tokens))
            if said != "failed" or attempt == ATTEMPTS or not may_retry(tokens):
                break
            attempt += 1
    return calls
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    calls = run(REQUESTS)
    good = len(REQUESTS) - len(REFUSED)
    answered, low, before = [], MAX_TOKENS, MAX_TOKENS
    for request, attempt, said, tokens in calls:
        if request in REFUSED and attempt > 1:
            print(f"NOT OK: a refused request is not tried again, and {request} was")
            sys.exit(1)
        if said == "refused" and tokens != before:
            print(f"NOT OK: a refused request leaves the budget as it is; at {request} it "
                  f"went from {before} to {tokens}")
            sys.exit(1)
        if said == "answered":
            answered.append(request)
        low = min(low, tokens)
        before = tokens
    if len(answered) != good:
        print(f"NOT OK: {len(answered)} of the {good} requests that can be answered are "
              f"answered")
        sys.exit(1)

    print(f"{len(answered)} of the {good} requests that can be answered are answered, in "
          f"{len(calls)} calls")
    print(f"the {len(REFUSED)} refused requests were sent once each, and the budget never "
          f"fell under {low}")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Retry budget lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py runs the same functions in a seeded
backend with a queue. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "give-retries-a-budget-that-failures-use-up"
version = "0.1.0"
description = "A budget of tokens that failed calls use up and answered calls fill again, so that a gateway stops sending retries to a backend that is down: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')

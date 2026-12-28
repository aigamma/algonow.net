"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/compare-teacher-samples-by-log-probability-per-token/python/src/per_token')

top = '''import math
import sys

LEAST = 5
# for each ticket the samples of the teacher: a text, and the log probability of each token
TICKETS = [
    [("Done.", [-0.05, -0.10]),
     ("Your order was shipped today.", [-0.20, -0.30, -0.25, -0.35, -0.30, -0.10]),
     ("We will look into it.", [-0.60, -0.50, -0.70, -0.60, -0.40, -0.20])],
    [("No.", [-0.90, -0.20]),
     ("Yes.", [-0.30, -0.10])],
    [("Ok.", [-0.02, -0.04]),
     ("Please try that again.", [-0.20, -0.30, -0.10, -0.25, -0.15]),
     ("It is not clear to us what you mean.",
      [-0.70, -0.50, -0.60, -0.80, -0.40, -0.60, -0.70, -0.50, -0.80, -0.40])],
]


def per_token(sample):
    """The log probability of a sample, divided by the number of its
    tokens. A sample with no tokens gets minus infinity."""
    text, logprobs = sample
    if not logprobs:
        return -math.inf
    return sum(logprobs) / len(logprobs)


def tokens(sample):
    """The number of tokens of a sample."""
    text, logprobs = sample
    return len(logprobs)


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

Per token, a text of two tokens can still win: "Done." has two tokens
that the teacher found very likely, and it beats a whole answer. A mean
of two numbers is also far more a matter of luck than a mean of twenty.
Change long_enough so that samples with fewer than a least number of
tokens are left out of the choice. When no sample of a ticket is long
enough, all of them stay in the choice. The list that the function is
given is not changed.

Expected: ticket 1 keeps a sample of 6 tokens, -0.25 a token: Your order was shipped today.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: samples with fewer than a least
number of tokens are left out of the choice, and when no sample of a
ticket is long enough, all of them stay in it. Everything outside the
marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def long_enough(samples, least):
    """Your change goes here. As shipped: every sample is in the
    choice."""
    return samples


'''
answer = '''# --- answer begins ---
def long_enough(samples, least):
    """The samples with at least so many tokens, in a new list. When
    there is none, all samples: a ticket always gets a target."""
    enough = []
    for sample in samples:
        if tokens(sample) >= least:
            enough.append(sample)
    if not enough:
        return samples
    return enough
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    picks = []
    for number, samples in enumerate(TICKETS, start=1):
        before = list(samples)
        pool = long_enough(samples, LEAST)
        if samples != before:
            print(f"NOT OK: the samples of ticket {number} were changed; build a new list, "
                  "and leave the list of the ticket as it is")
            sys.exit(1)
        if not pool:
            print(f"NOT OK: no sample of ticket {number} has {LEAST} tokens, and none was left "
                  "to choose from; when none is long enough, all stay in the choice")
            sys.exit(1)
        picks.append(max(pool, key=per_token))
    if tokens(picks[0]) < LEAST:
        print(f"NOT OK: ticket 1 kept {picks[0][0]} which has {tokens(picks[0])} tokens, "
              f"where samples of at least {LEAST} tokens were there")
        sys.exit(1)
    if picks[2][0] != "Please try that again.":
        print(f"NOT OK: ticket 3 kept {picks[2][0]} and not the sample of exactly {LEAST} "
              f"tokens; at least {LEAST} means {LEAST} or more")
        sys.exit(1)
    if picks[1][0] != "Yes.":
        print(f"NOT OK: ticket 2 kept {picks[1][0]} where no sample is long enough; "
              "then all of them are in the choice, and Yes. has the most per token")
        sys.exit(1)

    print(f"samples under {LEAST} tokens are left out of the choice, "
          "unless no sample of the ticket is long enough")
    for number, pick in enumerate(picks, start=1):
        print(f"  ticket {number} keeps a sample of {tokens(pick)} tokens, "
              f"{per_token(pick):.2f} a token: {pick[0]}")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Log probability per token lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py runs the same functions on two
thousand seeded tickets. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "compare-teacher-samples-by-log-probability-per-token"
version = "0.1.0"
description = "Teacher samples of different lengths are compared by their log probability per token and not by the total, which falls with every token: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')

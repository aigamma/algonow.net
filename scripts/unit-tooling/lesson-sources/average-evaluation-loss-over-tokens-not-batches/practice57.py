"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/average-evaluation-loss-over-tokens-not-batches/python/src/token_mean_loss')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
data = solution[solution.index("EXAMPLES = ["):solution.index("def loss_shipped(batches):")]
assert data.endswith('        batches.append((tokens, total / tokens))\n    return batches\n\n\n'), repr(data[-80:])

top = '''import math
import sys

'''
starter_doc = '''"""Practice: change one behavior of the worked example.

Perplexity is the exponential of the mean loss of a token. As this file is
written, perplexity takes the perplexity of every batch and averages those:
the mistake of the worked example, one level up. Change it so that it is
the exponential of the mean loss over tokens.

Hint: add up count * loss and the counts over the batches, as loss_by_tokens
does in the worked example, divide once, and call math.exp once, at the
very end.

Expected: the ten examples have a perplexity of 7.64 for every batch size.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: perplexity is the exponential of the
mean loss over tokens. Everything outside the marked region is the practice
starter, unchanged.
Run alone: python practice_answer.py
"""
'''
shipped = '''def perplexity_shipped(batches):
    """What shipped: the mean of the perplexities of the batches."""
    total = 0.0
    for tokens, loss in batches:
        total += math.exp(loss)
    return total / len(batches)


'''
stub = '''def perplexity(batches):
    """Your change goes here. As shipped it is the mean of the perplexities of the batches."""
    total = 0.0
    for tokens, loss in batches:
        total += math.exp(loss)
    return total / len(batches)
'''
answer = '''# --- answer begins ---
def perplexity(batches):
    """The exponential of the mean loss of a token."""
    total = 0.0
    tokens = 0
    for count, loss in batches:
        total += count * loss
        tokens += count
    return math.exp(total / tokens)
# --- answer ends ---
'''
main = '''

if __name__ == "__main__":
    got = perplexity([(2, 1.0)])
    if round(got, 2) != 2.72:
        print(f"NOT OK: one batch of 2 tokens with a mean loss of 1.0 has a perplexity of e, 2.72: divide the summed loss by the tokens before the exponential; got {got:.2f}")
        sys.exit(1)
    got = perplexity([(10, 1.0), (10, 3.0)])
    if round(got, 2) != 7.39:
        print(f"NOT OK: two batches of 10 tokens with mean losses of 1.0 and 3.0 have a mean loss of 2.0, and a perplexity of 7.39; the mean of their two perplexities is 11.40; got {got:.2f}")
        sys.exit(1)
    got = perplexity([(30, 1.0), (10, 3.0)])
    if round(got, 2) != 4.48:
        print(f"NOT OK: 30 tokens at 1.0 and 10 tokens at 3.0 have a mean loss of 1.5, and a perplexity of 4.48: every batch counts by its tokens; got {got:.2f}")
        sys.exit(1)

    print(f"{'batch size':>10}{'batches':>10}{'as shipped':>13}{'exp of the mean loss':>23}")
    for size in SIZES:
        batches = batched(EXAMPLES, size)
        print(f"{size:>10}{len(batches):>10}{perplexity_shipped(batches):>13.2f}{perplexity(batches):>23.2f}")
    print(f"\\nthe perplexity of the {len(EXAMPLES)} examples is {perplexity(EXAMPLES):.2f} for every batch size")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + data + shipped + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + data + shipped + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Token mean loss lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every mean against one found another way, from the examples themselves, token
by token. tests/test_measurements.py holds the seeded property checks and the
measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "average-evaluation-loss-over-tokens-not-batches"
version = "0.1.0"
description = "Weight the mean loss of every evaluation batch by its tokens, so that the reported loss does not move with the batch size: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')

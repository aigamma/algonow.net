"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/pad-on-the-left-when-a-model-writes-on-from-a-batch/python/src/left_pad')

top = '''import sys

PAD = "<pad>"
END = "<end>"
LIMIT = 6        # the most tokens that are written for one prompt
WIDTH = 2        # the most tokens of a prompt that the model takes in

# a stand-in for the model: the word that follows a word
NEXT = {
    "refunds": "take", "take": "five", "five": "days", "days": END,
    "exports": "are", "are": "sent", "sent": "by", "by": "mail", "mail": END,
    "trials": "last", "last": "two", "two": "weeks", "weeks": END,
}

PROMPTS = [["refunds", "take", "five"], ["exports", "are"], ["trials"]]


def next_token(row):
    """The stand-in for the model: the word that follows the last token
    of a row. After a token that it never saw there, a pad among them,
    it ends the answer."""
    return NEXT.get(row[-1], END)


def pad(rows, side):
    """The rows of a batch at the width of the longest, with the pads on
    the left or on the right. The rows that are given are not changed."""
    width = 0
    for row in rows:
        width = max(width, len(row))
    out = []
    for row in rows:
        pads = [PAD] * (width - len(row))
        if side == "left":
            out.append(pads + row)
        else:
            out.append(row + pads)
    return out


def generate(model, rows, limit):
    """Write on from every row of a batch: tokens are added to the right
    end of a row until the model ends the answer or the limit is reached.
    Returns the tokens that were written for each row. (A real decoder
    adds one token to every row at a time. The rows do not look at each
    other, so one row after another gives the same.)"""
    answers = []
    for row in rows:
        grown = list(row)
        answer = []
        for step in range(limit):
            token = model(grown)
            if token == END:
                break
            grown.append(token)
            answer.append(token)
        answers.append(answer)
    return answers


def alone(model, prompts, limit):
    """What each prompt gets by itself, with no pad at all."""
    answers = []
    for prompt in prompts:
        answers.append(generate(model, [prompt], limit)[0])
    return answers


def same(answers, wanted):
    """How many answers are what was wanted, place by place."""
    count = 0
    for place in range(len(answers)):
        if answers[place] == wanted[place]:
            count += 1
    return count


def show(rows, answers):
    """Print every row of a batch beside what was written for it."""
    for place in range(len(rows)):
        text = " ".join(answers[place]) or "nothing"
        print(f"  {' '.join(rows[place]):<22} gives {text}")


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The model takes in only so many tokens of a prompt, and a prompt that is
longer must be cut. As the file is written, fit cuts a long prompt at its
end and keeps its first tokens. But the model writes on from the end of a
row: with the end cut off, it writes on from the middle of the prompt.
Change fit so that a long prompt is cut at its start and keeps its last
tokens. A prompt that fits is not cut, and the list that fit is given is
not changed.

Expected: the same as the whole prompt gets alone: 3 of 3
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: a prompt that is too long is cut at
its start, so that its last tokens are kept. Everything outside the
marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def fit(row, width):
    """Your change goes here. As shipped: a prompt that is longer than
    the width is cut at its end, so that its first tokens are kept."""
    return row[:width]


'''
answer = '''# --- answer begins ---
def fit(row, width):
    """A prompt that is longer than the width is cut at its start, so
    that its last tokens are kept: the model writes on from them."""
    return row[-width:]
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    long = ["refunds", "take", "five"]
    if fit(long, 2) != ["take", "five"]:
        print(f"NOT OK: a prompt of 3 tokens cut to 2 gives {fit(long, 2)}; the model writes "
              "on from the end of a row, so the last tokens are the ones to keep")
        sys.exit(1)
    if fit(["exports"], 2) != ["exports"] or fit(["exports", "are"], 2) != ["exports", "are"]:
        print("NOT OK: a prompt that fits is not to be cut")
        sys.exit(1)
    if long != ["refunds", "take", "five"]:
        print("NOT OK: fit changed the prompt it was given; return a new list")
        sys.exit(1)

    wanted = alone(next_token, PROMPTS, LIMIT)
    cut = []
    for prompt in PROMPTS:
        cut.append(fit(prompt, WIDTH))
    rows = pad(cut, "left")
    answers = generate(next_token, rows, LIMIT)
    show(rows, answers)
    print(f"the same as the whole prompt gets alone: {same(answers, wanted)} of {len(PROMPTS)}")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Left pad lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py pads seeded batches both ways for a
small stand-in model with the same functions. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "pad-on-the-left-when-a-model-writes-on-from-a-batch"
version = "0.1.0"
description = "The prompts of a batch are padded on the left, so that every row ends with the last token of its prompt and the model writes on from there: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')

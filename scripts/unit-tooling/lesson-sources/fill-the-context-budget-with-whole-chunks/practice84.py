"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/fill-the-context-budget-with-whole-chunks/python/src/context_budget')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
head = solution[solution.index('LIMIT = 60'):solution.index("def prompt_shipped(instructions, chunks, question, limit):")]
assert head.endswith('    return len(text.split())\n\n\n'), repr(head[-80:])
worked = solution[solution.index("def pack(chunks, room):"):solution.index("def build(instructions, chunks, question, limit):")]
assert worked.endswith('        left -= size(chunk)\n    return kept\n\n\n'), repr(worked[-60:])
in_order = worked.replace('def pack(chunks, room):', 'def pack_in_order(chunks, room):').replace('    """The chunks that fit whole into the room,', '    """The pack of the worked example. The chunks that fit whole into the room,')
assert in_order != worked and in_order.count('pack_in_order') == 1

top = '''import sys

'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The worked example stops at the first chunk that does not fit. After two
chunks there is room for 6 more tokens. The third chunk has 9, so the
packing stops there, and the fifth chunk, which has 5 tokens, is never
tried. Change pack so that a chunk that does not fit is skipped, and the
chunks after it are still tried, in the order of their rank.

Hint: break leaves a loop, and continue goes on with the next item.

Expected: the chunks 1, 2, and 5 are kept, and the prompt has 59 of its
60 tokens, where it had 54.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: a chunk that does not fit is skipped,
and the next ones are still tried. Everything outside the marked region
is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def pack(chunks, room):
    """Your change goes here. As shipped it is the pack of the worked
    example, which stops at the first chunk that does not fit."""
    return pack_in_order(chunks, room)
'''
answer = '''# --- answer begins ---
def pack(chunks, room):
    """The chunks that fit whole into the room, in the order of their
    rank. A chunk that does not fit into what is left is skipped, and the
    chunks after it are still tried: a smaller one may fit."""
    kept = []
    left = room
    for chunk in chunks:
        if size(chunk) > left:
            continue
        kept.append(chunk)
        left -= size(chunk)
    return kept
# --- answer ends ---
'''
main = '''

def numbers(kept):
    """The numbers of some chunks of the lesson, counted from one, and 0
    for a text that is not one of them."""
    out = []
    for chunk in kept:
        if chunk in CHUNKS:
            out.append(CHUNKS.index(chunk) + 1)
        else:
            out.append(0)
    return out


if __name__ == "__main__":
    room = LIMIT - size(INSTRUCTIONS) - size(QUESTION)
    got = pack(["a b c d e f", "g h", "i j", "k l"], 7)
    if got != ["a b c d e f"]:
        print(f"NOT OK: the best chunk is kept when it fits, even when three smaller ones would fill the room; got {got!r}")
        sys.exit(1)
    got = numbers(pack(CHUNKS, room))
    if got != [1, 2, 5]:
        print(f"NOT OK: the third and the fourth chunk do not fit, and the fifth does; got the chunks {got!r}")
        sys.exit(1)
    got = pack(["a b c", "d e f g", "h i j"], 6)
    if got != ["a b c", "h i j"]:
        print(f"NOT OK: a chunk that fills the room that is left fits; got {got!r}")
        sys.exit(1)

    before = pack_in_order(CHUNKS, room)
    after = pack(CHUNKS, room)
    print(f"{len(CHUNKS)} chunks in the order of their rank; they have room for {room} of the {LIMIT} tokens of the prompt")
    print(f"\\n{'chunk':<7}{'tokens':<8}{'stop at the first that does not fit':<37}skip it, and try the next")
    used_before = 0
    used = 0
    for number, chunk in enumerate(CHUNKS, start=1):
        one = "left out"
        if chunk in before:
            one = "kept"
            used_before += size(chunk)
        other = "left out"
        if chunk in after:
            other = "kept"
            used += size(chunk)
        print(f"{number:<7}{size(chunk):<8}{one:<37}{other}")
    print(f"{'room used':<15}{f'{used_before} of {room}':<37}{used} of {room}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + head + in_order + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + head + in_order + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Context budget lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every packing against one made another way, with a running total of the sizes.
tests/test_measurements.py holds the seeded property checks and the
measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "fill-the-context-budget-with-whole-chunks"
version = "0.1.0"
description = "Set the room of the instructions and of the question aside, and add retrieved chunks whole while they fit, so that neither a chunk nor the question is cut: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')

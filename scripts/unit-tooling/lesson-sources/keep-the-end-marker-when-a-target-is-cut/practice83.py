"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/keep-the-end-marker-when-a-target-is-cut/python/src/end_marker')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
head = solution[solution.index('END = "<end>"'):solution.index("def target_shipped(reply, limit):")]
assert head.endswith('    "That feature is not part of the free plan.",\n]\n\n\n'), repr(head[-80:])
worked = solution[solution.index("def target(reply, limit):"):solution.index("def ends(tokens):")]
assert worked.endswith('    tokens.append(END)\n    return tokens\n\n\n'), repr(worked[-60:])
plain = worked.replace('def target(reply, limit):', 'def plain_cut(reply, limit):').replace('    """Cut first, then end: at most', '    """The target of the worked example. Cut first, then end: at most')
assert plain != worked and plain.count('plain_cut') == 1

top = '''import sys

'''
marks = '''SENTENCE_ENDS = ".!?"   # a token that ends with one of these ends a sentence

'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The worked example cuts a long reply after eleven words, wherever that
is: in the middle of a sentence. The student then learns that a reply may
stop there. Change target so that a reply that has to be cut is cut at
the end of a sentence: of the words that fit, keep the ones up to the
last word that ends a sentence. When no sentence ends in the room, keep
the plain cut. A reply that fits is not cut at all.

Hint: word[-1] is the last character of a word, and in asks whether it
is one of the characters of SENTENCE_ENDS. Walk back from the last word
that fits.

Expected: the three long replies end after fixed., report., and May.,
and all eight targets end at the end of a sentence.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: a reply that has to be cut is cut at
the end of a sentence. Everything outside the marked region is the
practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def target(reply, limit):
    """Your change goes here. As shipped it is the plain cut of the worked
    example."""
    return plain_cut(reply, limit)
'''
answer = '''# --- answer begins ---
def target(reply, limit):
    """Cut first, then end, and cut at the end of a sentence. A reply that
    fits is kept whole. Of a reply that is too long, the words that fit
    are kept up to the last one that ends a sentence, and when no
    sentence ends in the room, all the words that fit are kept."""
    words = reply.split()
    tokens = plain_cut(reply, limit)
    if len(words) > len(tokens) - 1:
        last = len(tokens) - 1
        while last > 0 and tokens[last - 1][-1] not in SENTENCE_ENDS:
            last -= 1
        if last > 0:
            tokens = tokens[:last]
            tokens.append(END)
    return tokens
# --- answer ends ---
'''
main = '''

def sentence_end(tokens):
    """Whether the last word of a target, before the marker, ends a
    sentence."""
    return len(tokens) > 1 and tokens[-2][-1] in SENTENCE_ENDS


if __name__ == "__main__":
    got = target(REPLIES[3], LIMIT)
    if got != ["The", "outage", "is", "fixed.", END]:
        print(f"NOT OK: the fourth reply is cut after its first sentence, which is the last one that fits; got {got!r}")
        sys.exit(1)
    got = target("Done. Your refund was sent today. It can take three days to show on your statement.", LIMIT)
    if got != ["Done.", "Your", "refund", "was", "sent", "today.", END]:
        print(f"NOT OK: of two sentences that fit, both are kept: the cut is at the last end of a sentence; got {got!r}")
        sys.exit(1)
    got = target("Our engineers are looking into the sync problem and will write to you soon.", LIMIT)
    if got != plain_cut("Our engineers are looking into the sync problem and will write to you soon.", LIMIT):
        print(f"NOT OK: when no sentence ends in the room, the plain cut is kept; got {got!r}")
        sys.exit(1)
    got = target("It works. Thanks", LIMIT)
    if got != ["It", "works.", "Thanks", END]:
        print(f"NOT OK: a reply that fits is not cut at all; got {got!r}")
        sys.exit(1)

    print(f"{len(REPLIES)} replies of the teacher; a target has room for {LIMIT} tokens")
    print(f"\\n{'reply':<7}{'words':<7}{'the plain cut':<30}cut at the end of a sentence")
    kept_plain = 0
    kept = 0
    whole_plain = 0
    whole = 0
    for number, reply in enumerate(REPLIES, start=1):
        before = plain_cut(reply, LIMIT)
        after = target(reply, LIMIT)
        kept_plain += len(before) - 1
        kept += len(after) - 1
        if sentence_end(before):
            whole_plain += 1
        if sentence_end(after):
            whole += 1
        print(f"{number:<7}{len(reply.split()):<7}{f'{len(before)} tokens, last word {before[-2]}':<30}{len(after)} tokens, last word {after[-2]}")
    print(f"\\n{'':<30}{'the plain cut':<16}at the end of a sentence")
    print(f"{'targets that end a sentence':<30}{f'{whole_plain} of {len(REPLIES)}':<16}{whole} of {len(REPLIES)}")
    print(f"{'words of the teacher kept':<30}{kept_plain:<16}{kept}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + head + marks + plain + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + head + marks + plain + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""End marker lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every target against one made another way, token by token. The seeded property
checks and the measurement of what shipped are in tests/test_measurements.py.
Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "keep-the-end-marker-when-a-target-is-cut"
version = "0.1.0"
description = "Cut a training target first and add the end marker afterwards, so that every target ends with the marker: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')

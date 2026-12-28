"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/cache-teacher-labels-under-a-complete-key/python/src/label_cache')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
instructions = solution[solution.index('OLD = "Label'):solution.index('RUNS = [')]
assert instructions.endswith('NEW = "Label the ticket as billing, refund, outage, or account."\n'), repr(instructions[-80:])
prompts = solution[solution.index("PROMPTS = ["):solution.index("def teacher(model, instruction, prompt, calls):")]
assert prompts.endswith(']\n\n\n'), repr(prompts[-20:])

top = '''import json
import sys

'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The cache moves into a file, and the keys of a file have to be text. As
this file is written, text_key writes the three parts one after another.
Then two different requests can share a key: the parts "ab" and "c" run
together exactly as "a" and "bc" do. Change text_key so that different
parts can never give the same text.

Hint: json.dumps of a list of the three parts puts each part in quotes and
escapes any quote inside it, so that no part can run into the next.

Expected: the twelve prompts under two teachers have 24 different keys, and
the pairs of requests in the checks no longer share one.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: text_key writes the three parts as a
JSON list, in which no part can run into the next. Everything outside the
marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
shipped = '''def text_key_shipped(model, instruction, prompt):
    """What shipped: the three parts, one after another."""
    return model + instruction + prompt


'''
stub = '''def text_key(model, instruction, prompt):
    """Your change goes here. As shipped the three parts run together."""
    return model + instruction + prompt
'''
answer = '''# --- answer begins ---
def text_key(model, instruction, prompt):
    """The three parts as one text in which no part can run into the next:
    a JSON list puts each part in quotes, and escapes a quote inside one."""
    return json.dumps([model, instruction, prompt])
# --- answer ends ---
'''
main = '''

if __name__ == "__main__":
    key = text_key("teacher-v1", OLD, PROMPTS[0])
    if not isinstance(key, str):
        print(f"NOT OK: the key has to be text, so that it can be a key in a file; got a {type(key).__name__}")
        sys.exit(1)
    for name, one, other in (("model", text_key("m1", "i", "p"), text_key("m2", "i", "p")),
                             ("instruction", text_key("m", "i1", "p"), text_key("m", "i2", "p")),
                             ("prompt", text_key("m", "i", "p1"), text_key("m", "i", "p2"))):
        if one == other:
            print(f"NOT OK: each of the three parts has to be in the key: two requests that differ in the {name} alone share the key {one!r}")
            sys.exit(1)
    if text_key("m", "ab", "c") == text_key("m", "a", "bc"):
        print(f"NOT OK: the instruction 'ab' with the prompt 'c' and the instruction 'a' with the prompt 'bc' are two requests, and they share the key {text_key('m', 'ab', 'c')!r}")
        sys.exit(1)
    for mark in ("|", ":", "-", " ", ",", "/"):
        if text_key("m", "a" + mark + "b", "c") == text_key("m", "a", "b" + mark + "c"):
            print(f"NOT OK: a mark between the parts does not help when the mark can stand inside a part: two requests share the key {text_key('m', 'a', 'b' + mark + 'c')!r}")
            sys.exit(1)

    print(f"as shipped, two requests share the key {text_key_shipped('m', 'ab', 'c')!r}")
    print(f"with the change they have the keys {text_key('m', 'ab', 'c')} and {text_key('m', 'a', 'bc')}")
    keys = {}
    for model, instruction in (("teacher-v1", OLD), ("teacher-v2", NEW)):
        for prompt in PROMPTS:
            keys[text_key(model, instruction, prompt)] = (model, prompt)
    print(f"\\n{len(PROMPTS)} prompts under 2 teachers: {len(keys)} keys, all different, and each of them text")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + instructions + '\n' + prompts + shipped + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + instructions + '\n' + prompts + shipped + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Label cache lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every cached run against the same run with no cache at all.
tests/test_measurements.py holds the seeded property checks and the
measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "cache-teacher-labels-under-a-complete-key"
version = "0.1.0"
description = "Key cached teacher labels by the teacher, the instruction, and the prompt, so that a new teacher is asked again: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')

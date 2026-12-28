"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/route-by-the-highest-hash-so-few-prompts-move/python/src/highest_hash')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
head = solution[solution.index('PROMPTS = ['):solution.index('ADDED = "node5"')]
assert head.endswith('REPLICAS = ["node1", "node2", "node3", "node4"]\n'), repr(head[-60:])
hashing = solution[solution.index('def number_of(text):'):solution.index('def by_remainder(prompt, replicas):')]
assert hashing.endswith('    return int(hashlib.sha256(text.encode()).hexdigest(), 16)\n\n\n'), repr(hashing[-60:])
highest = solution[solution.index('def by_highest(prompt, replicas):'):solution.index('def moved(prompts, before, after, choose):')]
assert highest.endswith('    return max(replicas, key=lambda replica: number_of(replica + ":" + prompt))\n\n\n'), repr(highest[-60:])

top = '''import hashlib
import sys

'''
more = '''DOWN = {"node3"}     # the replicas that do not answer


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

A replica can stop answering. In this file route takes a set with the
replicas that are down. As the file is written, a prompt whose replica
is down goes to the first replica in the list that is up, so one
replica gets every prompt of the one that failed. Change route so that
a prompt goes to the replica with the highest hash among the replicas
that are up. Then the prompts of a failed replica spread over the
others, each one to its own next choice, and a prompt whose replica is
up does not move.

Hint: build a list of the replicas that are not in the set, and hand
that list to by_highest.

Expected: with node3 down, its three prompts go to node1, node2, and
node4, one to each, and no other prompt moves.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the highest hash among the replicas
that are up. Everything outside the marked region is the practice
starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def route(prompt, replicas, down):
    """Your change goes here. As shipped: the first replica that is up,
    for a prompt whose own replica is down."""
    best = by_highest(prompt, replicas)
    if best in down:
        for replica in replicas:
            if replica not in down:
                return replica
    return best
'''
answer = '''# --- answer begins ---
def route(prompt, replicas, down):
    """The replica with the highest hash among the replicas that are up."""
    up = []
    for replica in replicas:
        if replica not in down:
            up.append(replica)
    return by_highest(prompt, up)
# --- answer ends ---
'''
main = '''if __name__ == "__main__":
    got = route("code-review", REPLICAS, {"node3"})
    if got != "node4":
        print(f"NOT OK: with node3 down, code-review goes to its next choice, node4; got {got!r}")
        sys.exit(1)
    got = route("billing-bot", REPLICAS, {"node3"})
    if got != "node2":
        print(f"NOT OK: the next choice of billing-bot is node2, and not the replica after node3 in the list; got {got!r}")
        sys.exit(1)
    got = route("billing-bot", REPLICAS, {"node2", "node3"})
    if got != "node1":
        print(f"NOT OK: with node2 and node3 down, billing-bot goes to its third choice, node1; got {got!r}")
        sys.exit(1)

    print(f"{len(PROMPTS)} prompts, {len(REPLICAS)} replicas, and {' and '.join(sorted(DOWN))} is down\\n")
    print(f"{'prompt':<15}{'replica':<9}with a replica down")
    load = {}
    for prompt in PROMPTS:
        now = route(prompt, REPLICAS, DOWN)
        load[now] = load.get(now, 0) + 1
        print(f"{prompt:<15}{by_highest(prompt, REPLICAS):<9}{now}")
    print()
    for replica in sorted(load):
        print(f"{replica} has {load[replica]} prompts")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + head + more + hashing + highest + stub + '\n\n' + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + head + more + hashing + highest + answer + '\n\n' + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Highest hash lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every choice against one made another way. tests/test_measurements.py holds the
seeded property checks and the measurement of what shipped. Nothing else is
needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "route-by-the-highest-hash-so-few-prompts-move"
version = "0.1.0"
description = "Send each prompt to the replica with the highest hash for it, so that adding a replica moves only the prompts that go to the new one: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')

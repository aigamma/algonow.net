"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/priority-queue-ties-by-arrival-order/python/src/request_queue')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
data = solution[solution.index('PRIORITY = {'):solution.index("def key_shipped(")]
rule = solution[solution.index("def key(request, arrival):"):solution.index("def of_kind(")]
assert data.endswith('{"id": "e5w", "kind": "embed"},\n]\n\n\n') and rule.endswith("    return order\n\n\n")

starter_doc = '''"""Practice: change one behavior of the worked example.

Some requests come from accounts on the paid plan. Inside a kind they go
first; a paid batch job still waits for every chat request. Write
key_with_plan: like key, with one more thing in it, so that inside a
priority the paid requests come before the others, and each of the two
groups is served in order of arrival.

Hint: a key is compared from the left. Put a 0 for a paid request and a 1
for any other one right after the priority, and before the arrival.
request["id"] in PAID says whether a request is paid.

Expected: chat is served w8n, m2c, b4q, and batch is served p3r, k7f, d9x.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import heapq
import sys

PAID = {"w8n", "p3r"}           # the ids of the requests from accounts on the paid plan
'''
answer_doc = '''"""Answer to the practice variation: key_with_plan puts the plan between the
priority and the arrival. Everything outside the marked region is the
practice starter, unchanged. Run alone: python practice_answer.py
"""
import heapq
import sys

PAID = {"w8n", "p3r"}           # the ids of the requests from accounts on the paid plan
'''
stub = '''def key_with_plan(request, arrival, paid):
    """Your change goes here. As shipped the plan is not looked at."""
    return key(request, arrival)
'''
answer = '''# --- answer begins ---
def key_with_plan(request, arrival, paid):
    """The priority, then 0 for a paid request and 1 for any other, then
    the number of the arrival, and the id last."""
    plan = 1
    if request["id"] in paid:
        plan = 0
    return (PRIORITY[request["kind"]], plan, arrival, request["id"])
# --- answer ends ---
'''
main = '''def order_for(paid):
    """The ids in the order in which the requests are served, when the
    requests in `paid` are on the paid plan."""
    def make_key(request, arrival):
        return key_with_plan(request, arrival, paid)
    return " ".join(served(REQUESTS, make_key))


if __name__ == "__main__":
    order = order_for(PAID)
    if not order.startswith("w8n "):
        print(f"NOT OK: w8n is a paid chat request, so it is served first of all; got: {order}")
        sys.exit(1)
    if order != "w8n m2c b4q t1a e5w p3r k7f d9x":
        print(f"NOT OK: the kinds keep their order, and inside a kind the paid requests go first and the others follow as they came: w8n m2c b4q, t1a e5w, p3r k7f d9x; got: {order}")
        sys.exit(1)
    both = order_for({"m2c", "b4q"})
    if not both.startswith("m2c b4q w8n"):
        print(f"NOT OK: two paid requests of a kind are served in order of arrival, and m2c came before b4q; got: {both}")
        sys.exit(1)

    print(f"paid requests:  {' '.join(sorted(PAID))}")
    print(f"with the rule:  {' '.join(served(REQUESTS, key))}")
    print(f"with the plan:  {order}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + data + rule + stub + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + data + rule + answer + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Priority queue lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every order against one made another way, with a line of its own for every
kind and no heap. tests/test_measurements.py holds the seeded property checks
and the measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parents[1] / 'pyproject.toml').write_text('''[project]
name = "priority-queue-ties-by-arrival-order"
version = "0.1.0"
description = "A priority queue on a heap whose keys put the number of the arrival after the priority, so that requests of one priority are served first come, first served: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('practice files written')

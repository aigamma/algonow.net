"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/take-turns-between-tenants-in-the-queue/python/src/fair_turns')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
head = solution[solution.index('# (the tick a request arrives, the tenant that sent it)'):solution.index("def first_come(waiting, last_served):")]
assert head.endswith('    (1, "bolt"), (2, "core"), (4, "bolt"),\n]\n\n\n'), repr(head[-80:])
turns = solution[solution.index("def take_turns(waiting, last_served):"):solution.index("def serve(requests, choose):")]
assert turns.endswith('            best = place\n    return best\n\n\n'), repr(turns[-60:])

top = '''import sys

CAP = 5     # the most requests that one tenant may have waiting

'''
serve = '''def serve(requests, choose, cap):
    """Serve one request in each tick, as in the worked example. A request
    that admit does not let in is refused. Returns for each request the
    tick in which it is served, or None, and the numbers of the requests
    that were refused."""
    waiting = []
    last_served = {}
    served_at = [None] * len(requests)
    refused = []
    arrived = 0
    tick = 0
    while arrived < len(requests) or waiting:
        while arrived < len(requests) and requests[arrived][0] <= tick:
            if admit(waiting, requests[arrived][1], cap):
                waiting.append((requests[arrived][0], requests[arrived][1], arrived))
            else:
                refused.append(arrived)
            arrived += 1
        if waiting:
            arrives, tenant, number = waiting.pop(choose(waiting, last_served))
            served_at[number] = tick
            last_served[tenant] = tick
        tick += 1
    return served_at, refused


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

Turns keep the small tenants fast, but the queue itself has no end: a
batch job that sends ten thousand requests has ten thousand of them
waiting. In this file serve asks admit before it lets a request into
the queue. As the file is written, admit lets every request in. Change
it so that a tenant can have at most cap requests waiting: one more is
refused, and the sender can try again later. The requests of other
tenants do not count.

Hint: go through the waiting requests and count the ones of this tenant.
Each waiting request is (the tick it arrived, its tenant, its number).

Expected: of the eight requests of acme, five are let in and three are
refused, and the queue is empty after the tick 7.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: a tenant can have at most cap
requests waiting. Everything outside the marked region is the practice
starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def admit(waiting, tenant, cap):
    """Your change goes here. As shipped every request is let in."""
    return True
'''
answer = '''# --- answer begins ---
def admit(waiting, tenant, cap):
    """Whether a new request of `tenant` is let into the queue: it is,
    while fewer than `cap` requests of that tenant are waiting. The
    requests of other tenants do not count."""
    count = 0
    for arrives, other, number in waiting:
        if other == tenant:
            count += 1
    return count < cap
# --- answer ends ---
'''
main = '''

if __name__ == "__main__":
    five = [(0, "acme", 0), (0, "acme", 1), (0, "acme", 2), (0, "acme", 3), (0, "acme", 4)]
    got = admit(five, "acme", 5)
    if got is not False:
        print(f"NOT OK: a tenant with 5 requests waiting gets the next one refused; got {got!r}")
        sys.exit(1)
    got = admit(five, "bolt", 5)
    if got is not True:
        print(f"NOT OK: the requests of other tenants do not count: bolt has nothing waiting; got {got!r}")
        sys.exit(1)
    got = admit(five[:4], "acme", 5)
    if got is not True:
        print(f"NOT OK: with 4 requests waiting, the fifth is let in; got {got!r}")
        sys.exit(1)

    served_at, refused = serve(REQUESTS, take_turns, CAP)
    print(f"{len(REQUESTS)} requests; one tenant may have {CAP} requests waiting")
    print(f"\\n{'request':<9}{'tenant':<8}{'arrives':<9}served in the tick")
    last = 0
    for number, (arrives, tenant) in enumerate(REQUESTS):
        result = "refused"
        if served_at[number] is not None:
            result = str(served_at[number])
            last = max(last, served_at[number])
        print(f"{number + 1:<9}{tenant:<8}{arrives:<9}{result}")
    print(f"\\nrefused: {len(refused)} of {len(REQUESTS)}; the last request is served in the tick {last}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + head + turns + stub + '\n\n' + serve.rstrip('\n') + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + head + turns + answer + '\n\n' + serve.rstrip('\n') + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Fair turns lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every order of service against one made another way, with a queue for each
tenant. tests/test_measurements.py holds the seeded property checks and the
measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "take-turns-between-tenants-in-the-queue"
version = "0.1.0"
description = "Serve a shared queue by turns between tenants, so that a batch job of one tenant does not stand in front of everybody else: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')

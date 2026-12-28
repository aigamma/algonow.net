"""Run with the lesson tree as the working directory: the numbers of the seeded teacher, with the lesson's functions."""
import pathlib, random, sys
root = pathlib.Path('scenarios/ask-the-teacher-twice-for-a-floor-on-its-errors/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
from lesson_support import RUN, MINDS, teacher
from ask_twice import practice_answer
from ask_twice.solution import differing, hidden, right_as_shipped, wavering, wrong, wrong_at_least

for world in MINDS:
    true, asked = teacher(world)
    first, second = asked[0], asked[1]
    n = len(true)
    differ = differing(first, second)
    both = wrong(first, true) + wrong(second, true)
    twice = hidden(first, second, true)
    in_differing = sum((one != right) + (two != right) for one, two, right in zip(first, second, true) if one != two)
    print(f"== {world}: {n} tickets; differ {differ}; same {n - differ}; shipped right {right_as_shipped(first, second):.4f} (says wrong {differ / n:.4f})")
    print(f"   floor {wrong_at_least(first, second):.4f} = {differ} of {2 * n}")
    print(f"   wrong first {wrong(first, true)} second {wrong(second, true)} both {both} ({both / (2 * n):.4f}); hidden tickets {twice} (labels {2 * twice}, share of wrong {2 * twice / both:.4f}); wrong labels in differing tickets {in_differing} of {2 * differ}")
    print(f"   wavering {wavering(first, second)}")
    for k in (2, 3, 5, 9):
        count = practice_answer.at_least_wrong([list(row) for row in asked[:k]])
        truth = sum(wrong(row, true) for row in asked[:k])
        print(f"   {k} askings: at least {count} of {k * n} ({count / (k * n):.4f}); wrong {truth} ({truth / (k * n):.4f})")
true, asked = teacher("main")
first, second = asked[0], asked[1]
# the floor on samples of 200 tickets
rng = random.Random(RUN["seed"] + 5)
floors = []
for _ in range(1000):
    places = []
    while len(places) < 200:
        place = int(rng.random() * len(true))
        if place not in places:
            places.append(place)
    floors.append(differing([first[p] for p in places], [second[p] for p in places]))
floors.sort()
print("samples of 200: differing tickets, the 25th, 500th and 975th of 1000:", floors[24], floors[499], floors[974], "min/max", floors[0], floors[-1], "; as floors:", floors[24] / 400, floors[974] / 400)
# by the right label: where the habit sits
for label in ("billing", "refund", "access", "bug"):
    places = [p for p, right in enumerate(true) if right == label]
    f = [first[p] for p in places]; s = [second[p] for p in places]; t = [true[p] for p in places]
    print(f"   {label}: {len(places)} tickets; differ {differing(f, s)}; wrong first {wrong(f, t)}; hidden {hidden(f, s, t)}")
true2, asked2 = teacher("main", RUN["seed"] + 1)
print("other seed:", differing(asked2[0], asked2[1]), wrong(asked2[0], true2) + wrong(asked2[1], true2), hidden(asked2[0], asked2[1], true2))
# the floor never fails: on every pair of askings of every world
worst = None
for world in MINDS:
    true, asked = teacher(world)
    for a in range(9):
        for b in range(a + 1, 9):
            slack = wrong(asked[a], true) + wrong(asked[b], true) - differing(asked[a], asked[b])
            worst = slack if worst is None else min(worst, slack)
print("least slack of the floor over 108 pairs of askings:", worst)

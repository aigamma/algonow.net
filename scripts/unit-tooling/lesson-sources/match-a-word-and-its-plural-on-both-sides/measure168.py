"""Print what lesson 168's lists and seeded runs give. Run from the lesson's python directory with PYTHONPATH=src;tests."""
import time
import lesson_support as S
from plural_match import practice_answer, solution
start = time.time()
for name, rule in (("rule", solution.stem), ("practice", practice_answer.stem), ("harsh", S.harsh)):
    print(name, S.joined(rule), "| other groups", S.groups(rule))
print("measured", S.measured())
for number in range(S.RUN["runs"]):
    print(number, [round(S.right(S.RUN["seed"] + number, *way), 4) for way in ((S.same, S.same, False), (solution.stem, solution.stem, False), (solution.stem, S.same, False), (S.same, solution.stem, False), (practice_answer.stem, practice_answer.stem, False), (S.harsh, S.harsh, False), (S.same, S.same, True))])
print(round(time.time() - start, 1), "s")

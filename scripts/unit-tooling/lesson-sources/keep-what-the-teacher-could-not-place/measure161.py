"""What the seeded world of lesson 161 gives. Run from the lesson's python directory with PYTHONPATH=src;tests."""
from lesson_support import QUEUES, RUN, world
from other_class import solution

OTHER = solution.OTHER


def tally(model, inside, outside, new):
    where = {}
    for text in outside:
        label = solution.label_of(model, text)
        where[label] = where.get(label, 0) + 1
    return {"inside right": sum(1 for text, kind in inside if solution.label_of(model, text) == kind), "inside to other": sum(1 for text, kind in inside if solution.label_of(model, text) == OTHER),
            "outside to other": where.get(OTHER, 0), "outside goes to": dict(sorted(where.items())), "new to other": sum(1 for text in new if solution.label_of(model, text) == OTHER)}


def best_a_word(model, text):
    """How well the best label explains a ticket: its score for each word."""
    return max(solution.scores(model, text).values()) / len(text.split())


for seed in (RUN["seed"], RUN["seed"] + 1):
    train, serve, new = world(seed)
    inside = [(text, kind) for text, kind in serve if kind]
    outside = [text for text, kind in serve if kind is None]
    names = list(QUEUES)
    def placed(answer):
        return solution.placed(answer, names)
    kept = [(text, answer) for text, kind, answer, untidy in train if answer in QUEUES]
    rows = [(text, placed(answer)) for text, kind, answer, untidy in train]
    most = max(QUEUES, key=lambda name: sum(1 for text, answer in kept if answer == name))
    forced = [(text, answer if answer in QUEUES else most) for text, kind, answer, untidy in train]
    print(seed, "train", len(train), "no queue", sum(1 for t in train if t[1] is None), "teacher could not place", len(train) - len(kept), "of them of a queue", sum(1 for t in train if t[2] not in QUEUES and t[1]),
          "named a queue for no queue", sum(1 for t in train if t[2] in QUEUES and t[1] is None), "wrong queue", sum(1 for t in train if t[1] and t[2] in QUEUES and t[2] != t[1]), "| serve inside", len(inside), "outside", len(outside), "new", len(new), "most", most)
    shipped, rule = solution.trained(kept), solution.trained(rows)
    print("   shipped", tally(shipped, inside, outside, new))
    print("   rule   ", tally(rule, inside, outside, new))
    print("   forced ", tally(solution.trained(forced), inside, outside, new))
    values = sorted(best_a_word(shipped, text) for text, kind in inside)
    for share in (0.01, 0.02, 0.05):
        floor = values[int(share * len(values))]
        print("   floor", share, round(floor, 4), "inside sent", sum(1 for text, kind in inside if best_a_word(shipped, text) < floor), "outside caught", sum(1 for text in outside if best_a_word(shipped, text) < floor),
              "new caught", sum(1 for text in new if best_a_word(shipped, text) < floor), "inside right of the rest", sum(1 for text, kind in inside if best_a_word(shipped, text) >= floor and solution.label_of(shipped, text) == kind))
    # the practice variation: the answers written untidily
    from other_class import practice_answer, starter
    def exact(answer):
        return starter.placed(answer, names)
    def tidy(answer):
        return practice_answer.placed(answer, names)
    def inside_word(answer):
        for name in QUEUES:
            if name in answer.lower():
                return name
        return OTHER
    for name, place in (("exact", exact), ("tidy", tidy), ("a name inside", inside_word)):
        practice_rows = [(text, place(untidy)) for text, kind, answer, untidy in train]
        model = solution.trained(practice_rows)
        print("   practice", name, "rows of a queue under other", sum(1 for (text, kind, answer, untidy), (t, label) in zip(train, practice_rows) if answer in QUEUES and label == OTHER),
              "two queues named, placed in one", sum(1 for (text, kind, answer, untidy), (t, label) in zip(train, practice_rows) if (" or " in untidy or untidy.startswith("not ")) and label != OTHER),
              "of them the wrong one", sum(1 for (text, kind, answer, untidy), (t, label) in zip(train, practice_rows) if (" or " in untidy or untidy.startswith("not ")) and label != OTHER and label != kind), tally(model, inside, outside, new))
    print("   untidy answers", sum(1 for t in train if t[3] != t[2]), "two queues", sum(1 for t in train if " or " in t[3] or t[3].startswith("not ")))

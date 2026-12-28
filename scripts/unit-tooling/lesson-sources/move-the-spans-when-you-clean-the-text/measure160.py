"""What the seeded tickets of lesson 160 give. Run from the lesson's python directory with PYTHONPATH=src:tests."""
import statistics
from lesson_support import RUN, labels, start_by_hand, tickets, words_of
from moved_spans import practice_answer, solution, starter

for seed in (RUN["seed"], RUN["seed"] + 1):
    made = tickets(seed)
    out = {"tickets": len(made), "changed": 0, "characters": 0, "taken out": 0, "spans": 0, "still": 0, "near": 0, "apart": 0, "nothing": 0, "span text changed": 0, "rule": 0, "by hand": 0,
           "first found wrong": 0, "next found wrong": 0, "words": 0, "words wrong": 0, "span words": 0, "span words wrong": 0, "tickets with a wrong span": 0, "first span still": 0, "second mentions": 0}
    shifts = []
    for text, spans, wanted in made:
        clean, kept = solution.cleaned(text)
        assert clean == " ".join(text.split())
        out["changed"] += clean != text
        out["characters"] += len(text)
        out["taken out"] += len(text) - len(clean)
        truth = [solution.moved(span, kept) for span in spans]
        previous = 0
        wrong_here = 0
        for number, (span, new, want) in enumerate(zip(spans, truth, wanted)):
            start, end, label = span
            out["spans"] += 1
            out["rule"] += solution.marked(clean, new) == want
            out["by hand"] += new[0] == start_by_hand(text, start) and new[1] == new[0] + len(want)
            out["span text changed"] += text[start:end] != want
            shifts.append(start - new[0])
            if solution.marked(clean, span) == want:
                out["still"] += 1
                out["first span still"] += number == 0
            else:
                wrong_here += 1
                if start < new[1] and new[0] < end:
                    out["near"] += 1
                else:
                    out["apart"] += 1
            out["nothing"] += solution.marked(clean, span) == ""
            out["first found wrong"] += clean.find(want) != new[0]
            found = clean.find(want, previous)
            out["next found wrong"] += found != new[0]
            previous = found + len(want) if found >= 0 else previous
            out["second mentions"] += wanted.index(want) != number
        out["tickets with a wrong span"] += wrong_here > 0
        right, shipped = labels(clean, truth), labels(clean, spans)
        out["words"] += len(right)
        out["words wrong"] += sum(1 for a, b in zip(right, shipped) if a != b)
        out["span words"] += sum(1 for a in right if a)
        out["span words wrong"] += sum(1 for a, b in zip(right, shipped) if a and a != b)
    out["shift"] = (statistics.median(shifts), round(statistics.mean(shifts), 2), max(shifts))
    print(seed, out)

    # The practice variation: tickets with characters that cannot be seen.
    made = tickets(seed, True)
    row = {"tickets": len(made), "with unseen": 0, "unseen": 0, "spans": 0}
    for name, module in (("shipped", starter), ("answer", practice_answer)):
        row[name] = {"marked right": 0, "clean has unseen": 0, "two spaces": 0}
    for text, spans, wanted in made:
        count = sum(1 for letter in text if letter in practice_answer.DROP)
        row["with unseen"] += count > 0
        row["unseen"] += count
        row["spans"] += len(spans)
        for name, module in (("shipped", starter), ("answer", practice_answer)):
            clean, kept = module.cleaned(text)
            row[name]["clean has unseen"] += any(letter in module.DROP for letter in clean)
            row[name]["two spaces"] += "  " in clean
            for span, want in zip(spans, wanted):
                row[name]["marked right"] += module.marked(clean, module.moved(span, kept)) == want
    print("   practice", row)

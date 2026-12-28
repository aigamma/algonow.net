"""The trace that the animation must replay, derived from the lesson files:
for each text of the batch its row, its mask, its mean as shipped and by the
rule, and how near each lies to the query; the query; the closest text each
way; then the dot products of the practice variation, by both versions. And,
for the port of the functions that the animation runs on, what Python gives
for other inputs."""
from masked_mean import practice_answer, solution, starter

# Rows made by hand, each with a mask: no pad, pads at the end, one real token, no real token, a pad in the
# middle, means that end exactly on a 5 in the third place (where Python rounds to the even digit), a mean
# below zero, three numbers to a vector, and a mask of another length than its row.
ROWS = [([[5.0, 1.0], [3.0, 1.0]], [1, 1]), ([[5.0, 1.0], [3.0, 1.0], [-2.0, 2.0], [-2.0, 2.0]], [1, 1, 0, 0]), ([[7.5, -0.5], [9.0, 9.0], [9.0, 9.0]], [1, 0, 0]), ([[1.0, 2.0], [3.0, 4.0]], [0, 0]),
        ([[1.0, 1.0], [8.0, 8.0], [2.0, 3.0]], [1, 0, 1]), ([[0.5, 2.5], [0.0, 0.0], [0.0, 0.0], [0.0, 0.0]], [1, 1, 1, 1]), ([[1.5, 3.5], [0.0, 0.0], [0.0, 0.0], [0.0, 0.0]], [1, 1, 1, 1]), ([[-0.5, -2.5], [0.0, 0.0], [0.0, 0.0], [0.0, 0.0]], [1, 1, 1, 1]),
        ([[1.0, 2.0, 3.0], [3.0, 2.0, 1.0]], [1, 1]), ([[1.0, 2.0], [3.0, 4.0]], [1]), ([[1.0, 2.0], [3.0, 4.0]], [1, 1, 1]), ([[4.0, 0.0]], [1]), ([[0.0, 0.0], [0.0, 0.0]], [1, 1])]
# Pairs of vectors made by hand: the same direction, opposite directions, a right angle, the vectors of the
# lesson, a vector of zeros, and vectors of different lengths.
PAIRS = [([4.0, 1.0], [4.0, 1.0]), ([4.0, 1.0], [8.0, 2.0]), ([4.0, 1.0], [-4.0, -1.0]), ([1.0, 0.0], [0.0, 1.0]), ([4.0, 1.0], [3.0, 3.0]), ([4.0, 1.0], [0.0, 5.0 / 3.0]), ([4.0, 1.0], [-0.5, 3.0]), ([4.0, 1.0], [1.0, 4.0]), ([4.0, 1.0], [0.0, 0.0]),
         ([0.0, 0.0], [0.0, 0.0]), ([1.0, 2.0], [1.0, 2.0, 3.0]), ([3.0, 4.0], [6.0, 6.0]), ([1.0, 2.0, 2.0], [2.0, 1.0, 2.0])]
# Small indexes made by hand, each with a query: two texts that are equally close (the first one is given), one
# text, none, and one whose vector is a vector of zeros.
INDEXES = [([4.0, 1.0], [["first", [8.0, 2.0]], ["second", [4.0, 1.0]], ["third", [1.0, 4.0]]]), ([4.0, 1.0], [["only", [-4.0, -1.0]]]), ([4.0, 1.0], []), ([0.0, 1.0], [["up", [0.0, 3.0]], ["right", [2.0, 0.0]], ["down", [0.0, -1.0]]]),
           ([4.0, 1.0], [["far", [1.0, 4.0]], ["near", [5.0, 1.0]], ["nearest", [4.0, 1.0]]]), ([4.0, 1.0], [["some", [1.0, 4.0]], ["nothing", [0.0, 0.0]]])]
# Vectors made by hand for the practice variation.
UNITS = [[3.0, 4.0], [4.0, 1.0], [6.0, 6.0], [1.0, 4.0], [0.0, 0.0], [-3.0, 4.0], [0.0, 2.0], [1.0, 2.0, 2.0], [5.0], [0.0, 0.0, 0.0]]


def tried(function, *given):
    """What a function gives, or the name of its error and what it says. What a division by zero says is left
    out, since Python words it in more than one way; and where zip stops because one of its lists is shorter, its
    own words, which name the place of the list, are put into the words of this lesson."""
    try:
        found = function(*given)
    except ZeroDivisionError:
        return {"error": "ZeroDivisionError"}
    except (IndexError, KeyError, TypeError, ValueError) as error:
        if str(error).startswith("zip() argument"):
            return {"error": "ValueError", "says": "two lists of one length"}
        return {"error": type(error).__name__, "says": str(error)}
    return list(found) if isinstance(found, tuple) else found


def dots(module, vectors, query):
    """The dot product of the query with each vector as it is kept, and with both made by unit of a practice file;
    then the name with the largest of the second kind, the first such name."""
    rows, best, score = [], None, -2.0
    for name in vectors:
        plain = module.dot(query, vectors[name])
        found = module.dot(module.unit(query), module.unit(vectors[name]))
        rows.append([name, plain, found])
        if found > score:
            best, score = name, found
    return {"rows": rows, "closest": best}


def derive_trace():
    query = solution.mean_of_row(solution.QUERY)
    shipped, ruled, texts = {}, {}, []
    for name, vectors, mask in solution.BATCH:
        shipped[name] = solution.mean_of_row(vectors)
        ruled[name] = solution.mean_of_real(vectors, mask)
        texts.append({"name": name, "row": [list(vector) for vector in vectors], "mask": list(mask), "real": sum(mask), "shipped": shipped[name], "rule": ruled[name], "shown": [solution.shown(shipped[name]), solution.shown(ruled[name])],
                      "cosines": [solution.cosine(query, shipped[name]), solution.cosine(query, ruled[name])]})
    wrong, low = solution.closest(query, shipped)
    right, high = solution.closest(query, ruled)
    first = solution.BATCH[0]
    return {"pad": list(solution.PAD), "longest": len(first[2]), "texts": texts, "query": {"tokens": [list(vector) for vector in solution.QUERY], "vector": query, "shown": solution.shown(query)},
            "shipped": {"closest": wrong, "cosine": low, "text": f"{low:.2f}", "own": f"{solution.cosine(query, shipped[right]):.2f}"}, "rule": {"closest": right, "cosine": high, "text": f"{high:.2f}"},
            "alone": solution.mean_of_row(first[1][:sum(first[2])]),
            "practice": {"vectors": [[name, list(vector)] for name, vector in practice_answer.VECTORS.items()], "query": list(practice_answer.QUERY), "shipped": dots(starter, starter.VECTORS, starter.QUERY),
                         "answer": dots(practice_answer, practice_answer.VECTORS, practice_answer.QUERY)}}


def derive_checking():
    """What Python gives, for the port to be held against: for rows made by hand the mean of the row and the mean
    of its real tokens, each also as it is printed; the cosine of pairs of vectors; the closest text of small
    indexes; and the unit vector of both versions of the practice variation."""
    rows = []
    for vectors, mask in ROWS:
        whole, real = tried(solution.mean_of_row, vectors), tried(solution.mean_of_real, vectors, mask)
        rows.append({"row": vectors, "mask": mask, "shipped": whole, "rule": real, "shown": [solution.shown(whole), None if isinstance(real, dict) else solution.shown(real)]})
    return {"rows": rows, "pairs": [[one, other, tried(solution.cosine, one, other)] for one, other in PAIRS], "indexes": [{"query": query, "kept": kept, "closest": tried(solution.closest, query, dict(kept))} for query, kept in INDEXES],
            "units": [[vector, starter.unit(vector), tried(practice_answer.unit, vector)] for vector in UNITS]}

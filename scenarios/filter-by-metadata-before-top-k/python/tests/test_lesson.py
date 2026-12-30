"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every ranking is compared with
an independent one that selects the best remaining chunk k times
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, WORKSPACES, expected, id_list, run_alone, run_source_alone, select_best
from filtered_search import practice_answer
from filtered_search.solution import CHUNKS, K, filter_then_rank, ids, in_workspace, rank_then_filter, top_k


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_ten_chunks_in_three_workspaces(self):
        self.assertEqual((len(CHUNKS), K), (10, 3))
        self.assertEqual(len(set(id_list(CHUNKS))), 10, "every id is different")
        self.assertEqual(len({chunk["score"] for chunk in CHUNKS}), 10, "no two scores are equal")
        self.assertEqual([len(in_workspace(CHUNKS, name)) for name in WORKSPACES], [4, 4, 2])
        for chunk in CHUNKS:
            self.assertEqual(chunk["id"][0], chunk["workspace"][0], "an id starts with the first letter of its workspace")

    def test_top_k_ranks_by_score_and_breaks_ties_by_id(self):
        self.assertEqual(id_list(top_k(CHUNKS, 10)), ["g3", "g1", "a2", "i2", "a4", "g4", "a1", "i1", "a3", "g2"])
        self.assertEqual(id_list(top_k(CHUNKS, 3)), ["g3", "g1", "a2"])
        self.assertEqual(id_list(top_k(CHUNKS, 99)), id_list(top_k(CHUNKS, 10)), "asking for more than there is returns everything")
        tied = [{"id": "b", "workspace": "w", "score": 0.5}, {"id": "a", "workspace": "w", "score": 0.5}, {"id": "c", "workspace": "w", "score": 0.9}]
        self.assertEqual(id_list(top_k(tied, 3)), ["c", "a", "b"], "equal scores go by id, whatever the order of the index")
        self.assertEqual(id_list(top_k(tied[::-1], 2)), ["c", "a"])
        self.assertEqual(top_k([], 3), [])
        self.assertEqual(top_k(CHUNKS, 10), select_best(CHUNKS, 10))

    def test_in_workspace_keeps_the_original_order(self):
        self.assertEqual(id_list(in_workspace(CHUNKS, "acme")), ["a1", "a2", "a3", "a4"])
        self.assertEqual(id_list(in_workspace(CHUNKS, "initech")), ["i1", "i2"])
        self.assertEqual(in_workspace(CHUNKS, "nobody"), [])
        self.assertEqual(in_workspace(CHUNKS, "Acme"), [], "the comparison is exact")
        twins = [{"id": "x1", "workspace": "acme", "score": 0.5}, {"id": "x2", "workspace": "acme-eu", "score": 0.9}]
        self.assertEqual(id_list(in_workspace(twins, "acme")), ["x1"], "a longer name that starts the same way is another workspace")
        self.assertEqual(ids(filter_then_rank(twins, "acme", 3)), "x1")
        self.assertEqual(ids(rank_then_filter(twins, "acme-eu", 3)), "x2")

    def test_filtering_first_returns_the_best_of_the_workspace(self):
        self.assertEqual(ids(filter_then_rank(CHUNKS, "acme", K)), "a2 a4 a1")
        self.assertEqual(ids(filter_then_rank(CHUNKS, "globex", K)), "g3 g1 g4")
        self.assertEqual(ids(filter_then_rank(CHUNKS, "initech", K)), "i2 i1")
        self.assertEqual(ids(filter_then_rank(CHUNKS, "nobody", K)), "(none)")
        for name in WORKSPACES:
            for k in range(1, 6):
                self.assertEqual(filter_then_rank(CHUNKS, name, k), select_best(CHUNKS, k, name))

    def test_what_shipped_filters_the_overall_top_k(self):
        self.assertEqual(ids(rank_then_filter(CHUNKS, "acme", K)), "a2")
        self.assertEqual(ids(rank_then_filter(CHUNKS, "globex", K)), "g3 g1")
        self.assertEqual(ids(rank_then_filter(CHUNKS, "initech", K)), "(none)")
        self.assertEqual(ids(rank_then_filter(CHUNKS, "initech", 4)), "i2", "its best chunk ranks fourth")
        for name in WORKSPACES:
            self.assertEqual(rank_then_filter(CHUNKS, name, 10), filter_then_rank(CHUNKS, name, 10), "with k as large as the index the order of the steps stops mattering")

    def test_neither_order_returns_a_chunk_of_another_workspace(self):
        for search in (filter_then_rank, rank_then_filter):
            for name in WORKSPACES:
                for k in range(1, 11):
                    for chunk in search(CHUNKS, name, k):
                        self.assertEqual(chunk["workspace"], name)

    def test_invalid_inputs_are_rejected(self):
        for k in (0, -1):
            for call in (lambda: top_k(CHUNKS, k), lambda: filter_then_rank(CHUNKS, "acme", k), lambda: rank_then_filter(CHUNKS, "acme", k)):
                with self.assertRaises(ValueError) as caught:
                    call()
                self.assertEqual(str(caught.exception), "k must be at least 1")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(CHUNKS)
        top_k(CHUNKS, 4)
        filter_then_rank(CHUNKS, "acme", K)
        rank_then_filter(CHUNKS, "globex", K)
        practice_answer.overfetch_then_filter(CHUNKS, "initech", K, 2)
        self.assertEqual(CHUNKS, before, "sorted returns a new list, so the index keeps its order")
        self.assertEqual(ids([]), "(none)")
        self.assertEqual(ids(CHUNKS[:2]), "a1 a2")


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its overfetch_then_filter replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def overfetch_then_filter(chunks, workspace, k, factor):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: for acme with twice as many fetched, expected a2 a4; got a2\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_without_the_final_cut(self):
        uncut = '''def overfetch_then_filter(chunks, workspace, k, factor):
    return in_workspace(top_k(chunks, k * factor), workspace)'''
        result = run_source_alone(self.edited_starter(uncut))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: for acme with three times as many fetched, expected a2 a4 a1 and no more than 3; got a2 a4 a1 a3")
        self.assertEqual(result.stderr, "")

    def test_a_version_written_with_a_loop_also_prints_the_expected_output(self):
        looped = '''def overfetch_then_filter(chunks, workspace, k, factor):
    kept = []
    for chunk in top_k(chunks, k * factor):
        if chunk["workspace"] == workspace and len(kept) < k:
            kept.append(chunk)
    return kept'''
        result = run_source_alone(self.edited_starter(looped))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_fetches_more_then_filters_then_cuts(self):
        overfetch = practice_answer.overfetch_then_filter
        self.assertEqual(ids(overfetch(CHUNKS, "acme", K, 2)), "a2 a4")
        self.assertEqual(ids(overfetch(CHUNKS, "acme", K, 3)), "a2 a4 a1")
        self.assertEqual(ids(overfetch(CHUNKS, "initech", K, 2)), "i2")
        self.assertEqual(ids(overfetch(CHUNKS, "globex", K, 4)), "g3 g1 g4", "four are found and three are kept")
        for name in WORKSPACES:
            self.assertEqual(overfetch(CHUNKS, name, K, 1), rank_then_filter(CHUNKS, name, K), "a factor of 1 is what shipped")
            self.assertEqual(overfetch(CHUNKS, name, K, 4), filter_then_rank(CHUNKS, name, K), "fetching the whole index is filtering first")
        for factor in (0, -2):
            with self.assertRaises(ValueError) as caught:
                overfetch(CHUNKS, "acme", K, factor)
            self.assertEqual(str(caught.exception), "factor must be at least 1")
        with self.assertRaises(ValueError):
            overfetch(CHUNKS, "acme", 0, 2)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "# One query's similarity score"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def overfetch_then_filter"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, first, "def overfetch_then_filter"), segment(solution, first, 'if __name__ == "__main__":'),
                         "the practice runs on the same index with the same five functions")


FACTORS = (1, 2, 3, 4)


def derive_trace(chunks=CHUNKS, k=K, workspaces=WORKSPACES, factors=FACTORS):
    """Everything the animation needs, from the real functions: the ranking of
    the whole index, and for every workspace how many chunks it holds and what
    each order of the two steps returns; then the practice answer's results at
    every factor and the smallest factor that matches filtering first. The
    animation's JavaScript port must reproduce this exactly. The defaults are
    the lesson's own index; the figure's further inputs pass their own."""
    tried = []
    smallest = 0
    for factor in factors:
        results = {}
        complete = True
        for name in workspaces:
            found = practice_answer.overfetch_then_filter(chunks, name, k, factor)
            results[name] = id_list(found)
            complete = complete and found == filter_then_rank(chunks, name, k)
        tried.append({"factor": factor, "fetched": min(k * factor, len(chunks)), "results": results})
        if complete and smallest == 0:
            smallest = factor
    return {
        "k": k,
        "ranked": [{"id": chunk["id"], "workspace": chunk["workspace"], "score": chunk["score"]} for chunk in top_k(chunks, len(chunks))],
        "workspaces": [{"name": name, "available": len(in_workspace(chunks, name)),
                        "filterFirst": id_list(filter_then_rank(chunks, name, k)),
                        "shipped": id_list(rank_then_filter(chunks, name, k))} for name in workspaces],
        "practice": {"factors": tried, "smallest": smallest},
    }


# The figure's room, from filterModel.js: the canvas width, the ranking's id and
# workspace columns, and a character's width in ems for the room checks.
W, LEFT, ID_X, EM = 900, 28, 70, 0.62
ORDINAL_WORDS = 10   # the captions name ranks in words, first to tenth


def shown(names):
    """A list of ids as the figure prints it."""
    return " ".join(names) or "(none)"


def practice_line(focus, practice):
    """The practice line under the figure's table."""
    twice, thrice = practice["factors"][1], practice["factors"][2]
    return (f"practice: fetch {twice['fetched']}, then filter: {focus} gets {shown(twice['results'][focus])}. "
            f"fetch {thrice['fetched']}: {shown(thrice['results'][focus])}. smallest factor for every workspace: {practice['smallest']}")


def limits_broken(trace, data):
    """The limits refuse() in filterModel.js holds an index to, named in its
    order: each workspace listed once and every chunk's workspace listed; ids
    all different; scores whole hundredths above 0 and at most 1, all
    different; room for 11 rows and 4 workspaces above the practice line; ids
    and names that fit their columns, and the id the key repeats clear of the
    key's words; the workspace in focus keeping some of the best k; what
    shipped short for every workspace and leaving one with nothing that holds 2
    to k chunks; every rank a caption names tenth or better; factors 1 to 4,
    twice as many fetched still short for the focus, three times giving all k,
    some factor working for every workspace; and a practice line inside the
    canvas."""
    k, ranked, names, chunks = trace["k"], trace["ranked"], data["workspaces"], data["chunks"]
    workspaces = trace["workspaces"]
    focus = workspaces[0]
    starved = next((workspace for workspace in workspaces if not workspace["shipped"]), None)
    rank = {}
    for index, chunk in enumerate(ranked):
        rank.setdefault(chunk["id"], index)   # an id's first place, as findIndex finds it
    keyed = next((chunk for chunk in ranked if chunk["workspace"] != focus["name"]), ranked[0])["id"]
    twice, thrice = trace["practice"]["factors"][1], trace["practice"]["factors"][2]

    def wide(text, size):
        return len(text) * EM * size

    checks = [
        ("listed twice", len(set(names)) != len(names)),
        ("unlisted workspace", any(chunk["workspace"] not in names for chunk in chunks)),
        ("ids", len({chunk["id"] for chunk in chunks}) != len(chunks)),
        ("score range", any(not 0 < chunk["score"] <= 1 for chunk in chunks)),
        ("hundredths", any(abs(chunk["score"] * 100 - round(chunk["score"] * 100)) > 1e-9 for chunk in chunks)),
        ("tie", any(one["score"] == other["score"] for one, other in zip(ranked, ranked[1:]))),
        ("rows", len(ranked) > 11),
        ("workspaces", len(names) > 4),
        ("id width", any(ID_X + wide(chunk["id"], 12) + 4 > LEFT + 78 for chunk in chunks)),
        ("name width", any(LEFT + 78 + wide(name, 12) + 4 > LEFT + 196 - wide("0.00", 12) for name in names)),
        ("key id", 456 + wide(keyed, 12) + 4 > 482),
        ("focus keeps", not focus["shipped"]),
        ("short", any(len(workspace["shipped"]) >= len(workspace["filterFirst"]) for workspace in workspaces)),
        ("none starved", starved is None),
        ("starved holds", starved is not None and not 2 <= starved["available"] <= k),
        ("ordinal", any(rank[name] >= ORDINAL_WORDS for name in focus["filterFirst"] + (starved["filterFirst"] if starved else []))),
        ("factors", data["factors"] != [1, 2, 3, 4]),
        ("twice", len(twice["results"][focus["name"]]) == k),
        ("thrice", len(thrice["results"][focus["name"]]) < k),
        ("smallest", trace["practice"]["smallest"] == 0),
        ("practice line", LEFT + wide(practice_line(focus["name"], trace["practice"]), 10.5) + 4 > W),
    ]
    return [name for name, broken in checks if broken]


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on index.json and replays expected-trace.json;
    both are pinned to the lesson files here, so the picture cannot drift."""

    def test_index_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "index.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"chunks": CHUNKS, "k": K, "workspaces": WORKSPACES, "factors": list(FACTORS)})
        output = expected("expected-output.txt")
        for name in WORKSPACES:
            self.assertIn(f"\n{name} ", output, "the fixture's workspaces are the ones the solution prints")

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual([chunk["id"] for chunk in trace["ranked"]], ["g3", "g1", "a2", "i2", "a4", "g4", "a1", "i1", "a3", "g2"])
        self.assertEqual([(w["name"], w["available"], w["filterFirst"], w["shipped"]) for w in trace["workspaces"]],
                         [("acme", 4, ["a2", "a4", "a1"], ["a2"]), ("globex", 4, ["g3", "g1", "g4"], ["g3", "g1"]), ("initech", 2, ["i2", "i1"], [])])
        self.assertEqual(trace["practice"]["smallest"], 3)
        self.assertEqual(trace["practice"]["factors"][1], {"factor": 2, "fetched": 6, "results": {"acme": ["a2", "a4"], "globex": ["g3", "g1", "g4"], "initech": ["i2"]}})

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further indexes. Their traces
        are what the real functions give, checked again against repeated
        selection of the best remaining chunk, and each limit refuse() holds an
        index to is tested at its edge."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))

        def derive(data):
            return derive_trace(data["chunks"], data["k"], data["workspaces"], tuple(data["factors"]))

        derived = [derive(data) for data in inputs]
        self.assertEqual(traces, derived)
        own = {"chunks": CHUNKS, "k": K, "workspaces": WORKSPACES, "factors": list(FACTORS)}
        runs = [(own, derive_trace())] + list(zip(inputs, derived))
        for data, trace in runs:
            self.assertEqual(limits_broken(trace, data), [])
            chunks, k = data["chunks"], data["k"]
            self.assertEqual([chunk["id"] for chunk in trace["ranked"]], id_list(select_best(chunks, len(chunks))))
            for workspace in trace["workspaces"]:
                name = workspace["name"]
                self.assertEqual(workspace["filterFirst"], id_list(select_best(chunks, k, name)))
                self.assertEqual(workspace["shipped"], [chunk["id"] for chunk in select_best(chunks, k) if chunk["workspace"] == name])
                self.assertEqual(workspace["available"], sum(chunk["workspace"] == name for chunk in chunks))
            for entry in trace["practice"]["factors"]:
                fetched = select_best(chunks, k * entry["factor"])
                self.assertEqual(entry["fetched"], len(fetched))
                for name in data["workspaces"]:
                    self.assertEqual(entry["results"][name], [chunk["id"] for chunk in fetched if chunk["workspace"] == name][:k])
            complete = [entry["factor"] for entry in trace["practice"]["factors"]
                        if all(entry["results"][w["name"]] == w["filterFirst"] for w in trace["workspaces"])]
            self.assertEqual(trace["practice"]["smallest"], complete[0])
        harbor, cobalt = derived
        self.assertEqual([chunk["id"] for chunk in harbor["ranked"]], ["h3", "l2", "h1", "n1", "q2", "h4", "q3", "n2", "h2", "q1", "l1"])
        self.assertEqual([(w["name"], w["available"], w["filterFirst"], w["shipped"]) for w in harbor["workspaces"]],
                         [("harbor", 4, ["h3", "h1", "h4", "h2"], ["h3", "h1"]), ("lumen", 2, ["l2", "l1"], ["l2"]),
                          ("nimbus", 2, ["n1", "n2"], ["n1"]), ("quarry", 3, ["q2", "q3", "q1"], [])])
        self.assertEqual([(entry["fetched"], entry["results"]["harbor"]) for entry in harbor["practice"]["factors"]],
                         [(4, ["h3", "h1"]), (8, ["h3", "h1", "h4"]), (11, ["h3", "h1", "h4", "h2"]), (11, ["h3", "h1", "h4", "h2"])])
        self.assertEqual([chunk["id"] for chunk in cobalt["ranked"]], ["e2", "c1", "w2", "e1", "c3", "e3", "w1", "c2"])
        self.assertEqual([(w["name"], w["available"], w["filterFirst"], w["shipped"]) for w in cobalt["workspaces"]],
                         [("cobalt", 3, ["c1", "c3"], ["c1"]), ("willow", 2, ["w2", "w1"], []), ("ember", 3, ["e2", "e1"], ["e2"])])
        self.assertEqual([(entry["fetched"], entry["results"]["willow"]) for entry in cobalt["practice"]["factors"]],
                         [(2, []), (4, ["w2"]), (6, ["w2"]), (8, ["w2", "w1"])], "willow's second chunk ranks seventh, so only fetching 8 finds it")
        self.assertEqual([(trace["k"], len(trace["ranked"]), len(data["workspaces"]), trace["practice"]["smallest"]) for data, trace in runs],
                         [(3, 10, 3, 3), (4, 11, 4, 3), (2, 8, 3, 4)])
        starved = [next(w for w in trace["workspaces"] if not w["shipped"]) for _, trace in runs]
        self.assertEqual([(w["name"], w["available"], [x["name"] for x in trace["workspaces"]].index(w["name"])) for (_, trace), w in zip(runs, starved)],
                         [("initech", 2, 2), ("quarry", 3, 3), ("willow", 2, 1)], "two chunks, then three; listed last, then not")
        dropped = [[chunk for chunk in trace["ranked"][:trace["k"]] if chunk["workspace"] != trace["workspaces"][0]["name"]] for _, trace in runs]
        self.assertEqual([([chunk["id"] for chunk in one], len({chunk["workspace"] for chunk in one})) for one in dropped],
                         [(["g3", "g1"], 1), (["l2", "n1"], 2), (["e2"], 1)], "two dropped from one other workspace, two from two, one")

        def changed(index, change=None):
            data = copy.deepcopy(inputs[index])
            if change:
                change(data)
            return data

        def broken_after(index, change=None):
            data = changed(index, change)
            return limits_broken(derive(data), data)

        def score(id_, value):
            def change(data):
                next(chunk for chunk in data["chunks"] if chunk["id"] == id_)["score"] = value
            return change

        def rename(id_, new):
            def change(data):
                next(chunk for chunk in data["chunks"] if chunk["id"] == id_)["id"] = new
            return change

        def move(id_, workspace, listed=False):
            def change(data):
                next(chunk for chunk in data["chunks"] if chunk["id"] == id_)["workspace"] = workspace
                if listed:
                    data["workspaces"].append(workspace)
            return change

        def rename_workspace(old, new):
            def change(data):
                data["workspaces"] = [new if name == old else name for name in data["workspaces"]]
                for chunk in data["chunks"]:
                    if chunk["workspace"] == old:
                        chunk["workspace"] = new
            return change

        def both(*changes):
            def change(data):
                for one in changes:
                    one(data)
            return change

        def add(id_, workspace, value):
            return lambda data: data["chunks"].append({"id": id_, "workspace": workspace, "score": value})

        def drop(id_):
            def change(data):
                data["chunks"] = [chunk for chunk in data["chunks"] if chunk["id"] != id_]
            return change

        self.assertEqual(broken_after(0), [])
        self.assertEqual(broken_after(1), [])
        self.assertEqual(broken_after(1, lambda data: data["workspaces"].append("cobalt")), ["listed twice"])
        self.assertEqual(broken_after(0, move("q3", "lumen")), [])
        self.assertEqual(broken_after(0, move("q3", "zephyr")), ["unlisted workspace"])
        self.assertEqual(broken_after(0, rename("q3", "q4")), [])
        self.assertEqual(broken_after(0, rename("q3", "q1")), ["ids"])
        self.assertEqual(broken_after(0, score("l1", 0.01)), [])
        self.assertEqual(broken_after(0, score("l1", 0.0)), ["score range"])
        self.assertEqual(broken_after(0, score("h3", 1.0)), [])
        self.assertEqual(broken_after(0, score("h3", 1.01)), ["score range"])
        self.assertEqual(broken_after(0, score("l1", 0.22)), [])
        self.assertEqual(broken_after(0, score("l1", 0.215)), ["hundredths"])
        self.assertEqual(broken_after(0, score("q3", 0.69)), [])
        self.assertEqual(broken_after(0, score("q3", 0.7)), ["tie"], "level with h4")
        # Input 2 has the eleven rows there is room for.
        self.assertEqual(broken_after(0, add("l3", "lumen", 0.1)), ["rows"])
        self.assertEqual(broken_after(1, move("e3", "zephyr", listed=True)), [], "four workspaces fit")
        self.assertEqual(broken_after(0, move("q3", "zephyr", listed=True)), ["workspaces"])
        self.assertEqual(broken_after(0, rename("q3", "q333")), [])
        self.assertEqual(broken_after(0, rename("q3", "q3333")), ["id width"])
        self.assertEqual(broken_after(0, rename_workspace("lumen", "observatory")), [])
        self.assertEqual(broken_after(0, rename_workspace("lumen", "planetariums")), ["name width"])
        # The key repeats the first chunk of another workspace in the ranking, l2 in input 2.
        self.assertEqual(broken_after(0, rename("l2", "l9")), [])
        self.assertEqual(broken_after(0, rename("l2", "l22")), ["key id"])
        # Without c2, cobalt holds the 2 a search returns; w2 at 0.79 is the edge of the best 2.
        self.assertEqual(broken_after(1, both(drop("c2"), score("c1", 0.8))), [])
        self.assertEqual(broken_after(1, both(drop("c2"), score("c1", 0.78))), ["focus keeps"])
        # lumen's second chunk, l1, ranks eleventh, outside the best 4: without it what shipped returns all lumen has.
        self.assertEqual(broken_after(0, drop("l1")), ["short"])
        # q2 at 0.76 is fifth: below it h1 leaves the best 4 with one chunk of each workspace.
        self.assertEqual(broken_after(0, score("h1", 0.77)), [])
        self.assertEqual(broken_after(0, score("h1", 0.75)), ["none starved"])
        # willow holds 2 chunks, the fewest "they rank" can name and the k = 2 a search returns; quarry's 3 lie between.
        self.assertEqual(broken_after(1, drop("w1")), ["starved holds"])
        self.assertEqual(broken_after(1, add("w3", "willow", 0.45)), ["starved holds"])
        # q1 at 0.33 ranks tenth.
        self.assertEqual(broken_after(0, score("l1", 0.32)), [])
        self.assertEqual(broken_after(0, score("l1", 0.34)), ["ordinal"])
        self.assertEqual(broken_after(0, lambda data: data.update(factors=[1, 2, 3])), ["factors"])
        # e1 at 0.73 is fourth, the last chunk twice as many fetched reach; w1 at 0.51 is seventh.
        self.assertEqual(broken_after(1, score("c3", 0.72)), [])
        self.assertEqual(broken_after(1, score("c3", 0.74)), ["twice"])
        self.assertEqual(broken_after(1, score("c3", 0.52)), [])
        self.assertEqual(broken_after(1, score("c3", 0.5)), ["thrice"])
        # With e4 at 0.45, c2 at 0.42 is eighth, the last chunk four times as many fetched reach.
        self.assertEqual(broken_after(1, both(add("e4", "ember", 0.45), score("w1", 0.44))), [])
        self.assertEqual(broken_after(1, both(add("e4", "ember", 0.45), score("w1", 0.4))), ["smallest"])
        # harbor renamed to eleven characters and its ids to four: the practice line is 133 characters, the most that fit.
        longer = both(rename_workspace("harbor", "harborfront"), rename("h1", "hf01"), rename("h3", "hf03"), rename("h4", "hf04"))
        for last, length, broken in (("hf2", 133, []), ("hf02", 134, ["practice line"])):
            data = changed(0, both(longer, rename("h2", last)))
            trace = derive(data)
            self.assertEqual(len(practice_line("harborfront", trace["practice"])), length)
            self.assertEqual(limits_broken(trace, data), broken)


if __name__ == "__main__":
    unittest.main()

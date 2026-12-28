"""The functions of the lesson on a seeded help center.

The worked example has six pages and one query. Here its functions score 300
queries of three kinds over 250 pages, so that each way of treating a title
shows what it gets right and what it loses: the title once, as shipped; the
title several times, which is the rule; the title alone and the body alone;
two scores that are added; and one text with its length switched off. The
pages are made up, and lesson_support.py says how. After them come checks of
the formula on texts made for the purpose, and of the fixtures that the
animation runs on and is held against."""
import collections
import json
import math
import random
import unittest

from lesson_support import APART, FIXTURES, RUN, WEIGHTS, kind_of, measured, one, practice_measured, second, world
from trace_support import BY_HAND, SMALL, WEIGHT_SETS, derive_scoring, derive_trace
from title_weight import practice_answer, solution, starter
from title_weight.solution import PAGES, QUERY, WEIGHT, scored, scores, text_of

LOG2 = math.log(2)


def weighted_counts(query, pages, weight, k=1.2, b=0.75):
    """The rule once more, with no text written: a word of the title counts weight times and a word of the body
    once, the length of a page is counted the same way, and one formula makes a score of the counts."""
    titles = [collections.Counter(page["title"].lower().split()) for page in pages]
    bodies = [collections.Counter(page["body"].lower().split()) for page in pages]
    lengths = [weight * sum(title.values()) + sum(body.values()) for title, body in zip(titles, bodies)]
    mean = sum(lengths) / len(lengths)
    found = [0.0] * len(pages)
    for word in set(query.lower().split()):
        having = sum(1 for title, body in zip(titles, bodies) if (weight > 0 and title[word]) or body[word])
        rare = math.log(1 + (len(pages) - having + 0.5) / (having + 0.5))
        for place, (title, body) in enumerate(zip(titles, bodies)):
            count = weight * title[word] + body[word]
            if count:
                found[place] += rare * count * (k + 1) / (count + k * (1 - b + b * lengths[place] / mean))
    return found


class TheSeededHelpCenter(unittest.TestCase):
    def test_the_help_center_has_long_manuals_short_notes_and_very_long_index_pages(self):
        pages, queries, tagged = world()
        words = [page["body"].split() for page in pages]
        kinds = [kind_of(place) for place in range(len(pages))]
        lengths = {kind: [len(one) for one, what in zip(words, kinds) if what == kind] for kind in ("manual", "note", "index")}
        self.assertEqual([len(pages), {kind: len(found) for kind, found in lengths.items()}, {kind: [min(found), sum(found) // len(found), max(found)] for kind, found in lengths.items()}, sorted(collections.Counter(len(page["title"].split()) for page in pages).items()),
                          sum(1 for page in pages if "tags" in page), all(page["tags"] == f"s{place}" and page["tags"] not in page["title"].split() + words[place] for place, page in enumerate(pages[:60])),
                          sum(1 for page in pages[60:240] if page["title"].startswith("t")), sum(1 for one in words[60:240] if any(word.startswith("s") for word in one))],
                         [250, {"manual": 60, "note": 180, "index": 10}, {"manual": [129, 216, 304], "note": [27, 45, 69], "index": [350, 427, 547]}, [(2, 60), (3, 190)], 60, True, 33, 76],
                         "a manual has 216 words on average, a note 45 and an index page 427; every manual has a tag that stands nowhere else on it; 33 notes have the word of a topic in their own title, and 76 use a tag")

    def test_the_queries_are_of_three_kinds_and_each_has_a_page_that_is_wanted(self):
        pages, queries, tagged = world()
        words = [set(page["body"].split()) for page in pages]
        kinds = collections.Counter(kind for query, wanted, kind in queries)
        listed = 0
        for query, wanted, kind in queries:
            asked = query.split()
            if kind == "title":
                self.assertEqual([len(wanted), pages[wanted[0]]["title"], kind_of(wanted[0])], [1, query, "manual"])
            elif kind == "detail":
                self.assertEqual([len(wanted), kind_of(wanted[0]), [place for place, one in enumerate(words) if asked[0] in one], [place for place, one in enumerate(words) if asked[1] in one]], [1, "manual", list(wanted), list(wanted)])
                self.assertEqual([word for page in pages for word in page["title"].split() if word in asked], [])
            else:
                self.assertEqual([{kind_of(place) for place in wanted}, list(wanted)], [{"note"}, [place for place in range(60, 240) if asked[0] in words[place] and asked[1] in words[place]]])
                self.assertEqual([place for place in range(60) if asked[0] in words[place] and asked[1] in words[place]], [], "no manual has the words of two topics")
                self.assertEqual([sorted(pages[int(word[1:])]["title"].split()[0] for word in asked)], [sorted(asked)], "each word is the first word of the title of a manual")
                listed += any(asked[0] in words[place] and asked[1] in words[place] for place in range(240, 250))
        self.assertEqual([len(queries), dict(kinds), len({query for query, wanted, kind in queries}), sum(1 for query, wanted, kind in queries if len(wanted) > 1), listed, len(tagged), len({query for query, wanted, kind in tagged}),
                          all(pages[wanted[0]]["tags"] == query for query, wanted, kind in tagged), sum(1 for query, wanted, kind in tagged if not any(query in one for one in words))],
                         [300, {"title": 174, "detail": 60, "pair": 66}, 148, 13, 48, 60, 40, True, 16],
                         "174 queries are the title of a manual, 60 are its two words of detail, and 66 are the words of two topics from a note about both, for 48 of which an index page lists both words as well; of the 60 tag queries 16 ask with a tag that "
                         "no note uses")

    def test_the_help_center_is_the_same_on_every_run_and_another_seed_gives_another(self):
        self.assertEqual(world.__wrapped__(RUN["seed"]), world())
        self.assertNotEqual(world(RUN["seed"] + 1)[0][0], world()[0][0])
        self.assertEqual([RUN, WEIGHTS, APART], [{"seed": 16201, "topics": 60, "notes": 180, "indexes": 10, "queries": 300, "tag_queries": 60}, (1, 2, 5, 10, 15, 30, 50), (0.5, 1.0, 2.0)])

    def test_as_shipped_the_manual_comes_first_for_26_of_174_queries_that_are_its_title(self):
        found = measured()
        self.assertEqual(found[1], {"title": [26, 174, {"note": 148}], "detail": [60, 60, {}], "pair": [66, 66, {}]},
                         "with the title once in the text a note comes first for 148 of the 174 queries that are the title of a manual; the other kinds of query are all right")
        self.assertEqual(found["body"], {"title": [16, 174, {"note": 158}], "detail": [60, 60, {}], "pair": [66, 66, {}]}, "without the title the manual comes first for 16: the title once is worth ten more")

    def test_with_the_rule_a_weight_of_10_puts_a_wanted_page_first_for_all_300_queries(self):
        found = measured()
        self.assertEqual([found[weight]["title"] for weight in (2, 5, 10)], [[32, 174, {"note": 142}], [131, 174, {"note": 43}], [174, 174, {}]], "a weight of 2 gains six queries, the 5 of the worked example is right for 131 of 174, and 10 for all")
        self.assertEqual([[found[weight][kind][0] for kind in ("detail", "pair")] for weight in (2, 5, 10)], [[60, 66]] * 3, "up to a weight of 10 no query of another kind is lost")
        self.assertEqual([sum(cell[0] for cell in found[weight].values()) for weight in WEIGHTS], [152, 158, 257, 300, 298, 295, 286])

    def test_a_weight_that_is_too_heavy_loses_queries_that_name_two_topics(self):
        found = measured()
        self.assertEqual([found[weight]["pair"] for weight in (15, 30, 50)], [[64, 66, {"manual": 1, "index": 1}], [61, 66, {"note": 2, "manual": 2, "index": 1}], [52, 66, {"index": 5, "note": 5, "manual": 4}]],
                         "from a weight of 15 on, a page that has one of the two words in its title, or an index page, begins to pass the note about both")
        self.assertEqual([[found[weight][kind][0] for kind in ("title", "detail")] for weight in (15, 30, 50)], [[174, 60]] * 3)

    def test_the_title_alone_finds_nothing_for_a_query_whose_words_stand_in_no_title(self):
        found = measured()
        self.assertEqual(found["title"], {"title": [174, 174, {}], "detail": [0, 60, {"nothing": 60}], "pair": [0, 66, {"manual": 66}]},
                         "scored by their titles alone, the manuals are right for every query that is a title, no page is found for the 60 queries of detail, and a manual with one of the two words comes first for all 66 queries of two topics")

    def test_two_scores_that_are_added_have_no_weight_that_is_right_for_both_kinds(self):
        found = measured()
        self.assertEqual([found[("apart", weight)] for weight in APART],
                         [{"title": [140, 174, {"note": 34}], "detail": [60, 60, {}], "pair": [64, 66, {"manual": 2}]}, {"title": [174, 174, {}], "detail": [60, 60, {}], "pair": [26, 66, {"manual": 34, "note": 6}]},
                          {"title": [174, 174, {}], "detail": [60, 60, {}], "pair": [11, 66, {"manual": 53, "note": 2}]}],
                         "the title scored among the titles and the body among the bodies, and the two added: at half weight 34 queries that are a title are still lost, and at the weight that gets all of them a manual with one word in its title passes the "
                         "note about both for 34 of the 66 queries of two topics")
        self.assertEqual([sum(cell[0] for cell in found[("apart", weight)].values()) for weight in APART], [264, 260, 245])

    def test_one_text_with_its_length_switched_off_gives_the_queries_of_two_topics_to_the_index_pages(self):
        found = measured()
        self.assertEqual(found["no length"], {"title": [174, 174, {}], "detail": [60, 60, {}], "pair": [19, 66, {"index": 47}]},
                         "with no length held against a text the manual is first for every query that is its title, and an index page, which has every word several times, is first for 47 of the 66 queries of two topics")

    def test_the_rule_is_a_count_in_which_a_word_of_the_title_counts_several_times(self):
        pages, queries, tagged = world()
        pages = list(pages)
        checked = 0
        for query, wanted, kind in queries[:45]:
            for weight in (1, 5, 10):
                first = solution.scored(query, pages, weight)
                again = weighted_counts(query, pages, weight)
                for value, other in zip(first, again):
                    self.assertAlmostEqual(value, other, places=10)
                checked += 1
        self.assertEqual(checked, 135)
        for weight in (0, 1, 2, 5, 9):
            for value, other in zip(solution.scored(solution.QUERY, solution.PAGES, weight), weighted_counts(solution.QUERY, solution.PAGES, weight)):
                self.assertAlmostEqual(value, other, places=12)

    def test_another_seed_gives_the_same_picture(self):
        found = measured(RUN["seed"] + 1, (1, 10), False)
        self.assertEqual([found[1], found[10]], [{"title": [21, 173, {"note": 152}], "detail": [61, 61, {}], "pair": [66, 66, {}]}, {"title": [170, 173, {"note": 3}], "detail": [61, 61, {}], "pair": [66, 66, {}]}],
                         "with other pages and other queries a weight of 10 is right for 170 of 173 queries that are a title, where the title once is right for 21")

    def test_practice_the_tags_must_be_read_and_must_have_a_weight(self):
        found = practice_measured()
        self.assertEqual([found["shipped"], found[1], found[3], found[5], found[10]],
                         [{"tag": [0, 60, {"note": 44, "nothing": 16}]}, {"tag": [16, 60, {"note": 44}]}, {"tag": [53, 60, {"note": 7}]}, {"tag": [60, 60, {}]}, {"tag": [60, 60, {}]}],
                         "as shipped the tags are not read: for 16 of the 60 tag queries no page is found, and for 44 a note that uses the word comes first; with the tags written once the manual is first only for those 16, with a weight of 3 for 53, and "
                         "from 5 on for all")
        self.assertEqual(found["all"], {"title": [174, 174, {}], "detail": [60, 60, {}], "pair": [66, 66, {}]}, "with the tags at the weight of the title the 300 other queries are all still right")
        pages, queries, tagged = world()
        for query, wanted, kind in queries[:20]:
            self.assertEqual(practice_answer.scored(query, list(pages), {"title": 10, "body": 1}), solution.scored(query, list(pages), 10))


class TheFormula(unittest.TestCase):
    def test_scores_agree_with_a_second_calculation_written_another_way(self):
        rng = random.Random(1620)
        cases = [(QUERY, [text_of(page, weight) for page in PAGES]) for weight in (1, 2, 5, 40)] + [(case[0], case[1]) for case in BY_HAND if case[1]]
        for _ in range(60):
            texts = [" ".join(rng.choices("abcdef", k=rng.randint(0, 12))) for _ in range(rng.randint(1, 7))]
            cases.append((" ".join(rng.choices("abcdefg", k=rng.randint(1, 4))), texts))
        checked = 0
        for query, texts in cases:
            if not "".join(texts).split():
                continue
            for k, b in ((1.2, 0.75), (2.0, 0.0), (0.5, 1.0)):
                found = scores(query, texts, k, b)
                for value, wanted in zip(found, second(query, texts, k, b)):
                    self.assertAlmostEqual(value, wanted, places=11, msg=(query, texts, k, b))
                checked += len(found)
        self.assertGreater(checked, 900)

    def test_a_word_adds_less_each_time_it_comes_again_and_never_passes_a_ceiling(self):
        texts = [" ".join(["a"] * count + ["f"] * (60 - count)) for count in range(0, 61)] + ["f " * 60] * 60
        found = scores("a", texts)
        rare = math.log(1 + (121 - 60 + 0.5) / (60 + 0.5))
        steps = [later - earlier for earlier, later in zip(found[:61], found[1:61])]
        self.assertEqual([found[0], all(step > 0 for step in steps), all(later < earlier for earlier, later in zip(steps, steps[1:])), all(value < 2.2 * rare for value in found), round(found[1] / rare, 6), round(found[60] / rare, 6), round(2.2 * 60 / 61.2, 6)],
                         [0.0, True, True, True, 1.0, 2.156863, 2.156863],
                         "in texts of one length a word that comes once adds its whole weight, each time it comes again adds less than the time before, and sixty times add less than 2.2 times the weight")

    def test_the_table_of_the_page_is_what_one_word_adds_in_a_text_of_mean_length_and_in_one_twice_as_long(self):
        rare = math.log(1 + 1.5 / 2.5)
        table = []
        for count in (1, 2, 6):
            texts = [" ".join(["a"] * count + ["f"] * (6 - count)), " ".join(["a"] * count + ["f"] * (12 - count)), ""]
            found = scores("a", texts)
            table.append([f"{found[0] / rare:.2f}", f"{found[1] / rare:.2f}"])
            self.assertAlmostEqual(found[0] / rare, one(count, 1), places=12)
            self.assertAlmostEqual(found[1] / rare, one(count, 2), places=12)
        self.assertEqual([table, f"{LOG2:.2f}", [f"{one(count, 1):.4f}" for count in (1, 2, 6)], [f"{one(count, 2):.4f}" for count in (1, 2, 6)], f"{one(10 ** 9, 2):.2f}"],
                         [[["1.00", "0.71"], ["1.38", "1.07"], ["1.83", "1.63"]], "0.69", ["1.0000", "1.3750", "1.8333"], ["0.7097", "1.0732", "1.6296"], "2.20"],
                         "of three texts with 6, 12 and no words the first has the mean length and the second twice that: a word that comes once adds its whole worth in the first and 0.71 of it in the second, and no count adds 2.2 times the worth")

    def test_a_longer_text_scores_less_for_the_same_count_unless_length_is_switched_off(self):
        texts = [" ".join(["a"] + ["f"] * extra) for extra in (0, 1, 5, 20, 80)]
        found = scores("a", texts + ["f"])
        flat = scores("a", texts + ["f"], 1.2, 0.0)
        self.assertEqual([all(later < earlier for earlier, later in zip(found[:5], found[1:5])), len(set(round(value, 12) for value in flat[:5])), round(flat[0] / math.log(1 + 1.5 / 5.5), 12), found[5], flat[5]], [True, 1, 1.0, 0.0, 0.0])
        mean = (1 + 2 + 6 + 21 + 81 + 1) / 6
        for value, length in zip(found, (1, 2, 6, 21, 81)):
            self.assertAlmostEqual(value, math.log(1 + 1.5 / 5.5) * one(1, length / mean), places=12)

    def test_scoring_fixture_is_what_the_lesson_files_give_for_other_texts_and_pages(self):
        data = json.loads((FIXTURES / "scoring.json").read_text(encoding="utf-8"))
        self.assertEqual(data, json.loads(json.dumps(derive_scoring())))
        self.assertEqual(data["turns"]["firsts"], ["refund 0", "refund 3"] + ["policy 1"] * 7, "on four small pages the first page changes twice as the weight grows from 1 to 3")
        self.assertEqual([len(data["texts"]), len(BY_HAND), len(data["small"]), len(SMALL), len(WEIGHT_SETS), len(data["pages"]), len(data["queries"]), len(data["practice"]),
                          sum(1 for row in data["queries"][:12] if row["1"]["first"][0] == row["query"]), sum(1 for row in data["queries"][:12] if row["10"]["first"][0] == row["query"]),
                          sum(1 for row in data["small"] for weight, text in row["weights"] if isinstance(text, dict)), sum(1 for row in data["small"] for weights, shipped, answer in row["fields"] if isinstance(answer, dict)),
                          (FIXTURES / "scoring.json").read_bytes().isascii()],
                         [26, 26, 8, 8, 9, 36, 40, 9, 7, 12, 10, 0, True],
                         "the fixture holds 26 queries with texts made by hand, 8 small pages with the text that each version writes for several weights, and 36 seeded pages with 40 queries: with a weight of 10 the page whose title is asked for comes "
                         "first for all 12 title queries, and with a weight of 1 for 7")

    def test_no_printed_score_is_near_a_rounding_edge_and_no_two_pages_are_near_a_tie(self):
        for values in (scored(QUERY, PAGES, 1), scored(QUERY, PAGES), practice_answer.scored(practice_answer.QUERY, practice_answer.PAGES)):
            for value in values:
                self.assertGreater(abs(value * 100 % 1 - 0.5), 0.05, value)
            placed = sorted(value for value in values if value)
            self.assertGreater(min(later - earlier for earlier, later in zip(placed, placed[1:])), 0.02)
        light = scored(QUERY, PAGES, 2)
        self.assertGreater(light[1] - light[0], 0.19)

    def test_pages_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "pages.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"query": QUERY, "weight": WEIGHT, "pages": PAGES, "practice": {"query": starter.QUERY, "weights": starter.WEIGHTS, "pages": starter.PAGES}})
        self.assertEqual([starter.PAGES, starter.QUERY, starter.WEIGHTS, list(starter.WEIGHTS), [{"title": page["title"], "body": page["body"]} for page in starter.PAGES[:6]], sorted(starter.PAGES[6]), [page.get("tags") for page in starter.PAGES]],
                         [practice_answer.PAGES, QUERY, practice_answer.WEIGHTS, ["title", "body", "tags"], PAGES, ["body", "tags", "title"], ["returns money", "orders", None, "data", "parcel", None, "refund returns"]],
                         "the practice files have the six pages of the worked example, tags on four of them, and a seventh page whose tags have a word of the query")
        self.assertEqual(starter.WEIGHTS, {"title": 5, "body": 1, "tags": 3})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        self.assertEqual(trace, json.loads(json.dumps(derive_trace())))
        self.assertEqual([trace["query"], trace["weight"], [[row["title"], row["shipped"]["matches"], row["shipped"]["words"], row["rule"]["matches"], row["rule"]["words"]] for row in trace["pages"]], trace["shipped"][:3], trace["rule"][:3], trace["firsts"],
                          trace["practice"]["weights"], trace["practice"]["shipped"]["place"], trace["practice"]["shipped"]["matches"], trace["practice"]["shipped"]["words"], trace["practice"]["answer"]["place"], trace["practice"]["answer"]["matches"],
                          trace["practice"]["answer"]["words"], trace["practice"]["answer"]["score"], trace["pages"][0]["rule"]["score"], trace["pages"][1]["shipped"]["score"]],
                         ["refund policy", 5, [["Refund policy", 4, 61, 12, 69], ["Order status", 3, 15, 3, 23], ["Gift cards", 1, 9, 1, 17], ["Privacy policy", 2, 28, 6, 36], ["Shipping times", 0, 20, 0, 28], ["Contact us", 0, 12, 0, 20]],
                          ["Order status", "Refund policy", "Gift cards"], ["Refund policy", "Order status", "Privacy policy"], ["Order status", "Order status", "Refund policy", "Refund policy", "Refund policy"], {"title": 5, "body": 1, "tags": 3}, 7, 0, 36, 4, 3, 42,
                          0.87128381, 2.22330722, 1.88735474])


if __name__ == "__main__":
    unittest.main()

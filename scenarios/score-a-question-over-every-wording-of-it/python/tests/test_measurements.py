"""The functions of the worked example on a seeded test set, and the files
that the lesson page and its animation read.

lesson_support.py says how the test set is made: 400 questions in five
wordings each, the first of them the team's own, answered by two models. One
model was tuned on examples in the phrasing of the team. A way of scoring is
measured by the model that it puts ahead and by how far. Each measured share
is held against a count of the same marks."""
import json
import unittest

import trace_support
from lesson_support import FIXTURES, RUN, graded, measured, one_each, team_only
from trace_support import percent
from wordings import practice_answer, starter
from wordings.solution import RESULTS, ahead, by_wording, every_wording, first_wording


class TheTestSet(unittest.TestCase):
    def test_the_test_set_has_400_questions_in_five_wordings_for_two_models(self):
        marks = graded()
        self.assertEqual([list(marks), [len(rows) for rows in marks.values()], {len(row) for rows in marks.values() for row in rows}, {mark for rows in marks.values() for row in rows for mark in row}, [sum(sum(row) for row in rows) for rows in marks.values()],
                          [name for name, skill, bonus, moved in RUN["models"]], [bonus for name, skill, bonus, moved in RUN["models"]]],
                         [["A", "B"], [400, 400], {5}, {0, 1}, [1536, 1255], ["A", "B"], [0.0, 1.4]],
                         "two models, each marked on 400 questions in 5 wordings: A has 1,536 of 2,000 answers right and B 1,255; only B gains from the wording of the team")

    def test_the_test_set_is_the_same_every_time_and_another_seed_gives_another(self):
        graded.cache_clear()
        first = graded()
        graded.cache_clear()
        self.assertEqual(first, graded())
        self.assertNotEqual(first["A"][:20], graded(17502)["A"][:20])

    def test_model_b_is_better_on_the_wording_of_the_team_and_worse_on_those_of_users(self):
        found = measured()
        self.assertEqual([[percent(share) for share in found[name]["by"]] for name in found] + [[round(share * 400) for share in found[name]["by"]] for name in found] + [min(found["A"]["by"]) > max(found["B"]["by"][1:]), found["B"]["by"][0] > max(found["A"]["by"])],
                         [["77.5%", "76.0%", "77.0%", "77.0%", "76.5%"], ["88.0%", "55.2%", "57.5%", "57.2%", "55.8%"], [310, 304, 308, 308, 306], [352, 221, 230, 229, 223], True, True],
                         "A answers between 304 and 310 of the 400 questions in each wording; B answers 352 in the wording of the team and between 221 and 230 in each wording of a user")


class Measured(unittest.TestCase):
    def test_as_shipped_model_b_is_ahead_by_42_questions(self):
        found, other = measured(), measured(17502)
        shipped = {name: found[name]["first"] for name in found}
        self.assertEqual([ahead(shipped), [round(share * 400) for share in shipped.values()], [percent(share) for share in shipped.values()], [sum(row[0] for row in rows) for rows in graded().values()], ahead({name: other[name]["first"] for name in other}),
                          [round(other[name]["first"] * 400) for name in other]],
                         ["B", [310, 352], ["77.5%", "88.0%"], [310, 352], "B", [307, 338]],
                         "on the first wording, the one the team wrote, B answers 352 of 400 questions and A 310: as shipped B is ahead by 42 questions, and on another seed by 31")

    def test_with_the_rule_model_a_is_ahead_and_holds_239_questions_where_b_holds_97(self):
        found, other = measured(), measured(17502)
        ruled = {name: found[name]["all"] for name in found}
        held = {name: found[name]["held"] for name in found}
        self.assertEqual([ahead(ruled), ahead(held), [round(share * 2000) for share in ruled.values()], [percent(share) for share in ruled.values()], [round(share * 400) for share in held.values()], [percent(share) for share in held.values()],
                          [sum(all(row) for row in rows) for rows in graded().values()], ahead({name: other[name]["all"] for name in other}), [round(other[name]["all"] * 2000) for name in other], [round(other[name]["held"] * 400) for name in other]],
                         ["A", "A", [1536, 1255], ["76.8%", "62.7%"], [239, 97], ["59.8%", "24.2%"], [239, 97], "A", [1476, 1199], [221, 94]],
                         "over all five wordings A has 1,536 of 2,000 answers right and B 1,255: A is ahead by 281 answers; A answers 239 of 400 questions in every wording and B 97; another seed gives 1,476 against 1,199, and 221 against 94")

    def test_more_questions_in_the_wording_of_the_team_name_the_same_wrong_model(self):
        found = team_only()
        self.assertEqual([ahead(found), [round(share * 2000) for share in found.values()], [percent(share) for share in found.values()], ahead(team_only(17502)), len(graded(RUN["seed"] + 100, 2000, 1)["A"]), {len(row) for row in graded(RUN["seed"] + 100, 2000, 1)["A"]}],
                         ["B", [1498, 1709], ["74.9%", "85.5%"], "B", 2000, {1}],
                         "five times as many questions, each in the wording of the team alone, cost as many calls as five wordings of 400 questions, and put B ahead again: 1,709 of 2,000 against 1,498")

    def test_one_wording_of_a_user_for_each_question_names_the_right_model_for_a_fifth_of_the_calls(self):
        found = measured()
        lead = found["A"]["users"] - found["B"]["users"]
        self.assertEqual([one_each(), round(lead, 4), abs(one_each()[1] - lead) < 0.002, one_each(17502), RUN["draws"]], [[400, 0.2016, 0.0204, 0.1475], 0.2019, True, [400, 0.1938, 0.0214, 0.14], 400],
                         "with one wording of a user for each question, picked at random, A is ahead in all 400 draws, by 20.2 points on average and by 14.8 at the least, as its lead over the four wordings of users says too; that takes 400 calls for a model "
                         "and not 2,000, but it cannot tell which questions are answered in every wording")

    def test_the_wordings_of_users_alone_put_model_b_six_points_lower(self):
        found = measured()
        self.assertEqual([[percent(found[name]["users"]) for name in found], [round(found[name]["users"] * 1600) for name in found], percent(found["B"]["all"]), round(100 * (found["B"]["all"] - found["B"]["users"]), 1), round(100 * (found["A"]["all"] - found["A"]["users"]), 1)],
                         [["76.6%", "56.4%"], [1226, 903], "62.7%", 6.3, 0.2],
                         "on the four wordings of users alone A has 76.6% and B 56.4%; the wording of the team is one of the five that the rule counts, and it lifts the share of B by 6.3 points, to 62.7%, and that of A by 0.2")

    def test_practice_on_the_test_set_281_questions_of_model_b_depend_on_the_wording(self):
        found = measured()
        marks = graded()
        self.assertEqual([[found[name]["depend"] for name in found], [found[name]["never"] for name in found], [round(found[name]["held"] * 400) + found[name]["depend"] + found[name]["never"] for name in found], [len(starter.depends(rows)) for rows in marks.values()],
                          practice_answer.depends(marks["B"])[:5], practice_answer.depends(marks["B"]) == [number for number, row in enumerate(marks["B"], start=1) if 0 < sum(row) < 5], marks["B"][:5], [measured(17502)[name]["depend"] for name in found]],
                         [[123, 281], [38, 22], [400, 400], [0, 0], [3, 4, 5, 9, 11], True, ((1, 1, 1, 1, 1), (1, 1, 1, 1, 1), (1, 0, 0, 0, 0), (1, 1, 0, 1, 1), (1, 1, 1, 0, 0)), [138, 271]],
                         "123 questions of A and 281 of B are answered in some wordings and not in others; with the 239 and 97 that are answered every time and the 38 and 22 that never are, that is all 400; as shipped the practice file names none")


class PageAndPicture(unittest.TestCase):
    def test_the_numbers_of_the_page_are_those_of_the_worked_example(self):
        shipped = {name: first_wording(marks) for name, marks in RESULTS.items()}
        ruled = {name: every_wording(marks)[0] for name, marks in RESULTS.items()}
        held = {name: every_wording(marks)[1] for name, marks in RESULTS.items()}
        self.assertEqual([[percent(share) for share in shipped.values()], [percent(share) for share in ruled.values()], [percent(share) for share in held.values()], ahead(shipped), ahead(ruled), [[percent(share) for share in by_wording(marks)] for marks in RESULTS.values()],
                          [practice_answer.depends(marks) for marks in practice_answer.RESULTS.values()], 6 / 8, 7 / 8, 18 / 24, 15 / 24, 4 / 8, 1 / 8],
                         [["75.0%", "87.5%"], ["75.0%", "62.5%"], ["50.0%", "12.5%"], "B", "A", [["75.0%", "75.0%", "75.0%"], ["87.5%", "50.0%", "50.0%"]], [[3, 7, 8], [1, 2, 3, 5, 6, 7, 8]], 0.75, 0.875, 0.75, 0.625, 0.5, 0.125],
                         "as shipped B is ahead with 87.5% against 75.0%; with the rule A is ahead with 75.0% against 62.5%, and holds 50.0% of the questions where B holds 12.5%; 3 questions of A and 7 of B depend on the wording")

    def test_marks_fixture_is_the_lesson_input(self):
        held = json.loads((FIXTURES / "marks.json").read_text(encoding="utf-8"))
        self.assertEqual(held, {"models": [[name, [list(row) for row in marks]] for name, marks in RESULTS.items()], "practice": [[name, [list(row) for row in marks]] for name, marks in starter.RESULTS.items()]})
        self.assertEqual([held["models"][1][0], held["models"][1][1][0], starter.RESULTS == practice_answer.RESULTS == RESULTS], ["B", [1, 0, 0], True])

    def test_expected_trace_is_what_the_solution_does(self):
        held = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        self.assertEqual(held, json.loads(json.dumps(trace_support.derive_trace())))
        self.assertEqual([held["questions"], held["wordings"], [[model["name"], model["text"], model["counts"]] for model in held["models"]], held["shipped"], held["rule"], held["practice"]],
                         [8, 3, [["A", {"first": "75.0%", "all": "75.0%", "held": "50.0%", "by": ["75.0%", "75.0%", "75.0%"]}, {"first": 6, "right": 18, "asked": 24, "held": 4}],
                                 ["B", {"first": "87.5%", "all": "62.5%", "held": "12.5%", "by": ["87.5%", "50.0%", "50.0%"]}, {"first": 7, "right": 15, "asked": 24, "held": 1}]], {"ahead": "B", "text": "87.5%"}, {"ahead": "A", "text": "75.0%", "held": "50.0%"},
                          {"shipped": [["A", []], ["B", []]], "answer": [["A", [3, 7, 8]], ["B", [1, 2, 3, 5, 6, 7, 8]]]}])

    def test_checks_fixture_is_what_the_lesson_files_give_for_other_inputs(self):
        held = json.loads((FIXTURES / "checks.json").read_text(encoding="utf-8"))
        self.assertEqual(held, json.loads(json.dumps(trace_support.derive_checking())))
        self.assertEqual([len(held["tables"]), len(held["scores"]), len(held["shares"]), [table["every"]["says"] for table in held["tables"] if isinstance(table["every"], dict)], [score[1] for score in held["scores"]],
                          [text for share, text in held["shares"][5:10]], [text for share, text in held["shares"][14:]]],
                         [14, 7, 20, ["question 2 has a row of 2, and the first a row of 3", "question 2 has a row of 3, and the first a row of 2", "question 3 has a row of 1, and the first a row of 2", "list index out of range"],
                          ["B", "A", "A", "only", "second", "y", {"error": "ValueError", "says": "no score"}], ["6.2%", "18.8%", "31.2%", "43.8%", "56.2%"], ["76.8%", "59.8%", "62.7%", "24.2%", "0.1%", "100.0%"]])


if __name__ == "__main__":
    unittest.main()

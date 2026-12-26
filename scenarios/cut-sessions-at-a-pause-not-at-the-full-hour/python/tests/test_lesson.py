"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every gap is compared with one
counted with the calendar, and every list of sessions with one made another
way, from the places where a session starts (lesson_support.py). The seeded
log and the measurement of what shipped live beside this file in
test_measurements.py."""
import json
import unittest
from datetime import datetime, timedelta

from lesson_support import FIXTURES, PACKAGE, by_hour_another_way, by_pause_another_way, expected, gap_another_way, run_alone, run_source_alone
from pause_sessions import practice_answer, starter
from pause_sessions.solution import MESSAGES, PAUSE, by_hour, by_pause, gap, names, ordered, whole

DAY = "2026-03-02T"


def times(sessions):
    """The sessions as lists of clock times, for short expected values."""
    return [[message[1][11:] for message in session] for session in sessions]


def at(user, clock, conversation="c", day=DAY):
    return (user, day + clock, conversation)


BY_HOUR = [["09:50", "09:57"], ["10:03", "10:06"], ["14:02", "14:09", "14:21", "14:28"], ["09:58"], ["10:01"], ["16:20", "16:24"]]
BY_PAUSE = [["09:50", "09:57", "10:03", "10:06"], ["14:02", "14:09", "14:21", "14:28"], ["09:58", "10:01"], ["16:20", "16:24"]]
BY_BUTTON = [["09:50", "09:57", "10:03", "10:06"], ["14:02", "14:09"], ["14:21", "14:28"], ["09:58", "10:01"], ["16:20", "16:24"]]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twelve_messages_of_two_users_in_five_conversations(self):
        self.assertEqual([len(MESSAGES), len(set(MESSAGES)), sorted({message[0] for message in MESSAGES}), sorted({message[2] for message in MESSAGES}), {message[1][:11] for message in MESSAGES}, PAUSE],
                         [12, 12, ["ana", "ben"], ["export", "invoice", "login", "quota", "refund"], {DAY}, 30])
        self.assertEqual([ordered(MESSAGES) == MESSAGES, [message[2] for message in MESSAGES[5:7]], max(len(message[2]) for message in MESSAGES) < 13], [True, ["login", "invoice"], True], "the input is in order, and its sixth and seventh messages are the last of login and the first of invoice")

    def test_a_time_is_read_with_fromisoformat_and_a_difference_is_a_number_of_minutes(self):
        early, late = datetime.fromisoformat("2026-03-02T09:50"), datetime.fromisoformat("2026-03-02T10:03")
        self.assertEqual([late - early, (late - early).total_seconds(), (late - early).total_seconds() / 60, early.hour, early.minute], [timedelta(minutes=13), 780.0, 13.0, 9, 50])
        self.assertEqual(["2026-03-02T09:50"[:13], "2026-03-02T09:50"[11:], sorted(["2026-03-02T10:03", "2026-03-02T09:50", "2026-03-01T23:59"]), "2026-03-02T9:50" < "2026-03-02T10:03"],
                         ["2026-03-02T09", "09:50", ["2026-03-01T23:59", "2026-03-02T09:50", "2026-03-02T10:03"], False], "times that are written the same way sort as text, and a time without its leading zero does not")
        groups = {}
        groups.setdefault(("ana", "09"), []).append("first")
        groups.setdefault(("ana", "09"), []).append("second")
        lists = [[1]]
        lists[-1].append(2)
        self.assertEqual([groups, lists, list(zip([1, 2, 3], [1, 2, 3][1:])), [1, 2, 3][::-1], sorted([("ben", "09"), ("ana", "10"), ("ana", "09")]), list({"x": [1], "y": [2]}.values())],
                         [{("ana", "09"): ["first", "second"]}, [[1, 2]], [(1, 2), (2, 3)], [3, 2, 1], [("ana", "09"), ("ana", "10"), ("ben", "09")], [[1], [2]]])
        self.assertEqual([f"{'ana':<6}|", f"{'09:50':<7}|", f"{'refund':<14}|", f"{'ana 1':<15}|", f"{12.0:.0f}"], ["ana   |", "09:50  |", "refund        |", "ana 1          |", "12"])

    def test_gap_gives_the_minutes_between_two_times(self):
        self.assertEqual([gap(DAY + "09:50", DAY + "09:57"), gap(DAY + "09:57", DAY + "10:03"), gap(DAY + "10:06", DAY + "14:02"), gap(DAY + "09:50", DAY + "09:50"), gap(DAY + "09:57", DAY + "09:50"), gap("2026-03-02T23:55", "2026-03-03T00:05"), gap("2026-03-02T09:00", "2026-03-03T09:00"), gap("2026-02-28T23:00", "2026-03-01T01:00")],
                         [7.0, 6.0, 236.0, 0.0, -7.0, 10.0, 1440.0, 120.0], "also over midnight and over the end of a month")
        for one in MESSAGES:
            for other in MESSAGES:
                self.assertEqual(gap(one[1], other[1]), gap_another_way(one[1], other[1]))

    def test_ordered_puts_the_messages_by_user_and_then_by_time(self):
        mixed = [MESSAGES[9], MESSAGES[2], MESSAGES[11], MESSAGES[0], MESSAGES[6], MESSAGES[8], MESSAGES[1], MESSAGES[10], MESSAGES[4], MESSAGES[3], MESSAGES[7], MESSAGES[5]]
        before = list(mixed)
        self.assertEqual([ordered(mixed), mixed, ordered([]), ordered(MESSAGES[::-1])], [MESSAGES, before, [], MESSAGES], "a new list, and the list that was handed in stays as it was")
        self.assertEqual(ordered([at("ben", "09:00"), at("ana", "09:00", day="2026-03-03T"), at("ana", "23:59")]), [at("ana", "23:59"), at("ana", "09:00", day="2026-03-03T"), at("ben", "09:00")], "the date counts before the clock time")

    def test_what_shipped_makes_a_session_of_one_user_in_one_clock_hour(self):
        self.assertEqual([times(by_hour(MESSAGES)), len(by_hour(MESSAGES)), by_hour([])], [BY_HOUR, 6, []])
        self.assertEqual(times(by_hour([at("ana", "09:59"), at("ana", "10:00"), at("ana", "10:59"), at("ben", "10:30")])), [["09:59"], ["10:00", "10:59"], ["10:30"]], "one minute apart and cut, and an hour apart and together")
        self.assertEqual(len(by_hour([at("ana", "09:10"), at("ana", "09:20", day="2026-03-03T")])), 2, "the same clock hour on another day is another session")
        for messages in (MESSAGES, MESSAGES[::-1], MESSAGES[3:9]):
            self.assertEqual(by_hour(messages), by_hour_another_way(messages))

    def test_by_pause_starts_a_session_where_the_gap_is_over_the_pause(self):
        self.assertEqual([times(by_pause(MESSAGES, PAUSE)), len(by_pause(MESSAGES, PAUSE)), by_pause([], PAUSE), times(by_pause(MESSAGES[:1], PAUSE))], [BY_PAUSE, 4, [], [["09:50"]]])
        self.assertEqual([times(by_pause([at("ana", "09:00"), at("ana", "09:30")], 30)), times(by_pause([at("ana", "09:00"), at("ana", "09:31")], 30)), times(by_pause([at("ana", "09:00"), at("ben", "09:01")], 30))],
                         [[["09:00", "09:30"]], [["09:00"], ["09:31"]], [["09:00"], ["09:01"]]], "a gap of exactly the pause is not over it, and another user is another session, however close in time")
        self.assertEqual([len(by_pause(MESSAGES, pause)) for pause in (0, 2, 5, 6, 11, 12, 235, 236, 378, 379)], [12, 12, 9, 8, 5, 4, 4, 3, 3, 2], "the longer the pause, the fewer the sessions: two users, and one more session for every gap that is over it")
        for pause in (0, 5, 12, 30, 240, 24 * 60):
            for messages in (MESSAGES, MESSAGES[::-1], MESSAGES[3:9]):
                self.assertEqual(by_pause(messages, pause), by_pause_another_way(messages, pause))

    def test_names_gives_every_message_its_user_and_the_number_of_its_session(self):
        name = names(by_pause(MESSAGES, PAUSE))
        self.assertEqual([[name[message] for message in MESSAGES], len(name), names([])], [["ana 1"] * 4 + ["ana 2"] * 4 + ["ben 1"] * 2 + ["ben 2"] * 2, 12, {}])
        self.assertEqual([names(by_hour(MESSAGES))[message] for message in MESSAGES], ["ana 1", "ana 1", "ana 2", "ana 2", "ana 3", "ana 3", "ana 3", "ana 3", "ben 1", "ben 2", "ben 3", "ben 3"])

    def test_whole_counts_the_conversations_that_come_out_as_exactly_one_session(self):
        self.assertEqual([whole(by_hour(MESSAGES), MESSAGES), whole(by_pause(MESSAGES, PAUSE), MESSAGES), whole([], MESSAGES), whole([], []), whole([MESSAGES], MESSAGES), whole(by_pause(MESSAGES, 11), MESSAGES)], [(1, 5), (3, 5), (0, 5), (0, 0), (0, 5), (5, 5)],
                         "by clock hour only quota is whole; by pause refund, export, and quota; and with a pause of 11 minutes all five, which holds for this log only")
        refund = MESSAGES[:4]
        self.assertEqual([whole([refund[::-1]], refund), whole([refund[:3]], refund), whole([refund[:2], refund[2:]], refund), whole([refund + MESSAGES[4:6]], MESSAGES[:6])], [(1, 1), (0, 1), (0, 1), (0, 2)],
                         "the order inside a session does not matter; a part of a conversation is not whole, and neither is a session with two conversations in it")

    def test_a_chat_over_midnight_is_one_session_by_pause_and_two_by_clock_hour(self):
        night = [("ana", "2026-03-02T23:52", "refund"), ("ana", "2026-03-02T23:58", "refund"), ("ana", "2026-03-03T00:04", "refund")]
        self.assertEqual([len(by_pause(night, PAUSE)), len(by_hour(night)), whole(by_pause(night, PAUSE), night), whole(by_hour(night), night)], [1, 2, (1, 1), (0, 1)])

    def test_the_rule_has_its_limits(self):
        self.assertEqual([gap(MESSAGES[5][1], MESSAGES[6][1]), times(by_pause(MESSAGES[4:8], PAUSE)), whole(by_pause(MESSAGES[4:8], PAUSE), MESSAGES[4:8])], [12.0, [["14:02", "14:09", "14:21", "14:28"]], (0, 2)], "two conversations twelve minutes apart are one session")
        away = [at("ana", "09:00", "refund"), at("ana", "09:04", "refund"), at("ana", "09:45", "refund")]
        self.assertEqual([times(by_pause(away, PAUSE)), whole(by_pause(away, PAUSE), away), whole(by_pause(away, 60), away)], [[["09:00", "09:04"], ["09:45"]], (0, 1), (1, 1)], "a user who comes back after forty-one minutes is cut in two, and a longer pause keeps that chat whole")
        self.assertEqual([len(by_pause(MESSAGES, 24 * 60)), whole(by_pause(MESSAGES, 24 * 60), MESSAGES)], [2, (0, 5)], "with a pause of a day there is one session for each user, and no conversation is whole")

    def test_inputs_are_not_modified_and_the_order_of_the_log_does_not_matter(self):
        before = list(MESSAGES)
        messages = list(MESSAGES)
        shipped, ruled = by_hour(messages), by_pause(messages, PAUSE)
        names(ruled)
        whole(ruled, messages)
        ruled[0].append("changed")
        self.assertEqual([messages, MESSAGES, times(by_pause(messages, PAUSE)), times(shipped)], [before, before, BY_PAUSE, BY_HOUR])
        mixed = MESSAGES[5:] + MESSAGES[:5]
        self.assertEqual([by_pause(mixed, PAUSE) == by_pause(MESSAGES, PAUSE), by_hour(mixed) == by_hour(MESSAGES), whole(by_pause(mixed, PAUSE), mixed)], [True, True, (3, 5)])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its by_pause replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def by_pause(messages, pause):")
        end = source.index("def names(sessions):")
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: New chat starts a session, also 5 minutes after a message: 2 sessions; got 1\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([times(starter.by_pause(starter.MESSAGES, starter.PAUSE)), starter.whole(starter.by_pause(starter.MESSAGES, starter.PAUSE), starter.MESSAGES)], [BY_PAUSE, (3, 5)], "as shipped the button is not looked at")

    def test_starter_check_catches_a_version_that_looks_at_the_button_of_the_message_before(self):
        body = '''def by_pause(messages, pause):
    sessions = []
    previous = None
    for message in ordered(messages):
        new_user = previous is None or message[0] != previous[0]
        if new_user or previous[3] == "new" or gap(previous[1], message[1]) > pause:
            sessions.append([])
        sessions[-1].append(message)
        previous = message
    return sessions'''
        self.assertEqual(self.first_line_of(body), "NOT OK: New chat starts a session, also 5 minutes after a message: 2 sessions; got 1")

    def test_starter_check_catches_a_version_that_adds_an_empty_session(self):
        body = '''def by_pause(messages, pause):
    sessions = []
    previous = None
    for message in ordered(messages):
        new_user = previous is None or message[0] != previous[0]
        if new_user or gap(previous[1], message[1]) > pause:
            sessions.append([])
        if message[3] == "new":
            sessions.append([])
        sessions[-1].append(message)
        previous = message
    return sessions'''
        self.assertEqual(self.first_line_of(body), "NOT OK: New chat on a first message makes no empty session: 1 session; got 2")

    def test_starter_check_catches_a_version_in_which_the_button_takes_the_place_of_the_pause(self):
        body = '''def by_pause(messages, pause):
    sessions = []
    previous = None
    for message in ordered(messages):
        new_user = previous is None or message[0] != previous[0]
        if new_user or message[3] == "new":
            sessions.append([])
        sessions[-1].append(message)
        previous = message
    return sessions'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a pause of two hours still starts a session: 2 sessions; got 1")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def by_pause(messages, pause):
    sessions = []
    for message in ordered(messages):
        starts = True
        if sessions and sessions[-1][-1][0] == message[0] and message[3] != "new":
            starts = gap(sessions[-1][-1][1], message[1]) > pause
        if starts:
            sessions.append([message])
        else:
            sessions[-1].append(message)
    return sessions'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_starts_a_session_at_new_chat_and_at_a_pause(self):
        split = practice_answer.by_pause
        messages = practice_answer.MESSAGES
        self.assertEqual([[message[:3] for message in messages], [message[1][11:] for message in messages if message[3] == "new"], {message[3] for message in messages}, practice_answer.PAUSE, starter.MESSAGES == messages],
                         [MESSAGES, ["09:50", "14:21", "16:20"], {"new", ""}, PAUSE, True], "the practice has the messages of the worked example, and three of them begin with New chat")
        self.assertEqual([times(split(messages, PAUSE)), practice_answer.whole(split(messages, PAUSE), messages), all(session for session in split(messages, PAUSE)), len(practice_answer.names(split(messages, PAUSE)))], [BY_BUTTON, (5, 5), True, 12])
        plain = [message[:3] + ("",) for message in messages]
        every = [message[:3] + ("new",) for message in messages]
        self.assertEqual([times(split(plain, PAUSE)), len(split(every, PAUSE)), len(split(every, 24 * 60)), split([], PAUSE)], [BY_PAUSE, 12, 12, []], "with no button pressed it is the rule of the worked example, and with the button before every message every message is a session")
        for pause in (0, 12, 30, 240):
            for log in (messages, messages[::-1], plain, every, messages[2:9]):
                self.assertEqual(split(log, pause), by_pause_another_way(log, pause, button=True))

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def by_pause(messages, pause):"))
        self.assertEqual(segment(answer, "def names(sessions):"), segment(source, "def names(sessions):"))
        self.assertEqual(segment(source, "def gap(earlier, later):", "def by_pause("), segment(text, "def gap(earlier, later):", "def by_hour("), "the practice has the gap and the order of the worked example")
        self.assertEqual(segment(source, "def names(sessions):", 'if __name__ == "__main__":'), segment(text, "def names(sessions):", 'if __name__ == "__main__":'), "and its names and its count of whole conversations")
        self.assertIn("        if new_user or gap(previous[1], message[1]) > pause:\n", source)


def derive_trace():
    """Everything the animation shows, from the real functions: for each
    user the messages in order, each with its clock time, its conversation,
    and the minutes since the message before; the sessions each way as
    first and last places; the counts; and the practice variation."""
    def spans(sessions, user, mine):
        return [[mine.index(session[0][:3]), mine.index(session[-1][:3])] for session in sessions if session[0][0] == user]

    shipped, ruled = by_hour(MESSAGES), by_pause(MESSAGES, PAUSE)
    button = practice_answer.by_pause(practice_answer.MESSAGES, practice_answer.PAUSE)
    as_shipped = starter.by_pause(starter.MESSAGES, starter.PAUSE)
    lanes = []
    for user in sorted({message[0] for message in MESSAGES}):
        mine = [message for message in ordered(MESSAGES) if message[0] == user]
        rows = []
        for place, message in enumerate(mine):
            rows.append({"time": message[1][11:], "conversation": message[2], "gap": None if place == 0 else gap(mine[place - 1][1], message[1])})
        pressed = [mine.index(message[:3]) for message in ordered(practice_answer.MESSAGES) if message[0] == user and message[3] == "new"]
        lanes.append({"user": user, "messages": rows, "byHour": spans(shipped, user, mine), "byPause": spans(ruled, user, mine), "byButton": spans(button, user, mine), "pressed": pressed})
    return {"pause": PAUSE, "lanes": lanes, "conversations": whole(ruled, MESSAGES)[1],
            "shipped": {"sessions": len(shipped), "whole": whole(shipped, MESSAGES)[0]}, "ruled": {"sessions": len(ruled), "whole": whole(ruled, MESSAGES)[0]},
            "practice": {"sessions": len(button), "whole": practice_answer.whole(button, practice_answer.MESSAGES)[0], "shipped": {"sessions": len(as_shipped), "whole": starter.whole(as_shipped, starter.MESSAGES)[0]}}}


class AnimationFixtures(unittest.TestCase):
    def test_messages_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "messages.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"messages": [list(message) for message in MESSAGES], "pause": PAUSE, "practice": [list(message) for message in practice_answer.MESSAGES]})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        ana, ben = trace["lanes"]
        self.assertEqual([[lane["user"] for lane in trace["lanes"]], [row["gap"] for row in ana["messages"]], [row["gap"] for row in ben["messages"]], ana["byHour"], ana["byPause"], ana["byButton"], ana["pressed"], ben["byHour"], ben["byPause"], ben["byButton"], ben["pressed"]],
                         [["ana", "ben"], [None, 7.0, 6.0, 3.0, 236.0, 7.0, 12.0, 7.0], [None, 3.0, 379.0, 4.0], [[0, 1], [2, 3], [4, 7]], [[0, 3], [4, 7]], [[0, 3], [4, 5], [6, 7]], [0, 6], [[0, 0], [1, 1], [2, 3]], [[0, 1], [2, 3]], [[0, 1], [2, 3]], [2]])
        self.assertEqual([trace["pause"], trace["conversations"], trace["shipped"], trace["ruled"], trace["practice"]], [30, 5, {"sessions": 6, "whole": 1}, {"sessions": 4, "whole": 3}, {"sessions": 5, "whole": 5, "shipped": {"sessions": 4, "whole": 3}}])


if __name__ == "__main__":
    unittest.main()

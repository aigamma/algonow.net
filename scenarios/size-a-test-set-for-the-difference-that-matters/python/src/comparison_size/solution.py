"""Size a test set for the difference that matters.

Orbit compared a new prompt with the old one on 200 questions. The new one
had 3 more right, 1.5 points, and it shipped as the better prompt. On the
next 200 questions it was 2 points behind. Nobody had asked how many
questions such a comparison needs. With 200 questions, a difference of 3
points cannot be seen at all: the range in which the true difference could
well lie is more than 12 points wide.

The rule: before two prompts are compared, the smallest difference that
would change the decision is written down. A pilot gives the share of
questions on which the two prompts disagree, and the number of questions
follows from those two numbers. And a comparison names a winner only when
its whole range lies on one side of zero; otherwise it says cannot tell.

Run alone: python solution.py
"""
import math

MATTERS = 0.03    # the smallest difference that would change the decision: 3 points
FAR = 2.8         # standard errors between the difference and zero: 1.96 for the
                  # range, and 0.84 more so that the range clears zero 4 times in 5

# A pilot of 40 questions. For each question two marks, the old prompt first:
# 1 for a right answer and 0 for a wrong one.
PILOT = """
11 11 01 11 00 11 10 11 11 01
11 11 11 00 11 01 11 11 10 11
11 00 11 11 11 01 11 11 11 00
11 10 11 11 00 11 01 11 00 11
"""
# Two comparisons: a name, on how many questions only the new prompt was
# right, on how many only the old one, and the number of questions.
COMPARISONS = [
    ("shipped", 21, 18, 200),
    ("run again", 207, 151, 1735),
]


def tally(text):
    """Marks counted: on how many questions only the new prompt was right
    (won), on how many only the old one (lost), and how many there are."""
    won, lost, questions = 0, 0, 0
    for pair in text.split():
        questions += 1
        if pair == "01":
            won += 1
        elif pair == "10":
            lost += 1
    return won, lost, questions


def interval(won, lost, questions):
    """The difference between the two prompts on these questions, and the
    range in which the true difference could well lie: 1.96 standard errors
    to either side."""
    difference = (won - lost) / questions
    disagree = (won + lost) / questions
    error = math.sqrt((disagree - difference ** 2) / questions)
    return difference, difference - 1.96 * error, difference + 1.96 * error


def as_shipped(won, lost):
    """What shipped: whichever prompt is ahead is the better one."""
    if won > lost:
        return "the new prompt is better"
    if lost > won:
        return "the old prompt is better"
    return "a tie"


def verdict(won, lost, questions):
    """The rule: a prompt is better only when the whole range lies on its
    side of zero."""
    difference, low, high = interval(won, lost, questions)
    if low > 0:
        return "the new prompt is better"
    if high < 0:
        return "the old prompt is better"
    return "cannot tell"


def needed(disagree, difference):
    """The rule: how many questions a comparison needs to see a difference,
    when the two prompts disagree on the given share of the questions."""
    return math.ceil(FAR ** 2 * (disagree - difference ** 2) / difference ** 2)


def visible(disagree, questions):
    """The smallest difference that so many questions can show."""
    return math.sqrt(FAR ** 2 * disagree / (questions + FAR ** 2))


if __name__ == "__main__":
    pilot_won, pilot_lost, pilot_questions = tally(PILOT)
    disagree = (pilot_won + pilot_lost) / pilot_questions
    size = needed(disagree, MATTERS)
    print(f"the pilot: {pilot_questions} questions, and the two prompts disagree on "
          f"{pilot_won + pilot_lost} of them: {100 * disagree:.0f} percent")
    print(f"to see a difference of {100 * MATTERS:.0f} points there, a comparison needs "
          f"{size:,} questions")
    print()
    for name, won, lost, questions in COMPARISONS:
        difference, low, high = interval(won, lost, questions)
        print(f"{name}: {questions:,} questions, the new prompt ahead by {won - lost}: "
              f"{100 * difference:.1f} points, could well be {100 * low:.1f} to "
              f"{100 * high:.1f}")
        print(f"  {questions:,} questions can show "
              f"{100 * visible(disagree, questions):.1f} points or more")
        print(f"  as shipped: {as_shipped(won, lost)}")
        print(f"  with the rule: {verdict(won, lost, questions)}")

    assert tally(PILOT) == (5, 3, 40), "the pilot, counted"
    assert size == 1735 and COMPARISONS[1][3] == size, "the second comparison has that size"
    assert as_shipped(21, 18) == "the new prompt is better", "a winner was named"
    assert verdict(21, 18, 200) == "cannot tell", "with 200 questions the range holds zero"
    assert verdict(207, 151, 1735) == "the new prompt is better", "this range is clear of zero"
    assert verdict(151, 207, 1735) == "the old prompt is better", "and the same the other way"
    assert abs(visible(disagree, size) - MATTERS) < 0.0001, "needed and visible undo each other"
    print("OK")

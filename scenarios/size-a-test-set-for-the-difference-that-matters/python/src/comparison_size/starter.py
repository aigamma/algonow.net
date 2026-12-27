"""Practice: change one behavior of the worked example.

Another team ran its two prompts on different questions, so there are no
pairs: only the share of right answers of each prompt. Then the number of
questions depends on those two shares, and each prompt needs its own
questions. Change needed_apart so that it returns how many questions each
prompt needs, and None when the two shares are the same, since there is no
difference to see. As the file is written, it returns the number for
prompts that answer the same questions and disagree on a fifth of them.

Expected: two prompts on different questions, 80 and 83 percent right: 2,623 questions for each
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import math
import sys

MATTERS = 0.03    # the smallest difference that would change the decision: 3 points
FAR = 2.8         # standard errors between the difference and zero: 1.96 for the
                  # range, and 0.84 more so that the range clears zero 4 times in 5


def needed(disagree, difference):
    """The rule: how many questions a comparison needs to see a difference,
    when the two prompts disagree on the given share of the questions."""
    return math.ceil(FAR ** 2 * (disagree - difference ** 2) / difference ** 2)


def needed_apart(share_old, share_new):
    """Your change goes here. As shipped: the number for prompts that
    answer the same questions and disagree on a fifth of them."""
    return needed(0.20, share_new - share_old)


if __name__ == "__main__":
    got = needed_apart(0.45, 0.55)
    if got != 389:
        print(f"NOT OK: shares of 0.45 and 0.55 on different questions need 389 questions each; "
              f"got {got}")
        sys.exit(1)
    got = needed_apart(0.80, 0.83)
    if got != 2623:
        print(f"NOT OK: shares of 0.80 and 0.83 need 2,623 questions each; got {got}")
        sys.exit(1)
    got = needed_apart(0.83, 0.80)
    if got != 2623:
        print(f"NOT OK: the number is the same whichever prompt is the better one: 2,623; "
              f"got {got}")
        sys.exit(1)
    try:
        got = needed_apart(0.80, 0.80)
    except ZeroDivisionError:
        got = "an error"
    if got is not None:
        print(f"NOT OK: two prompts with the same share have no difference to see: None; "
              f"got {got}")
        sys.exit(1)

    each = needed_apart(0.80, 0.83)
    print(f"two prompts on different questions, 80 and 83 percent right: "
          f"{each:,} questions for each")
    print(f"on the same questions, where they disagree on 20 percent: "
          f"{needed(0.20, MATTERS):,} questions for both")
    print("OK")

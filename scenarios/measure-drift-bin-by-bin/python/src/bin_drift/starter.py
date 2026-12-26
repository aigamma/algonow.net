"""Practice: change one behavior of the worked example.

The same index works for a feature that has names in place of numbers,
such as the language of a prompt: each name is a bin. But then the bins
themselves can change. In this file shares_by_name gives the names and
the two lists of shares. As the file is written, it takes the names
from the training data only, so a language that the training data does
not have is not counted at all. Change it so that a name from either
set is a bin, with a share of 0 where a set does not have it, and so
that the names stand in the order of the alphabet.

Hint: set(expected) | set(actual) holds the names of both, each one
once, and counts.get(name, 0) is 0 for a name that is not there.

Expected: ja, which only the live data has, adds 0.747, and the index
is 0.771 where it was 0.025.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import math
import sys

# the language of a prompt: the number of prompts in that language
TRAINING = {"de": 400, "en": 1400, "fr": 200}
LIVE = {"de": 34, "en": 120, "fr": 16, "ja": 30}
PSI_LIMIT = 0.25                # the index alerts above this
FLOOR = 0.001                   # an empty bin counts as a tenth of a percent, so that its logarithm exists


def parts(expected, actual):
    """What each bin adds to the index: the difference of its two shares,
    times the logarithm of their ratio. Never below 0, and 0 only where
    the two shares are equal."""
    out = []
    for before, now in zip(expected, actual):
        before = max(before, FLOOR)
        now = max(now, FLOOR)
        out.append((now - before) * math.log(now / before))
    return out


def psi(expected, actual):
    """The population stability index of two lists of shares: 0 when they
    are equal, and larger the further they are apart."""
    return sum(parts(expected, actual))


def shares_by_name(expected, actual):
    """Your change goes here. As shipped: the names of the training data only."""
    names = sorted(expected)
    before = []
    now = []
    for name in names:
        before.append(expected[name] / sum(expected.values()))
        now.append(actual.get(name, 0) / sum(actual.values()))
    return names, before, now


def verdict(value, limit):
    """Whether a value is over its limit, in words."""
    return "alert" if value > limit else "no alert"


if __name__ == "__main__":
    got = shares_by_name({"de": 10, "en": 90}, {"de": 10, "en": 60, "ja": 30})
    if got != (["de", "en", "ja"], [0.1, 0.9, 0.0], [0.1, 0.6, 0.3]):
        print(f"NOT OK: a name that only the live data has is a bin too: ja, at 0.0 and 0.3; got {got!r}")
        sys.exit(1)
    got = shares_by_name({"de": 20, "en": 80}, {"en": 100})
    if got != (["de", "en"], [0.2, 0.8], [0.0, 1.0]):
        print(f"NOT OK: a name that only the training data has is a bin too: de, at 0.2 and 0.0; got {got!r}")
        sys.exit(1)
    got = shares_by_name({"en": 50, "de": 50}, {"de": 20, "en": 80})
    if got != (["de", "en"], [0.5, 0.5], [0.2, 0.8]):
        print(f"NOT OK: the names stand in the order of the alphabet, whatever the order of the counts; got {got!r}")
        sys.exit(1)

    print(f"training: {sum(TRAINING.values())} prompts in {len(TRAINING)} languages;",
          f"live: {sum(LIVE.values())} prompts in {len(LIVE)} languages")
    names, before, now = shares_by_name(TRAINING, LIVE)
    print(f"\n{'language':<10}{'training':<10}{'live':<7}part of the index")
    for name, one, other, part in zip(names, before, now, parts(before, now)):
        print(f"{name:<10}{one:<10.0%}{other:<7.0%}{part:.3f}")
    index = psi(before, now)
    print(f"population stability index: {index:.3f}, {verdict(index, PSI_LIMIT)} at {PSI_LIMIT}")
    print("\nOK")

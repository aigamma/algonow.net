"""Answer to the practice variation: a sentence that is longer than the
limit is cut into parts of nearly equal length. Everything outside the
marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import math
import sys

LIMIT = 20        # the words the stand-in embedder of the worked example reads

# One sentence of 45 words, which is more than the embedder reads.
LONG = ("If the card was closed before the refund was sent, the bank that issued it forwards "
        "the money to the account that replaced it, which can take up to ten business days "
        "and is shown on the next statement as a transfer from the card")
TEXT = ("A closed card can be replaced on the billing page. Seats can be added at any time. "
        + LONG + ". A transfer by wire can be requested from billing.")


def words_of(text):
    """The words of a text, in small letters, without periods and commas."""
    return text.lower().replace(".", " ").replace(",", " ").split()


# --- answer begins ---
def pieces(text, limit):
    """Whole sentences, packed into pieces of at most `limit` words. A
    sentence that is longer than the limit is cut into parts of nearly
    equal length, which stand as pieces of their own."""
    parts = []
    piece = []
    for sentence in text.split(". "):
        words = words_of(sentence)
        if len(words) > limit:
            if piece:
                parts.append(piece)
                piece = []
            start = 0
            for left in range(math.ceil(len(words) / limit), 0, -1):
                size = math.ceil((len(words) - start) / left)
                parts.append(words[start:start + size])
                start += size
            continue
        if len(piece) + len(words) > limit:
            parts.append(piece)
            piece = []
        piece = piece + words
    if piece:
        parts.append(piece)
    return parts
# --- answer ends ---


def sizes(parts):
    """The lengths of the pieces, for a line of output."""
    shown = []
    for piece in parts:
        shown.append(str(len(piece)))
    return ", ".join(shown)


if __name__ == "__main__":
    try:
        got = pieces(TEXT, LIMIT)
    except ValueError as error:
        print("NOT OK: a sentence that is too long is cut, and not refused; "
              f"got ValueError: {error}")
        sys.exit(1)
    joined = []
    longest = 0
    for piece in got:
        joined = joined + piece
        longest = max(longest, len(piece))
    if joined != words_of(TEXT) or longest > LIMIT:
        print(f"NOT OK: every word once and in order, and no piece over {LIMIT} words; "
              f"got {len(joined)} of {len(words_of(TEXT))} words in pieces of {sizes(got)}")
        sys.exit(1)
    got = pieces(LONG, LIMIT)
    if sizes(got) != "15, 15, 15":
        print(f"NOT OK: 45 words and a limit of 20 give three parts of 15; got {sizes(got)}")
        sys.exit(1)
    got = pieces(" ".join(words_of(LONG)[:43]), 7)
    shortest = 7
    for piece in got:
        shortest = min(shortest, len(piece))
    if len(got) != 7 or shortest < 6:
        print(f"NOT OK: 43 words and a limit of 7 give seven parts of 6 or 7; got {sizes(got)}")
        sys.exit(1)
    got = pieces(TEXT, LIMIT)
    if sizes(got) != "17, 15, 15, 15, 9":
        print("NOT OK: the short sentences are packed as before, 17, 15, 15, 15, 9; "
              f"got {sizes(got)}")
        sys.exit(1)

    print(f"a sentence of 45 words and a limit of 20: pieces of {sizes(pieces(LONG, LIMIT))} words")
    print(f"the whole text: pieces of {sizes(pieces(TEXT, LIMIT))} words")
    print("OK")

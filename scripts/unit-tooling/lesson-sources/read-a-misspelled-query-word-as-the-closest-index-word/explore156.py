"""How well does the closest word of a vocabulary repair a misspelled query word? A first look, before any lesson."""
import difflib, random, sys

WORDS = """account address agent alert amount answer app apply archive attach audit backup balance bank banner billing block bonus booking browser budget bundle button calendar cancel card cart catalog change charge chat check
checkout claim class client close code color comment company compare complaint confirm connect contact contract copy country coupon course credit currency customer dashboard data date deadline delay delete deliver delivery deposit device
discount dispute document domain download draft duplicate edit email enable error estimate event exchange expire export failed feature fee feedback field file filter finance folder forgot form format forward fraud free gateway gift
group guest guide help history holiday home hours import inbox include install insurance invite invoice item label language limit link list location lock login logout loyalty mail manage manual member menu merge message method migrate
mobile monthly name network notice notify number offer offline online option order outage package page paid partner password pause payment pending permission phone photo plan policy portal postal preview price pricing print privacy
profile promo purchase quote rating receipt record recover redeem refund region register reject release reminder remove renew rental repair replace reply report request reset restore return review reward role rule sale sample schedule
search seat security seller send server service session setting setup share shipping shop signup size status stock store student submit subscription summary support survey suspend sync tax team template tenant terms ticket timeout token
total tracking transfer trial update upgrade upload usage user username validate vendor verify version video voucher waiting wallet warranty website weekly welcome wholesale widget window wishlist withdraw workspace yearly zone""".split()
assert len(WORDS) == len(set(WORDS)), [w for w in WORDS if WORDS.count(w) > 1]
LETTERS = "abcdefghijklmnopqrstuvwxyz"

def typo(word, rng):
    kind = rng.choice(["swap", "drop", "add", "change"])
    place = rng.randrange(len(word))
    if kind == "swap":
        place = rng.randrange(len(word) - 1)
        return word[:place] + word[place + 1] + word[place] + word[place + 2:]
    if kind == "drop":
        return word[:place] + word[place + 1:]
    if kind == "add":
        return word[:place] + rng.choice(LETTERS) + word[place:]
    return word[:place] + rng.choice(LETTERS) + word[place + 1:]

def run(seed, cutoff, least=1, tries=4000):
    rng = random.Random(seed)
    known = set(WORDS)
    out = {"right": 0, "wrong": 0, "none": 0, "a real word": 0, "same": 0, "short": 0}
    lengths = {}
    for _ in range(tries):
        word = rng.choice(WORDS)
        typed = typo(word, rng)
        if typed == word:
            out["same"] += 1
            continue
        if typed in known:
            out["a real word"] += 1
            continue
        if len(typed) < least:
            out["short"] += 1
            continue
        close = difflib.get_close_matches(typed, WORDS, n=1, cutoff=cutoff)
        key = "none" if not close else ("right" if close[0] == word else "wrong")
        out[key] += 1
        bucket = lengths.setdefault(min(len(word), 9), {"right": 0, "wrong": 0, "none": 0})
        bucket[key] += 1
    return out, lengths

print(len(WORDS), "words; lengths", min(map(len, WORDS)), "to", max(map(len, WORDS)))
for cutoff in (0.5, 0.6, 0.7, 0.75, 0.8, 0.85, 0.9):
    out, lengths = run(15601, cutoff)
    print(cutoff, out)
out, lengths = run(15601, 0.6)
print("by length of the word at 0.6:", {k: lengths[k] for k in sorted(lengths)})
out, lengths = run(15601, 0.8)
print("by length of the word at 0.8:", {k: lengths[k] for k in sorted(lengths)})
print("other seed 0.8:", run(15602, 0.8)[0], " 0.6:", run(15602, 0.6)[0])
# words that are not in the vocabulary at all: how often are they "corrected" to something?
OTHER = "weather giraffe opera violin tornado marble galaxy sandwich umbrella pyramid lantern orchard thunder pepper canyon velvet walrus oxygen harbor meadow".split()
for cutoff in (0.6, 0.7, 0.8, 0.9):
    hits = [(w, difflib.get_close_matches(w, WORDS, n=1, cutoff=cutoff)) for w in OTHER]
    print(cutoff, "strangers that get a word:", sum(1 for w, c in hits if c), [(w, c[0]) for w, c in hits if c][:8])
print(difflib.get_close_matches("refnud", WORDS, n=3, cutoff=0.6), difflib.get_close_matches("pasword", WORDS, n=3, cutoff=0.6), difflib.get_close_matches("form", WORDS, n=3, cutoff=0.6), difflib.get_close_matches("cancle", WORDS, n=3, cutoff=0.6))
print(sys.version.split()[0])

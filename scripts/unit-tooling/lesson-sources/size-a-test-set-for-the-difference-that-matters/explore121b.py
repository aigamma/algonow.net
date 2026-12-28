"""Explore: how many questions does a paired comparison of two prompts need?"""
import math, random, statistics

FAR = 2.8

def needed(disagree, difference):
    return math.ceil(FAR * FAR * (disagree - difference * difference) / (difference * difference))

def interval(won, lost, questions):
    difference = (won - lost) / questions
    error = math.sqrt(((won + lost) / questions - difference * difference) / questions)
    return difference - 1.96 * error, difference + 1.96 * error

def compare(rng, questions, p_won, p_lost):
    won = lost = 0
    for _ in range(questions):
        roll = rng.random()
        if roll < p_won: won += 1
        elif roll < p_won + p_lost: lost += 1
    return won, lost

def study(label, questions, p_won, p_lost, runs=2000, seed=12101):
    rng = random.Random(seed)
    ahead_right = ahead_wrong = tie = clear_right = clear_wrong = covered = 0
    true = p_won - p_lost
    for _ in range(runs):
        won, lost = compare(rng, questions, p_won, p_lost)
        low, high = interval(won, lost, questions)
        if won > lost: ahead_right += 1
        elif won < lost: ahead_wrong += 1
        else: tie += 1
        clear_right += low > 0
        clear_wrong += high < 0
        covered += low <= true <= high
    print(f"{label}: n {questions}: ahead: new {ahead_right}, old {ahead_wrong}, tie {tie} | interval clear of zero: for new {clear_right} ({100 * clear_right / runs:.1f}%), for old {clear_wrong} | holds the truth {100 * covered / runs:.1f}%")

print("needed(0.2, 0.03) =", needed(0.2, 0.03), "| needed(0.2, 0.05) =", needed(0.2, 0.05), "| needed(0.1, 0.03) =", needed(0.1, 0.03), "| needed(0.4, 0.03)", needed(0.4, 0.03), "| needed(0.2, 0.02)", needed(0.2, 0.02), needed(0.2, 0.01))
print("visible at 200:", math.sqrt(FAR * FAR * 0.2 / (200 + FAR * FAR)), "interval for 21 won, 18 lost of 200:", interval(21, 18, 200))
for n in (200, 620, 1000, 1735, 3000):
    study("true 3 points, disagree 20%", n, 0.115, 0.085)
study("no difference, disagree 20%", 200, 0.10, 0.10)
study("no difference, disagree 20%", 1735, 0.10, 0.10)
study("true 5 points, disagree 20%", needed(0.2, 0.05), 0.125, 0.075)
study("true 3 points, disagree 10%", needed(0.1, 0.03), 0.065, 0.035)
# the pilot: how well do 40 questions give the disagreement?
rng = random.Random(12102)
sizes = []
for _ in range(2000):
    won, lost = compare(rng, 40, 0.115, 0.085)
    d = (won + lost) / 40
    sizes.append(needed(d, 0.03) if d > 0.0009 else 0)
sizes.sort()
print("size planned from a pilot of 40: middle", sizes[1000], "the middle two thirds from", sizes[333], "to", sizes[1666])
sizes = []
for _ in range(2000):
    won, lost = compare(rng, 200, 0.115, 0.085)
    sizes.append(needed((won + lost) / 200, 0.03))
sizes.sort()
print("from a pilot of 200: middle", sizes[1000], "from", sizes[333], "to", sizes[1666])
# unpaired
p_old, p_new = 0.80, 0.83
print("unpaired, each prompt:", math.ceil(FAR * FAR * (p_old * (1 - p_old) + p_new * (1 - p_new)) / 0.0009))

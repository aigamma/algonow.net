"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/search-the-learning-rate-on-a-log-grid/python/src/log_grid')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
# ---- the data
add(S, 'LOW = 0.00001  #', 'LOW = 0.0001  #', 'data: the range begins a power of ten higher')
add(S, 'HIGH = 1.0     #', 'HIGH = 10.0     #', 'data: the range ends a power of ten higher')
add(S, 'TRIALS = 6\n', 'TRIALS = 5\n', 'data: five trials')
add(S, 'STEPS = 20\n', 'STEPS = 10\n', 'data: ten steps')
add(S, 'STEEP = 100.0\n', 'STEEP = 10.0\n', 'data: a steep direction that is less steep')
add(S, 'SHALLOW = 1.0\n', 'SHALLOW = 2.0\n', 'data: a shallow direction that is less shallow')

# ---- the loss after some steps
add(S, '    steep = 1.0\n    shallow = 1.0\n', '    steep = 2.0\n    shallow = 1.0\n', 'loss: the steep direction begins at two')
add(S, '    steep = 1.0\n    shallow = 1.0\n', '    steep = 1.0\n    shallow = 0.0\n', 'loss: the shallow direction begins at its end')
add(S, '        steep -= rate * STEEP * steep\n', '        steep -= rate * steep\n', 'loss: the steep direction has the slope of a flat one')
add(S, '        steep -= rate * STEEP * steep\n', '        steep += rate * STEEP * steep\n', 'loss: a step goes up the slope')
add(S, '        steep -= rate * STEEP * steep\n', '        steep -= rate * STEEP\n', 'loss: the slope does not fall as the place does')
add(S, '        steep -= rate * STEEP * steep\n', '        steep -= rate * STEEP * shallow\n', 'loss: the steep direction steps by the place of the shallow one')
add(S, '        shallow -= rate * SHALLOW * shallow\n', '        shallow -= rate * STEEP * shallow\n', 'loss: both directions are steep')
add(S, '        shallow -= rate * SHALLOW * shallow\n', '', 'loss: the shallow direction never moves')
add(S, '    for step in range(steps):\n        steep -=', '    for step in range(steps + 1):\n        steep -=', 'loss: a step too many')
add(S, '    return (STEEP * steep * steep + SHALLOW * shallow * shallow) / 2\n', '    return STEEP * steep * steep + SHALLOW * shallow * shallow\n', 'loss: twice the loss')
add(S, '    return (STEEP * steep * steep + SHALLOW * shallow * shallow) / 2\n', '    return (STEEP * steep + SHALLOW * shallow) / 2\n', 'loss: the places are not squared')
add(S, '    return (STEEP * steep * steep + SHALLOW * shallow * shallow) / 2\n', '    return STEEP * steep * steep / 2\n', 'loss: the shallow direction is left out')
add(S, '    return (STEEP * steep * steep + SHALLOW * shallow * shallow) / 2\n', '    return (steep * steep + shallow * shallow) / 2\n', 'loss: both directions weigh the same')

# ---- the two grids
E = '        rates.append(low + place * (high - low) / (count - 1))\n'
add(S, E, '        rates.append(low + place * (high - low) / count)\n', 'equal steps: the last rate is short of the high end')
add(S, E, '        rates.append(low + place * high / (count - 1))\n', 'equal steps: the last rate is beyond the high end')
add(S, E, '        rates.append(place * (high - low) / (count - 1))\n', 'equal steps: the first rate is nothing')
add(S, E, '        rates.append(low + (place + 1) * (high - low) / (count - 1))\n', 'equal steps: every rate a step too high')
add(S, E, '        rates.append(high - place * (high - low) / (count - 1))\n', 'equal steps: from the high end down')
F = '        rates.append(10 ** (first + place * (last - first) / (count - 1)))\n'
add(S, F, '        rates.append(10 ** (first + place * (last - first) / count))\n', 'equal factors: the last rate is short of the high end')
add(S, F, '        rates.append(first + place * (last - first) / (count - 1))\n', 'equal factors: the power is given back, and not ten to the power')
add(S, F, '        rates.append(math.e ** (first + place * (last - first) / (count - 1)))\n', 'equal factors: e to a power of ten')
add(S, F, '        rates.append(10 ** (place * (last - first) / (count - 1)))\n', 'equal factors: the first rate is one')
add(S, F, '        rates.append(10 ** (first + (place + 1) * (last - first) / (count - 1)))\n', 'equal factors: every rate a factor too high')
add(S, F, '        rates.append(10 ** (first + place * (last - first) / (count - 1)) / 2)\n', 'equal factors: every rate is halved')
add(S, '    first = math.log10(low)\n', '    first = math.log(low)\n', 'equal factors: a natural logarithm of the low end')
add(S, '    last = math.log10(high)\n', '    last = math.log10(high) + 1\n', 'equal factors: the high end is a power of ten higher')
add(S, '    first = math.log10(low)\n', '    first = low\n', 'equal factors: the low end is taken for its power')

# ---- tried
add(S, '    start = loss_after(0.0, steps)\n', '    start = 0.0\n', 'tried: the loss at the start is nothing')
add(S, '        if loss > start:\n', '        if loss >= start:\n', 'tried: a trial that ends at the loss of the start counts as above it')
add(S, '        if loss > start:\n', '        if loss < start:\n', 'tried: the trials under the start are counted')
add(S, '            above += 1\n', '            above += 2\n', 'tried: a trial above the start counts twice')
add(S, '        losses.append(loss)\n', '        losses.insert(0, loss)\n', 'tried: the losses come back from the last to the first')
add(S, '    lowest = min(losses)\n', '    lowest = max(losses)\n', 'tried: the highest loss is called the best')
add(S, '    lowest = min(losses)\n', '    lowest = losses[0]\n', 'tried: the first loss is called the best')
T = '    return losses, lowest, rates[losses.index(lowest)], above\n'
add(S, T, '    return losses, lowest, rates[0], above\n', 'tried: the first rate is named as the best')
add(S, T, '    return losses, lowest, losses.index(lowest), above\n', 'tried: the place of the best rate is given, and not the rate')
add(S, T, '    return losses, lowest, rates[losses.index(lowest)], len(rates) - above\n', 'tried: the trials under the start are given back')
add(S, T, '    return losses, lowest, rates[len(rates) - 1 - losses[::-1].index(lowest)], above\n', 'tried: of equal losses the last rate is named')

# ---- shown and row
add(S, '    if loss < 1000:\n', '    if loss < 100:\n', 'shown: a loss over a hundred is a power of ten')
add(S, '    if loss < 1000:\n', '    if loss <= 1000:\n', 'shown: a loss of a thousand has two decimals')
add(S, '        return f"{loss:.2f}"\n', '        return f"{loss:.1f}"\n', 'shown: one decimal')
add(S, '    return f"{loss:.0e}"\n', '    return f"{loss:.1e}"\n', 'shown: a power of ten with a decimal')
add(S, '    line = f"  {name}"\n', '    line = f" {name}"\n', 'row: one blank before the name')
add(S, '        line += f"{text:>8}"\n', '        line += f"{text:>9}"\n', 'row: columns of nine')
add(S, '        line += f"{text:>8}"\n', '        line += f"{text:<8}"\n', 'row: every text at the left end of its column')
add(S, '        line += f"{text:>8}"\n', '        line = f"{text:>8}"\n', 'row: only the last text is kept')
add(S, '        line += f"{text:>8}"\n', '        line += f"{text[:8]:>8}"\n', 'row: a long text is cut')

# ---- report
add(S, '        rate_texts.append(f"{rate:.0e}")\n', '        rate_texts.append(f"{rate:.1e}")\n', 'report: the rates with a decimal')
add(S, '        loss_texts.append(shown(loss))\n', '        loss_texts.append(shown(rate))\n', 'report: the rates in the line of the losses')
add(S, '    print(row("rate", rate_texts))\n    print(row("loss", loss_texts))\n', '    print(row("loss", loss_texts))\n    print(row("rate", rate_texts))\n', 'report: the losses above the rates')
add(S, '    print(row("rate", rate_texts))\n', '    print(row("rates", rate_texts))\n', 'report: another name for the first line')
add(S, '    print(f"  {above} of {len(rates)} trials end above', '    print(f"  {len(rates) - above} of {len(rates)} trials end above', 'report: the trials under the start are said to end above it')
add(S, '          f"and the best is {shown(lowest)}, at {where:.0e}")\n', '          f"and the best is {shown(lowest)}, at {where:.1e}")\n', 'report: the best rate with a decimal')
add(S, '          f"and the best is {shown(lowest)}, at {where:.0e}")\n', '          f"and the best is {lowest:.1f}, at {where:.0e}")\n', 'report: the best loss with one decimal')
add(S, '    return lowest, where, above\n', '    return lowest, above, where\n', 'report: the count before the rate')
add(S, '    return lowest, where, above\n', '    return where, lowest, above\n', 'report: the rate before the loss')

# ---- what the file prints
add(S, '    shipped = report(equal_steps(LOW, HIGH, TRIALS), STEPS)\n', '    shipped = report(equal_factors(LOW, HIGH, TRIALS), STEPS)\n', 'output: the rule under the heading of what shipped')
add(S, '    planned = report(equal_factors(LOW, HIGH, TRIALS), STEPS)\n', '    planned = report(equal_steps(LOW, HIGH, TRIALS), STEPS)\n', 'output: what shipped under the heading of the rule')
add(S, '    planned = report(equal_factors(LOW, HIGH, TRIALS), STEPS)\n', '    planned = report(equal_factors(LOW, HIGH, TRIALS + 1), STEPS)\n', 'output: the rule gets a trial more')
add(S, 'the loss starts at {start:.2f}")\n', 'the loss starts at {start:.1f}")\n', 'output: the loss at the start with one decimal')
add(S, '          f"to {HIGH:.0e}; the loss starts', '          f"to {HIGH}; the loss starts', 'output: the high end as Python writes it')
add(S, '    print()\n', '', 'output: no empty line under the first')
add(S, '    start = loss_after(0.0, STEPS)\n    print(', '    start = loss_after(LOW, STEPS)\n    print(', 'output: the loss after the lowest rate as the loss at the start')

# ---- the answer of the practice variation
A = 'practice_answer.py'
D = '        rates.append(10 ** rng.uniform(first, last))\n'
add(A, D, '        rates.append(rng.uniform(first, last))\n', 'answer file: the power is given back, and not ten to the power')
add(A, D, '        rates.append(10 ** rng.uniform(low, high))\n', 'answer file: the rates themselves are taken for powers')
add(A, D, '        rates.append(math.e ** rng.uniform(first, last))\n', 'answer file: e to a power of ten')
add(A, D, '        rates.append(10 ** rng.uniform(last, first))\n', 'answer file: the draw runs from the high end to the low')
add(A, D, '        rates.append(rng.uniform(low, high))\n', 'answer file: the draw that shipped')
add(A, D, '        rates.append(10 ** (first + (last - first) * rng.random() ** 2))\n', 'answer file: the draw leans to the low end')
add(A, D, '        rates.append(10 ** round(rng.uniform(first, last)))\n', 'answer file: only whole powers of ten are drawn')
add(A, '    first = math.log10(low)\n', '    first = math.log10(low) + 1\n', 'answer file: the lowest power of ten is never drawn')
add(A, '    last = math.log10(high)\n', '    last = math.log10(high) - 1\n', 'answer file: the highest power of ten is never drawn')
add(A, '    for trial in range(count):\n', '    for trial in range(count - 1):\n', 'answer file: a rate too few')
add(A, '        counts[min(math.floor(math.log10(rate)) + 5, 4)] += 1\n', '        counts[min(math.floor(math.log10(rate)) + 4, 4)] += 1\n', 'answer file: every rate is counted a power of ten too low')
add(A, '        counts[min(math.floor(math.log10(rate)) + 5, 4)] += 1\n', '        counts[min(math.ceil(math.log10(rate)) + 5, 4)] += 1\n', 'answer file: every rate is counted a power of ten too high')
add(A, '        if loss_after(rate, STEPS) < loss_after(best, STEPS):\n', '        if loss_after(rate, STEPS) > loss_after(best, STEPS):\n', 'answer file: the worst rate is called the best')
add(A, '    print(f"the best loss is {loss_after(best, STEPS):.2f}, at {best:.1e}")\n', '    print(f"the best loss is {loss_after(best, STEPS):.2f}, at {best:.0e}")\n', 'answer file: the best rate without its decimal')
add(A, '    print(f"the best loss is {loss_after(best, STEPS):.2f}, at {best:.1e}")\n', '    print(f"the best loss is {loss_after(best, STEPS):.1f}, at {best:.1e}")\n', 'answer file: the best loss with one decimal')
add(A, 'DRAWS = 20\n', 'DRAWS = 10\n', 'answer file: ten draws')
add(A, 'SEED = 15301\n', 'SEED = 15302\n', 'answer file: another seed')
add(A, '''    print(f"in the five powers of ten, from {LOW:.0e} up: {' '.join(told)}")\n''', '''    print(f"in the five powers of ten, from {LOW:.0e} up: {', '.join(told)}")\n''', 'answer file: commas between the counts')

# ---- the practice file as shipped
ST = 'starter.py'
add(ST, '        rates.append(rng.uniform(low, high))\n', '        rates.append(rng.uniform(low, high / 10))\n', 'starter: as shipped the draw ends a power of ten lower')
add(ST, '"every power between the two ends has the same chance")\n        sys.exit(1)', '"every power between the two ends has the same chance")\n        sys.exit(0)', 'starter: the failed check as shipped exits with 0')
add(ST, '"every power between the two ends has the same chance")', '"every power has the same chance")', 'starter: a shorter message')
add(ST, '        counts[min(math.floor(math.log10(rate)) + 5, 4)] += 1\n', '        counts[math.floor(math.log10(rate)) + 5] += 1\n', 'starter: a rate at the high end has no power of ten to be counted in')
add(ST, '    if len(rates) != DRAWS:\n', '    if len(rates) > DRAWS:\n', 'starter: the first check lets a sweep pass that has a rate too few')
add(ST, '        if not LOW <= rate <= HIGH:\n', '        if not rate <= HIGH:\n', 'starter: the second check lets a rate pass that is under the low end')
add(ST, '        if not LOW <= rate <= HIGH:\n', '        if not LOW <= rate:\n', 'starter: the second check lets a rate pass that is over the high end')
add(ST, '    if max(counts) > DRAWS // 2 or counts.count(0) > 1:\n', '    if max(counts) > DRAWS // 2:\n', 'starter: the third check lets a draw pass that leaves two powers of ten out')
add(ST, '    if max(counts) > DRAWS // 2 or counts.count(0) > 1:\n', '    if counts.count(0) > 1:\n', 'starter: the third check lets a draw pass that leans to one end')
add(ST, '    if max(counts) > DRAWS // 2 or counts.count(0) > 1:\n', '    if max(counts) > DRAWS or counts.count(0) > 4:\n', 'starter: the third check lets the draw that shipped pass')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)

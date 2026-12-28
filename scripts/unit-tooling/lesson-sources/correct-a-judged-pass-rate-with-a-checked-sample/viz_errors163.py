"""Deliberate errors for the model of the figure of lesson 163: each is one change of the text of
checkedSampleModel.js that the figure tests must notice. An entry is (old, new, what)."""

E = []


def add(old, new, what):
    E.append((old, new, what))


def each(line, changes):
    """Several errors in one line of the model."""
    for part, other, what in changes:
        assert line.count(part) == 1, (part, what, line.count(part))
        add(line, line.replace(part, other), what)


# ---------------------------------------------------------------- the port of the lesson
NAMED = "const named = (name, message) => { const error = new Error(message); error.name = name; return error; };"
each(NAMED, [(" error.name = name;", "", "errors: an error has no name of its own"), ("new Error(message)", "new Error(name)", "errors: an error has its name as its message")])
add("  const letters = [...kind];", "  const letters = kind.split('');", "letters: a character outside the first plane counts as two letters")
LEN = "  if (letters.length !== 2) throw named('ValueError', letters.length < 2 ? 'not enough values to unpack' : 'too many values to unpack');"
add(LEN + "\n", "", "letters: a kind of one letter or of three is taken")
each(LEN, [("letters.length !== 2", "letters.length < 2", "letters: a kind of three letters is taken"), ("letters.length !== 2", "letters.length > 2", "letters: a kind of one letter is taken"), ("'ValueError'", "'TypeError'", "letters: a kind of another length has the name of another error")])
add("  const seen = { p: 0, f: 0 };\n  const good = { p: 0, f: 0 };", "  const seen = { f: 0, p: 0 };\n  const good = { p: 0, f: 0 };", "piles: the failed pile comes first")
P1 = "    if (!Object.hasOwn(seen, judge) || !'gb'.includes(people)) throw named('ValueError', `checked answers are pg, pb, fg or fb, and not ${judge + people}`);"
add(P1 + "\n", "", "piles: a kind that is none is another error or none")
each(P1, [("!Object.hasOwn(seen, judge) || ", "", "piles: what the judge said is not looked at"), (" || !'gb'.includes(people)", "", "piles: what people said is not looked at"), ("!'gb'.includes(people)", "!'gbx'.includes(people)", "piles: another letter of the people is taken"),
          ("'ValueError'", "'KeyError'", "piles: a kind that is none has the name of another error"),
          ("and not ${judge + people}", "and not ${people + judge}", "piles: the message names the two letters the wrong way round"), ("checked answers are pg,", "a checked answer is pg,", "piles: a kind that is none has other words")])
P2 = "    if (count < 0) throw named('ValueError', `${count} checked answers of the kind ${judge + people} is no count`);\n    seen[judge] += count;"
add(P2, "    seen[judge] += count;", "piles: a count below 0 is taken")
each(P2, [("count < 0", "count <= 0", "piles: a count of 0 is refused"), ("'ValueError'", "'RangeError'", "piles: a count below 0 has the name of another error"), ("of the kind ${judge + people} is", "of the kind ${judge} is", "piles: the message names half the kind"),
          ("seen[judge] += count;", "seen[judge] += 1;", "piles: every kind counts as one checked answer")])
P3 = "    good[judge] += people === 'g' ? count : 0;"
each(P3, [("people === 'g' ? count : 0", "count", "piles: every checked answer counts as good"), ("people === 'g' ? count : 0", "people === 'b' ? count : 0", "piles: the bad answers are counted as the good ones"), ("people === 'g' ? count : 0", "people === 'g' ? 1 : 0", "piles: a kind with good answers counts as one good answer"),
          ("good[judge] +=", "good[judge] =", "piles: the last kind of a pile says how many are good")])
C1 = "  if (!(passed >= 0 && passed <= total) || total === 0) throw named('ValueError', `${passed} of ${total} answers passed is no count`);"
add(C1 + "\n", "", "corrected: counts that are no counts are taken")
each(C1, [(" || total === 0", "", "corrected: no answers at all gives no error"), ("passed >= 0 && ", "", "corrected: fewer than no passed answers are taken"), (" && passed <= total", "", "corrected: more passed answers than answers are taken"), ("passed >= 0", "passed > 0", "corrected: no passed answer is refused"),
          ("passed <= total", "passed < total", "corrected: all answers passed is refused"), ("'ValueError'", "'ZeroDivisionError'", "corrected: counts that are no counts have the name of another error"),
          ("${passed} of ${total} answers", "${total} of ${passed} answers", "corrected: the message has its two counts the other way round")])
add(C1 + "\n  const { seen, good } = piles(checked);", "  const { seen, good } = piles(checked);\n" + C1, "corrected: the checked answers are read before the counts are looked at")
C2 = "  for (const [verdict, count] of [['p', passed], ['f', total - passed]]) {"
each(C2, [("['f', total - passed]", "['f', total]", "corrected: the failed pile is as large as all answers"), ("[['p', passed], ['f', total - passed]]", "[['p', passed]]", "corrected: the failed pile is left out"),
          ("[['p', passed], ['f', total - passed]]", "[['f', passed], ['p', total - passed]]", "corrected: the two piles are swapped")])
add("    if (count === 0) continue;\n    if (seen[verdict] === 0) throw", "    if (seen[verdict] === 0) throw", "corrected: a pile without answers needs a checked answer")
C3 = "    if (seen[verdict] === 0) throw named('ValueError', `no checked answer has the verdict ${verdict}`);\n    rate += count / total * good[verdict] / seen[verdict];"
each(C3, [("throw named('ValueError', `no checked answer has the verdict ${verdict}`);", "continue;", "corrected: a pile that nobody checked is left out"), ("seen[verdict] === 0", "good[verdict] === 0", "corrected: a pile of which no checked answer is good is refused"),
          ("'ValueError'", "'LookupError'", "corrected: a pile that nobody checked has the name of another error"), ("has the verdict ${verdict}", "has the verdict ${count}", "corrected: the message names the count and not the verdict"),
          ("rate += count / total * good[verdict] / seen[verdict];", "rate += good[verdict] / seen[verdict];", "corrected: the piles are not weighed"),
          ("rate += count / total * good[verdict] / seen[verdict];", "rate += count / total * good[verdict] / (seen.p + seen.f);", "corrected: the good answers of a pile are divided by all checked answers"),
          ("rate += count / total * good[verdict] / seen[verdict];", "rate = count / total * good[verdict] / seen[verdict];", "corrected: only the last pile counts"),
          ("rate += count / total * good[verdict] / seen[verdict];", "rate += count / total * (seen[verdict] - good[verdict]) / seen[verdict];", "corrected: the share of bad answers is taken"),
          ("rate += count / total * good[verdict] / seen[verdict];", "rate += count / total * (good[verdict] + 1) / (seen[verdict] + 2);", "corrected: every share is pulled towards one half")])
add("  return rate;\n}\n// piles as the practice files have it", "  return Math.round(rate * 1000) / 1000;\n}\n// piles as the practice files have it", "corrected: the rate is rounded to three places")
V1 = "    if (!'gb'.includes(people)) throw named('ValueError', `people say g or b of an answer, and not ${people}`);"
add(V1 + "\n", "", "every verdict: a letter of the people that is none is taken")
each(V1, [("!'gb'.includes(people)", "!'gbq'.includes(people)", "every verdict: another letter of the people is taken"), ("'ValueError'", "'KeyError'", "every verdict: a letter that is none has the name of another error"), ("and not ${people}", "and not ${judge}", "every verdict: the message names the letter of the judge")])
V2 = "    if (count < 0) throw named('ValueError', `${count} checked answers of the kind ${judge + people} is no count`);\n    seen.set(judge, (seen.get(judge) ?? 0) + count);"
add(V2, "    seen.set(judge, (seen.get(judge) ?? 0) + count);", "every verdict: a count below 0 is taken")
each(V2, [("'ValueError'", "'RangeError'", "every verdict: a count below 0 has the name of another error"), ("of the kind ${judge + people} is", "of the kind ${people + judge} is", "every verdict: the message names the kind the wrong way round"),
          ("(seen.get(judge) ?? 0) + count", "(seen.get(judge) ?? 0) + 1", "every verdict: every kind counts as one checked answer"), ("(seen.get(judge) ?? 0) + count", "count", "every verdict: the last kind of a pile says how many were checked")])
V3 = "    good.set(judge, (good.get(judge) ?? 0) + (people === 'g' ? count : 0));"
each(V3, [("(people === 'g' ? count : 0)", "count", "every verdict: every checked answer counts as good"), ("(good.get(judge) ?? 0) + ", "", "every verdict: the last kind of a pile says how many are good"), ("people === 'g'", "people === 'b'", "every verdict: the bad answers are counted as the good ones")])
add("  if (count === 0) return 0;\n  if ((seen.get(verdict) ?? 0) === 0)", "  if ((seen.get(verdict) ?? 0) === 0)", "pile: a pile without answers needs a checked answer")
PL = "  if ((seen.get(verdict) ?? 0) === 0) throw named('ValueError', `no checked answer has the verdict ${verdict}`);\n  return count / total * good.get(verdict) / seen.get(verdict);"
each(PL, [("if ((seen.get(verdict) ?? 0) === 0) throw named('ValueError', `no checked answer has the verdict ${verdict}`);", "if ((seen.get(verdict) ?? 0) === 0) return 0;", "pile: a pile that nobody checked is left out"),
          ("(seen.get(verdict) ?? 0) === 0", "!seen.has(verdict)", "pile: a pile whose checked answers add up to none is divided by nothing"), ("'ValueError'", "'KeyError'", "pile: a pile that nobody checked has the name of another error"),
          ("has the verdict ${verdict}", "of the pile ${verdict}", "pile: a pile that nobody checked has other words"), ("return count / total * good.get(verdict) / seen.get(verdict);", "return good.get(verdict) / seen.get(verdict);", "pile: the piles are not weighed"),
          ("return count / total * good.get(verdict) / seen.get(verdict);", "return count / total * (seen.get(verdict) - good.get(verdict)) / seen.get(verdict);", "pile: the share of bad answers is taken")])
T1 = "  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);\n  if (total === 0) throw named('ValueError', 'no answer was judged');"
each(T1, [("sum + count, 0", "sum + count, 1", "total: one answer too many"), ("  if (total === 0) throw named('ValueError', 'no answer was judged');", "", "total: counts without an answer give no error"), ("'ValueError'", "'ZeroDivisionError'", "total: counts without an answer have the name of another error"),
          ("'no answer was judged'", "'no answers'", "total: counts without an answer have other words"), ("sum + count, 0", "sum + 1, 0", "total: the verdicts are counted and not their answers")])
S1 = "  if (!Object.hasOwn(counts, 'p')) throw named('KeyError', 'p');"
add(S1 + "\n", "", "shipped rate: counts without a passed pile give no error")
each(S1, [("named('KeyError', 'p')", "named('ValueError', 'p')", "shipped rate: counts without a passed pile have the name of another error"), ("named('KeyError', 'p')", "named('KeyError', 'f')", "shipped rate: the error names the failed pile")])
add("  const total = totalOf(counts);\n  if (!Object.hasOwn(counts, 'p')) throw named('KeyError', 'p');", "  if (!Object.hasOwn(counts, 'p')) throw named('KeyError', 'p');\n  const total = totalOf(counts);", "shipped rate: the passed pile is asked for before the answers are added up")
S2 = "  return pile('p', counts.p, total, found) + pile('f', total - counts.p, total, found);"
each(S2, [("pile('f', total - counts.p, total, found)", "pile('f', counts.f ?? 0, total, found)", "shipped rate: the unsure answers are left out"), (" + pile('f', total - counts.p, total, found)", "", "shipped rate: the failed pile is left out"),
          ("pile('p', counts.p, total, found) + pile('f', total - counts.p, total, found)", "pile('f', total - counts.p, total, found) + pile('p', counts.p, total, found)", "shipped rate: the failed pile is looked at first")])
add("  const found = everyVerdict(checked);\n  const total = totalOf(counts);\n  if (!Object.hasOwn(counts, 'p'))", "  const total = totalOf(counts);\n  const found = everyVerdict(checked);\n  if (!Object.hasOwn(counts, 'p'))", "shipped rate: the answers are added up before the checked ones are read")
E1 = "  for (const [verdict, count] of Object.entries(counts)) rate += pile(verdict, count, total, found);"
each(E1, [("Object.entries(counts)", "Object.entries(counts).slice(0, 2)", "every pile: only the first two verdicts are piles"), ("rate += pile(", "rate = pile(", "every pile: only the last pile counts"), ("pile(verdict, count, total, found)", "pile(verdict, count, total - (counts.u ?? 0), found)", "every pile: the unsure answers are left out of the total")])
add("export const nine = (value) => Number(value.toPrecision(9));", "export const nine = (value) => Number(value.toPrecision(8));", "nine: a number is kept to eight digits")
add("export const nine = (value) => Number(value.toPrecision(9));", "export const nine = (value) => Number(value.toFixed(9));", "nine: a number is kept to nine decimals")
add("const lengthOf = (text) => [...text].length;", "const lengthOf = (text) => text.length;", "length: a text is as long as JavaScript counts it")
ROOM = "export const ROOM = { models: 2, name: 7, answers: 99999, cells: 25, verdicts: 3 };"
each(ROOM, [("models: 2", "models: 3", "room: three models"), ("name: 7", "name: 8", "room: a name of eight characters"), ("name: 7", "name: 6", "room: a name of six characters"), ("answers: 99999", "answers: 100000", "room: a hundred thousand answers"), ("answers: 99999", "answers: 99998", "room: 99,998 answers"),
            ("cells: 25", "cells: 26", "room: 26 checked answers of a pile"), ("cells: 25", "cells: 24", "room: 24 checked answers of a pile"), ("verdicts: 3", "verdicts: 4", "room: four verdicts"), ("verdicts: 3", "verdicts: 2", "room: two verdicts")])

# ---------------------------------------------------------------- the trace
K1 = "  const known = (list) => list.length === ROOM.models && list.every((name) => lengthOf(name) > 0 && lengthOf(name) <= ROOM.name);"
each(K1, [("list.length === ROOM.models && ", "", "trace: any number of models is taken"), ("list.length === ROOM.models", "list.length <= ROOM.models", "trace: one model is taken"), ("lengthOf(name) > 0 && ", "", "trace: a model without a name is taken"),
          (" && lengthOf(name) <= ROOM.name", "", "trace: a name of eight characters is taken"), ("lengthOf(name) <= ROOM.name", "lengthOf(name) < ROOM.name", "trace: a name of seven characters is refused")])
K2 = "  if (!known(names) || !known(Object.keys(practice.judged))) throw named('ValueError', `two models, each with a name of ${ROOM.name} characters at most`);"
each(K2, [("!known(names) || ", "", "trace: the models of the lesson are not looked at"), (" || !known(Object.keys(practice.judged))", "", "trace: the models of the practice variation are not looked at"), ("'ValueError'", "'LookupError'", "trace: wrong models have the name of another error"),
          ("two models, each with", "two models with", "trace: wrong models have other words")])
K3 = "  if (names.some((name) => !judged[name].every(Number.isInteger) || judged[name][1] > ROOM.answers)) throw named('ValueError', `whole numbers of answers, ${ROOM.answers} at most`);"
add(K3 + "\n", "", "trace: answers that are no whole numbers and too many answers are taken")
each(K3, [("!judged[name].every(Number.isInteger) || ", "", "trace: answers that are no whole numbers are taken"), (" || judged[name][1] > ROOM.answers", "", "trace: a hundred thousand answers are taken"), ("judged[name][1] > ROOM.answers", "judged[name][1] >= ROOM.answers", "trace: 99,999 answers are refused"),
          ("'ValueError'", "'OverflowError'", "trace: wrong counts of answers have the name of another error"), ("whole numbers of answers,", "numbers of answers,", "trace: wrong counts of answers have other words")])
M1 = "    const rate = corrected(passed, total, checked[model]);"
each(M1, [("corrected(passed, total, checked[model])", "corrected(passed, total, checked[names[0]])", "trace: both models are corrected with the checked answers of the first"), ("corrected(passed, total, checked[model])", "passed / total", "trace: the corrected rate is the judged one")])
add("    const { seen, good } = piles(checked[model]);", "    const { seen, good } = piles(checked[names[0]]);", "trace: both models are told with the piles of the first")
M2 = "    if (!Object.values(checked[model]).every(Number.isInteger) || seen.p > ROOM.cells || seen.f > ROOM.cells) throw named('ValueError', `whole numbers of checked answers, ${ROOM.cells} of a pile at most`);"
add(M2 + "\n", "", "trace: checked answers that are no whole numbers and too many of a pile are taken")
each(M2, [("!Object.values(checked[model]).every(Number.isInteger) || ", "", "trace: checked answers that are no whole numbers are taken"), ("seen.p > ROOM.cells || ", "", "trace: 26 checked answers of the passed pile are taken"), (" || seen.f > ROOM.cells", "", "trace: 26 checked answers of the failed pile are taken"),
          ("seen.p > ROOM.cells", "seen.p >= ROOM.cells", "trace: 25 checked answers of the passed pile are refused"), ("'ValueError'", "'RangeError'", "trace: wrong counts of checked answers have the name of another error"),
          ("of a pile at most", "at most", "trace: wrong counts of checked answers have other words")])
M3 = "    return { model, passed, total, seen, good, judged: nine(passed / total), corrected: nine(rate), plain: nine((good.p + good.f) / (seen.p + seen.f)) };"
each(M3, [("judged: nine(passed / total)", "judged: passed / total", "trace: the judged rate is kept whole"), ("judged: nine(passed / total)", "judged: nine(1 - passed / total)", "trace: the share of failed answers is told as the judged rate"), ("corrected: nine(rate)", "corrected: rate", "trace: the corrected rate is kept whole"),
          ("plain: nine((good.p + good.f) / (seen.p + seen.f))", "plain: nine(good.p / seen.p)", "trace: the share of the passed pile is told for all checked answers"), ("(good.p + good.f) / (seen.p + seen.f)", "(good.p + good.f) / total", "trace: the good checked answers are divided by all answers"),
          ("{ model, passed, total,", "{ model, passed: total, total: passed,", "trace: the passed and all answers are swapped")])
N1 = "    if (verdicts.length === 0 || verdicts.length > ROOM.verdicts || verdicts.some(([verdict, count]) => lengthOf(verdict) !== 1 || !Number.isInteger(count) || count < 0 || count > ROOM.answers)) {"
each(N1, [("verdicts.length === 0 || ", "", "trace: a practice model without a verdict is another error"), ("verdicts.length > ROOM.verdicts || ", "", "trace: four verdicts are taken"), ("verdicts.length > ROOM.verdicts", "verdicts.length >= ROOM.verdicts", "trace: three verdicts are refused"),
          ("lengthOf(verdict) !== 1 || ", "", "trace: a verdict of several letters is taken"), ("lengthOf(verdict) !== 1", "verdict.length !== 1", "trace: a verdict outside the first plane is refused"), ("!Number.isInteger(count) || ", "", "trace: a count of a verdict that is not whole is taken"),
          ("count < 0 || ", "", "trace: a count of a verdict below 0 is taken"), (" || count > ROOM.answers", "", "trace: a hundred thousand answers of a verdict are taken"), ("count > ROOM.answers", "count >= ROOM.answers", "trace: 99,999 answers of a verdict are refused")])
N2 = "      throw named('ValueError', `one to ${ROOM.verdicts} verdicts of one letter, each with a whole number of answers`);"
each(N2, [("'ValueError'", "'AssertionError'", "trace: wrong verdicts have the name of another error"), ("verdicts of one letter", "verdicts", "trace: wrong verdicts have other words")])
add("    const { seen, good } = everyVerdict(practice.checked[model]);", "    const { seen, good } = everyVerdict(checked[model] ?? {});", "trace: the practice variation is told with the checked answers of the lesson")
N3 = "    return { model, counts, seen: Object.fromEntries(seen), good: Object.fromEntries(good), shipped: nine(shippedRate(counts, practice.checked[model])), answer: nine(everyPile(counts, practice.checked[model])) };"
each(N3, [("shipped: nine(shippedRate(counts, practice.checked[model])), answer: nine(everyPile(counts, practice.checked[model]))", "shipped: nine(everyPile(counts, practice.checked[model])), answer: nine(shippedRate(counts, practice.checked[model]))",
           "trace: the two versions of the practice variation are swapped"), ("answer: nine(everyPile(counts, practice.checked[model]))", "answer: nine(shippedRate(counts, practice.checked[model]))", "trace: the answer of the practice variation is what ships"),
          ("seen: Object.fromEntries(seen), good: Object.fromEntries(good)", "seen: Object.fromEntries(good), good: Object.fromEntries(seen)", "trace: the checked and the good answers of the practice variation are swapped"),
          ("shipped: nine(shippedRate(", "shipped: (shippedRate(", "trace: the rate of what ships is kept whole")])
add("  return { models, practice: practiced };", "  return { models, practice: practiced.slice().reverse() };", "trace: the models of the practice variation in the other order")
add("  return { models, practice: practiced };", "  return { models: models.slice().reverse(), practice: practiced };", "trace: the models of the lesson in the other order")

# ---------------------------------------------------------------- the timeline and its words
DUR = "const DURATION = { judged: 4.2, ahead: 4.2, checked: 4.4, weighed: 4.2, corrected: 4.4, plain: 4.4, practice: 4.2 };"
each(DUR, [("judged: 4.2", "judged: 4.4", "pace: the judged rates take longer"), ("ahead: 4.2", "ahead: 4.0", "pace: who is ahead is shorter"), ("checked: 4.4", "checked: 4.2", "pace: the checked answers are shorter"), ("weighed: 4.2", "weighed: 4.4", "pace: the weighing takes longer"),
           ("corrected: 4.4", "corrected: 4.6", "pace: the corrected rates take longer"), ("plain: 4.4", "plain: 4.2", "pace: the checked answers alone are shorter"), ("practice: 4.2", "practice: 2.9", "pace: the practice variation is under three seconds")])
SEVERAL = "export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);"
each(SEVERAL, [("count === 1", "count <= 1", "words: nothing is said in the singular"), ("`1 ${single}`", "`one ${single}`", "words: one is written as a word"), ("`${count} ${many}`", "`${count} ${single}`", "words: many are said in the singular")])
JOINED = "export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);"
each(JOINED, [("items.length < 2", "items.length < 3", "words: two items are run together"), ("join(', ')} and", "join(', ')}, and", "words: a comma before and"), ("items.slice(0, -1)", "items.slice(1, -1)", "words: the first of several items is left out")])
PCT = "export const percent = (rate) => `${(rate * 100).toFixed(1)}%`;"
each(PCT, [("toFixed(1)", "toFixed(0)", "words: a rate has no place"), ("toFixed(1)", "toFixed(2)", "words: a rate has two places"), ("(rate * 100)", "(rate)", "words: a rate is not in a hundred"), ("}%`", "} %`", "words: a blank before the sign")])
CNT = "export const counted = (count) => (count < 1000 ? String(count) : `${Math.floor(count / 1000)},${String(count % 1000).padStart(3, '0')}`);"
each(CNT, [("count < 1000 ?", "count <= 1000 ?", "words: a thousand has no comma"), ("padStart(3, '0')", "padStart(2, '0')", "words: the last three digits lose a nought"), ("},${String", "}.${String", "words: a point before the hundreds"), ("Math.floor(count / 1000)", "Math.round(count / 1000)", "words: the thousands are rounded up")])
O1 = "  const lead = Math.abs(one[rate] - other[rate]) * 100;"
each(O1, [("Math.abs(one[rate] - other[rate]) * 100", "Math.abs(one[rate] - other[rate])", "order: the lead is not in points"), ("Math.abs(one[rate] - other[rate])", "(one[rate] - other[rate])", "order: the lead has a sign")])
O2 = "  if (one[rate] === other[rate]) return { level: true, first: one, second: other, lead };"
add(O2 + "\n", "", "order: two models with one rate are not level")
each(O2, [("level: true", "level: false", "order: level models are told as not level")])
O3 = "  return one[rate] > other[rate] ? { level: false, first: one, second: other, lead } : { level: false, first: other, second: one, lead };"
each(O3, [("one[rate] > other[rate]", "one[rate] < other[rate]", "order: the worse model comes first"), ("? { level: false, first: one, second: other, lead }", "? { level: true, first: one, second: other, lead }", "order: the first model ahead is told as level"),
          (": { level: false, first: other, second: one, lead }", ": { level: false, first: other, second: other, lead }", "order: the second place has the model that is ahead")])
AH = "export const aheadSaid = (found, rate) => (found.level ? `the two models are level at ${percent(found.first[rate])}` : `${found.first.model} is ahead by ${found.lead.toFixed(1)} points`);"
each(AH, [("found.first.model} is ahead", "found.second.model} is ahead", "words: the model that is behind is named as ahead"), ("found.lead.toFixed(1)", "found.lead.toFixed(0)", "words: a lead has no place"), ("are level at", "are level, at", "words: level models have other words"),
          ("is ahead by", "leads by", "words: a lead has other words")])
FS = "export const foundSaid = (row) => [[row.seen.p, `${row.good.p} of ${row.seen.p} that passed`], [row.seen.f, `${row.good.f} of ${row.seen.f} that failed`]].filter(([seen]) => seen > 0).map(([seen, text]) => text).join(' and ');"
each(FS, [(".filter(([seen]) => seen > 0)", "", "words: a pile that nobody checked is named"), ("`${row.good.p} of ${row.seen.p} that passed`", "`${row.good.f} of ${row.seen.p} that passed`", "words: the good failed answers are said for the passed pile"),
          ("`${row.good.f} of ${row.seen.f} that failed`", "`${row.good.f} of ${row.seen.p} that failed`", "words: the checked passed answers are said for the failed pile"), (".join(' and ')", ".join(', ')", "words: the two piles are parted by a comma")])
WS1 = "export const weighedSaid = (row) => [[row.passed, `${percent(row.judged)} of the answers passed, and ${row.good.p} in ${row.seen.p} of those are good`],"
each(WS1, [("${percent(row.judged)} of the answers passed", "${percent(1 - row.judged)} of the answers passed", "words: the share of the failed pile is said for the passed one"), ("${row.good.p} in ${row.seen.p} of those", "${row.seen.p} in ${row.good.p} of those", "words: the checked and the good answers are swapped")])
WS2 = "  [row.total - row.passed, `${percent(1 - row.judged)} failed, and ${row.good.f} in ${row.seen.f} of those are good`]].filter(([count]) => count > 0).map(([count, text]) => text).join('; ');"
each(WS2, [(".filter(([count]) => count > 0)", "", "words: a pile without answers is named"), ("${percent(1 - row.judged)} failed", "${percent(row.judged)} failed", "words: the share of the passed pile is said for the failed one"), (".join('; ')", ".join(', ')", "words: the two piles are parted by a comma in the weighing")])
CS = "export const countsSaid = (counts) => joined(Object.entries(counts).map(([verdict, count]) => `${verdict} ${count}`));"
each(CS, [("`${verdict} ${count}`", "`${count} ${verdict}`", "words: the count before its verdict"), ("Object.entries(counts)", "Object.entries(counts).slice(0, 2)", "words: two verdicts are said")])
add("  const shown = judged.first;", "  const shown = judged.second;", "captions: the weighing is said for the model that is behind")
B1 = "  push('judged', `A judge model passed ${counted(one.passed)} of ${counted(one.total)} answers of model ${one.model} and ${counted(other.passed)} of ${counted(other.total)} of model ${other.model}: ${percent(one.judged)} and ${percent(other.judged)}.`);"
each(B1, [("${counted(one.passed)} of ${counted(one.total)} answers", "${counted(one.total)} of ${counted(one.passed)} answers", "caption 1: the two counts of the first model are swapped"), ("and ${counted(other.passed)} of", "and ${counted(one.passed)} of", "caption 1: the count of the first model is said for the second"),
          ("${percent(one.judged)} and ${percent(other.judged)}", "${percent(other.judged)} and ${percent(one.judged)}", "caption 1: the two judged rates are swapped"), ("A judge model passed", "People passed", "caption 1: people are said to have judged")])
B2 = "  push('ahead', `As judged, ${aheadSaid(judged, 'judged')}. But this is the rate of the judge, and a judge that passes bad answers of one model more easily than of the other has made the comparison for you.`);"
each(B2, [("${aheadSaid(judged, 'judged')}", "${aheadSaid(fixed, 'corrected')}", "caption 2: the corrected order is said as the judged one"), ("But this is the rate of the judge", "And this is the rate of the answers", "caption 2: the judged rate is said to be that of the answers")])
B3 = "  push('checked', `People checked some answers of each pile, and called these good: of model ${one.model}, ${foundSaid(one)}; of model ${other.model}, ${foundSaid(other)}.`);"
each(B3, [("${foundSaid(one)}; of model", "${foundSaid(other)}; of model", "caption 3: what people found for the second model is said for the first"), ("of model ${other.model}, ${foundSaid(other)}", "of model ${other.model}, ${foundSaid(one)}", "caption 3: what people found for the first model is said for the second"),
          ("People checked some answers of each pile", "People checked every answer", "caption 3: every answer is said to be checked")])
B4 = "  push('weighed', `The rule weighs each pile by what people found in it. For model ${shown.model}: ${weighedSaid(shown)}.`);"
each(B4, [("${weighedSaid(shown)}", "${weighedSaid(one)}", "caption 4: the weighing of the first model is said under another name"), ("For model ${shown.model}", "For model ${one.model}", "caption 4: the first model is named for the weighing of another")])
B5 = "  push('corrected', `That makes ${percent(one.corrected)} for model ${one.model} and ${percent(other.corrected)} for model ${other.model}. Corrected, ${aheadSaid(fixed, 'corrected')}.`);"
each(B5, [("${percent(one.corrected)} for model ${one.model}", "${percent(one.judged)} for model ${one.model}", "caption 5: the judged rate of the first model is said as corrected"), ("${percent(other.corrected)} for model", "${percent(one.corrected)} for model", "caption 5: one corrected rate is said twice"),
          ("Corrected, ${aheadSaid(fixed, 'corrected')}", "Corrected, ${aheadSaid(judged, 'judged')}", "caption 5: the judged order is said as the corrected one")])
B6 = "  push('plain', `The checked answers alone will not do: ${percent(one.plain)} of those of ${one.model} are good, and ${percent(other.plain)} of those of ${other.model}. They are not spread over the piles as all answers are, so each pile has to count for its own share.`);"
each(B6, [("${percent(one.plain)} of those", "${percent(one.corrected)} of those", "caption 6: the corrected rate is said for the checked answers alone"), ("and ${percent(other.plain)} of those", "and ${percent(one.plain)} of those", "caption 6: one share of the checked answers is said twice"),
          ("will not do", "will do", "caption 6: the checked answers alone are said to do")])
B7 = "  push('practice', `Practice variation: the judge has ${several(Object.keys(first.counts).length, 'verdict', 'verdicts')}. As shipped, an answer that is neither passed nor failed counts as failed: ${first.model} is at ${percent(first.shipped)} and ${second.model} at ${"
each(B7, [("Object.keys(first.counts).length", "Object.keys(first.counts).length - 1", "caption 7: one verdict fewer"), ("${first.model} is at ${percent(first.shipped)}", "${first.model} is at ${percent(first.answer)}", "caption 7: the rate of the answer is said for what ships"),
          ("counts as failed", "counts as passed", "caption 7: an unsure answer is said to count as passed")])
add("    percent(second.shipped)}. With a pile for every verdict they are at ${percent(first.answer)} and ${percent(second.answer)}.`);", "    percent(second.shipped)}. With a pile for every verdict they are at ${percent(first.shipped)} and ${percent(second.answer)}.`);", "caption 7: the rate of what ships is said for the answer")
add("    percent(second.shipped)}. With a pile for every verdict they are at ${percent(first.answer)} and ${percent(second.answer)}.`);", "    percent(first.shipped)}. With a pile for every verdict they are at ${percent(first.answer)} and ${percent(second.answer)}.`);", "caption 7: one rate of what ships is said twice")
add("  return { beats, duration: t, markers: beats.map((beat) => beat.start) };", "  return { beats, duration: t + 1, markers: beats.map((beat) => beat.start) };", "pace: a second after the last beat")
add("  return { beats, duration: t, markers: beats.map((beat) => beat.start) };", "  return { beats, duration: t, markers: beats.slice(1).map((beat) => beat.start) };", "pace: no marker at the start")
add("  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };", "  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind] + 0.1; };", "pace: a gap between the beats")

# ---------------------------------------------------------------- the scene
add("const clamp01 = (v) => Math.max(0, Math.min(1, v));", "const clamp01 = (v) => Math.min(1, v);", "scene: a part can be less than not there")
add("const clamp01 = (v) => Math.max(0, Math.min(1, v));", "const clamp01 = (v) => Math.max(0, v);", "scene: a part can be more than all there")
add("const ramp = (t, from, duration) => clamp01((t - from) / duration);", "const ramp = (t, from, duration) => clamp01((t - from) * duration);", "scene: a ramp is multiplied by its length")
add("const ramp = (t, from, duration) => clamp01((t - from) / duration);", "const ramp = (t, from, duration) => clamp01(t / duration);", "scene: a ramp begins with its beat")
ROWS = "export const ROWS = { head: 86, first: 104, pitch: 80, name: 28, bar: 80, wide: 600, high: 16, cells: 30, cell: 7, step: 9, failed: 480, said: [312, 712], judged: 700, fixed: 790, letter: 7, lines: [262, 280, 298] };"
each(ROWS, [("head: 86", "head: 88", "places: the heads are lower"), ("first: 104", "first: 106", "places: the first row is lower"), ("pitch: 80", "pitch: 78", "places: the rows are closer"), ("name: 28", "name: 30", "places: the names begin further right"), ("bar: 80", "bar: 84", "places: the bars begin further right"),
            ("wide: 600", "wide: 590", "places: a bar is shorter"), ("high: 16", "high: 14", "places: a bar is lower"), ("cells: 30", "cells: 32", "places: the boxes are lower"), ("cell: 7", "cell: 6", "places: a box is smaller"), ("step: 9", "step: 10", "places: the boxes are further apart"),
            ("failed: 480", "failed: 476", "places: the boxes of the failed pile begin further left"), ("said: [312, 712]", "said: [316, 712]", "places: what the passed boxes say is further right"), ("said: [312, 712]", "said: [312, 708]", "places: what the failed boxes say is further left"),
            ("judged: 700", "judged: 704", "places: the judged rates are further right"), ("fixed: 790", "fixed: 786", "places: the corrected rates are further left"), ("letter: 7", "letter: 6", "places: a character is narrower"), ("lines: [262, 280, 298]", "lines: [264, 280, 298]", "places: the first line is lower"),
            ("lines: [262, 280, 298]", "lines: [262, 282, 298]", "places: the second line is lower"), ("lines: [262, 280, 298]", "lines: [262, 280, 296]", "places: the third line is higher")])
add("export const X_NOTE = 28;", "export const X_NOTE = 30;", "places: the lines of text begin further right")
add("export const yOf = (row) => ROWS.first + ROWS.pitch * row;", "export const yOf = (row) => ROWS.first + ROWS.pitch * (row + 1);", "places: the rows begin one row lower")
add("  const t = Math.max(0, Math.min(elapsed, timeline.duration));", "  const t = Math.min(elapsed, timeline.duration);", "scene: a time before the start is not set to the start")
add("  const t = Math.max(0, Math.min(elapsed, timeline.duration));", "  const t = Math.max(0, elapsed);", "scene: a time after the end is not set to the end")
add("  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);", "  let beatIndex = timeline.beats.findIndex((beat) => t <= beat.start + beat.duration);", "scene: a beat is still on at the first moment of the next")
add("  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;", "  if (beatIndex < 0) beatIndex = 0;", "scene: at the end the first beat is on")
add("  const local = t - beat.start;", "  const local = t;", "scene: the time of a beat is counted from the start of the figure")
add("  const finished = t >= timeline.duration;", "  const finished = t > timeline.duration;", "scene: the figure is never finished")
STATE = "  const state = (kind, from, duration) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0));"
each(STATE, [("beatIndex > indexOf_(kind) ? 1", "beatIndex > indexOf_(kind) ? 0", "scene: a part is gone after its beat"), ("ramp(local, from, duration) : 0", "ramp(local, from, duration) : 1", "scene: a part is there before its beat"), ("ramp(local, from, duration)", "ramp(local, from, duration * 2)", "scene: every part comes at half the pace")])
SINCE = "  const since = (kind, from) => beatIndex > indexOf_(kind) || (beatIndex === indexOf_(kind) && local >= from);"
each(SINCE, [("beatIndex > indexOf_(kind) || ", "", "scene: what is there from a moment on is gone after its beat"), (" && local >= from", "", "scene: what is there from a moment on is there with its beat")])
add("  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,", "  return { t, beatIndex, beat: beat.kind, caption: timeline.beats[0].caption, trace,", "scene: every beat has the first caption")
add("  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,", "  return { t: elapsed, beatIndex, beat: beat.kind, caption: beat.caption, trace,", "scene: the time is told as it was asked")
F1 = "    rows: Math.ceil(state('judged', 0.4, 1.0) * trace.models.length),"
each(F1, [("Math.ceil(", "Math.floor(", "scene: a row comes when its time is over"), ("0.4, 1.0", "0.5, 1.0", "scene: the rows begin later"), ("0.4, 1.0", "0.4, 0.6", "scene: the rows come faster"), ("'judged'", "'ahead'", "scene: the rows come a beat late"), ("* trace.models.length", "* (trace.models.length - 1)", "scene: the second row never comes")])
F2 = "    judgedRates: since('judged', 2.2),"
each(F2, [("2.2", "2.4", "scene: the judged rates come later"), ("2.2", "2.0", "scene: the judged rates come earlier"), ("since('judged', 2.2)", "since('ahead', 2.2)", "scene: the judged rates come a beat late")])
F3 = "    judgedAhead: since('ahead', 0.4),"
each(F3, [("0.4", "0.6", "scene: the judged lead is marked later"), ("0.4", "0.2", "scene: the judged lead is marked earlier"), ("since('ahead', 0.4)", "since('judged', 0.4)", "scene: the judged lead is marked a beat early")])
F4 = "    judgedWhy: state('ahead', 1.0, 0.5),"
each(F4, [("1.0, 0.5", "1.2, 0.5", "scene: the line of the judged rates comes later"), ("1.0, 0.5", "1.0, 0.9", "scene: the line of the judged rates fades in more slowly"), ("state('ahead', 1.0, 0.5)", "state('judged', 1.0, 0.5)", "scene: the line of the judged rates comes a beat early")])
F5 = "    shippedLine: state('ahead', 2.6, 0.5),"
each(F5, [("2.6, 0.5", "2.8, 0.5", "scene: the result as shipped comes later"), ("2.6, 0.5", "2.6, 0.9", "scene: the result as shipped fades in more slowly"), ("state('ahead', 2.6, 0.5)", "state('checked', 2.6, 0.5)", "scene: the result as shipped comes a beat late")])
F6 = "    cells: Math.ceil(state('checked', 0.4, 2.0) * ROOM.cells),"
each(F6, [("Math.ceil(", "Math.floor(", "scene: a box comes when its time is over"), ("0.4, 2.0", "0.5, 2.0", "scene: the boxes begin later"), ("0.4, 2.0", "0.4, 1.6", "scene: the boxes come faster"), ("'checked'", "'weighed'", "scene: the boxes come a beat late"), ("* ROOM.cells", "* (ROOM.cells - 1)", "scene: the last box never comes")])
F7 = "    cellsSaid: since('checked', 2.8),"
each(F7, [("2.8", "3.0", "scene: what the boxes say comes later"), ("2.8", "2.6", "scene: what the boxes say comes earlier"), ("since('checked', 2.8)", "since('weighed', 2.8)", "scene: what the boxes say comes a beat late")])
F8 = "    grown: state('weighed', 0.4, 1.6),"
each(F8, [("0.4, 1.6", "0.5, 1.6", "scene: the green begins later"), ("0.4, 1.6", "0.4, 1.2", "scene: the green grows faster"), ("'weighed'", "'checked'", "scene: the green grows a beat early")])
F9 = "    fixedRates: since('corrected', 0.4),"
each(F9, [("0.4", "0.6", "scene: the corrected rates come later"), ("0.4", "0.2", "scene: the corrected rates come earlier"), ("since('corrected', 0.4)", "since('weighed', 0.4)", "scene: the corrected rates come a beat early")])
F10 = "    fixedAhead: since('corrected', 1.0),"
each(F10, [("1.0", "1.2", "scene: the corrected lead is marked later"), ("1.0", "0.8", "scene: the corrected lead is marked earlier"), ("since('corrected', 1.0)", "since('plain', 1.0)", "scene: the corrected lead is marked a beat late")])
F11 = "    fixedWhy: state('corrected', 1.6, 0.5),"
each(F11, [("1.6, 0.5", "1.8, 0.5", "scene: the line of the corrected rates comes later"), ("1.6, 0.5", "1.6, 0.9", "scene: the line of the corrected rates fades in more slowly"), ("state('corrected', 1.6, 0.5)", "state('weighed', 1.6, 0.5)", "scene: the line of the corrected rates comes a beat early")])
F12 = "    ruleLine: state('corrected', 2.8, 0.5),"
each(F12, [("2.8, 0.5", "3.0, 0.5", "scene: the result of the rule comes later"), ("2.8, 0.5", "2.8, 0.9", "scene: the result of the rule fades in more slowly"), ("state('corrected', 2.8, 0.5)", "state('plain', 2.8, 0.5)", "scene: the result of the rule comes a beat late")])
F13 = "    plain: state('plain', 0.6, 0.5),"
each(F13, [("0.6, 0.5", "0.8, 0.5", "scene: the line of the checked answers alone comes later"), ("0.6, 0.5", "0.6, 0.9", "scene: the line of the checked answers alone fades in more slowly"), ("state('plain', 0.6, 0.5)", "state('corrected', 0.6, 0.5)", "scene: the line of the checked answers alone comes a beat early")])
F14 = "    practice: state('practice', 0.4, 0.5),"
each(F14, [("0.4, 0.5", "0.6, 0.5", "scene: the practice variation comes later"), ("0.4, 0.5", "0.4, 0.9", "scene: the practice variation fades in more slowly"), ("state('practice', 0.4, 0.5)", "state('plain', 0.4, 0.5)", "scene: the practice variation comes a beat early")])
F15 = "    practiceLine: state('practice', 2.6, 0.5),"
each(F15, [("2.6, 0.5", "2.8, 0.5", "scene: the result of the practice variation comes later"), ("2.6, 0.5", "2.6, 0.9", "scene: the result of the practice variation fades in more slowly"), ("state('practice', 2.6, 0.5)", "state('plain', 2.6, 0.5)", "scene: the result of the practice variation comes a beat early")])

# ---------------------------------------------------------------- the drawing
INKS = "const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';"
each(INKS, [("BG = '#0d1119'", "BG = '#0d1118'", "colors: another ground"), ("INK = '#e9edf6'", "INK = '#e9edf7'", "colors: another white"), ("DIM = '#9aa5bd'", "DIM = '#9aa5be'", "colors: another grey"), ("TRACK = '#33405c'", "TRACK = '#33405d'", "colors: another bar")])
COLORS = "const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';"
each(COLORS, [("GREEN = '#62d98a'", "GREEN = '#62d98b'", "colors: another green"), ("AMBER = '#f0b94b'", "AMBER = '#f0b94c'", "colors: another amber"), ("RED = '#e2606c'", "RED = '#e2606d'", "colors: another red")])
add("const MONO = 'ui-monospace, Menlo, Consolas, monospace';", "const MONO = 'Menlo, Consolas, monospace';", "drawing: another font")
LABEL = "function label_(ctx, text, x, y, color = DIM, size = 10.5) {"
each(LABEL, [("color = DIM", "color = INK", "drawing: a text is white when no color is given"), ("size = 10.5", "size = 11", "drawing: the texts are larger")])
add("  ctx.textAlign = 'left';", "  ctx.textAlign = 'center';", "drawing: the texts are centered")
add("  ctx.font = `${size}px ${MONO}`;", "  ctx.font = `${size}pt ${MONO}`;", "drawing: the size of a text is in points")
add("  ctx.fillText(text, x, y);", "  ctx.fillText(text, x, y + 1);", "drawing: every text is one lower")
add("export function drawScene(ctx, scene) {\n  ctx.globalAlpha = 1;", "export function drawScene(ctx, scene) {", "drawing: a context that comes in faint stays faint")
add("  ctx.fillStyle = BG;\n  ctx.fillRect(0, 0, W, H);", "  ctx.fillStyle = BG;\n  ctx.fillRect(0, 0, W, H - 1);", "drawing: the last line of the canvas is not cleared")
add("  ctx.fillStyle = BG;\n  ctx.fillRect(0, 0, W, H);", "  ctx.fillStyle = INK;\n  ctx.fillRect(0, 0, W, H);", "drawing: the canvas is cleared to white")
add("  ctx.textBaseline = 'alphabetic';", "  ctx.textBaseline = 'middle';", "drawing: the texts hang from their middle")
add("    if (alpha <= 0) return;", "    if (alpha < 0) return;", "drawing: a part that is not there is drawn with no strength")
add("    ctx.globalAlpha = alpha;\n    label_(ctx, text, x, y, color);\n    ctx.globalAlpha = 1;", "    ctx.globalAlpha = alpha;\n    label_(ctx, text, x, y, color);", "drawing: the strength is not set back after a part that fades in")
add("    ctx.globalAlpha = alpha;\n    label_(ctx, text, x, y, color);\n    ctx.globalAlpha = 1;", "    label_(ctx, text, x, y, color);\n    ctx.globalAlpha = 1;", "drawing: a part that fades in is drawn in full at once")
add("  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };", "  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, high, wide); };", "drawing: a bar stands on its end")
add("  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };", "  const bar = (x, y, wide, high, color) => { ctx.fillRect(x, y, wide, high); };", "drawing: a bar has the color of what was drawn before it")
HEADING = "  label_(ctx, `as judged ${aheadSaid(judged, 'judged')}; corrected, ${aheadSaid(fixed, 'corrected')}`, X_NOTE, 30, INK, 13);"
each(HEADING, [("as judged ${aheadSaid(judged, 'judged')}", "as judged ${aheadSaid(fixed, 'corrected')}", "heading: the corrected order is said as the judged one"), ("corrected, ${aheadSaid(fixed, 'corrected')}", "corrected, ${aheadSaid(judged, 'judged')}", "heading: the judged order is said as the corrected one"),
               ("X_NOTE, 30, INK, 13", "X_NOTE, 30, INK, 12", "heading: a smaller heading"), ("X_NOTE, 30, INK, 13", "X_NOTE, 32, INK, 13", "heading: a lower heading"), ("X_NOTE, 30, INK, 13", "X_NOTE, 30, DIM, 13", "heading: a grey heading"), ("; corrected, ", "; corrected: ", "heading: other words")])
SECOND = "  label_(ctx, 'a judged rate is the rate of the judge; people check some answers of each pile, and a pile counts for its share', X_NOTE, 50, DIM);"
each(SECOND, [("X_NOTE, 50, DIM", "X_NOTE, 52, DIM", "heading: the second line is lower"), ("X_NOTE, 50, DIM", "X_NOTE, 50, INK", "heading: the second line is white"), ("a pile counts for its share", "each pile counts for its share", "heading: other words in the second line")])
add("  label_(ctx, 'model', ROWS.name, ROWS.head);", "  label_(ctx, 'models', ROWS.name, ROWS.head);", "heads: the first head in the plural")
add("  label_(ctx, 'model', ROWS.name, ROWS.head);", "  label_(ctx, 'model', ROWS.name, ROWS.head, INK);", "heads: the first head is white")
H2 = "  label_(ctx, 'all answers: those that the judge passed, and those that it failed', ROWS.bar, ROWS.head);"
each(H2, [("ROWS.bar, ROWS.head", "ROWS.name, ROWS.head", "heads: the head of the bars stands over the names"), ("those that the judge passed, and those that it failed", "passed and failed", "heads: the head of the bars is shorter")])
H3 = "  label_(ctx, 'judged', ROWS.judged, ROWS.head, RED);"
each(H3, [("ROWS.judged, ROWS.head, RED", "ROWS.fixed, ROWS.head, RED", "heads: the head of the judged rates stands over the corrected ones"), ("ROWS.head, RED", "ROWS.head, GREEN", "heads: the head of the judged rates is green"), ("'judged'", "'as judged'", "heads: the head of the judged rates is longer")])
H4 = "  if (scene.fixedRates) label_(ctx, 'corrected', ROWS.fixed, ROWS.head, GREEN);"
each(H4, [("if (scene.fixedRates) ", "", "heads: the head of the corrected rates is there from the start"), ("scene.fixedRates", "scene.fixedAhead", "heads: the head of the corrected rates comes with the mark"), ("ROWS.head, GREEN", "ROWS.head, RED", "heads: the head of the corrected rates is red"),
          ("'corrected'", "'the rule'", "heads: the head of the corrected rates has another word")])
add("  trace.models.slice(0, scene.rows).forEach((row, place) => {", "  trace.models.forEach((row, place) => {", "rows: both rows are there from the start")
add("    const edge = ROWS.wide * row.judged;", "    const edge = ROWS.wide * row.corrected;", "rows: the mark stands at the corrected rate")
add("    const edge = ROWS.wide * row.judged;", "    const edge = ROWS.wide * (1 - row.judged);", "rows: the failed pile comes first in the bar")
add("    label_(ctx, row.model, ROWS.name, y + 12, INK);", "    label_(ctx, row.model, ROWS.name, y + 12);", "rows: the names are grey")
add("    label_(ctx, row.model, ROWS.name, y + 12, INK);", "    label_(ctx, row.model, ROWS.name, y + 14, INK);", "rows: the names are lower")
add("    bar(ROWS.bar, y, ROWS.wide, ROWS.high, TRACK);", "    bar(ROWS.bar, y, ROWS.wide, ROWS.high, DIM);", "rows: the bars are grey")
add("    bar(ROWS.bar, y, ROWS.wide, ROWS.high, TRACK);", "    bar(ROWS.bar, y, edge, ROWS.high, TRACK);", "rows: a bar ends with the passed pile")
add("    if (scene.grown > 0) {", "    if (scene.grown >= 0) {", "rows: the green is drawn before it has begun to grow")
G1 = "      if (row.good.p > 0) bar(ROWS.bar, y, edge * row.good.p / row.seen.p * scene.grown, ROWS.high, GREEN);"
each(G1, [("if (row.good.p > 0) ", "", "rows: a passed pile without a good answer has a green part of no length"), ("edge * row.good.p / row.seen.p * scene.grown", "edge * row.good.p / row.seen.p", "rows: the green of the passed pile is full at once"),
          ("edge * row.good.p / row.seen.p", "edge * row.good.f / row.seen.f", "rows: the passed pile has the share of the failed one"), ("ROWS.high, GREEN", "ROWS.high, RED", "rows: the good part of the passed pile is red"), ("edge * row.good.p / row.seen.p", "edge", "rows: the whole passed pile is green")])
G2 = "      if (row.good.f > 0) bar(ROWS.bar + edge, y, (ROWS.wide - edge) * row.good.f / row.seen.f * scene.grown, ROWS.high, GREEN);"
each(G2, [("if (row.good.f > 0) ", "", "rows: a failed pile without a good answer has a green part of no length"), ("(ROWS.wide - edge) * row.good.f / row.seen.f * scene.grown", "(ROWS.wide - edge) * row.good.f / row.seen.f", "rows: the green of the failed pile is full at once"),
          ("(ROWS.wide - edge) * row.good.f / row.seen.f", "(ROWS.wide - edge) * row.good.p / row.seen.p", "rows: the failed pile has the share of the passed one"), ("bar(ROWS.bar + edge, y,", "bar(ROWS.bar, y,", "rows: the good part of the failed pile begins with the bar"),
          ("(ROWS.wide - edge) * row.good.f", "ROWS.wide * row.good.f", "rows: the good part of the failed pile is a share of the whole bar")])
MARK = "    bar(ROWS.bar + edge - 1, y - 3, 2, ROWS.high + 6, RED);"
each(MARK, [("ROWS.bar + edge - 1", "ROWS.bar + edge", "rows: the mark stands one to the right"), ("y - 3, 2", "y - 2, 2", "rows: the mark begins lower"), ("2, ROWS.high + 6", "3, ROWS.high + 6", "rows: the mark is wider"), ("ROWS.high + 6, RED", "ROWS.high + 6, GREEN", "rows: the mark is green"),
            ("ROWS.high + 6", "ROWS.high + 4", "rows: the mark is shorter")])
add("    [['p', ROWS.bar], ['f', ROWS.failed]].forEach(([verdict, x], pile_) => {", "    [['f', ROWS.bar], ['p', ROWS.failed]].forEach(([verdict, x], pile_) => {", "boxes: the two piles are swapped")
BOX = "      for (let box = 0; box < Math.min(scene.cells, row.seen[verdict]); box += 1) bar(x + ROWS.step * box, y + ROWS.cells, ROWS.cell, ROWS.cell + 1, box < row.good[verdict] ? GREEN : TRACK);"
each(BOX, [("Math.min(scene.cells, row.seen[verdict])", "row.seen[verdict]", "boxes: every box is there from the start"), ("Math.min(scene.cells, row.seen[verdict])", "scene.cells", "boxes: a pile has as many boxes as the largest pile"), ("x + ROWS.step * box", "x + ROWS.cell * box", "boxes: the boxes touch"),
           ("y + ROWS.cells, ROWS.cell", "y + ROWS.cells + 1, ROWS.cell", "boxes: the boxes are one lower"), ("ROWS.cell, ROWS.cell + 1", "ROWS.cell, ROWS.cell", "boxes: a box is as high as it is wide"), ("box < row.good[verdict] ? GREEN : TRACK", "box < row.good[verdict] ? TRACK : GREEN", "boxes: the bad answers are green"),
           ("box < row.good[verdict]", "box <= row.good[verdict]", "boxes: one bad answer is green"), ("? GREEN : TRACK", "? GREEN : RED", "boxes: the bad answers are red")])
BSAID = "      if (scene.cellsSaid && row.seen[verdict] > 0) label_(ctx, `good: ${row.good[verdict]} of ${row.seen[verdict]} ${verdict === 'p' ? 'passed' : 'failed'}`, ROWS.said[pile_], y + ROWS.cells + 8);"
each(BSAID, [("scene.cellsSaid && ", "", "boxes: what the boxes say is there from the start"), (" && row.seen[verdict] > 0", "", "boxes: a pile that nobody checked is said too"), ("${row.good[verdict]} of ${row.seen[verdict]}", "${row.seen[verdict]} of ${row.good[verdict]}", "boxes: the checked and the good answers are swapped"),
             ("verdict === 'p' ? 'passed' : 'failed'", "verdict === 'p' ? 'failed' : 'passed'", "boxes: the two piles are named the wrong way round"), ("ROWS.said[pile_]", "ROWS.said[0]", "boxes: both piles say it at one place"), ("y + ROWS.cells + 8", "y + ROWS.cells + 10", "boxes: what the boxes say is lower"),
             ("`good: ${row.good", "`${row.good", "boxes: the word good is left out")])
R1 = "    if (scene.judgedRates) label_(ctx, percent(row.judged), ROWS.judged, y + 12, RED);"
each(R1, [("if (scene.judgedRates) ", "", "rates: the judged rates are there from the start"), ("percent(row.judged)", "percent(row.corrected)", "rates: the corrected rate stands in the judged column"), ("y + 12, RED", "y + 12, GREEN", "rates: the judged rates are green"), ("ROWS.judged, y + 12", "ROWS.judged, y + 14", "rates: the judged rates are lower")])
R2 = "    if (scene.judgedAhead && !judged.level && row === judged.first) label_(ctx, 'ahead', ROWS.judged + ROWS.letter * (percent(row.judged).length + 1), y + 12, RED);"
each(R2, [("scene.judgedAhead && ", "", "rates: the judged lead is marked from the start"), ("!judged.level && ", "", "rates: a level model is marked as ahead"), ("row === judged.first", "row === judged.second", "rates: the model that is behind as judged is marked"),
          ("(percent(row.judged).length + 1)", "(percent(row.judged).length)", "rates: the judged mark touches its rate"), ("(percent(row.judged).length + 1)", "6", "rates: the judged mark stands after five characters whatever the rate"), ("y + 12, RED", "y + 12, GREEN", "rates: the judged mark is green"),
          ("'ahead'", "'first'", "rates: the judged mark has another word")])
R3 = "    if (scene.fixedRates) label_(ctx, percent(row.corrected), ROWS.fixed, y + 12, GREEN);"
each(R3, [("if (scene.fixedRates) ", "", "rates: the corrected rates are there from the start"), ("percent(row.corrected)", "percent(row.plain)", "rates: the share of the checked answers stands in the corrected column"), ("y + 12, GREEN", "y + 12, RED", "rates: the corrected rates are red"),
          ("ROWS.fixed, y + 12", "ROWS.fixed + 2, y + 12", "rates: the corrected rates are two to the right")])
R4 = "    if (scene.fixedAhead && !fixed.level && row === fixed.first) label_(ctx, 'ahead', ROWS.fixed + ROWS.letter * (percent(row.corrected).length + 1), y + 12, GREEN);"
each(R4, [("scene.fixedAhead && ", "", "rates: the corrected lead is marked from the start"), ("!fixed.level && ", "", "rates: a level model is marked as ahead after the correction"), ("row === fixed.first", "row === fixed.second", "rates: the model that is behind after the correction is marked"),
          ("row === fixed.first", "row === judged.first", "rates: the model that is ahead as judged is marked after the correction"), ("(percent(row.corrected).length + 1)", "6", "rates: the corrected mark stands after five characters whatever the rate"), ("y + 12, GREEN", "y + 12, RED", "rates: the corrected mark is red")])
AG = "  const against = (found, rate) => (found.level ? '' : `: ${percent(found.first[rate])} against ${percent(found.second[rate])}`);"
each(AG, [("found.level ? '' : ", "", "lines: level models have one rate against itself"), ("${percent(found.first[rate])} against ${percent(found.second[rate])}", "${percent(found.second[rate])} against ${percent(found.first[rate])}", "lines: the two rates are the other way round"), ("} against ${", "} to ${", "lines: other words between the two rates")])
L1 = "  say(scene.judgedWhy, `as judged ${aheadSaid(judged, 'judged')}${against(judged, 'judged')}`, X_NOTE, ROWS.lines[0], RED);"
each(L1, [("say(scene.judgedWhy,", "say(scene.shippedLine,", "lines: the line of the judged rates comes with its result"), ("${against(judged, 'judged')}", "${against(fixed, 'corrected')}", "lines: the corrected rates stand in the line of the judged ones"), ("ROWS.lines[0], RED", "ROWS.lines[1], RED", "lines: the line of the judged rates stands on the second line"),
          ("ROWS.lines[0], RED", "ROWS.lines[0], GREEN", "lines: the line of the judged rates is green"), ("`as judged ${aheadSaid(judged, 'judged')}", "`judged: ${aheadSaid(judged, 'judged')}", "lines: other words in the line of the judged rates")])
L2 = "  say(scene.fixedWhy, `corrected ${aheadSaid(fixed, 'corrected')}${against(fixed, 'corrected')}`, X_NOTE, ROWS.lines[1], GREEN);"
each(L2, [("say(scene.fixedWhy,", "say(scene.ruleLine,", "lines: the line of the corrected rates comes with its result"), ("${against(fixed, 'corrected')}", "${against(judged, 'judged')}", "lines: the judged rates stand in the line of the corrected ones"), ("ROWS.lines[1], GREEN", "ROWS.lines[2], GREEN", "lines: the line of the corrected rates stands on the third line"),
          ("ROWS.lines[1], GREEN", "ROWS.lines[1], RED", "lines: the line of the corrected rates is red"), ("`corrected ${aheadSaid(fixed, 'corrected')}", "`corrected ${aheadSaid(judged, 'judged')}", "lines: the judged order stands in the line of the corrected rates")])
L3 = "  say(scene.plain, `of the checked answers alone ${percent(one.plain)} are good for ${one.model} and ${percent(other.plain)} for ${other.model}: each pile has to count for its own share`, X_NOTE, ROWS.lines[2], DIM);"
each(L3, [("say(scene.plain,", "say(scene.practice,", "lines: the line of the checked answers alone comes with the practice variation"), ("${percent(one.plain)} are good for ${one.model}", "${percent(one.corrected)} are good for ${one.model}", "lines: the corrected rate is said for the checked answers alone"),
          ("and ${percent(other.plain)} for ${other.model}", "and ${percent(other.plain)} for ${one.model}", "lines: the first model is named twice"), ("ROWS.lines[2], DIM", "ROWS.lines[2], INK", "lines: the line of the checked answers alone is white"), ("X_NOTE, ROWS.lines[2]", "X_NOTE + 2, ROWS.lines[2]", "lines: the third line is two to the right")])
A1 = "  say(scene.practice, `practice: ${several(Object.keys(first.counts).length, 'verdict', 'verdicts')} of the judge; ${first.model}: ${countsSaid(first.counts)}; ${second.model}: ${countsSaid(second.counts)}`, X_NOTE, 342, AMBER);"
each(A1, [("say(scene.practice, `practice: ${several", "say(scene.practiceLine, `practice: ${several", "practice: the first line comes with the result"), ("${first.model}: ${countsSaid(first.counts)}", "${first.model}: ${countsSaid(second.counts)}", "practice: the counts of the second model are said for the first"),
          ("${second.model}: ${countsSaid(second.counts)}", "${second.model}: ${countsSaid(first.counts)}", "practice: the counts of the first model are said for the second"), ("X_NOTE, 342, AMBER", "X_NOTE, 344, AMBER", "practice: the first line is lower"), ("X_NOTE, 342, AMBER", "X_NOTE, 342, GREEN", "practice: the first line is green"),
          ("several(Object.keys(first.counts).length, 'verdict', 'verdicts')", "`${Object.keys(first.counts).length} verdicts`", "practice: one verdict is said in the plural")])
A2 = "  say(scene.practice, `practice: as shipped ${first.model} ${percent(first.shipped)} and ${second.model} ${percent(second.shipped)}; with a pile for every verdict ${first.model} ${percent(first.answer)} and ${second.model} ${percent(second.answer)}`, X_NOTE, 364, AMBER);"
each(A2, [("say(scene.practice, `practice: as shipped", "say(scene.practiceLine, `practice: as shipped", "practice: the second line comes with the result"), ("${first.model} ${percent(first.shipped)}", "${first.model} ${percent(first.answer)}", "practice: the rate of the answer is said for what ships"),
          ("${second.model} ${percent(second.shipped)}", "${second.model} ${percent(first.shipped)}", "practice: the rate of the first model is said for the second"), ("${first.model} ${percent(first.answer)}", "${first.model} ${percent(first.shipped)}", "practice: the rate of what ships is said for the answer"),
          ("${second.model} ${percent(second.answer)}", "${second.model} ${percent(second.shipped)}", "practice: the rate of what ships is said for the answer of the second model"), ("X_NOTE, 364, AMBER", "X_NOTE, 366, AMBER", "practice: the second line is lower"), ("X_NOTE, 364, AMBER", "X_NOTE, 364, RED", "practice: the second line is red")])
S1 = "  say(scene.shippedLine, `as shipped: the judged rate, and ${aheadSaid(judged, 'judged')}`, X_NOTE, 386, RED);"
each(S1, [("say(scene.shippedLine,", "say(scene.judgedWhy,", "results: the result as shipped comes with its line"), ("${aheadSaid(judged, 'judged')}", "${aheadSaid(fixed, 'corrected')}", "results: the corrected order is said in the result as shipped"), ("X_NOTE, 386, RED", "X_NOTE, 388, RED", "results: the first result is lower"),
          ("X_NOTE, 386, RED", "X_NOTE, 386, GREEN", "results: the first result is green"), ("the judged rate, and", "the rate of the judge, and", "results: other words in the first result")])
S2 = "  say(scene.ruleLine, `with the rule: each pile weighed by its checked answers, and ${aheadSaid(fixed, 'corrected')}`, X_NOTE, 404, GREEN);"
each(S2, [("say(scene.ruleLine,", "say(scene.fixedWhy,", "results: the result of the rule comes with its line"), ("${aheadSaid(fixed, 'corrected')}", "${aheadSaid(judged, 'judged')}", "results: the judged order is said in the result of the rule"), ("X_NOTE, 404, GREEN", "X_NOTE, 406, GREEN", "results: the second result is lower"),
          ("X_NOTE, 404, GREEN", "X_NOTE, 404, RED", "results: the second result is red"), ("each pile weighed by its checked answers", "each pile weighed", "results: other words in the second result")])
S3 = "  say(scene.practiceLine, 'practice: every verdict that has answers is a pile of its own, with its own checked answers', X_NOTE, 422, AMBER);"
each(S3, [("say(scene.practiceLine,", "say(scene.practice,", "results: the result of the practice variation comes with its lines"), ("X_NOTE, 422, AMBER", "X_NOTE, 424, AMBER", "results: the third result is lower"), ("X_NOTE, 422, AMBER", "X_NOTE, 422, GREEN", "results: the third result is green"),
          (", with its own checked answers", "", "results: the third result is shorter")])
add("  bar(30, 446, 18, 2, RED);", "  bar(30, 446, 18, 2, GREEN);", "key: the first mark is green")
add("  bar(30, 446, 18, 2, RED);", "  bar(30, 447, 18, 2, RED);", "key: the first mark is lower")
add("  label_(ctx, 'as shipped: the judged rate', 55, 451);", "  label_(ctx, 'as shipped', 55, 451);", "key: the first label is shorter")
add("  label_(ctx, 'as shipped: the judged rate', 55, 451);", "  label_(ctx, 'as shipped: the judged rate', 57, 451);", "key: the first label is further right")
add("  bar(330, 446, 18, 2, GREEN);", "  bar(330, 446, 18, 2, AMBER);", "key: the second mark is amber")
add("  bar(330, 446, 18, 2, GREEN);", "  bar(330, 446, 20, 2, GREEN);", "key: the second mark is longer")
add("  label_(ctx, 'the rule: good answers, by what people checked', 355, 451);", "  label_(ctx, 'the rule', 355, 451);", "key: the second label is shorter")
add("  label_(ctx, 'the rule: good answers, by what people checked', 355, 451);", "  label_(ctx, 'the rule: good answers, by what people checked', 355, 452);", "key: the second label is lower")
add("  bar(778, 446, 18, 2, AMBER);", "  bar(778, 446, 18, 2, RED);", "key: the third mark is red")
add("  bar(778, 446, 18, 2, AMBER);", "  bar(776, 446, 18, 2, AMBER);", "key: the third mark is further left")
add("  label_(ctx, 'practice', 803, 451);", "  label_(ctx, 'practice variation', 803, 451);", "key: the third label is longer")
add("  label_(ctx, 'practice', 803, 451);", "  label_(ctx, 'practice', 803, 451, AMBER);", "key: the third label is amber")
add("export const W = 900;", "export const W = 880;", "size: a narrower picture")
add("export const H = 486;", "export const H = 480;", "size: a lower picture")
add("export const STEP_MS = 50;", "export const STEP_MS = 40;", "size: a shorter tick")

ERRORS = E

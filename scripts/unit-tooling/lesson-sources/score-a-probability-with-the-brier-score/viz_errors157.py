"""Deliberate errors for the model of the figure of lesson 157: each is one change of the text of
brierScoreModel.js that the figure tests must notice. An entry is (old, new, what)."""

E = []


def add(old, new, what):
    E.append((old, new, what))


def each(line, changes):
    """Several errors in one line of the model."""
    for part, other, what in changes:
        assert part in line, (part, what)
        add(line, line.replace(part, other), what)


# ---------------------------------------------------------------- the functions of the lesson
add("  if (said.length !== urgent.length) throw named('ValueError', 'zip() arguments have different lengths');\n", "", "pairs: lists of different lengths are not noticed")
add("  return said.map((p, place) => [p, urgent[place]]);", "  return said.map((p, place) => [urgent[place], p]);", "pairs: what happened comes first")
add("  return said.map((p, place) => [p, urgent[place]]);", "  return said.map((p, place) => [p, urgent[0]]);", "pairs: every ticket is held against the first")
add("const named = (name, message) => { const error = new Error(message); error.name = name; return error; };", "const named = (name, message) => { const error = new Error(message); return error; };", "errors: an error has no name of its own")
add("const named = (name, message) => { const error = new Error(message); error.name = name; return error; };", "const named = (name, message) => { const error = new Error(name); error.name = name; return error; };", "errors: an error has its name as its message")
add("  if (count === 0) throw named('ZeroDivisionError', 'division by zero');\n", "", "over: a mean over no tickets is not refused")
add("  if (count === 0) throw named('ZeroDivisionError', 'division by zero');", "  if (count === 0) throw named('ValueError', 'division by zero');", "over: a mean over no tickets has the name of another error")
add("  return total / count;\n}\nconst sum", "  return total;\n}\nconst sum", "over: the total, not the mean")
add("const sum = (numbers) => numbers.reduce((total, number) => total + number, 0);", "const sum = (numbers) => numbers.reduce((total, number) => total + number, 1);", "sum: one too many")
add("const sum = (numbers) => numbers.reduce((total, number) => total + number, 0);", "const sum = (numbers) => numbers.length;", "sum: the numbers are counted")

A = "  for (const [p, u] of pairs(said, urgent)) right += (p >= bar) === (u === 1) ? 1 : 0;"
each(A, [("(p >= bar)", "(p > bar)", "accuracy: a probability that is exactly the bar is not a call of urgent"), ("(u === 1)", "(u === 0)", "accuracy: the wrong calls are counted"), ("right +=", "right =", "accuracy: only the last ticket counts"),
         ("? 1 : 0", "? 1 : 1", "accuracy: every call counts as right"), ("(p >= bar) === (u === 1)", "(p >= bar) && (u === 1)", "accuracy: only urgent tickets that were called count"), ("pairs(said, urgent)", "pairs(urgent, said)", "accuracy: what happened is taken for what was said")])
add("export function accuracy(said, urgent, bar = 0.5) {", "export function accuracy(said, urgent, bar = 0.4) {", "accuracy: a bar of 0.40 when none is given")
add("  return over(right, said.length);", "  return right;", "accuracy: the number of right calls, not their share")
add("  let right = 0;", "  let right = 1;", "accuracy: one right call too many")

C1 = "  for (const [p, u] of pairs(said, urgent)) groups.set(p, [...(groups.get(p) ?? []), u]);"
each(C1, [("groups.set(p, [...(groups.get(p) ?? []), u])", "groups.set(p, [u])", "calibration: a probability keeps only its last ticket"), ("groups.set(p, [...(groups.get(p) ?? []), u])", "groups.set(u, [...(groups.get(u) ?? []), p])", "calibration: the tickets are grouped by what happened"),
          ("[...(groups.get(p) ?? []), u]", "[u, ...(groups.get(p) ?? []), u]", "calibration: every ticket is taken twice")])
C2 = "  for (const [p, outcomes] of groups) total += outcomes.length * Math.abs(p - sum(outcomes) / outcomes.length);"
each(C2, [("Math.abs(p - sum(outcomes) / outcomes.length)", "(p - sum(outcomes) / outcomes.length)", "calibration: too high and too low cancel"), ("total += outcomes.length * Math.abs(", "total += Math.abs(", "calibration: a group does not weigh as many tickets as it has"),
          ("sum(outcomes) / outcomes.length)", "sum(outcomes))", "calibration: the number of urgent tickets where their share is meant"), ("total +=", "total =", "calibration: only the last group counts"),
          ("Math.abs(p - sum(outcomes) / outcomes.length)", "(p - sum(outcomes) / outcomes.length) ** 2", "calibration: the distance is squared"), ("Math.abs(p - sum(outcomes) / outcomes.length)", "Math.abs(p - sum(urgent) / urgent.length)", "calibration: every group is held against the share of all tickets")])
add("  return over(total, said.length);\n}\n// brier", "  return over(total, groups.size);\n}\n// brier", "calibration: over the number of groups")

B = "  for (const [p, u] of pairs(said, urgent)) total += (p - u) * (p - u);"
each(B, [("(p - u) * (p - u)", "Math.abs(p - u)", "brier: the distance without the square"), ("(p - u) * (p - u)", "(p - 1) * (p - 1)", "brier: every ticket is held against urgent"), ("(p - u) * (p - u)", "(p + u) * (p + u)", "brier: what happened is added"),
         ("total +=", "total =", "brier: only the last ticket counts"), ("(p - u) * (p - u)", "(p - u) * 2", "brier: twice the distance"), ("(p - u) * (p - u)", "(p - u) * (p - u) * (p - u)", "brier: the cube of the distance")])
add("  return over(total, said.length);\n}\n// scored", "  return total;\n}\n// scored", "brier: the sum, not the mean")
add("  return over(total, said.length);\n}\n// scored", "  return over(total, said.length - 1);\n}\n// scored", "brier: over one ticket fewer")

SC = "export const scored = (models, urgent, score) => models.map(({ name, said }) => [name, score(said, urgent)]);"
each(SC, [("score(said, urgent)", "score(urgent, said)", "scored: what happened is given where what was said is meant"), ("[name, score(said, urgent)]", "[name, brier(said, urgent)]", "scored: the Brier score whatever way of scoring is given"),
          ("[name, score(said, urgent)]", "[score(said, urgent), name]", "scored: the score comes before the name"), ("models.map(", "models.slice(1).map(", "scored: the first model is left out")])

IC = "export const isClose = (a, b, absTol = 0) => Math.abs(a - b) <= Math.max(1e-9 * Math.max(Math.abs(a), Math.abs(b)), absTol);"
each(IC, [("1e-9 *", "1e-6 *", "isclose: numbers that are the same to six digits are close"), ("absTol = 0)", "absTol = 1e-12)", "isclose: a small distance is close when none is given"), ("Math.abs(a - b) <=", "(a - b) <=", "isclose: a number is close to every larger one"),
          ("Math.abs(a - b) <=", "Math.abs(a - b) <", "isclose: a number is not close to itself beside 0"), ("Math.max(1e-9 * Math.max(Math.abs(a), Math.abs(b)), absTol)", "Math.min(1e-9 * Math.max(Math.abs(a), Math.abs(b)), absTol)", "isclose: the smaller of the two tolerances counts"),
          ("Math.max(1e-9 * Math.max(Math.abs(a), Math.abs(b)), absTol)", "absTol", "isclose: only the absolute tolerance counts"), ("1e-9 * Math.max(Math.abs(a), Math.abs(b))", "1e-9", "isclose: a billionth, whatever the size of the numbers"),
          ("Math.max(Math.abs(a), Math.abs(b))", "Math.max(a, b)", "isclose: numbers under 0 are never close")])

add("  if (scores.length === 0) throw named('ValueError', 'min() iterable argument is empty');\n", "", "best: the best of no model is not refused")
add("export function best(scores, pick = Math.min) {", "export function best(scores, pick = Math.max) {", "best: the highest score when no pick is given")
T1 = "  const top = pick(...scores.map(([name, score]) => score));"
each(T1, [("pick(...", "Math.min(...", "best: the lowest score whatever pick is given"), ("scores.map(([name, score]) => score)", "scores.slice(0, 1).map(([name, score]) => score)", "best: the score of the first model is taken for the best")])
T2 = "  return scores.filter(([name, score]) => isClose(score, top, 1e-12)).map(([name]) => name);"
each(T2, [("isClose(score, top, 1e-12)", "score === top", "best: two scores tie only when they are equal to the last digit"), ("isClose(score, top, 1e-12)", "isClose(score, top)", "best: beside a score of 0 nothing ties"),
          ("isClose(score, top, 1e-12)", "!isClose(score, top, 1e-12)", "best: the models that do not have the best score"), ("isClose(score, top, 1e-12)", "isClose(score, top, 1e-6)", "best: scores that differ by a millionth tie"),
          (".map(([name]) => name);", ".map(([name]) => name).slice(0, 1);", "best: of models that tie only the first is named"), (".map(([name]) => name);", ".map(([name]) => name).sort();", "best: the names in the order of the alphabet"),
          (".map(([name]) => name);", ".map(([name]) => name).slice(-1);", "best: of models that tie only the last is named"), ("isClose(score, top, 1e-12)", "score <= top || isClose(score, top, 1e-12)", "best: every model at or under the top score")])

add("  if (how === 'shipped') return brier(said, urgent);", "  if (how === 'answer') return brier(said, urgent);", "skill: the two versions are swapped")
add("  if (how === 'shipped') return brier(said, urgent);", "  if (how === 'shipped') return 1 - brier(said, urgent);", "skill: as shipped one minus the Brier score")
add("  const share = sum(urgent) / urgent.length;\n  const flat", "  const share = 0.5;\n  const flat", "skill: measured against saying one half")
add("  const share = sum(urgent) / urgent.length;\n  const flat", "  const share = sum(urgent);\n  const flat", "skill: the number of urgent tickets is taken for their share")
add("  const flat = brier(urgent.map(() => share), urgent);", "  const flat = brier(urgent.map(() => share), urgent) * 2;", "skill: the score of the share is doubled")
add("  if (flat === 0) throw named('ValueError', 'every ticket came out the same: there is nothing to compare with');\n", "", "skill: nothing is said when every ticket came out the same")
add("  if (flat === 0) throw named('ValueError', 'every ticket came out the same: there is nothing to compare with');", "  if (flat === 0) return 0;", "skill: a skill of 0 when every ticket came out the same")
K = "  return 1 - brier(said, urgent) / flat;"
each(K, [("1 - brier(said, urgent) / flat", "brier(said, urgent) / flat", "skill: the share of the score that is left"), ("1 - brier(said, urgent) / flat", "1 - brier(said, urgent)", "skill: the score is not divided by that of the share"),
         ("1 - brier(said, urgent) / flat", "1 - flat / brier(said, urgent)", "skill: the two scores are divided the other way round"), ("1 - brier(said, urgent) / flat", "Math.max(0, 1 - brier(said, urgent) / flat)", "skill: never under 0"),
         ("1 - brier(said, urgent) / flat", "flat - brier(said, urgent)", "skill: the difference of the two scores, not its share")])
add("export const nine = (value) => Number(value.toPrecision(9));", "export const nine = (value) => Number(value.toPrecision(6));", "nine: a number is kept to six digits")
add("export const nine = (value) => Number(value.toPrecision(9));", "export const nine = (value) => Number(value.toPrecision(12));", "nine: a number is kept to twelve digits")
add("export const nine = (value) => Number(value.toPrecision(9));", "export const nine = (value) => Number(value.toFixed(9));", "nine: nine places after the point, not nine digits")

# ---------------------------------------------------------------- the trace
G1 = "  if (urgent.length === 0 || urgent.length > GRID.room) throw named('ValueError', `one to ${GRID.room} tickets`);"
each(G1, [("urgent.length === 0 || ", "", "trace: no tickets are not refused by the picture"), ("urgent.length > GRID.room", "urgent.length >= GRID.room", "trace: twelve tickets are refused"), ("urgent.length > GRID.room", "urgent.length > GRID.room + 1", "trace: thirteen tickets are taken"),
          ("`one to ${GRID.room} tickets`", "`too many tickets`", "trace: another message for too many tickets")])
G2 = "  if (names.length === 0 || names.length > GRID.models) throw named('ValueError', `one to ${GRID.models} models`);"
each(G2, [("names.length === 0 || ", "", "trace: no models are not refused by the picture"), ("names.length > GRID.models", "names.length >= GRID.models", "trace: three models are refused"), ("names.length > GRID.models", "names.length > GRID.models + 1", "trace: four models are taken")])
G3 = "  if (names.some((name) => /^\\d+$/.test(name))) throw named('ValueError', 'the name of a model is not a whole number');"
add(G3 + "\n", "", "trace: a model with a whole number as its name is taken")
add(G3, G3.replace("/^\\d+$/", "/\\d/"), "trace: a name with a number in it is refused")
G4 = "  if (urgent.some((u) => u !== 0 && u !== 1)) throw named('ValueError', 'a ticket was urgent, 1, or it was not, 0');"
add(G4 + "\n", "", "trace: a ticket that is neither 1 nor 0 is taken")
add(G4, G4.replace("u !== 0 && u !== 1", "u !== 0 && u != 1"), "trace: true is taken for 1")
G5 = "  if (list.some(({ said }) => said.some((p) => !(p >= 0 && p <= 1)))) throw named('ValueError', 'a probability is from 0 to 1');"
add(G5 + "\n", "", "trace: a probability outside 0 to 1 is taken")
each(G5, [("!(p >= 0 && p <= 1)", "p < 0 || p > 1", "trace: a probability that is no number is taken"), ("!(p >= 0 && p <= 1)", "!(p <= 1)", "trace: a probability under 0 is taken"), ("!(p >= 0 && p <= 1)", "!(p >= 0)", "trace: a probability over 1 is taken"),
          ("!(p >= 0 && p <= 1)", "!(p > 0 && p < 1)", "trace: a probability of 0 or of 1 is refused")])
add("  const list = names.map((name) => ({ name, said: data.models[name] }));", "  const list = names.map((name) => ({ name, said: data.models[names[0]] }));", "trace: every model says what the first says")
add("  const list = names.map((name) => ({ name, said: data.models[name] }));", "  const list = [...names].reverse().map((name) => ({ name, said: data.models[name] }));", "trace: the models from the last to the first")
add("  const right = scored(list, urgent, (said, happened) => accuracy(said, happened, bar));", "  const right = scored(list, urgent, (said, happened) => accuracy(said, happened));", "trace: accuracy with a bar of 0.50 whatever the bar is")
add("  const error = scored(list, urgent, calibrationError);", "  const error = scored(list, urgent, brier);", "trace: the Brier score is taken for the calibration error")
add("  const score = scored(list, urgent, brier);", "  const score = scored(list, urgent, calibrationError);", "trace: the calibration error is taken for the Brier score")
M1 = "pays: said.map((p, ticket) => nine((p - urgent[ticket]) * (p - urgent[ticket]))),"
each(M1, [("nine((p - urgent[ticket]) * (p - urgent[ticket]))", "(p - urgent[ticket]) * (p - urgent[ticket])", "trace: what a ticket costs is not kept to nine digits"), ("nine((p - urgent[ticket]) * (p - urgent[ticket]))", "nine(Math.abs(p - urgent[ticket]))", "trace: a ticket costs the distance without the square"),
          ("(p - urgent[ticket]) * (p - urgent[ticket])", "(p - urgent[0]) * (p - urgent[0])", "trace: every ticket costs as if it were the first"), ("(p - urgent[ticket]) * (p - urgent[ticket])", "(1 - p - urgent[ticket]) * (1 - p - urgent[ticket])", "trace: a ticket costs what the opposite call would cost")])
M2 = "    right: said.filter((p, ticket) => (p >= bar) === (urgent[ticket] === 1)).length, accuracy: nine(right[place][1]), calibration: nine(error[place][1]), brier: nine(score[place][1]) }));"
each(M2, [("(p >= bar) === (urgent[ticket] === 1)", "(p > bar) === (urgent[ticket] === 1)", "trace: a probability that is exactly the bar does not count as a call, in the number of right calls"), ("(urgent[ticket] === 1)).length", "(urgent[ticket] === 0)).length", "trace: the wrong calls are counted"),
          ("(p >= bar) === (urgent[ticket] === 1)", "(p >= 0.5) === (urgent[ticket] === 1)", "trace: the right calls at 0.50 whatever the bar is"), ("accuracy: nine(right[place][1])", "accuracy: right[place][1]", "trace: accuracy is not kept to nine digits"),
          ("calibration: nine(error[place][1])", "calibration: error[place][1]", "trace: the calibration error is not kept to nine digits"), ("brier: nine(score[place][1])", "brier: score[place][1]", "trace: the Brier score is not kept to nine digits"),
          ("accuracy: nine(right[place][1])", "accuracy: nine(right[0][1])", "trace: every model has the accuracy of the first"), ("calibration: nine(error[place][1])", "calibration: nine(error[0][1])", "trace: every model has the calibration error of the first"),
          ("brier: nine(score[place][1])", "brier: nine(score[0][1])", "trace: every model has the Brier score of the first"), ("calibration: nine(error[place][1]), brier: nine(score[place][1])", "calibration: nine(score[place][1]), brier: nine(error[place][1])", "trace: the two scores of a model are swapped")])
add("  const share = sum(practice.urgent) / practice.urgent.length;", "  const share = sum(urgent) / urgent.length;", "trace: the share of the practice variation is that of the lesson")
PS = "  const skills = (how) => Object.fromEntries(Object.keys(practice.models).map((name) => [name, nine(skill(practice.models[name], practice.urgent, how))]));"
each(PS, [("nine(skill(practice.models[name], practice.urgent, how))", "skill(practice.models[name], practice.urgent, how)", "trace: a skill is not kept to nine digits"), ("skill(practice.models[name], practice.urgent, how)", "skill(practice.models[name], urgent, how)", "trace: the skill is taken on the tickets of the lesson"),
          ("Object.keys(practice.models)", "Object.keys(data.models)", "trace: the models of the lesson are taken for those of the practice variation"), ("practice.urgent, how)", "practice.urgent, 'answer')", "trace: as shipped the practice variation has the skill of the answer")])
R = "  return { tickets: urgent.length, urgent, count: sum(urgent), share: nine(sum(urgent) / urgent.length), bar, models,"
each(R, [("tickets: urgent.length", "tickets: sum(urgent)", "trace: the urgent tickets are counted as the tickets"), ("count: sum(urgent)", "count: urgent.length", "trace: every ticket is counted as urgent"), ("share: nine(sum(urgent) / urgent.length)", "share: sum(urgent) / urgent.length", "trace: the share is not kept to nine digits"),
         ("share: nine(sum(urgent) / urgent.length)", "share: nine(sum(urgent))", "trace: the number of urgent tickets is taken for their share"), (" bar, models,", " bar: 0.5, models,", "trace: the bar is 0.50 whatever is given")])
RB = "    best: { accuracy: best(right, Math.max), calibration: best(error), brier: best(score) },"
each(RB, [("best(right, Math.max)", "best(right)", "trace: the lowest accuracy is the best"), ("calibration: best(error)", "calibration: best(error, Math.max)", "trace: the highest calibration error is the best"), ("brier: best(score)", "brier: best(score, Math.max)", "trace: the highest Brier score is the best"),
          ("brier: best(score)", "brier: best(error)", "trace: the Brier score picks as the calibration error does"), ("calibration: best(error)", "calibration: best(score)", "trace: the calibration error picks as the Brier score does"), ("accuracy: best(right, Math.max)", "accuracy: best(score)", "trace: accuracy picks as the Brier score does")])
RP = "    practice: { flat: nine(brier(practice.urgent.map(() => share), practice.urgent)), shipped: skills('shipped'), answer: skills('answer') } };"
each(RP, [("flat: nine(brier(practice.urgent.map(() => share), practice.urgent))", "flat: brier(practice.urgent.map(() => share), practice.urgent)", "trace: the score of the share is not kept to nine digits"), ("practice.urgent.map(() => share)", "practice.urgent.map(() => 0.5)", "trace: the score of saying one half is taken for that of the share"),
          ("shipped: skills('shipped'), answer: skills('answer')", "shipped: skills('answer'), answer: skills('shipped')", "trace: the two versions of the practice variation are swapped"), ("answer: skills('answer')", "answer: skills('shipped')", "trace: the answer of the practice variation is the file as shipped")])

# ---------------------------------------------------------------- the timeline and its words
D = "const DURATION = { tickets: 4.2, said: 4.4, accuracy: 4.2, shipped: 4.4, squares: 4.4, rule: 4.2, practice: 4.2 };"
each(D, [("tickets: 4.2", "tickets: 4.4", "timeline: a longer first beat"), ("said: 4.4", "said: 4.2", "timeline: a shorter second beat"), ("accuracy: 4.2", "accuracy: 4.4", "timeline: a longer third beat"), ("shipped: 4.4", "shipped: 4.2", "timeline: a shorter fourth beat"),
         ("squares: 4.4", "squares: 4.2", "timeline: a shorter fifth beat"), ("rule: 4.2", "rule: 4.4", "timeline: a longer sixth beat"), ("practice: 4.2 }", "practice: 4.4 }", "timeline: a longer last beat")])
PU = "  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };"
each(PU, [("start: t,", "start: 0,", "timeline: every beat starts at nothing"), ("t += DURATION[kind]; };", "t += 4.2; };", "timeline: every beat moves the clock by 4.2 seconds"), ("{ kind, caption, start: t,", "{ kind, caption: kind, start: t,", "timeline: a beat has its kind as its caption")])
add("  return { beats, duration: t, markers: beats.map((beat) => beat.start) };", "  return { beats, duration: t + 1, markers: beats.map((beat) => beat.start) };", "timeline: a second of nothing after the last beat")
add("  return { beats, duration: t, markers: beats.map((beat) => beat.start) };", "  return { beats, duration: t, markers: beats.map((beat) => beat.start + beat.duration) };", "timeline: the markers stand at the ends of the beats")
add("export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);", "export const several = (count, single, many) => (count <= 1 ? `1 ${single}` : `${count} ${many}`);", "words: nothing is counted as one")
add("export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);", "export const several = (count, single, many) => `${count} ${many}`;", "words: one thing in the plural")
add("export const two = (value) => value.toFixed(2);", "export const two = (value) => value.toFixed(1);", "words: one decimal where two are meant")
add("export const three = (value) => value.toFixed(3);", "export const three = (value) => value.toFixed(2);", "words: two decimals where three are meant")
add("export const percent = (value) => `${(100 * value).toFixed(1)}%`;", "export const percent = (value) => `${(100 * value).toFixed(0)}%`;", "words: a percent without its decimal")
add("export const percent = (value) => `${(100 * value).toFixed(1)}%`;", "export const percent = (value) => `${value.toFixed(1)}%`;", "words: a share written as a percent without the hundred")
J = "export const joined = (items, last = 'and') => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${last} ${items[items.length - 1]}`);"
each(J, [("last = 'and'", "last = 'or'", "words: items in a row end with or when nothing is asked"), ("items.slice(0, -1).join(', ')", "items.slice(0, -1).join(' and ')", "words: and between all items of a row"), ("${items[items.length - 1]}", "${items[0]}", "words: a row ends with its first item"),
         ("items.slice(0, -1)", "items.slice(0, 1)", "words: a row of three loses its second item"), ("items.length < 2 ? items.join('')", "items.length < 3 ? items.join(', ')", "words: two items with a comma")])
add("export const values = (model) => [...new Set(model.said)];", "export const values = (model) => model.said;", "words: a probability is named as often as it is said")
add("export const values = (model) => [...new Set(model.said)];", "export const values = (model) => [...new Set(model.said)].sort();", "words: the probabilities of a model from the lowest to the highest")
S1 = "  if (distinct.length === 1) return `${two(distinct[0])} for every ticket`;"
each(S1, [("distinct.length === 1", "distinct.length <= 2", "words: a model with two probabilities says one for every ticket"), ("for every ticket`", "for all`", "words: other words for a model that says one thing")])
S2 = "  if (distinct.length > 4) return `${distinct.length} values from ${two(Math.min(...distinct))} to ${two(Math.max(...distinct))}`;"
each(S2, [("distinct.length > 4)", "distinct.length > 3)", "words: four probabilities are counted, not named"), ("distinct.length > 4)", "distinct.length > 5)", "words: five probabilities are named, not counted"), ("${two(Math.min(...distinct))} to ${two(Math.max(...distinct))}", "${two(Math.max(...distinct))} to ${two(Math.min(...distinct))}", "words: from the highest to the lowest"),
          ("`${distinct.length} values", "`${model.said.length} values", "words: every ticket is counted as a value")])
add("  return joined(distinct.map(two), 'or');", "  return joined(distinct.map(two));", "words: a model says one thing and another")
SCa = "  const calls = trace.models.filter((model) => names.includes(model.name)).map((model) => model.said.map((p) => p >= trace.bar).join());"
each(SCa, [(".filter((model) => names.includes(model.name))", "", "words: the calls of all models are compared"), ("p >= trace.bar", "p > trace.bar", "words: a probability that is exactly the bar is not a call, where calls are compared"), ("p >= trace.bar", "p >= 0.5", "words: calls are compared at 0.50 whatever the bar is")])
add("  return calls.every((one) => one === calls[0]);", "  return calls.some((one) => one === calls[0]);", "words: the same calls are always found")
add("export const modelOf = (trace, name) => trace.models.find((model) => model.name === name);", "export const modelOf = (trace, name) => trace.models.find((model) => model.name !== name);", "words: another model is found for a name")
DE2 = "  for (const model of trace.models) model.pays.forEach((pays, place) => { if (found === null || pays > found.pays) found = { name: model.name, ticket: place + 1, pays }; });"
each(DE2, [("pays > found.pays", "pays >= found.pays", "words: of the largest payments the last is the dearest"), ("pays > found.pays", "pays < found.pays", "words: the cheapest answer is named as the dearest"), ("ticket: place + 1", "ticket: place", "words: the dearest ticket is numbered from 0"),
           ("name: model.name, ticket", "name: trace.models[0].name, ticket", "words: the dearest answer is always that of the first model"), ("found === null || pays > found.pays", "found === null", "words: the first answer is taken for the dearest"),
           ("found === null || pays > found.pays", "found === null || pays > 0", "words: the last answer that costs anything is taken for the dearest")])
add("export const tying = (names) => `${joined(names)}${names.length > 1 ? ', which tie' : ''}`;", "export const tying = (names) => `${joined(names)}${names.length > 2 ? ', which tie' : ''}`;", "words: two models are not said to tie")
add("export const tying = (names) => `${joined(names)}${names.length > 1 ? ', which tie' : ''}`;", "export const tying = (names) => `${joined(names)}${names.length > 0 ? ', which tie' : ''}`;", "words: one model is said to tie")
add("export const tying = (names) => `${joined(names)}${names.length > 1 ? ', which tie' : ''}`;", "export const tying = (names) => `${names[0]}${names.length > 1 ? ', which tie' : ''}`;", "words: of models that tie only the first is named")
FL = "export const flat = (trace, names) => names.length === 1 && values(modelOf(trace, names[0])).length === 1;"
each(FL, [("names.length === 1 && ", "", "words: of models that tie the first is singled out as flat"), ("values(modelOf(trace, names[0])).length === 1", "values(modelOf(trace, names[0])).length >= 1", "words: every pick is said to be flat"), ("values(modelOf(trace, names[0])).length === 1;", "values(modelOf(trace, names[0])).length === 2;", "words: a model with two probabilities is said to be flat")])
add("export const under = (practice) => Object.keys(practice.answer).filter((name) => practice.answer[name] < 0);", "export const under = (practice) => Object.keys(practice.answer).filter((name) => practice.answer[name] <= 0);", "words: a skill of 0 is under 0")
add("export const under = (practice) => Object.keys(practice.answer).filter((name) => practice.answer[name] < 0);", "export const under = (practice) => Object.keys(practice.answer).filter((name) => practice.shipped[name] < 0);", "words: the file as shipped decides which models are under 0")

CT = "  push('tickets', `${several(trace.tickets, 'ticket', 'tickets')} came in, and ${trace.count} of them ${trace.count === 1 ? 'was' : 'were'} urgent: 1 stands for urgent and 0 for not. ${"
each(CT, [("several(trace.tickets, 'ticket', 'tickets')", "several(trace.count, 'ticket', 'tickets')", "captions: the urgent tickets are told as the tickets"), ("${trace.count} of them", "${trace.tickets} of them", "captions: every ticket is told as urgent"), ("trace.count === 1 ? 'was' : 'were'", "trace.count === 1 ? 'were' : 'was'", "captions: was and were are swapped"),
          ("1 stands for urgent and 0 for not", "0 stands for urgent and 1 for not", "captions: the two marks are told the other way round")])
CT2 = "    several(models.length, 'model gives', 'models give')} every ticket a probability that it is urgent: ${joined(names)}.`);"
each(CT2, [("several(models.length, 'model gives', 'models give')", "several(trace.tickets, 'model gives', 'models give')", "captions: the tickets are counted as the models"), ("${joined(names)}.`);", "${names.join(', ')}.`);", "captions: the names of the models without and")])
CS = "  push('said', `What the models say: ${models.map((model) => `${model.name} ${says(model)}`).join('; ')}. A number in bright letters is a call of urgent: a probability of ${two(trace.bar)} or more.`);"
each(CS, [(".join('; ')", ".join(', ')", "captions: what the models say with commas between the models"), ("${model.name} ${says(model)}", "${model.name} ${says(models[0])}", "captions: every model is told to say what the first says"), ("a probability of ${two(trace.bar)} or more", "a probability of 0.50 or more", "captions: the bar is told as 0.50 whatever it is"),
          ("A number in bright letters", "A number in grey letters", "captions: the grey numbers are told to be the calls")])
CA1 = "  push('accuracy', `Of ${several(trace.tickets, 'call', 'calls')} the models have right: ${models.map((model) => `${model.name} ${model.right}`).join(', ')}. ${right.length === 1"
each(CA1, [("${model.name} ${model.right}", "${model.name} ${trace.tickets - model.right}", "captions: the wrong calls are told as the right ones"), ("several(trace.tickets, 'call', 'calls')", "several(trace.count, 'call', 'calls')", "captions: the urgent tickets are told as the calls"), ("right.length === 1", "right.length !== 1", "captions: one best model is told as a tie"),
           (".join(', ')}. ${right.length", ".join(' and ')}. ${right.length", "captions: the right calls of the models with and between them")])
CA2 = "    ? `By accuracy ${right[0]} is the best, at ${percent(modelOf(trace, right[0]).accuracy)}.`"
each(CA2, [("percent(modelOf(trace, right[0]).accuracy)", "percent(models[0].accuracy)", "captions: the best accuracy is told as that of the first model"), ("${right[0]} is the best", "${models[0].name} is the best", "captions: the first model is told as the best by accuracy")])
CA3 = "    : `By accuracy ${joined(right)} tie, at ${percent(modelOf(trace, right[0]).accuracy)}${sameCalls(trace, right) ? ': they make the same calls, and accuracy does not see how sure a model is' : ', though they do not make the same calls'}.`}`);"
each(CA3, [("sameCalls(trace, right) ?", "!sameCalls(trace, right) ?", "captions: models with other calls are told to make the same calls"), ("${joined(right)} tie", "${joined(names)} tie", "captions: every model is told to tie by accuracy"), ("at ${percent(modelOf(trace, right[0]).accuracy)}${sameCalls", "at ${percent(models[0].accuracy)}${sameCalls", "captions: the tie is told at the accuracy of the first model"),
           ("sameCalls(trace, right)", "sameCalls(trace, names)", "captions: the calls of all models decide whether the best make the same calls")])
CSH = "  push('shipped', `The calibration error holds a probability against the share of its tickets that were urgent. What shipped picked the model with the smallest: ${tying(trace.best.calibration)}, at ${three(shipped.calibration)}.${"
each(CSH, [("${tying(trace.best.calibration)}", "${tying(trace.best.brier)}", "captions: the pick of the rule is told as what shipped"), ("${tying(trace.best.calibration)}", "${joined(trace.best.calibration)}", "captions: models that tie by the calibration error are not told to tie"), ("${three(shipped.calibration)}", "${three(shipped.brier)}", "captions: the Brier score of the pick is told as its calibration error"),
           ("the model with the smallest", "the model with the largest", "captions: what shipped is told to pick the largest calibration error")])
CSH2 = "    flat(trace, trace.best.calibration) ? ` It says ${two(shipped.said[0])} for every ticket, so it cannot tell one ticket from another.` : ''}`);"
each(CSH2, [("flat(trace, trace.best.calibration) ?", "!flat(trace, trace.best.calibration) ?", "captions: a pick that tells tickets apart is told to be flat"), ("flat(trace, trace.best.calibration) ?", "flat(trace, trace.best.brier) ?", "captions: the pick of the rule decides whether what shipped is told to be flat")])
CQ = "  push('squares', `The rule charges a probability the square of its distance from what happened. Ticket ${trace.tickets} was ${trace.urgent[last] === 1 ? 'urgent' : 'not urgent'}: for it ${"
each(CQ, [("Ticket ${trace.tickets} was", "Ticket ${last} was", "captions: the last ticket is numbered from 0"), ("trace.urgent[last] === 1 ? 'urgent' : 'not urgent'", "trace.urgent[last] === 1 ? 'not urgent' : 'urgent'", "captions: urgent and not urgent are swapped for the last ticket"), ("trace.urgent[last] === 1", "trace.urgent[0] === 1", "captions: what happened to the first ticket is told of the last")])
CQ2 = "    joined(models.map((model) => `${model.name} pays ${two(model.pays[last])}`))}. The dearest answer is that of ${top.name} for ticket ${top.ticket}, at ${two(top.pays)}.`);"
each(CQ2, [("${two(model.pays[last])}", "${two(model.pays[0])}", "captions: what the first ticket costs is told of the last"), ("that of ${top.name} for", "that of ${models[0].name} for", "captions: the dearest answer is told as that of the first model"), ("for ticket ${top.ticket},", "for ticket ${trace.tickets},", "captions: the dearest answer is told to be for the last ticket"),
           ("at ${two(top.pays)}.`);", "at ${two(models[0].pays[last])}.`);", "captions: the dearest answer is told to cost what the first model pays for the last ticket"), ("${two(model.pays[last])}`))}.", "${three(model.pays[last])}`))}.", "captions: what a ticket costs with three decimals")])
CR = "  push('rule', `The Brier score is the mean of what a model pays: ${joined(models.map((model) => `${model.name} ${three(model.brier)}`))}. Lower is better, ${trace.best.brier.length === 1 ? `so the rule picks ${trace.best.brier[0]}` : `and ${joined(trace.best.brier)} tie`}.`);"
each(CR, [("${three(model.brier)}", "${three(model.calibration)}", "captions: the calibration errors are told as the Brier scores"), ("trace.best.brier.length === 1 ?", "trace.best.brier.length !== 1 ?", "captions: one pick of the rule is told as a tie"), ("so the rule picks ${trace.best.brier[0]}", "so the rule picks ${trace.best.calibration[0]}", "captions: what shipped is told as the pick of the rule"),
          ("and ${joined(trace.best.brier)} tie", "and ${joined(names)} tie", "captions: every model is told to tie by the Brier score"), ("Lower is better", "Higher is better", "captions: a higher Brier score is told to be better")])
CP = "  push('practice', `Practice variation: skill is the share of the Brier score of saying the share of urgent tickets for every ticket, ${three(practice.flat)}, that a model takes away: ${"
each(CP, [("${three(practice.flat)}", "${three(trace.share)}", "captions: the share of urgent tickets is told as the score of the share")])
CP2 = "    joined(Object.keys(practice.answer).map((name) => `${name} ${three(practice.answer[name])}`))}. As the file ships, skill gives the Brier score itself.`);"
each(CP2, [("${three(practice.answer[name])}", "${three(practice.shipped[name])}", "captions: the file as shipped is told as the answer"), ("Object.keys(practice.answer).map", "Object.keys(practice.answer).slice(1).map", "captions: the first model of the practice variation is left out"), ("${three(practice.answer[name])}", "${two(practice.answer[name])}", "captions: a skill with two decimals")])
add("  const shipped = modelOf(trace, trace.best.calibration[0]);\n  const top", "  const shipped = modelOf(trace, trace.best.brier[0]);\n  const top", "captions: the pick of the rule is taken for the model that shipped")
add("  const last = trace.tickets - 1;\n  const shipped = modelOf(trace, trace.best.calibration[0]);\n  const top", "  const last = 0;\n  const shipped = modelOf(trace, trace.best.calibration[0]);\n  const top", "captions: the first ticket is taken for the last")
add("  const right = trace.best.accuracy;", "  const right = trace.best.brier;", "captions: the pick of the rule is taken for the best by accuracy")

# ---------------------------------------------------------------- the scene
GR = "export const GRID = { room: 12, models: 3, from: 150, cell: 42, head: 66, number: 78, happened: 96, first: 108, pitch: 68, said: 14, shipped: 30, rule: 44, foot: 60, side: 36, accuracy: 722, calibration: 806, brier: 880, letters: 7, note: 324 };"
each(GR, [("room: 12,", "room: 11,", "grid: room for eleven tickets"), ("models: 3,", "models: 2,", "grid: room for two models"), ("from: 150,", "from: 154,", "grid: the columns begin further right"), ("cell: 42,", "cell: 40,", "grid: narrower columns"), ("head: 66,", "head: 64,", "grid: the upper heads stand higher"),
          ("number: 78,", "number: 80,", "grid: the numbers of the tickets stand lower"), ("happened: 96,", "happened: 94,", "grid: what happened stands higher"), ("first: 108,", "first: 110,", "grid: the rows begin lower"), ("pitch: 68,", "pitch: 66,", "grid: the rows stand closer"),
          ("said: 14,", "said: 16,", "grid: the probabilities stand lower in their row"), ("shipped: 30,", "shipped: 32,", "grid: the mark of what shipped stands lower"), ("rule: 44,", "rule: 46,", "grid: the mark of the rule stands lower"), ("foot: 60,", "foot: 58,", "grid: the squares stand higher"),
          ("side: 36,", "side: 34,", "grid: smaller squares"), ("accuracy: 722,", "accuracy: 720,", "grid: accuracy stands further left"), ("calibration: 806,", "calibration: 808,", "grid: the calibration error stands further right"), ("brier: 880,", "brier: 878,", "grid: the Brier score stands further left"),
          ("letters: 7,", "letters: 6,", "grid: a name is cut after five letters"), ("note: 324 }", "note: 326 }", "grid: the line of the last ticket stands lower")])
add("export const X_NOTE = 28;", "export const X_NOTE = 30;", "grid: the texts at the left begin further right")
add("export const xOf = (ticket) => GRID.from + GRID.cell * ticket + GRID.cell / 2;", "export const xOf = (ticket) => GRID.from + GRID.cell * ticket;", "grid: a ticket stands at the left edge of its column")
add("export const xOf = (ticket) => GRID.from + GRID.cell * ticket + GRID.cell / 2;", "export const xOf = (ticket) => GRID.from + GRID.cell * (ticket + 1) + GRID.cell / 2;", "grid: every ticket stands one column to the right")
add("export const yOf = (row) => GRID.first + GRID.pitch * row;", "export const yOf = (row) => GRID.first + GRID.pitch * (row + 1);", "grid: every model stands one row lower")
add("export const yOf = (row) => GRID.first + GRID.pitch * row;", "export const yOf = (row) => GRID.first;", "grid: every model stands in the first row")
SD = "export const sideOf = (pays) => (pays === 0 ? 0 : Math.max(1, Math.round(GRID.side * Math.sqrt(pays))));"
each(SD, [("pays === 0 ? 0 : ", "", "squares: a payment of nothing has a square"), ("Math.max(1, Math.round(GRID.side * Math.sqrt(pays)))", "Math.round(GRID.side * Math.sqrt(pays))", "squares: a small payment has no square"), ("Math.sqrt(pays)", "pays", "squares: the side is what is paid, so the area is its square"),
          ("Math.round(GRID.side * Math.sqrt(pays))", "Math.floor(GRID.side * Math.sqrt(pays))", "squares: a side is cut down, not rounded"), ("Math.max(1, ", "Math.max(2, ", "squares: the smallest square has a side of 2"), ("Math.round(GRID.side * Math.sqrt(pays))", "Math.ceil(GRID.side * Math.sqrt(pays))", "squares: a side is rounded up")])
BR = "export const brief = (name) => (name.length > GRID.letters ? `${name.slice(0, GRID.letters - 1)}.` : name);"
each(BR, [("name.length > GRID.letters", "name.length >= GRID.letters", "words: a name of seven letters is cut"), ("name.slice(0, GRID.letters - 1)}.`", "name.slice(0, GRID.letters - 1)}`", "words: a cut name has no point"), ("name.slice(0, GRID.letters - 1)", "name.slice(0, GRID.letters)", "words: a cut name is one letter too long"),
          ("name.slice(0, GRID.letters - 1)", "name.slice(1, GRID.letters)", "words: a cut name loses its first letter")])
PK = "export const picked = (names) => (names.length === 1 ? brief(names[0]) : `${names.length} that tie`);"
each(PK, [("names.length === 1 ?", "names.length >= 1 ?", "heading: of models that tie the first is named"), ("brief(names[0])", "names[0]", "heading: a long name is not cut"), ("`${names.length} that tie`", "`${names.length} models`", "heading: other words for a tie")])

add("  const t = Math.max(0, Math.min(elapsed, timeline.duration));", "  const t = Math.min(elapsed, timeline.duration);", "scene: a time before the start is not held at the start")
add("  const t = Math.max(0, Math.min(elapsed, timeline.duration));", "  const t = Math.max(0, elapsed);", "scene: a time after the end is not held at the end")
add("  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);", "  let beatIndex = timeline.beats.findIndex((beat) => t <= beat.start + beat.duration);", "scene: a beat is still on at the first moment of the next")
add("  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;", "  if (beatIndex < 0) beatIndex = 0;", "scene: after the end the first beat is on")
add("  const local = t - beat.start;", "  const local = t;", "scene: the time of a beat is counted from the start of the animation")
add("  const finished = t >= timeline.duration;", "  const finished = t > timeline.duration;", "scene: the animation is never finished")
add("  const finished = t >= timeline.duration;", "  const finished = t >= timeline.duration - 1;", "scene: the animation is finished a second early")
ST = "  const state = (kind, from, duration) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0));"
each(ST, [("beatIndex > indexOf_(kind) ? 1 :", "beatIndex > indexOf_(kind) ? 0 :", "scene: a part is gone after its beat"), ("ramp(local, from, duration) : 0));", "ramp(local, from, duration) : 1));", "scene: a part is there before its beat"), ("ramp(local, from, duration)", "ramp(local, 0, duration)", "scene: a part comes at the start of its beat")])
SI = "  const since = (kind, from) => beatIndex > indexOf_(kind) || (beatIndex === indexOf_(kind) && local >= from);"
each(SI, [("beatIndex > indexOf_(kind) || ", "", "scene: a mark is gone after its beat"), ("local >= from);", "local >= 0);", "scene: a mark comes at the start of its beat"), ("beatIndex === indexOf_(kind) && local >= from", "beatIndex === indexOf_(kind)", "scene: a mark is there during all of its beat")])
add("const clamp01 = (v) => Math.max(0, Math.min(1, v));", "const clamp01 = (v) => Math.max(0, v);", "scene: a part grows past its full strength")
add("const clamp01 = (v) => Math.max(0, Math.min(1, v));", "const clamp01 = (v) => Math.min(1, v);", "scene: a part has less than nothing before its moment")
add("const ramp = (t, from, duration) => clamp01((t - from) / duration);", "const ramp = (t, from, duration) => clamp01((t - from) / (2 * duration));", "scene: every part takes twice its time")
add("  const count = trace.models.length;\n  return { t, beatIndex,", "  const count = 3;\n  return { t, beatIndex,", "scene: three rows whatever the number of models")
add("  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,", "  return { t, beatIndex, beat: beat.kind, caption: timeline.beats[0].caption, trace,", "scene: every beat has the caption of the first")
add("  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,", "  return { t: elapsed, beatIndex, beat: beat.kind, caption: beat.caption, trace,", "scene: the time of the scene is not held inside the animation")
F1 = "    tickets: Math.ceil(state('tickets', 0.4, 2.4) * trace.tickets),"
each(F1, [("Math.ceil(", "Math.floor(", "scene: a ticket comes when its time is over, not when it begins"), ("0.4, 2.4)", "0.2, 2.4)", "scene: the tickets begin earlier"), ("0.4, 2.4)", "0.4, 2.0)", "scene: the tickets come faster"), ("0.4, 2.4)", "0.4, 2.8)", "scene: the tickets come slower"),
          ("* trace.tickets)", "* 12)", "scene: twelve tickets whatever their number"), ("state('tickets',", "state('said',", "scene: the tickets come with the rows")])
F2 = "    rows: Math.ceil(state('said', 0.4, 1.8) * count),"
each(F2, [("Math.ceil(", "Math.round(", "scene: a row comes in the middle of its time"), ("0.4, 1.8)", "0.6, 1.8)", "scene: the rows begin later"), ("0.4, 1.8)", "0.4, 1.5)", "scene: the rows come faster"), ("0.4, 1.8)", "0.4, 2.1)", "scene: the rows come slower"), ("state('said',", "state('tickets',", "scene: the rows come with the tickets")])
F3 = "    accuracy: Math.ceil(state('accuracy', 0.4, 1.2) * count),"
each(F3, [("Math.ceil(", "Math.floor(", "scene: accuracy comes when its time is over"), ("0.4, 1.2)", "0.2, 1.2)", "scene: accuracy begins earlier"), ("0.4, 1.2)", "0.4, 1.0)", "scene: accuracy comes faster"), ("0.4, 1.2)", "0.4, 1.5)", "scene: accuracy comes slower"), ("state('accuracy',", "state('said',", "scene: accuracy comes with the rows")])
F4 = "    calibration: Math.ceil(state('shipped', 0.4, 1.2) * count),"
each(F4, [("Math.ceil(", "Math.floor(", "scene: the calibration error comes when its time is over"), ("0.4, 1.2)", "0.6, 1.2)", "scene: the calibration error begins later"), ("0.4, 1.2)", "0.4, 1.0)", "scene: the calibration error comes faster"), ("0.4, 1.2)", "0.4, 1.5)", "scene: the calibration error comes slower"),
          ("state('shipped',", "state('accuracy',", "scene: the calibration error comes with accuracy")])
add("    shippedPick: since('shipped', 2.2),", "    shippedPick: since('shipped', 2.0),", "scene: the pick as shipped is marked earlier")
add("    shippedPick: since('shipped', 2.2),", "    shippedPick: since('shipped', 2.4),", "scene: the pick as shipped is marked later")
add("    shippedPick: since('shipped', 2.2),", "    shippedPick: since('squares', 2.2),", "scene: the pick as shipped is marked with the squares")
F5 = "    shippedLine: state('shipped', 2.8, 0.5),"
each(F5, [("2.8, 0.5)", "2.6, 0.5)", "scene: the result as shipped comes earlier"), ("2.8, 0.5)", "2.8, 0.7)", "scene: the result as shipped fades in slower"), ("2.8, 0.5)", "2.8, 0.3)", "scene: the result as shipped fades in faster"), ("state('shipped',", "state('squares',", "scene: the result as shipped comes with the squares")])
F6 = "    squares: Math.ceil(state('squares', 0.4, 1.8) * count),"
each(F6, [("Math.ceil(", "Math.floor(", "scene: the squares of a row come when their time is over"), ("0.4, 1.8)", "0.2, 1.8)", "scene: the squares begin earlier"), ("0.4, 1.8)", "0.4, 1.5)", "scene: the squares come faster"), ("0.4, 1.8)", "0.4, 2.1)", "scene: the squares come slower"),
          ("state('squares',", "state('shipped',", "scene: the squares come with the calibration error")])
F7 = "    note: state('squares', 2.6, 0.5),"
each(F7, [("2.6, 0.5)", "2.4, 0.5)", "scene: the line of the last ticket comes earlier"), ("2.6, 0.5)", "2.6, 0.7)", "scene: the line of the last ticket fades in slower"), ("state('squares',", "state('rule',", "scene: the line of the last ticket comes with the Brier score")])
F8 = "    brier: Math.ceil(state('rule', 0.4, 1.2) * count),"
each(F8, [("Math.ceil(", "Math.floor(", "scene: the Brier score comes when its time is over"), ("0.4, 1.2)", "0.6, 1.2)", "scene: the Brier score begins later"), ("0.4, 1.2)", "0.4, 1.0)", "scene: the Brier score comes faster"), ("0.4, 1.2)", "0.4, 1.5)", "scene: the Brier score comes slower"),
          ("state('rule',", "state('squares',", "scene: the Brier score comes with the squares")])
add("    rulePick: since('rule', 2.2),", "    rulePick: since('rule', 2.0),", "scene: the pick of the rule is marked earlier")
add("    rulePick: since('rule', 2.2),", "    rulePick: since('rule', 2.4),", "scene: the pick of the rule is marked later")
add("    rulePick: since('rule', 2.2),", "    rulePick: since('shipped', 2.2),", "scene: the pick of the rule is marked with the pick as shipped")
F9 = "    ruleLine: state('rule', 2.8, 0.5),"
each(F9, [("2.8, 0.5)", "2.6, 0.5)", "scene: the result of the rule comes earlier"), ("2.8, 0.5)", "2.8, 0.7)", "scene: the result of the rule fades in slower"), ("state('rule',", "state('practice',", "scene: the result of the rule comes with the practice variation")])
F10 = "    practice: state('practice', 0.4, 0.5),"
each(F10, [("0.4, 0.5)", "0.2, 0.5)", "scene: the practice variation comes earlier"), ("0.4, 0.5)", "0.4, 0.7)", "scene: the practice variation fades in slower"), ("state('practice',", "state('rule',", "scene: the practice variation comes with the Brier score")])
F11 = "    practiceLine: state('practice', 2.6, 0.5),"
each(F11, [("2.6, 0.5)", "2.4, 0.5)", "scene: the result of the practice variation comes earlier"), ("2.6, 0.5)", "2.6, 0.7)", "scene: the result of the practice variation fades in slower"), ("2.6, 0.5)", "2.6, 0.3)", "scene: the result of the practice variation fades in faster")])

# ---------------------------------------------------------------- the drawing
add("const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';", "const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1118';", "colors: another background")
add("const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';", "const INK = '#e9edf7', DIM = '#9aa5bd', BG = '#0d1119';", "colors: another white")
add("const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';", "const INK = '#e9edf6', DIM = '#9aa5be', BG = '#0d1119';", "colors: another grey")
add("const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';", "const GREEN = '#62d98b', AMBER = '#f0b94b', RED = '#e2606c';", "colors: another green")
add("const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';", "const GREEN = '#62d98a', AMBER = '#f0b94c', RED = '#e2606c';", "colors: another amber")
add("const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';", "const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606d';", "colors: another red")
add("const MONO = 'ui-monospace, Menlo, Consolas, monospace';", "const MONO = 'Menlo, Consolas, monospace';", "letters: another font")
add("function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {", "function label_(ctx, text, x, y, color = INK, size = 10.5, align = 'left') {", "letters: a text is white when no color is given")
add("function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {", "function label_(ctx, text, x, y, color = DIM, size = 11, align = 'left') {", "letters: larger letters when no size is given")
add("function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {", "function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'center') {", "letters: a text is centered when nothing is asked")
add("  ctx.font = `${size}px ${MONO}`;\n", "", "letters: the font is not set")
add("  ctx.textAlign = align;\n", "", "letters: the side of a text is not set")
add("  ctx.fillStyle = color;\n  ctx.fillText(text, x, y);", "  ctx.fillText(text, x, y);", "letters: the color of a text is not set")
add("  ctx.fillText(text, x, y);", "  ctx.fillText(text, x, y + 1);", "letters: every text stands a little lower")
add("  ctx.globalAlpha = 1;\n  ctx.fillStyle = BG;", "  ctx.fillStyle = BG;", "picture: a faint context is not set right before the canvas is cleared")
add("  ctx.fillStyle = BG;\n  ctx.fillRect(0, 0, W, H);", "  ctx.fillRect(0, 0, W, H);", "picture: the canvas is cleared in whatever color is set")
add("  ctx.fillRect(0, 0, W, H);\n  ctx.textBaseline", "  ctx.textBaseline", "picture: the canvas is not cleared")
add("  ctx.fillRect(0, 0, W, H);\n  ctx.textBaseline", "  ctx.fillRect(0, 0, W, H - 1);\n  ctx.textBaseline", "picture: the last line of the canvas is not cleared")
add("  ctx.textBaseline = 'alphabetic';\n", "", "picture: the line on which letters stand is not set")
add("  ctx.textBaseline = 'alphabetic';", "  ctx.textBaseline = 'middle';", "picture: letters hang from their middle")
add("    if (alpha <= 0) return;\n", "", "picture: a text that has not come is drawn with no strength")
add("    if (alpha <= 0) return;", "    if (alpha < 1) return;", "picture: a text comes at once when its fading is over")
add("    ctx.globalAlpha = alpha;\n    label_(ctx, text, x, y, color);", "    label_(ctx, text, x, y, color);", "picture: a text does not fade in")
add("    label_(ctx, text, x, y, color);\n    ctx.globalAlpha = 1;\n", "    label_(ctx, text, x, y, color);\n", "picture: what comes after a fading text fades with it")
add("  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };", "  const bar = (x, y, wide, high, color) => { ctx.fillRect(x, y, wide, high); };", "picture: a box has the color of what was drawn before it")
add("  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };", "  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, high, wide); };", "picture: a box has its width and its height swapped")
add("  const last = trace.tickets - 1;\n  const shipped = modelOf(trace, picks.calibration[0]), ruled", "  const last = 0;\n  const shipped = modelOf(trace, picks.calibration[0]), ruled", "picture: the first ticket is drawn as the last")
add("  const shipped = modelOf(trace, picks.calibration[0]), ruled = modelOf(trace, picks.brier[0]);", "  const shipped = modelOf(trace, picks.brier[0]), ruled = modelOf(trace, picks.brier[0]);", "picture: the pick of the rule is taken for what shipped")
add("  const shipped = modelOf(trace, picks.calibration[0]), ruled = modelOf(trace, picks.brier[0]);", "  const shipped = modelOf(trace, picks.calibration[0]), ruled = modelOf(trace, picks.calibration[0]);", "picture: what shipped is taken for the pick of the rule")
H1 = "  label_(ctx, `${several(trace.tickets, 'ticket', 'tickets')}, ${trace.count} urgent: the calibration error picks ${picked(picks.calibration)}, and the Brier score picks ${picked(picks.brier)}`, X_NOTE, 30, INK, 13);"
each(H1, [("several(trace.tickets, 'ticket', 'tickets')", "several(trace.count, 'ticket', 'tickets')", "heading: the urgent tickets are counted as the tickets"), ("${trace.count} urgent", "${trace.tickets} urgent", "heading: every ticket is counted as urgent"),
          ("the calibration error picks ${picked(picks.calibration)}", "the calibration error picks ${picked(picks.brier)}", "heading: the pick of the rule under the calibration error"), ("the Brier score picks ${picked(picks.brier)}", "the Brier score picks ${picked(picks.calibration)}", "heading: what shipped under the Brier score"),
          ("X_NOTE, 30, INK, 13);", "X_NOTE, 32, INK, 13);", "heading: stands lower"), ("X_NOTE, 30, INK, 13);", "X_NOTE, 30, DIM, 13);", "heading: in grey"), ("X_NOTE, 30, INK, 13);", "X_NOTE, 30, INK, 12);", "heading: in smaller letters"), ("X_NOTE, 30, INK, 13);", "40, 30, INK, 13);", "heading: begins further right")])
H2 = "  label_(ctx, 'a square is what a ticket costs a model: its side is the distance of the probability from what happened, 1 or 0', X_NOTE, 50, DIM);"
each(H2, [("X_NOTE, 50, DIM);", "X_NOTE, 52, DIM);", "second line: stands lower"), ("X_NOTE, 50, DIM);", "X_NOTE, 50, INK);", "second line: in white"), ("its side is the distance", "its area is the distance", "second line: the area is told to be the distance"), ("X_NOTE, 50, DIM);", "40, 50, DIM);", "second line: begins further right")])
add("  label_(ctx, 'ticket', X_NOTE, GRID.number);", "  label_(ctx, 'tickets', X_NOTE, GRID.number);", "heads: another word for ticket")
add("  label_(ctx, 'ticket', X_NOTE, GRID.number);", "  label_(ctx, 'ticket', X_NOTE, GRID.head);", "heads: ticket stands on the upper line")
add("  label_(ctx, 'ticket', X_NOTE, GRID.number);", "  label_(ctx, 'ticket', X_NOTE, GRID.number, INK);", "heads: ticket in white")
add("  label_(ctx, 'what happened', X_NOTE, GRID.happened);", "  label_(ctx, 'urgent', X_NOTE, GRID.happened);", "heads: another word for what happened")
add("  label_(ctx, 'what happened', X_NOTE, GRID.happened);", "  label_(ctx, 'what happened', X_NOTE, GRID.number);", "heads: what happened stands on the line of the numbers")
add("  label_(ctx, 'what happened', X_NOTE, GRID.happened);\n", "", "heads: what happened is not named")
HA = "  label_(ctx, 'accuracy', GRID.accuracy, GRID.number, DIM, 10.5, 'right');"
each(HA, [("GRID.accuracy, GRID.number", "GRID.calibration, GRID.number", "heads: accuracy stands over the calibration error"), ("GRID.accuracy, GRID.number", "GRID.accuracy, GRID.head", "heads: accuracy stands on the upper line"), ("DIM, 10.5, 'right');", "DIM, 10.5, 'left');", "heads: accuracy begins where it should end"), ("'accuracy'", "'right'", "heads: another word for accuracy")])
HC = "  label_(ctx, 'calibration', GRID.calibration, GRID.head, DIM, 10.5, 'right');"
each(HC, [("GRID.calibration, GRID.head", "GRID.brier, GRID.head", "heads: calibration stands over the Brier score"), ("GRID.calibration, GRID.head", "GRID.calibration, GRID.number", "heads: calibration stands on the lower line"), ("DIM, 10.5, 'right');", "INK, 10.5, 'right');", "heads: calibration in white"), ("DIM, 10.5, 'right');", "DIM, 10.5, 'center');", "heads: calibration is centered")])
HE = "  label_(ctx, 'error', GRID.calibration, GRID.number, DIM, 10.5, 'right');"
each(HE, [("GRID.calibration, GRID.number", "GRID.accuracy, GRID.number", "heads: error stands over accuracy"), ("GRID.calibration, GRID.number", "GRID.calibration, GRID.happened", "heads: error stands on the line of what happened"), ("'error'", "'errors'", "heads: another word for error")])
add(HE + "\n", "", "heads: the second word of the calibration error is missing")
HB = "  label_(ctx, 'Brier', GRID.brier, GRID.head, DIM, 10.5, 'right');"
each(HB, [("GRID.brier, GRID.head", "GRID.calibration, GRID.head", "heads: Brier stands over the calibration error"), ("GRID.brier, GRID.head", "GRID.brier, GRID.number", "heads: Brier stands on the lower line"), ("'Brier'", "'brier'", "heads: Brier without its capital"), ("DIM, 10.5, 'right');", "DIM, 11, 'right');", "heads: Brier in larger letters")])
HS = "  label_(ctx, 'score', GRID.brier, GRID.number, DIM, 10.5, 'right');"
each(HS, [("GRID.brier, GRID.number", "GRID.brier, GRID.head", "heads: score stands on the upper line"), ("'score'", "'scores'", "heads: another word for score"), ("DIM, 10.5, 'right');", "DIM, 10.5, 'left');", "heads: score begins where it should end")])
TK = "  trace.urgent.slice(0, scene.tickets).forEach((u, ticket) => {"
each(TK, [("slice(0, scene.tickets)", "slice(0, scene.tickets + 1)", "tickets: one ticket more than have come"), ("trace.urgent.slice(0, scene.tickets)", "trace.urgent", "tickets: every ticket is there from the start"), ("slice(0, scene.tickets)", "slice(0, scene.rows)", "tickets: as many tickets as rows")])
TN = "    label_(ctx, String(ticket + 1), xOf(ticket), GRID.number, DIM, 10.5, 'center');"
each(TN, [("String(ticket + 1)", "String(ticket)", "tickets: numbered from 0"), ("xOf(ticket), GRID.number", "xOf(ticket), GRID.happened", "tickets: the number stands on the line of what happened"), ("DIM, 10.5, 'center');", "INK, 10.5, 'center');", "tickets: the numbers in white"), ("DIM, 10.5, 'center');", "DIM, 10.5, 'left');", "tickets: the numbers begin at the middle of their column"),
          ("xOf(ticket), GRID.number", "xOf(0), GRID.number", "tickets: every number stands in the first column")])
TH = "    label_(ctx, String(u), xOf(ticket), GRID.happened, u === 1 ? INK : DIM, 10.5, 'center');"
each(TH, [("String(u)", "String(1 - u)", "tickets: what happened is written the other way round"), ("u === 1 ? INK : DIM", "u === 1 ? DIM : INK", "tickets: the tickets that were not urgent are bright"), ("u === 1 ? INK : DIM", "INK", "tickets: every mark is bright"), ("xOf(ticket), GRID.happened", "xOf(ticket), GRID.number", "tickets: what happened stands on the line of the numbers"),
          ("String(u)", "u === 1 ? 'yes' : 'no'", "tickets: yes and no where 1 and 0 are meant"), ("10.5, 'center');", "10.5, 'right');", "tickets: what happened ends at the middle of its column")])
RW = "  models.slice(0, scene.rows).forEach((model, row) => {"
each(RW, [("slice(0, scene.rows)", "slice(0, scene.rows + 1)", "rows: one row more than have come"), ("models.slice(0, scene.rows)", "models", "rows: every row is there from the start"), ("slice(0, scene.rows)", "slice(0, scene.accuracy)", "rows: a row comes with its accuracy")])
add("    const top = yOf(row);", "    const top = yOf(0);", "rows: every row is drawn in the first")
PKS = "    const byRule = scene.rulePick && picks.brier.includes(model.name), asShipped = scene.shippedPick && picks.calibration.includes(model.name);"
each(PKS, [("scene.rulePick && picks.brier.includes(model.name)", "picks.brier.includes(model.name)", "rows: the pick of the rule is marked from the start"), ("scene.shippedPick && picks.calibration.includes(model.name)", "picks.calibration.includes(model.name)", "rows: the pick as shipped is marked from the start"),
           ("picks.brier.includes(model.name)", "picks.brier[0] === model.name", "rows: of models that tie by the Brier score only the first is marked"), ("picks.calibration.includes(model.name)", "picks.calibration[0] === model.name", "rows: of models that tie by the calibration error only the first is marked"),
           ("scene.rulePick && picks.brier.includes(model.name)", "scene.rulePick && picks.calibration.includes(model.name)", "rows: what shipped is marked as the pick of the rule"), ("scene.shippedPick && picks.calibration.includes(model.name)", "scene.shippedPick && picks.accuracy.includes(model.name)", "rows: the best by accuracy is marked as what shipped"),
           ("scene.rulePick &&", "scene.shippedPick &&", "rows: the pick of the rule is marked when the pick as shipped is")])
NM = "    label_(ctx, brief(model.name), X_NOTE, top + GRID.said, INK);"
each(NM, [("brief(model.name)", "model.name", "rows: a long name is not cut"), ("top + GRID.said, INK);", "top + GRID.said, DIM);", "rows: the names in grey"), ("X_NOTE, top + GRID.said", "X_NOTE, top + GRID.shipped", "rows: the name stands where the mark of what shipped stands"), ("brief(model.name)", "brief(models[0].name)", "rows: every row has the name of the first model")])
MS = "    if (asShipped) label_(ctx, 'pick as shipped', X_NOTE, top + GRID.shipped, RED);"
each(MS, [("if (asShipped)", "if (byRule)", "rows: the mark of what shipped stands under the pick of the rule"), ("top + GRID.shipped, RED);", "top + GRID.shipped, GREEN);", "rows: the mark of what shipped in green"), ("top + GRID.shipped, RED);", "top + GRID.rule, RED);", "rows: the mark of what shipped stands on the line of the other mark"),
          ("'pick as shipped'", "'as shipped'", "rows: other words for the mark of what shipped")])
add(MS + "\n", "", "rows: the pick as shipped has no mark")
MR = "    if (byRule) label_(ctx, 'pick of the rule', X_NOTE, top + GRID.rule, GREEN);"
each(MR, [("if (byRule)", "if (asShipped)", "rows: the mark of the rule stands under what shipped"), ("top + GRID.rule, GREEN);", "top + GRID.rule, RED);", "rows: the mark of the rule in red"), ("top + GRID.rule, GREEN);", "top + GRID.shipped, GREEN);", "rows: the mark of the rule stands on the line of the other mark"),
          ("'pick of the rule'", "'the rule'", "rows: other words for the mark of the rule")])
add(MR + "\n", "", "rows: the pick of the rule has no mark")
PT = "      label_(ctx, two(p), xOf(ticket), top + GRID.said, p >= trace.bar ? INK : DIM, 10.5, 'center');"
each(PT, [("two(p)", "three(p)", "rows: a probability with three decimals"), ("p >= trace.bar ? INK : DIM", "p > trace.bar ? INK : DIM", "rows: a probability that is exactly the bar is not bright"), ("p >= trace.bar ? INK : DIM", "p >= trace.bar ? DIM : INK", "rows: the calls of urgent are grey"), ("p >= trace.bar ? INK : DIM", "p >= 0.5 ? INK : DIM", "rows: a call is bright at 0.50 whatever the bar is"),
          ("xOf(ticket), top + GRID.said", "xOf(ticket), top + GRID.foot", "rows: the probabilities stand on the line of the squares"), ("two(p)", "two(1 - p)", "rows: the probability of not urgent is written"), ("10.5, 'center');", "10.5, 'left');", "rows: a probability begins at the middle of its column"),
          ("two(p), xOf(ticket)", "two(p), xOf(0)", "rows: every probability stands in the first column"), ("two(p)", "two(model.said[0])", "rows: every ticket has the probability of the first")])
add("      const side = sideOf(model.pays[ticket]);", "      const side = sideOf(model.pays[0]);", "squares: every square is that of the first ticket")
add("      const side = sideOf(model.pays[ticket]);", "      const side = sideOf(model.said[ticket]);", "squares: the side is the probability, not the distance")
SQ = "      if (row < scene.squares && side > 0) bar(xOf(ticket) - Math.round(side / 2), top + GRID.foot - side, side, side, byRule ? GREEN : DIM);"
each(SQ, [("row < scene.squares && side > 0", "side > 0", "squares: the squares are there from the start"), ("row < scene.squares && side > 0", "row < scene.squares", "squares: a square of nothing is drawn"), ("row < scene.squares", "row <= scene.squares", "squares: one row of squares more than have come"),
          ("xOf(ticket) - Math.round(side / 2)", "xOf(ticket)", "squares: a square begins at the middle of its column"), ("top + GRID.foot - side", "top + GRID.foot", "squares: a square hangs under the line of its row"), ("side, side, byRule", "side, GRID.side, byRule", "squares: every square is as high as the largest"),
          ("byRule ? GREEN : DIM", "byRule ? DIM : GREEN", "squares: the squares of the pick are grey and the others green"), ("byRule ? GREEN : DIM", "asShipped ? GREEN : DIM", "squares: the squares of what shipped turn green"), ("byRule ? GREEN : DIM", "DIM", "squares: the squares of the pick stay grey"),
          ("xOf(ticket) - Math.round(side / 2)", "xOf(ticket) - side", "squares: a square ends at the middle of its column"), ("row < scene.squares", "row < scene.brier", "squares: a row of squares comes with its Brier score"), ("top + GRID.foot - side", "top + GRID.foot - Math.round(side / 2)", "squares: a square stands half under the line of its row")])
SA = "    if (row < scene.accuracy) label_(ctx, percent(model.accuracy), GRID.accuracy, top + GRID.said, INK, 10.5, 'right');"
each(SA, [("row < scene.accuracy", "row <= scene.accuracy", "scores: one accuracy more than have come"), ("percent(model.accuracy)", "percent(model.brier)", "scores: the Brier score is written where accuracy is meant"), ("GRID.accuracy, top + GRID.said", "GRID.calibration, top + GRID.said", "scores: accuracy in the column of the calibration error"),
          ("INK, 10.5, 'right');", "DIM, 10.5, 'right');", "scores: accuracy in grey"), ("percent(model.accuracy)", "three(model.accuracy)", "scores: accuracy as a share, not as a percent"), ("row < scene.accuracy", "row < scene.rows", "scores: accuracy comes with its row"),
          ("percent(model.accuracy)", "String(model.right)", "scores: the right calls where their share is meant"), ("10.5, 'right');", "10.5, 'left');", "scores: accuracy begins where it should end")])
SCL = "    if (row < scene.calibration) label_(ctx, three(model.calibration), GRID.calibration, top + GRID.said, asShipped ? RED : INK, 10.5, 'right');"
each(SCL, [("row < scene.calibration", "row <= scene.calibration", "scores: one calibration error more than have come"), ("three(model.calibration)", "three(model.brier)", "scores: the Brier score in the column of the calibration error"), ("GRID.calibration, top + GRID.said", "GRID.brier, top + GRID.said", "scores: the calibration error in the column of the Brier score"),
           ("asShipped ? RED : INK", "asShipped ? INK : RED", "scores: every calibration error but the lowest is red"), ("asShipped ? RED : INK", "INK", "scores: the lowest calibration error does not turn red"), ("asShipped ? RED : INK", "byRule ? RED : INK", "scores: the calibration error of the pick of the rule turns red"),
           ("three(model.calibration)", "two(model.calibration)", "scores: the calibration error with two decimals"), ("row < scene.calibration", "row < scene.accuracy", "scores: the calibration error comes with accuracy"), ("top + GRID.said, asShipped", "top + GRID.shipped, asShipped", "scores: the calibration error stands on the line of the mark")])
SB = "    if (row < scene.brier) label_(ctx, three(model.brier), GRID.brier, top + GRID.said, byRule ? GREEN : INK, 10.5, 'right');"
each(SB, [("row < scene.brier", "row <= scene.brier", "scores: one Brier score more than have come"), ("three(model.brier)", "three(model.calibration)", "scores: the calibration error is written where the Brier score is meant"), ("GRID.brier, top + GRID.said", "GRID.accuracy, top + GRID.said", "scores: the Brier score in the column of accuracy"),
          ("byRule ? GREEN : INK", "byRule ? INK : GREEN", "scores: every Brier score but the lowest is green"), ("byRule ? GREEN : INK", "INK", "scores: the lowest Brier score does not turn green"), ("byRule ? GREEN : INK", "asShipped ? GREEN : INK", "scores: the Brier score of what shipped turns green"),
          ("three(model.brier)", "two(model.brier)", "scores: the Brier score with two decimals"), ("row < scene.brier", "row < scene.calibration", "scores: the Brier score comes with the calibration error"), ("10.5, 'right');", "10.5, 'center');", "scores: the Brier score is centered")])
NT = "  say(scene.note, `ticket ${trace.tickets} was ${trace.urgent[last] === 1 ? 'urgent' : 'not urgent'}: for it ${joined(models.map((model) => `${brief(model.name)} pays ${two(model.pays[last])}`))}`, X_NOTE, GRID.note, INK);"
each(NT, [("say(scene.note,", "say(scene.ruleLine,", "last ticket: its line comes with the result of the rule"), ("ticket ${trace.tickets} was", "ticket ${last} was", "last ticket: numbered from 0"), ("trace.urgent[last] === 1 ? 'urgent' : 'not urgent'", "trace.urgent[last] === 1 ? 'not urgent' : 'urgent'", "last ticket: urgent and not urgent are swapped"),
          ("${brief(model.name)} pays", "${model.name} pays", "last ticket: a long name is not cut"), ("${two(model.pays[last])}", "${two(model.pays[0])}", "last ticket: what the first ticket costs"), ("X_NOTE, GRID.note, INK);", "X_NOTE, GRID.note, DIM);", "last ticket: its line in grey"),
          ("X_NOTE, GRID.note, INK);", "X_NOTE, 342, INK);", "last ticket: its line stands on that of the practice variation"), ("${two(model.pays[last])}", "${two(Math.sqrt(model.pays[last]))}", "last ticket: the distance is told as the payment"), ("joined(models.map(", "joined(models.slice(0, 1).map(", "last ticket: only the first model is named")])
P1 = "  say(scene.practice, `practice: skill, the share of the Brier score of saying the share for every ticket, ${three(practice.flat)}, that a model takes away`, X_NOTE, 342, AMBER);"
each(P1, [("say(scene.practice, `practice: skill,", "say(scene.practiceLine, `practice: skill,", "practice: its first line comes with its result"), ("${three(practice.flat)}", "${three(trace.share)}", "practice: the share of urgent tickets where the score of the share is meant"), ("X_NOTE, 342, AMBER);", "X_NOTE, 342, INK);", "practice: its first line in white"),
          ("X_NOTE, 342, AMBER);", "X_NOTE, 344, AMBER);", "practice: its first line stands lower"), ("${three(practice.flat)}", "${two(practice.flat)}", "practice: the score of the share with two decimals")])
P2 = "  say(scene.practice, `practice: ${Object.keys(practice.answer).map((name) => `${brief(name)} ${three(practice.answer[name])}`).join(', ')}`, X_NOTE, 364, AMBER);"
each(P2, [("say(scene.practice, `practice: ${Object", "say(scene.practiceLine, `practice: ${Object", "practice: its skills come with its result"), ("${three(practice.answer[name])}", "${three(practice.shipped[name])}", "practice: the file as shipped where the answer is meant"), ("${brief(name)} ${three", "${name} ${three", "practice: a long name is not cut"),
          ("X_NOTE, 364, AMBER);", "X_NOTE, 364, GREEN);", "practice: its skills in green"), ("X_NOTE, 364, AMBER);", "X_NOTE, 362, AMBER);", "practice: its skills stand higher"), (".join(', ')}`", ".join('; ')}`", "practice: its skills with semicolons"), ("Object.keys(practice.answer).map", "Object.keys(practice.answer).slice(0, 2).map", "practice: only two skills are shown")])
L1 = "  say(scene.shippedLine, `as shipped, by the calibration error: ${tying(picks.calibration.map(brief))}, at ${three(shipped.calibration)}${flat(trace, picks.calibration) ? `; it says ${two(shipped.said[0])} for every ticket` : ''}`, X_NOTE, 386, RED);"
each(L1, [("say(scene.shippedLine,", "say(scene.ruleLine,", "results: the line of what shipped comes with that of the rule"), ("${tying(picks.calibration.map(brief))}", "${tying(picks.brier.map(brief))}", "results: the pick of the rule in the line of what shipped"), ("${tying(picks.calibration.map(brief))}", "${tying(picks.calibration)}", "results: a long name is not cut in the line of what shipped"),
          ("${three(shipped.calibration)}", "${three(shipped.brier)}", "results: the Brier score in the line of what shipped"), ("flat(trace, picks.calibration) ?", "!flat(trace, picks.calibration) ?", "results: a pick that tells tickets apart is said to say one thing"), ("X_NOTE, 386, RED);", "X_NOTE, 386, GREEN);", "results: the line of what shipped in green"),
          ("X_NOTE, 386, RED);", "X_NOTE, 388, RED);", "results: the line of what shipped stands lower"), ("${tying(picks.calibration.map(brief))}", "${joined(picks.calibration.map(brief))}", "results: models that tie as shipped are not said to tie"), ("it says ${two(shipped.said[0])} for", "it says ${three(shipped.said[0])} for", "results: what the flat pick says with three decimals"),
          ("flat(trace, picks.calibration) ?", "flat(trace, picks.brier) ?", "results: the pick of the rule decides whether what shipped is said to be flat")])
L2 = "  say(scene.ruleLine, `with the rule, by the Brier score, the mean of the squares: ${tying(picks.brier.map(brief))}, at ${three(ruled.brier)}`, X_NOTE, 404, GREEN);"
each(L2, [("say(scene.ruleLine,", "say(scene.shippedLine,", "results: the line of the rule comes with that of what shipped"), ("${tying(picks.brier.map(brief))}", "${tying(picks.calibration.map(brief))}", "results: what shipped in the line of the rule"), ("${tying(picks.brier.map(brief))}", "${tying(picks.brier)}", "results: a long name is not cut in the line of the rule"),
          ("${three(ruled.brier)}", "${three(ruled.calibration)}", "results: the calibration error in the line of the rule"), ("X_NOTE, 404, GREEN);", "X_NOTE, 404, RED);", "results: the line of the rule in red"), ("X_NOTE, 404, GREEN);", "X_NOTE, 402, GREEN);", "results: the line of the rule stands higher"),
          ("${tying(picks.brier.map(brief))}", "${joined(picks.brier.map(brief))}", "results: models that tie by the rule are not said to tie"), ("the mean of the squares", "the sum of the squares", "results: the Brier score is said to be a sum")])
L3 = "  say(scene.practiceLine, `practice: 1 is sure and right every time, 0 is no better than the share, and ${under(practice).length ? `${joined(under(practice).map(brief))} ${under(practice).length === 1 ? 'is' : 'are'}` : 'no model is'} under 0`, X_NOTE, 422, AMBER);"
each(L3, [("say(scene.practiceLine,", "say(scene.practice,", "results: the line of the practice variation comes with its first line"), ("${under(practice).length ?", "${!under(practice).length ?", "results: no model under 0 is told as some"), ("under(practice).length === 1 ? 'is' : 'are'", "under(practice).length === 1 ? 'are' : 'is'", "results: is and are are swapped"),
          ("${joined(under(practice).map(brief))}", "${joined(under(practice))}", "results: a long name is not cut in the line of the practice variation"), ("X_NOTE, 422, AMBER);", "X_NOTE, 422, RED);", "results: the line of the practice variation in red"), ("X_NOTE, 422, AMBER);", "X_NOTE, 420, AMBER);", "results: the line of the practice variation stands higher"),
          ("${joined(under(practice).map(brief))}", "${joined(Object.keys(practice.answer).map(brief))}", "results: every model of the practice variation is said to be under 0"), ("'no model is'", "'none is'", "results: other words for no model under 0")])
add("  bar(30, 443, 8, 8, DIM);", "  bar(30, 443, 8, 8, INK);", "key: its first box in white")
add("  bar(30, 443, 8, 8, DIM);", "  bar(30, 443, 18, 8, DIM);", "key: its first box is no square")
add("  bar(30, 443, 8, 8, DIM);", "  bar(32, 443, 8, 8, DIM);", "key: its first box stands further right")
add("  bar(30, 443, 8, 8, DIM);\n", "", "key: its first box is missing")
add("  label_(ctx, 'what a ticket costs a model: the square of the distance', 44, 451);", "  label_(ctx, 'what a ticket costs a model: the distance', 44, 451);", "key: the cost is said to be the distance")
add("  label_(ctx, 'what a ticket costs a model: the square of the distance', 44, 451);", "  label_(ctx, 'what a ticket costs a model: the square of the distance', 46, 451);", "key: its first text stands further right")
add("  label_(ctx, 'what a ticket costs a model: the square of the distance', 44, 451);", "  label_(ctx, 'what a ticket costs a model: the square of the distance', 44, 453);", "key: its first text stands lower")
add("  bar(468, 446, 18, 2, RED);", "  bar(468, 446, 18, 2, GREEN);", "key: the line of what shipped in green")
add("  bar(468, 446, 18, 2, RED);", "  bar(468, 446, 18, 4, RED);", "key: the line of what shipped is thicker")
add("  bar(468, 446, 18, 2, RED);", "  bar(470, 446, 18, 2, RED);", "key: the line of what shipped stands further right")
add("  label_(ctx, 'as shipped', 493, 451);", "  label_(ctx, 'shipped', 493, 451);", "key: other words for as shipped")
add("  label_(ctx, 'as shipped', 493, 451);", "  label_(ctx, 'as shipped', 495, 451);", "key: as shipped stands further right")
add("  label_(ctx, 'as shipped', 493, 451);", "  label_(ctx, 'as shipped', 493, 451, RED);", "key: as shipped in red letters")
add("  bar(598, 443, 8, 8, GREEN);", "  bar(598, 443, 8, 8, RED);", "key: the box of the rule in red")
add("  bar(598, 443, 8, 8, GREEN);", "  bar(598, 445, 8, 8, GREEN);", "key: the box of the rule stands lower")
add("  bar(598, 443, 8, 8, GREEN);", "  bar(598, 443, 8, 6, GREEN);", "key: the box of the rule is no square")
add("  label_(ctx, 'the pick of the rule', 612, 451);", "  label_(ctx, 'the rule', 612, 451);", "key: other words for the pick of the rule")
add("  label_(ctx, 'the pick of the rule', 612, 451);", "  label_(ctx, 'the pick of the rule', 610, 451);", "key: the pick of the rule stands further left")
add("  bar(778, 446, 18, 2, AMBER);", "  bar(778, 446, 18, 2, GREEN);", "key: the line of the practice variation in green")
add("  bar(778, 446, 18, 2, AMBER);", "  bar(778, 446, 16, 2, AMBER);", "key: the line of the practice variation is shorter")
add("  bar(778, 446, 18, 2, AMBER);\n", "", "key: the line of the practice variation is missing")
add("  label_(ctx, 'practice', 803, 451);", "  label_(ctx, 'practise', 803, 451);", "key: practice is spelled another way")
add("  label_(ctx, 'practice', 803, 451);", "  label_(ctx, 'practice', 801, 451);", "key: practice stands further left")
add("  label_(ctx, 'practice', 803, 451);", "  label_(ctx, 'practice', 803, 451, AMBER);", "key: practice in amber letters")
add("export const W = 900;", "export const W = 880;", "size: a narrower picture")
add("export const H = 486;", "export const H = 480;", "size: a lower picture")
add("export const STEP_MS = 50;", "export const STEP_MS = 40;", "size: a shorter tick")

ERRORS = E

"""Deliberate errors for the model of the figure of lesson 173: each is one change of the text of
pickWeightsModel.js that the figure tests must notice. An entry is (old, new, what)."""

E = []


def add(old, new, what):
    E.append((old, new, what))


def each(line, changes):
    """Several errors in one line of the model."""
    for part, other, what in changes:
        assert line.count(part) == 1, (part, what, line.count(part))
        add(line, line.replace(part, other), what)


# ---------------------------------------------------------------- the port of the lesson
each("export const W = 900;", [("900", "902", "size: a wider picture")])
each("export const H = 486;", [("486", "488", "size: a higher picture")])
each("export const STEP_MS = 50;", [("50", "60", "size: a longer tick")])
NAMED = "const named = (name, message) => { const error = new Error(message); error.name = name; return error; };"
each(NAMED, [(" error.name = name;", "", "errors: an error has no name of its own"), ("new Error(message)", "new Error(name)", "errors: an error has its name as its message")])
CH = "export const chanceOf = (margin) => (margin < 0.2 ? 1 : (margin < 0.5 ? 0.5 : 0.25));"
each(CH, [("margin < 0.2 ?", "margin <= 0.2 ?", "chance: a margin of 0.2 belongs to the step below"), ("margin < 0.2 ?", "margin < 0.3 ?", "chance: the first step ends at 0.3"), ("? 1 :", "? 0.5 :", "chance: an unsure prompt has a chance of one half"),
          ("margin < 0.5 ?", "margin <= 0.5 ?", "chance: a margin of 0.5 belongs to the step below"), ("margin < 0.5 ?", "margin < 0.6 ?", "chance: the second step ends at 0.6"), ("? 0.5 : 0.25", "? 0.4 : 0.25", "chance: the middle chance is 0.4"),
          (": 0.25)", ": 0.2)", "chance: the last chance is one in five"), ("(margin < 0.5 ? 0.5 : 0.25)", "0.25", "chance: there is no middle step")])
GV = "export const given = (numbers) => { let at = 0; return { random: () => { at += 1; return numbers[at - 1]; } }; };"
each(GV, [("at += 1; ", "", "given: the last number is handed out again and again"), ("numbers[at - 1]", "numbers[at]", "given: the first number is skipped"), ("let at = 0;", "let at = 1;", "given: the numbers start with the second"),
          ("numbers[at - 1]", "numbers[numbers.length - at]", "given: the numbers are handed out last first")])
each("    const chance = chanceOf(margin);\n    if (rng.random() < chance)", [("chanceOf(margin)", "chanceOf(1 - margin)", "picked: the sure prompts are the ones that are sent")])
PK = "    if (rng.random() < chance) labeled.push([number, margin, chance, agrees]);"
each(PK, [("rng.random() < chance", "rng.random() <= chance", "picked: a draw equal to its chance picks"), ("rng.random() < chance", "rng.random() > chance", "picked: a draw above its chance picks"), ("rng.random() < chance", "chance === 1 || rng.random() < chance", "picked: a prompt with a chance of 1 uses up no draw"),
          ("[number, margin, chance, agrees]", "[number, margin, agrees, chance]", "picked: the chance stands last"), ("[number, margin, chance, agrees]", "[number, margin, 1, agrees]", "picked: every picked prompt is written down with a chance of 1"),
          ("[number, margin, chance, agrees]", "[number, chance, margin, agrees]", "picked: the chance and the margin are swapped"), ("labeled.push(", "labeled.unshift(", "picked: the picked prompts stand last first"), ("if (rng.random() < chance) ", "", "picked: every prompt is sent")])
each("  for (const [number, margin, agrees] of prompts) {\n    const chance = chanceOf(margin);\n    if (rng", [("of prompts) {", "of prompts.slice(1)) {", "picked: the first prompt is skipped")])
each("  return labeled;", [("return labeled;", "return labeled.slice(0, -1);", "picked: the last picked prompt is dropped")])
PL = "export const plain = (rows) => [rows.filter((row) => row[row.length - 1]).length, rows.length];"
each(PL, [("row[row.length - 1]", "row[0]", "plain: the first part of a row is read"), ("row[row.length - 1]", "row[2]", "plain: the third part of a row is read"), ("(row) => row[row.length - 1]", "(row) => !row[row.length - 1]", "plain: the prompts on which the student does not agree are counted"),
          ("[rows.filter((row) => row[row.length - 1]).length, rows.length]", "[rows.length, rows.filter((row) => row[row.length - 1]).length]", "plain: the two results are swapped"), (".length, rows.length]", ".length, rows.length + 1]", "plain: one row too many"),
          (".length, rows.length]", ".length + 1, rows.length]", "plain: one agreeing row too many")])
PT = "const pointed = (value) => (Number.isInteger(value) ? `${value}.0` : String(value));"
each(PT, [("Number.isInteger(value) ? `${value}.0` : String(value)", "String(value)", "pointed: a whole chance is written without its point"), ("`${value}.0`", "`${value}.00`", "pointed: two places after a whole number"), ("Number.isInteger(value) ?", "!Number.isInteger(value) ?", "pointed: a point after what has one already")])
W0 = "    if (typeof chance !== 'number') throw named('TypeError', 'a chance is a number');"
each(W0, [("    if (typeof chance !== 'number') throw named('TypeError', 'a chance is a number');", "", "weighted: a chance that is no number is not refused by name"), ("named('TypeError',", "named('ValueError',", "weighted: a chance that is no number is refused as a wrong chance"),
          ("'a chance is a number'", "'no number'", "weighted: another message for what is no number")])
W1 = "    if (!(chance > 0 && chance <= 1)) throw named('ValueError', `prompt ${number} has a chance of ${pointed(chance)}`);"
each(W1, [("chance > 0 && chance <= 1", "chance >= 0 && chance <= 1", "weighted: a chance of zero is not refused"), ("chance > 0 && chance <= 1", "chance > 0 && chance < 1", "weighted: a chance of 1 is refused"), ("chance > 0 && chance <= 1", "chance > 0", "weighted: a chance above 1 is not refused"),
          ("chance > 0 && chance <= 1", "chance <= 1", "weighted: a chance below zero is not refused"), ("!(chance > 0 && chance <= 1)", "chance <= 0 || chance > 1", "weighted: a chance that is no number is not refused"), ("named('ValueError',", "named('TypeError',", "weighted: the refusal is another error"),
          ("prompt ${number} has a chance of ${pointed(chance)}", "prompt ${number} has a chance of ${pointed(margin)}", "weighted: the refusal names the margin"), ("prompt ${number} has a chance of ${pointed(chance)}", "prompt ${pointed(chance)} has a chance of ${number}", "weighted: the refusal swaps the id and the chance"),
          ("`prompt ${number} has", "`label ${number} has", "weighted: the refusal says something else"), ("${pointed(chance)}", "${chance}", "weighted: the refusal writes a whole chance without its point")])
each("    total += 1 / chance;\n    if (agrees) agreed += 1 / chance;", [("total += 1 / chance;", "total += 1;", "weighted: the whole counts every label for one"), ("total += 1 / chance;", "total += chance;", "weighted: the whole adds up the chances"),
                                                                          ("agreed += 1 / chance;", "agreed += 1;", "weighted: an agreeing label counts for one"), ("agreed += 1 / chance;", "agreed += chance;", "weighted: an agreeing label counts for its chance"),
                                                                          ("if (agrees) agreed", "if (!agrees) agreed", "weighted: the labels on which the student does not agree are weighed"), ("if (agrees) agreed", "agreed", "weighted: every label counts as agreeing")])
each("  return [agreed, total];", [("[agreed, total]", "[total, agreed]", "weighted: the two results are swapped")])
each("  let agreed = 0;\n  let total = 0;\n  for (const [number, margin, chance, agrees] of labeled) {", [("let agreed = 0;", "let agreed = 1;", "weighted: the agreeing weight starts at one"), ("let total = 0;\n  for", "let total = 1;\n  for", "weighted: the whole starts at one"),
                                                                                                             ("of labeled) {", "of labeled.slice(1)) {", "weighted: the first label is skipped"), ("[number, margin, chance, agrees]", "[number, chance, margin, agrees]", "weighted: the margin is taken for the chance")])
OP = "export const onePlace = (value) => (value * 4 % 4 === 1 ? Math.floor(value) + 0.2 : value).toFixed(1);"
each(OP, [("(value * 4 % 4 === 1 ? Math.floor(value) + 0.2 : value)", "value", "one place: a quarter is rounded up, and not to the even digit"), ("value * 4 % 4 === 1", "value * 4 % 4 === 3", "one place: three quarters are rounded down"), ("Math.floor(value) + 0.2", "Math.floor(value) + 0.3", "one place: a quarter is written as three tenths"),
          ("toFixed(1)", "toFixed(2)", "one place: two places"), ("toFixed(1)", "toFixed(0)", "one place: no place"), ("value * 4 % 4 === 1", "value * 4 % 1 === 0", "one place: every quarter of a whole is rounded down")])
each("  if (whole === 0) throw named('ZeroDivisionError', 'division by zero');", [("  if (whole === 0) throw named('ZeroDivisionError', 'division by zero');", "", "share: a share of nothing is not refused"), ("named('ZeroDivisionError',", "named('ValueError',", "share: a share of nothing is another error"),
                                                                                ("whole === 0", "part === 0", "share: nothing of something is refused")])
SH = "  return `${onePlace(100 * part / whole)}%`;"
each(SH, [("100 * part / whole", "part / whole", "share: not in percent"), ("100 * part / whole", "100 * whole / part", "share: the whole over the part"), ("onePlace(100 * part / whole)", "Math.floor(100 * part / whole).toFixed(1)", "share: rounded down to a whole percent"), (")}%`", ")}`", "share: no percent sign"),
          (")}%`", ")} %`", "share: a space before the percent sign"), ("onePlace(100 * part / whole)", "(100 * part / whole).toFixed(1)", "share: a quarter of a percent is rounded up")])
each("export function effective(labeled, answer = true) {", [("answer = true", "answer = false", "effective: as shipped unless it is said")])
each("  if (!answer) return labeled.length;", [("if (!answer)", "if (answer)", "effective: the two versions are swapped"), ("return labeled.length;", "return labeled.length / 2;", "effective: as shipped half the labels")])
each("    if (chance === 0) throw named('ZeroDivisionError', 'division by zero');", [("    if (chance === 0) throw named('ZeroDivisionError', 'division by zero');", "", "effective: a label with a chance of zero is not refused"), ("named('ZeroDivisionError',", "named('ValueError',", "effective: a chance of zero is another error")])
each("    total += 1 / chance;\n    squares += (1 / chance) * (1 / chance);", [("total += 1 / chance;", "total += 1;", "effective: the sum counts every label for one"), ("total += 1 / chance;", "total += chance;", "effective: the chances are added up"),
                                                                               ("squares += (1 / chance) * (1 / chance);", "squares += 1 / chance;", "effective: the weights are not squared"), ("squares += (1 / chance) * (1 / chance);", "squares += (1 / chance) * (1 / chance) * (1 / chance);", "effective: the weights are cubed")])
EF = "  return squares === 0 ? 0 : total * total / squares;"
each(EF, [("squares === 0 ? 0 : ", "", "effective: no label is no number"), ("squares === 0 ? 0 :", "squares === 0 ? 1 :", "effective: no label is worth one"), ("total * total / squares", "total / squares", "effective: the sum is not squared"), ("total * total / squares", "squares / total", "effective: the squares over the sum"),
          ("total * total / squares", "total * total / labeled.length", "effective: the square of the sum over the number of labels"), ("total * total / squares", "Math.round(total * total / squares)", "effective: rounded to a whole number of labels")])
each("  let total = 0;\n  let squares = 0;\n  for (const [number, margin, chance] of labeled) {\n    if (chance === 0)", [("let total = 0;", "let total = 1;", "effective: the sum starts at one"), ("let squares = 0;", "let squares = 1;", "effective: the squares start at one"),
                                                                                                                     ("of labeled) {", "of labeled.slice(1)) {", "effective: the first label is skipped"), ("[number, margin, chance]", "[number, chance, margin]", "effective: the margin is taken for the chance")])
each("    const chance = chanceOf(margin);\n    if (!found.has(chance)) found.set(chance, [0, 0, 0]);", [("chanceOf(margin)", "chanceOf(number / 100)", "groups: the chance is that of the id")])
each("    if (!found.has(chance)) found.set(chance, [0, 0, 0]);", [("if (!found.has(chance)) ", "", "groups: a chance counts its last prompt only"), ("[0, 0, 0]", "[1, 0, 0]", "groups: one prompt too many for every chance"), ("[0, 0, 0]", "[0, 1, 0]", "groups: one picked prompt too many for every chance"),
                                                                   ("[0, 0, 0]", "[0, 0, 1]", "groups: the weight of every chance starts at one")])
each("    found.get(chance)[0] += 1;", [("[0] += 1", "[0] += 2", "groups: a prompt counts for two")])
each("    found.get(chance)[1] += 1;", [("[1] += 1", "[1] += 2", "groups: a picked prompt counts for two"), ("found.get(chance)[1] += 1;", "found.get(chance)[0] += 1;", "groups: a picked prompt is counted as one more prompt")])
each("    found.get(chance)[2] += 1 / chance;", [("+= 1 / chance", "+= 1", "groups: every picked prompt weighs one"), ("+= 1 / chance", "+= chance", "groups: a picked prompt weighs its chance")])
each("  return [...found].map(([chance, counts]) => [chance, ...counts]);", [("[chance, ...counts]", "[...counts, chance]", "groups: the chance stands last"), ("[...found].map(", "[...found].reverse().map(", "groups: the chances stand last first"),
                                                                           ("[...found].map(", "[...found].sort((one, other) => one[0] - other[0]).map(", "groups: the chances stand smallest first")])
CO = "  for (const [number, margin, chance] of labeled) found.set(1 / chance, (found.get(1 / chance) ?? 0) + 1);"
each(CO, [("found.set(1 / chance, (found.get(1 / chance) ?? 0) + 1)", "found.set(chance, (found.get(chance) ?? 0) + 1)", "counts: the labels are counted by chance"), ("?? 0) + 1", "?? 0) + 2", "counts: a label is counted twice"), ("?? 0) + 1", "?? 1) + 1", "counts: the first label of a weight counts for two"),
          ("of labeled) found", "of labeled.slice(1)) found", "counts: the first label is skipped")])
each("  return [...found];", [("[...found]", "[...found].reverse()", "counts: the weights stand last first"), ("[...found]", "[...found].sort((one, other) => one[0] - other[0])", "counts: the weights stand smallest first")])

# ---------------------------------------------------------------- the room
RM = "export const ROOM = { prompts: [2, 20], practice: [1, 20], id: 99, places: 2, chances: [1, 0.5, 0.25] };"
each(RM, [("prompts: [2, 20]", "prompts: [1, 20]", "room: one prompt"), ("prompts: [2, 20]", "prompts: [3, 20]", "room: two prompts are refused"), ("prompts: [2, 20]", "prompts: [2, 21]", "room: twenty one prompts"), ("prompts: [2, 20]", "prompts: [2, 19]", "room: twenty prompts are refused"),
          ("practice: [1, 20]", "practice: [0, 20]", "room: no practice label"), ("practice: [1, 20]", "practice: [2, 20]", "room: one practice label is refused"), ("practice: [1, 20]", "practice: [1, 21]", "room: twenty one practice labels"), ("practice: [1, 20]", "practice: [1, 19]", "room: twenty practice labels are refused"),
          ("id: 99", "id: 100", "room: an id of 100"), ("id: 99", "id: 98", "room: an id of 99 is refused"), ("places: 2", "places: 3", "room: a margin with three places"), ("places: 2", "places: 1", "room: a margin with two places is refused"),
          ("chances: [1, 0.5, 0.25]", "chances: [1, 0.5, 0.25, 0.3]", "room: a practice label with a chance of 0.3"), ("chances: [1, 0.5, 0.25]", "chances: [1, 0.5]", "room: a practice label with a chance of one in four is refused"),
          ("chances: [1, 0.5, 0.25]", "chances: [0.5, 0.25]", "room: a practice label with a chance of 1 is refused"), ("chances: [1, 0.5, 0.25]", "chances: [1, 0.25]", "room: a practice label with a chance of one half is refused")])
IR = ("const isRow = (row, size) => Array.isArray(row) && row.length === size && Number.isInteger(row[0]) && row[0] >= 1 && row[0] <= ROOM.id && row[1] >= 0 && row[1] <= 1 && Math.round(row[1] * 10 ** ROOM.places) / 10 ** ROOM.places === row[1]")
each(IR, [("Array.isArray(row) && ", "", "room: a row that is no list is not refused by name"), ("row.length === size && ", "", "room: a row with a part too many passes"), ("Number.isInteger(row[0]) && ", "", "room: an id with a fraction passes"), ("row[0] >= 1 && ", "", "room: an id of nothing passes"),
          ("row[0] <= ROOM.id && ", "", "room: any id passes"), ("row[1] >= 0 && ", "", "room: a margin below zero passes"), ("row[1] <= 1 && ", "", "room: a margin above 1 passes"), (" && Math.round(row[1] * 10 ** ROOM.places) / 10 ** ROOM.places === row[1]", "", "room: a margin with many places passes"),
          ("row[0] >= 1", "row[0] > 1", "room: an id of 1 is refused"), ("row[0] <= ROOM.id", "row[0] < ROOM.id", "room: the largest id is refused"), ("row[1] >= 0", "row[1] > 0", "room: a margin of zero is refused"), ("row[1] <= 1", "row[1] < 1", "room: a margin of 1 is refused"),
          ("=== row[1]", "== row[1]", "room: a text that reads as a margin passes")])
each("  && typeof row[size - 1] === 'boolean';", [("  && typeof row[size - 1] === 'boolean';", ";", "room: anything passes for whether the student agrees"), ("row[size - 1]", "row[0]", "room: the id is asked whether it is true or false")])
FT = "const fits = (rows, [least, most], size) => Array.isArray(rows) && rows.length >= least && rows.length <= most && rows.every((row) => isRow(row, size)) && new Set(rows.map((row) => row[0])).size === rows.length;"
each(FT, [("Array.isArray(rows) && ", "", "room: what is no list is not refused by name"), ("rows.length >= least && ", "", "room: too few rows pass"), ("rows.length <= most && ", "", "room: too many rows pass"), ("rows.every((row) => isRow(row, size)) && ", "", "room: any row passes"),
          (" && new Set(rows.map((row) => row[0])).size === rows.length", "", "room: an id twice passes"), ("rows.every((row) =>", "rows.some((row) =>", "room: one good row is enough"), ("new Set(rows.map((row) => row[0]))", "new Set(rows.map((row) => row[1]))", "room: the margins have to differ and not the ids")])
G1 = "  if (!fits(data.prompts, ROOM.prompts, 3) || !fits(data.practice, ROOM.practice, 4) || !data.practice.every((row) => ROOM.chances.includes(row[2]))) {"
each(G1, [("!fits(data.prompts, ROOM.prompts, 3) || ", "", "room: any prompts pass"), ("!fits(data.practice, ROOM.practice, 4) || ", "", "room: any practice labels pass"), (" || !data.practice.every((row) => ROOM.chances.includes(row[2]))", "", "room: any chance passes for a practice label"),
          ("fits(data.practice, ROOM.practice, 4)", "fits(data.practice, ROOM.prompts, 4)", "room: the practice variation needs two labels"), ("data.practice.every((row) =>", "data.practice.some((row) =>", "room: one practice label with a good chance is enough"),
          ("ROOM.chances.includes(row[2])", "ROOM.chances.includes(row[1])", "room: the margin of a practice label is asked for its chance")])
G1M = ("    throw named('ValueError', `${ROOM.prompts[0]} to ${ROOM.prompts[1]} prompts and ${ROOM.practice[0]} to ${ROOM.practice[1]} labels of the practice variation, each with an id from 1 to ${ROOM.id}, once, a margin from 0 to 1 with ${ROOM.places")
each(G1M, [("named('ValueError', `${ROOM.prompts[0]}", "named('TypeError', `${ROOM.prompts[0]}", "room: the prompts are refused with another error"), ("${ROOM.prompts[0]} to ${ROOM.prompts[1]} prompts", "${ROOM.prompts[1]} to ${ROOM.prompts[0]} prompts", "room: the message about the prompts has its numbers swapped"),
           ("${ROOM.practice[0]} to ${ROOM.practice[1]} labels", "${ROOM.prompts[0]} to ${ROOM.practice[1]} labels", "room: the message gives the practice variation the least number of prompts"), ("an id from 1 to ${ROOM.id}", "an id from 1 to ${ROOM.places}", "room: the message gives an id the places of a margin"),
           ("a margin from 0 to 1 with", "a margin with", "room: the message about the prompts has other words")])
each("    } places at most, and true or false for whether the student agrees; a label of the practice variation has a chance of ${ROOM.chances.join(', ')}`);", [("ROOM.chances.join(', ')", "ROOM.chances.join(' ')", "room: the message names the chances without commas"),
                                                                                                                                                           ("true or false for whether", "yes or no for whether", "room: the message about the rows has other words")])
G2 = "  if (!Number.isInteger(data.seed) || data.seed < 0 || !Array.isArray(data.draws) || data.draws.length !== data.prompts.length || !data.draws.every((draw) => typeof draw === 'number' && draw >= 0 && draw < 1)) {"
each(G2, [("!Number.isInteger(data.seed) || ", "", "room: a seed with a fraction passes"), ("data.seed < 0 || ", "", "room: a seed below zero passes"), ("!Array.isArray(data.draws) || ", "", "room: draws that are no list are not refused by name"),
          ("data.draws.length !== data.prompts.length || ", "", "room: any number of draws passes"), (" || !data.draws.every((draw) => typeof draw === 'number' && draw >= 0 && draw < 1)", "", "room: any draw passes"), ("typeof draw === 'number' && ", "", "room: a text that reads as a draw passes"),
          ("draw >= 0 && ", "", "room: a draw below zero passes"), (" && draw < 1)", ")", "room: a draw of 1 passes"), ("data.seed < 0", "data.seed <= 0", "room: a seed of zero is refused"), ("draw >= 0", "draw > 0", "room: a draw of zero is refused"),
          ("data.draws.every((draw) =>", "data.draws.some((draw) =>", "room: one good draw is enough"), ("data.draws.length !== data.prompts.length", "data.draws.length < data.prompts.length", "room: a draw too many passes")])
G2M = "    throw named('ValueError', 'a whole seed that is not below zero, and for each prompt a draw: a number that is at least 0 and below 1');"
each(G2M, [("named('ValueError',", "named('TypeError',", "room: the draws are refused with another error"), ("at least 0 and below 1", "from 0 to 1", "room: another message about the draws")])

# ---------------------------------------------------------------- the trace
each("  const labeled = picked(prompts, given(draws));", [("given(draws)", "given(draws.slice(1))", "trace: the first draw is skipped"), ("given(draws)", "given([...draws].reverse())", "trace: the draws are handed out last first"), ("picked(prompts, given(draws))", "picked(prompts, given(draws)).slice(1)", "trace: the first label is lost")])
each("  const sent = new Map(labeled.map(([number, margin, chance]) => [number, chance]));", [("[number, chance]));", "[number, margin]));", "trace: the margin is kept as the chance of a label")])
TR = "  const rows = prompts.map(([number, margin, agrees], place) => ({ id: number, margin, agrees, chance: chanceOf(margin), draw: draws[place], picked: sent.has(number), weight: sent.has(number) ? 1 / sent.get(number) : null }));"
each(TR, [("id: number,", "id: number + 1,", "trace: the ids are one higher"), ("id: number, margin,", "id: number, margin: 1 - margin,", "trace: the margins are turned around"), ("margin, agrees, chance", "margin, agrees: !agrees, chance", "trace: the student agrees where it does not"),
          ("chance: chanceOf(margin)", "chance: sent.get(number) ?? 0", "trace: a prompt that was not sent has a chance of zero"), ("draw: draws[place]", "draw: draws[0]", "trace: every prompt has the first draw"), ("draw: draws[place]", "draw: 1 - draws[place]", "trace: the draws are turned around"),
          ("picked: sent.has(number)", "picked: !sent.has(number)", "trace: the prompts that were not sent are told as sent"), ("picked: sent.has(number)", "picked: true", "trace: every prompt is told as sent"), ("1 / sent.get(number) : null", "sent.get(number) : null", "trace: the weight of a label is its chance"),
          ("1 / sent.get(number) : null", "1 / sent.get(number) : 0", "trace: a prompt that was not sent has a weight of nothing"), ("1 / sent.get(number) : null", "1 : null", "trace: every label weighs one")])
each("  const [agreed, size] = plain(labeled);", [("plain(labeled)", "plain(prompts)", "trace: as shipped all the prompts are counted"), ("[agreed, size]", "[size, agreed]", "trace: the plain counts are swapped")])
each("  const [heavy, total] = weighted(labeled);", [("weighted(labeled)", "plain(labeled)", "trace: with the rule every label counts for one"), ("[heavy, total]", "[total, heavy]", "trace: the weights are swapped")])
each("  const [truth, traffic] = plain(prompts);", [("plain(prompts)", "plain(labeled)", "trace: the labels are told as all the prompts"), ("[truth, traffic]", "[traffic, truth]", "trace: the counts of the table are swapped")])
each("  const worth = effective(practice, true);", [("effective(practice, true)", "effective(practice, false)", "trace: the answer of the practice variation is as shipped"), ("effective(practice, true)", "effective(labeled, true)", "trace: the practice variation runs on the labels of the lesson")])
TRA = ("  return { seed, prompts: rows, groups: groupsOf(prompts, labeled), shipped: { agreed, size, share: share(agreed, size) }, rule: { agreed: heavy, total, share: share(heavy, total) }, truth: { agreed: truth, size: traffic, share: share(truth, traffic) },")
each(TRA, [("{ seed, prompts", "{ seed: seed + 1, prompts", "trace: the seed is one higher"), ("groupsOf(prompts, labeled)", "groupsOf(prompts, [])", "trace: no prompt is counted as sent in the groups"), ("shipped: { agreed, size, share: share(agreed, size) }", "shipped: { agreed, size, share: share(heavy, total) }", "trace: as shipped the share of the rule"),
           ("rule: { agreed: heavy, total, share: share(heavy, total) }", "rule: { agreed: heavy, total, share: share(agreed, size) }", "trace: the rule has the plain share"), ("rule: { agreed: heavy, total,", "rule: { agreed, total,", "trace: the rule has the plain count of agreeing labels"),
           ("rule: { agreed: heavy, total,", "rule: { agreed: heavy, total: size,", "trace: the rule has the number of labels as its whole"), ("truth: { agreed: truth, size: traffic, share: share(truth, traffic) }", "truth: { agreed: truth, size: traffic, share: share(heavy, total) }", "trace: the table has the share of the rule"),
           ("truth: { agreed: truth,", "truth: { agreed,", "trace: the table has the agreeing labels"), ("size: traffic, share", "size, share", "trace: the table has the number of labels"), ("shipped: { agreed, size,", "shipped: { agreed: truth, size,", "trace: as shipped the agreeing prompts of the table")])
TRP = "    practice: { labeled: practice, shipped: effective(practice, false), answer: worth, text: onePlace(worth), counts: countsOf(practice) } };"
each(TRP, [("labeled: practice,", "labeled,", "trace: the practice variation is told with the labels of the lesson"), ("shipped: effective(practice, false)", "shipped: effective(practice, true)", "trace: the practice variation as shipped is the answer"), ("answer: worth,", "answer: practice.length,", "trace: the answer is the number of labels"),
           ("text: onePlace(worth)", "text: String(worth)", "trace: the worth is told with all its places"), ("text: onePlace(worth)", "text: onePlace(practice.length)", "trace: the worth is told as the number of labels"), ("counts: countsOf(practice)", "counts: countsOf(labeled)", "trace: the weights of the lesson are counted for the practice variation")])

# ---------------------------------------------------------------- the timeline
D = "const DURATION = { prompts: 4.2, chances: 4.2, draws: 4.4, shipped: 4.4, rule: 4.4, both: 4.2, practice: 4.2 };"
each(D, [("prompts: 4.2", "prompts: 4.4", "timeline: a longer first beat"), ("chances: 4.2", "chances: 4.4", "timeline: a longer second beat"), ("draws: 4.4", "draws: 4.2", "timeline: a shorter third beat"), ("shipped: 4.4", "shipped: 4.2", "timeline: a shorter fourth beat"),
         ("rule: 4.4", "rule: 4.2", "timeline: a shorter fifth beat"), ("both: 4.2", "both: 4.4", "timeline: a longer sixth beat"), ("practice: 4.2", "practice: 4.4", "timeline: a longer last beat")])
J = "export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);"
each(J, [("items.length < 2", "items.length < 3", "joined: two items stand without and"), ("items.length < 2", "items.length < 1", "joined: one item stands after and"), ("join(', ')} and ", "join(', ')}, and ", "joined: a comma before and"),
         ("join(', ')", "join(' ')", "joined: no commas"), ("items.slice(0, -1)", "items.slice(0, -2)", "joined: the item before the last is left out"), ("items[items.length - 1]", "items[0]", "joined: the first item stands last")])
SM = "export const some = (count, one, many) => `${count} ${count === 1 ? one : many}`;"
each(SM, [("count === 1 ? one : many", "count === 1 ? many : one", "some: the two words are swapped"), ("count === 1 ?", "count <= 1 ?", "some: nothing is told as one"), ("`${count} ${", "`${count + 1} ${", "some: one too many")])
each("export const twoPlaces = (value) => value.toFixed(2);", [("toFixed(2)", "toFixed(1)", "two places: one place"), ("toFixed(2)", "toFixed(3)", "two places: three places")])
SD = "export const shownDraw = (draw) => (Math.floor(draw * 1000) / 1000).toFixed(3);"
each(SD, [("(Math.floor(draw * 1000) / 1000).toFixed(3)", "draw.toFixed(3)", "shown draw: a draw is rounded and not cut off"), ("Math.floor(draw * 1000)", "Math.ceil(draw * 1000)", "shown draw: a draw is rounded up"), ("toFixed(3)", "toFixed(2)", "shown draw: two places"),
          ("(Math.floor(draw * 1000) / 1000).toFixed(3)", "(Math.floor(draw * 100) / 100).toFixed(3)", "shown draw: the third place is always zero")])
SW = ("export const sentWords = (groups) => joined(groups.map(([chance, size, sent], place) => (place === 0 ? `${sent} of ${some(size, 'prompt', 'prompts')} with a chance of ${twoPlaces(chance)}` : `${sent} of ${size} with ${twoPlaces(chance)}`)));")
each(SW, [("place === 0 ?", "place !== 0 ?", "sent words: the long form stands for every chance but the first"), ("`${sent} of ${some(size, 'prompt', 'prompts')} with", "`${size} of ${some(sent, 'prompt', 'prompts')} with", "sent words: the two numbers of the first chance are swapped"),
          ("some(size, 'prompt', 'prompts')", "some(size, 'prompts', 'prompt')", "sent words: one prompts"), ("with a chance of ${twoPlaces(chance)}", "with a chance of ${chance}", "sent words: the first chance is written without its places"),
          ("`${sent} of ${size} with ${twoPlaces(chance)}`", "`${size} of ${sent} with ${twoPlaces(chance)}`", "sent words: the two numbers of the other chances are swapped"), ("`${sent} of ${size} with ${twoPlaces(chance)}`", "`${sent} of ${size} with ${chance}`", "sent words: the other chances are written without their places"),
          ("joined(groups.map(", "joined(groups.slice(1).map(", "sent words: the first chance is left out"), ("with a chance of", "with a share of", "sent words: other words")])
WW = "export const weightWords = (groups) => joined(groups.map(([chance, size, sent]) => `${sent} x ${onePlace(1 / chance)}`));"
each(WW, [("`${sent} x ${onePlace(1 / chance)}`", "`${size} x ${onePlace(1 / chance)}`", "weight words: every prompt of a chance is told as sent"), ("onePlace(1 / chance)", "onePlace(chance)", "weight words: the chance is told as the weight"), ("`${sent} x ${", "`${sent} times ${", "weight words: other words"),
          ("joined(groups.map(", "joined(groups.slice(0, -1).map(", "weight words: the last chance is left out"), ("onePlace(1 / chance)", "String(1 / chance)", "weight words: a weight is written without its place")])
SU = "export const sums = (counts) => [counts.reduce((total, [weight, count]) => total + weight * count, 0), counts.reduce((total, [weight, count]) => total + weight * weight * count, 0)];"
each(SU, [("total + weight * count, 0), counts", "total + weight, 0), counts", "sums: a weight is added once whatever its count"), ("total + weight * count, 0), counts", "total + count, 0), counts", "sums: the labels are counted and not weighed"),
          ("total + weight * weight * count, 0)]", "total + weight * count, 0)]", "sums: the weights are not squared"), ("total + weight * weight * count, 0)]", "total + weight * weight, 0)]", "sums: a square is added once whatever its count"),
          ("total + weight * count, 0), counts", "total + weight * count, 1), counts", "sums: the sum starts at one"), ("weight * weight * count, 0)]", "weight * weight * count, 1)]", "sums: the squares start at one")])
PUSH = "  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };"
each(PUSH, [("start: t,", "start: t + 0.1,", "timeline: a beat starts late"), ("t += DURATION[kind];", "t += DURATION[kind] + 0.1;", "timeline: a pause between the beats")])
add("  const size = trace.prompts.length;\n  const margins", "  const size = trace.practice.labeled.length;\n  const margins", "caption: the practice labels are counted as the prompts")
each("  const margins = trace.prompts.map((row) => row.margin);", [("row.margin", "row.chance", "caption: the chances are told as the margins")])
add("  const { shipped, rule, truth, practice } = trace;\n  const last", "  const { shipped, rule, truth: shipped_, practice } = trace;\n  const truth = shipped;\n  const last", "caption: the table is told with the plain count")
each("  const last = trace.groups[trace.groups.length - 1];", [("trace.groups[trace.groups.length - 1]", "trace.groups[0]", "caption: the first chance is the one that is explained")])
add("  const [total, squares] = sums(practice.counts);\n  push('prompts'", "  const [squares, total] = sums(practice.counts);\n  push('prompts'", "caption: the sum and the squares are swapped")
CP1 = ("  push('prompts', `${size} prompts, each with the margin of the student: the gap between its two best answers. A small margin means that the student is unsure. The margins run from ${twoPlaces(Math.min(...margins))} to ${twoPlaces(Math.max(...margins))}.`);")
each(CP1, [("from ${twoPlaces(Math.min(...margins))} to ${twoPlaces(Math.max(...margins))}", "from ${twoPlaces(Math.max(...margins))} to ${twoPlaces(Math.min(...margins))}", "caption: the margins run from the largest"), ("twoPlaces(Math.min(...margins))", "twoPlaces(margins[0])", "caption: the first margin is told as the smallest"),
           ("twoPlaces(Math.max(...margins))", "twoPlaces(margins[margins.length - 1])", "caption: the last margin is told as the largest"), ("`${size} prompts, each", "`${size - 1} prompts, each", "caption: one prompt too few"), ("A small margin means", "A large margin means", "caption: other words in the first beat"),
           ("to ${twoPlaces(Math.max(...margins))}", "to ${Math.max(...margins)}", "caption: the largest margin is written without its places")])
CP2 = ("  push('chances', 'A label of the teacher costs a call, so not every prompt is sent. The chance of a prompt depends on its margin: 1.00 below a margin of 0.2, 0.50 below 0.5, and 0.25 from there on. No chance is zero.');")
each(CP2, [("1.00 below a margin of 0.2", "1.00 below a margin of 0.3", "caption: another first step"), ("0.50 below 0.5", "0.50 below 0.6", "caption: another second step"), ("No chance is zero.", "", "caption: nothing about a chance of zero"), ("costs a call", "costs money", "caption: other words in the second beat")])
CP3 = "  push('draws', `Each prompt draws a number from 0 to 1, here with the seed ${trace.seed}, and is sent when the number is below its chance. ${shipped.size} of ${size} prompts are sent: ${sentWords(trace.groups)}.`);"
each(CP3, [("the seed ${trace.seed}", "the seed ${size}", "caption: the number of prompts is told as the seed"), ("${shipped.size} of ${size} prompts are sent", "${size} of ${shipped.size} prompts are sent", "caption: the two numbers of the third beat are swapped"),
           ("${shipped.size} of ${size} prompts are sent", "${shipped.agreed} of ${size} prompts are sent", "caption: the agreeing labels are told as the prompts that were sent"), ("${sentWords(trace.groups)}", "${weightWords(trace.groups)}", "caption: the weights stand in the place of the prompts that were sent"),
           ("below its chance", "above its chance", "caption: other words in the third beat")])
CP4 = ("  push('shipped', `The teacher labels the ${some(shipped.size, 'prompt', 'prompts')} that ${shipped.size === 1 ? 'was' : 'were'} sent, and the student agrees on ${shipped.agreed}. As shipped every label counts for 1: ${shipped.agreed} of ${shipped.size}, ${shipped.share")
each(CP4, [("some(shipped.size, 'prompt', 'prompts')", "some(size, 'prompt', 'prompts')", "caption: every prompt is told as labeled"), ("shipped.size === 1 ? 'was' : 'were'", "shipped.size === 1 ? 'were' : 'was'", "caption: one prompt were sent"), ("the student agrees on ${shipped.agreed}.", "the student agrees on ${truth.agreed}.", "caption: the agreeing prompts of the table are told as labels"),
           ("${shipped.agreed} of ${shipped.size}, ${shipped.share", "${shipped.size} of ${shipped.agreed}, ${shipped.share", "caption: the plain count is turned around"), ("${shipped.agreed} of ${shipped.size}, ${shipped.share", "${shipped.agreed} of ${shipped.size}, ${rule.share", "caption: the plain count has the share of the rule"),
           ("every label counts for 1:", "every label counts the same:", "caption: other words in the fourth beat")])
each("  }. But the labels are not the traffic: the unsure prompts are all there.`);", [("the unsure prompts are all there", "the sure prompts are all there", "caption: the sure prompts are all there")])
CP5 = ("  push('rule', `The rule: a label counts for 1 over the chance it was picked with. A prompt picked with a chance of ${twoPlaces(last[0])} stands for ${some(1 / last[0], 'prompt', 'prompts')} like it. The weights, ${weightWords(trace.groups)}, make ${")
each(CP5, [("a chance of ${twoPlaces(last[0])} stands", "a chance of ${last[0]} stands", "caption: the chance of the rule is written without its places"), ("some(1 / last[0], 'prompt', 'prompts')", "some(last[0], 'prompt', 'prompts')", "caption: a prompt stands for its chance"),
           ("some(1 / last[0], 'prompt', 'prompts')", "some(1 / last[0], 'prompts', 'prompt')", "caption: one prompts like it"), ("${weightWords(trace.groups)}, make", "${sentWords(trace.groups)}, make", "caption: the prompts that were sent stand in the place of the weights"),
           ("1 over the chance", "the chance", "caption: other words in the fifth beat"), ("stands for ${some(1 / last[0],", "stands for ${some(last[1],", "caption: a prompt stands for all the prompts of its chance")])
each("    onePlace(rule.total)}, for the ${size} prompts.`);", [("onePlace(rule.total)", "onePlace(rule.agreed)", "caption: the agreeing weight is told as what the weights make"), ("for the ${size} prompts", "for the ${shipped.size} prompts", "caption: the weights are told for the labels"), ("onePlace(rule.total)", "rule.total", "caption: the whole weight is written without its place")])
CP6 = ("  push('both', `By weight the student agrees on ${onePlace(rule.agreed)} of ${onePlace(rule.total)}, ${rule.share}. On all ${size} prompts, which only a table that is made up knows, it is ${truth.agreed} of ${truth.size}, ${truth.share}. As shipped it was ${")
each(CP6, [("${onePlace(rule.agreed)} of ${onePlace(rule.total)}, ${rule.share}", "${onePlace(rule.total)} of ${onePlace(rule.agreed)}, ${rule.share}", "caption: the weighted count is turned around"), ("${onePlace(rule.total)}, ${rule.share}", "${onePlace(rule.total)}, ${truth.share}", "caption: the rule has the share of the table"),
           ("${truth.agreed} of ${truth.size}, ${truth.share}", "${truth.size} of ${truth.agreed}, ${truth.share}", "caption: the count of the table is turned around"), ("${truth.agreed} of ${truth.size}, ${truth.share}", "${truth.agreed} of ${truth.size}, ${rule.share}", "caption: the table has the share of the rule"),
           ("On all ${size} prompts", "On all ${shipped.size} prompts", "caption: the labels are told as all the prompts"), ("${onePlace(rule.agreed)} of", "${shipped.agreed} of", "caption: the weighted count has the plain number of agreeing labels"), ("a table that is made up", "the table", "caption: other words in the sixth beat")])
each("    shipped.share}.`);", [("shipped.share}", "rule.share}", "caption: what shipped is told with the share of the rule")])
CP7 = ("  push('practice', `Practice variation: weights have a price. ${some(practice.labeled.length, 'label counts', 'labels count')} as ${practice.text} of equal weight: the square of the sum of the weights, ${onePlace(total)}, over the sum of their squares, ${")
each(CP7, [("some(practice.labeled.length, 'label counts', 'labels count')", "some(shipped.size, 'label counts', 'labels count')", "caption: the labels of the lesson are counted for the practice variation"), ("'label counts', 'labels count'", "'labels count', 'label counts'", "caption: one labels count"),
           ("as ${practice.text} of equal weight", "as ${onePlace(practice.shipped)} of equal weight", "caption: the practice variation is told as shipped"), ("the sum of the weights, ${onePlace(total)},", "the sum of the weights, ${onePlace(rule.total)},", "caption: the weights of the lesson are told for the practice variation"),
           ("weights have a price", "weights cost nothing", "caption: other words in the last beat"), ("${onePlace(total)}, over", "${total}, over", "caption: the sum of the weights is written without its place")])
each("    onePlace(squares)}.`);", [("onePlace(squares)", "onePlace(total)", "caption: the sum is told as the sum of the squares"), ("onePlace(squares)", "squares", "caption: the sum of the squares is written without its place")])
TL = "  return { beats, duration: t, markers: beats.map((beat) => beat.start) };"
each(TL, [("beats.map((beat) => beat.start)", "beats.map((beat) => beat.start + beat.duration)", "timeline: a marker at the end of every beat"), ("duration: t,", "duration: t + 1,", "timeline: a second after the last beat")])

# ---------------------------------------------------------------- the scene
each("const clamp01 = (v) => Math.max(0, Math.min(1, v));", [("Math.max(0, Math.min(1, v))", "Math.min(1, v)", "ramp: a part is less than nothing before its moment"), ("Math.max(0, Math.min(1, v))", "Math.max(0, v)", "ramp: a part is more than all of it after its moment")])
each("const ramp = (t, from, duration) => clamp01((t - from) / duration);", [("(t - from) / duration", "(t - from) * duration", "ramp: a longer fade is a faster one"), ("(t - from)", "(t + from)", "ramp: a part comes before its moment")])
each("export const X_NOTE = 28;", [("28", "30", "layout: the left edge is at 30")])
RW = "export const ROWS = { head: 72, top: 92, pitch: 21, half: 10, right: 468, margin: 28, chance: 82, draw: 136, agrees: 190, shipped: 262, rule: 342, box: 6, boxLeft: 12, boxUp: 7 };"
each(RW, [("head: 72", "head: 74", "layout: the headings are lower"), ("top: 92", "top: 94", "layout: the prompts are lower"), ("pitch: 21", "pitch: 22", "layout: the prompts are farther apart"), ("half: 10", "half: 11", "layout: eleven prompts to a half"), ("half: 10", "half: 9", "layout: nine prompts to a half"),
          ("right: 468", "right: 470", "layout: the right half is farther right"), ("margin: 28", "margin: 30", "layout: the margins are farther right"), ("chance: 82", "chance: 84", "layout: the chances are farther right"), ("draw: 136", "draw: 138", "layout: the draws are farther right"),
          ("agrees: 190", "agrees: 192", "layout: whether the student agrees is farther right"), ("shipped: 262", "shipped: 264", "layout: the plain counts are farther right"), ("rule: 342", "rule: 344", "layout: the weights are farther right"), ("box: 6,", "box: 7,", "layout: a larger box"),
          ("boxLeft: 12", "boxLeft: 13", "layout: the box is farther left"), ("boxUp: 7", "boxUp: 8", "layout: the box is higher")])
each("export const LINES = { sent: 304, weights: 320 };", [("sent: 304", "sent: 306", "layout: the line of the prompts that were sent is lower"), ("weights: 320", "weights: 322", "layout: the line of the weights is lower")])
RY = "export const rowY = (place) => ROWS.top + ROWS.pitch * (place % ROWS.half);"
each(RY, [("ROWS.top + ROWS.pitch", "ROWS.head + ROWS.pitch", "layout: the first prompt stands on the headings"), ("(place % ROWS.half)", "place", "layout: the prompts of the right half stand under those of the left"), ("(place % ROWS.half)", "(place % ROWS.half + 1)", "layout: the first prompt stands a line lower")])
RX = "export const rowX = (place) => (place < ROWS.half ? X_NOTE : ROWS.right);"
each(RX, [("place < ROWS.half ?", "place <= ROWS.half ?", "layout: the eleventh prompt stands in the left half"), ("X_NOTE : ROWS.right", "ROWS.right : X_NOTE", "layout: the first prompts stand in the right half"), ("(place < ROWS.half ? X_NOTE : ROWS.right)", "X_NOTE", "layout: every prompt stands in the left half")])
each("  const t = Math.max(0, Math.min(elapsed, timeline.duration));", [("Math.max(0, Math.min(elapsed, timeline.duration))", "Math.min(elapsed, timeline.duration)", "scene: a time before the start is kept"),
                                                                    ("Math.max(0, Math.min(elapsed, timeline.duration))", "Math.max(0, elapsed)", "scene: a time after the end is kept")])
each("  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);", [("t < beat.start + beat.duration", "t <= beat.start + beat.duration", "scene: a beat is on until the first moment of the next"),
                                                                                           ("t < beat.start + beat.duration", "t < beat.start", "scene: a beat is on before it starts")])
each("  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;", [("timeline.beats.length - 1", "0", "scene: after the end the first beat is on")])
each("  const local = t - beat.start;", [("t - beat.start", "t", "scene: the time inside a beat is counted from the start of the animation")])
each("  const finished = t >= timeline.duration;", [("t >= timeline.duration", "t > timeline.duration", "scene: the end is never reached"), ("t >= timeline.duration", "t >= timeline.duration - 0.05", "scene: finished a moment early")])
each("  const indexOf_ = (kind) => timeline.beats.findIndex((b) => b.kind === kind);", [("b.kind === kind", "b.kind !== kind", "scene: every part belongs to the first other beat")])
ST = "  const state = (kind, from, duration) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0));"
each(ST, [("beatIndex > indexOf_(kind) ? 1", "beatIndex > indexOf_(kind) ? 0", "scene: what has come is gone in the next beat"), ("ramp(local, from, duration) : 0)", "ramp(local, from, duration) : 1)", "scene: everything is there from the start"),
          ("beatIndex === indexOf_(kind) ? ramp(local, from, duration)", "beatIndex === indexOf_(kind) ? 1", "scene: a part is there at once in its beat")])
HEAD = "  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,"
each(HEAD, [("caption: beat.caption", "caption: timeline.beats[0].caption", "scene: the caption of the first beat stays"), ("beat: beat.kind", "beat: beat.caption", "scene: the beat is named by its caption"), ("{ t, beatIndex,", "{ t: elapsed, beatIndex,", "scene: the time is given as it came")])
add("  const size = trace.prompts.length;\n  return { t, beatIndex,", "  const size = trace.practice.labeled.length;\n  return { t, beatIndex,", "scene: as many prompts come as the practice variation has labels")


def rows_line(field, kind, what, before):
    line = f"    {field}: Math.ceil(state('{kind}', 0.47, 2.71) * size),"
    each(line, [("0.47, 2.71)", "0.57, 2.71)", f"scene: {what} come later"), ("0.47, 2.71)", "0.47, 2.41)", f"scene: {what} come faster"), (f"state('{kind}',", f"state('{before}',", f"scene: {what} come in another beat"),
                ("Math.ceil(", "Math.floor(", f"scene: one of {what} comes when its turn is over"), ("* size)", "* (size - 1))", f"scene: the last of {what} never comes")])


def fade_line(field, kind, start, what, other):
    line = f"    {field}: state('{kind}', {start}, 0.5),"
    later = round(start + 0.1, 1)
    each(line, [(f"{start}, 0.5)", f"{later}, 0.5)", f"scene: {what} comes later"), (f"{start}, 0.5)", f"{start}, 0.6)", f"scene: {what} fades in more slowly"), (f"state('{kind}',", f"state('{other}',", f"scene: {what} comes in another beat")])


rows_line("rows", "prompts", "the prompts", "chances")
rows_line("chances", "chances", "the chances", "prompts")
rows_line("drawn", "draws", "the draws", "chances")
fade_line("sentLine", "draws", 3.4, "the line of the prompts that were sent", "shipped")
rows_line("counted", "shipped", "the plain counts", "draws")
fade_line("oldResult", "shipped", 3.4, "the result as shipped", "rule")
rows_line("ruled", "rule", "the weights", "shipped")
fade_line("weightsLine", "rule", 3.4, "the line of the weights", "both")
fade_line("newResult", "both", 0.4, "the result of the rule", "rule")
fade_line("practiceLine", "practice", 0.4, "the practice lines", "both")
fade_line("practiceResult", "practice", 2.6, "the practice result", "both")
each("    finished };", [("finished };", "finished: !finished };", "scene: finished is told the wrong way round")])

# ---------------------------------------------------------------- the drawing
each("const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';", [("INK = '#e9edf6', DIM = '#9aa5bd'", "INK = '#9aa5bd', DIM = '#e9edf6'", "colors: bright and dim are swapped"), ("BG = '#0d1119'", "BG = '#0d1118'", "colors: another ground")])
each("const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';", [("GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c'", "GREEN = '#e2606c', AMBER = '#f0b94b', RED = '#62d98a'", "colors: green and red are swapped"), ("AMBER = '#f0b94b'", "AMBER = '#f0b94c'", "colors: another amber")])
each("const MONO = 'ui-monospace, Menlo, Consolas, monospace';", [("'ui-monospace, Menlo, Consolas, monospace'", "'monospace'", "font: another font")])
each("function label_(ctx, text, x, y, color = DIM, size = 10.5) {", [("color = DIM", "color = INK", "label: bright unless it is said"), ("size = 10.5", "size = 11", "label: larger unless it is said")])
each("  ctx.font = `${size}px ${MONO}`;", [("${size}px", "${size + 1}px", "label: every text a size larger")])
each("  ctx.textAlign = 'left';", [("'left'", "'center'", "label: centered")])
each("  ctx.fillStyle = color;\n  ctx.fillText(text, x, y);", [("  ctx.fillStyle = color;\n", "", "label: the color is not set"), ("ctx.fillText(text, x, y)", "ctx.fillText(text, y, x)", "label: the two places are swapped")])
add("export function drawScene(ctx, scene) {\n  ctx.globalAlpha = 1;", "export function drawScene(ctx, scene) {", "draw: a context that comes in faint stays faint")
each("  ctx.fillStyle = BG;\n  ctx.fillRect(0, 0, W, H);", [("ctx.fillRect(0, 0, W, H)", "ctx.fillRect(0, 0, W, H - 1)", "draw: the last line of the canvas is not cleared"), ("  ctx.fillStyle = BG;\n", "", "draw: the canvas is cleared with the last color")])
each("  ctx.textBaseline = 'alphabetic';", [("'alphabetic'", "'top'", "draw: the texts hang from their line")])
each("    if (alpha <= 0) return;", [("alpha <= 0", "alpha < 0", "draw: what has not come is drawn with no strength")])
each("    ctx.globalAlpha = alpha;", [("= alpha;", "= 1;", "draw: what fades in is drawn in full at once")])
add("    draw();\n    ctx.globalAlpha = 1;", "    draw();", "draw: the strength is not set back after a fading part")
each("  const say = (alpha, text, x, y, color) => faded(alpha, () => label_(ctx, text, x, y, color));", [("faded(alpha,", "faded(alpha > 0 ? 1 : 0,", "draw: a line is there in full at once"), ("label_(ctx, text, x, y, color)", "label_(ctx, text, x, y)", "draw: every line is dim")])
BAR = "  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };"
each(BAR, [("ctx.fillRect(x, y, wide, high)", "ctx.fillRect(x, y, high, wide)", "draw: a box has its sides swapped"), ("ctx.fillStyle = color; ", "", "draw: a box has the last color")])
add("  const size = trace.prompts.length;\n  const { shipped, rule, truth, practice } = trace;\n  const [total, squares] = sums(practice.counts);\n  label_", "  const size = trace.practice.labeled.length;\n  const { shipped, rule, truth, practice } = trace;\n  const [total, squares] = sums(practice.counts);\n  label_",
    "draw: the practice labels are counted as the prompts")
add("  const [total, squares] = sums(practice.counts);\n  label_", "  const [squares, total] = sums(practice.counts);\n  label_", "draw: the sum and the squares are swapped")
TITLE = "  label_(ctx, `the student agrees on ${shipped.share} of the labeled prompts, and on ${rule.share} by weight; on all ${size} it is ${truth.share}`, X_NOTE, 30, INK, 13);"
each(TITLE, [("agrees on ${shipped.share} of", "agrees on ${rule.share} of", "title: as shipped the share of the rule"), ("and on ${rule.share} by weight", "and on ${truth.share} by weight", "title: the rule has the share of the table"), ("it is ${truth.share}`", "it is ${rule.share}`", "title: the table has the share of the rule"),
             ("on all ${size} it is", "on all ${shipped.size} it is", "title: the labels are told as all the prompts"), ("X_NOTE, 30, INK, 13)", "X_NOTE, 32, INK, 13)", "title: lower"), ("INK, 13)", "INK, 12)", "title: smaller"), ("30, INK, 13)", "30, DIM, 13)", "title: dim"),
             ("of the labeled prompts", "of the labels", "title: other words")])
SUB = "  label_(ctx, 'every unsure prompt is sent to the teacher and a part of the sure ones, so the labels are not the traffic', X_NOTE, 50, DIM);"
each(SUB, [("so the labels are not the traffic", "so the labels differ", "second line: other words"), ("X_NOTE, 50, DIM)", "X_NOTE, 52, DIM)", "second line: lower"), ("50, DIM)", "50, INK)", "second line: bright")])
HD = "  [X_NOTE, ROWS.right].slice(0, size > ROWS.half ? 2 : 1).forEach((x) => {"
each(HD, [("size > ROWS.half ? 2 : 1", "size >= ROWS.half ? 2 : 1", "head: ten prompts have headings over the empty half"), ("size > ROWS.half ? 2 : 1", "2", "head: both halves always have headings"), ("size > ROWS.half ? 2 : 1", "1", "head: only the left half has headings"),
          ("[X_NOTE, ROWS.right]", "[ROWS.right, X_NOTE]", "head: the headings of one half stand over the other half")])
each("    label_(ctx, 'id', x, ROWS.head);", [("'id'", "'prompt'", "head: another first heading"), ("x, ROWS.head", "x, ROWS.top", "head: the first heading stands on the first prompt")])
each("    label_(ctx, 'margin', x + ROWS.margin, ROWS.head);", [("'margin'", "'gap'", "head: another heading for the margin"), ("x + ROWS.margin, ROWS.head", "x + ROWS.chance, ROWS.head", "head: the heading of the margin stands over the chance")])
HC = "    if (scene.chances > 0) label_(ctx, 'chance', x + ROWS.chance, ROWS.head);"
each(HC, [("scene.chances > 0", "scene.rows > 0", "head: the chance is named when the first prompt comes"), ("'chance'", "'odds'", "head: another heading for the chance"), ("x + ROWS.chance, ROWS.head", "x + ROWS.draw, ROWS.head", "head: the heading of the chance stands over the draw")])
each("    if (scene.drawn > 0) {", [("scene.drawn > 0", "scene.chances > 0", "head: the draw is named when the first chance comes")])
each("      label_(ctx, 'draw', x + ROWS.draw, ROWS.head);", [("'draw'", "'number'", "head: another heading for the draw"), ("x + ROWS.draw, ROWS.head", "x + ROWS.chance, ROWS.head", "head: the heading of the draw stands over the chance")])
each("      label_(ctx, 'agrees', x + ROWS.agrees, ROWS.head);", [("'agrees'", "'agree'", "head: another heading for whether the student agrees"), ("x + ROWS.agrees, ROWS.head", "x + ROWS.shipped, ROWS.head", "head: the heading for whether the student agrees stands over the count")])
HS = "    if (scene.counted > 0) label_(ctx, 'as shipped', x + ROWS.shipped - ROWS.boxLeft, ROWS.head);"
each(HS, [("scene.counted > 0", "scene.drawn > 0", "head: as shipped stands when the first draw comes"), ("'as shipped'", "'shipped'", "head: another heading for what shipped"), ("x + ROWS.shipped - ROWS.boxLeft", "x + ROWS.shipped", "head: as shipped stands over its numbers and not over its boxes"),
          ("x + ROWS.shipped - ROWS.boxLeft", "x + ROWS.rule - ROWS.boxLeft", "head: as shipped stands over the rule")])
HR = "    if (scene.ruled > 0) label_(ctx, 'the rule', x + ROWS.rule - ROWS.boxLeft, ROWS.head);"
each(HR, [("scene.ruled > 0", "scene.counted > 0", "head: the rule is named when the first plain count comes"), ("'the rule'", "'weight'", "head: another heading for the rule"), ("x + ROWS.rule - ROWS.boxLeft", "x + ROWS.rule", "head: the rule stands over its numbers and not over its boxes")])
each("  trace.prompts.slice(0, scene.rows).forEach((row, place) => {", [("slice(0, scene.rows)", "slice(0, scene.rows + 1)", "rows: one prompt too many"), ("trace.prompts.slice(0, scene.rows).forEach(", "trace.prompts.forEach(", "rows: every prompt is there from the start")])
each("    const x = rowX(place);", [("rowX(place)", "rowX(place + 1)", "rows: the tenth prompt stands in the right half")])
each("    const y = rowY(place);", [("rowY(place)", "rowY(place + 1)", "rows: every prompt stands a line lower")])
each("    label_(ctx, String(row.id), x, y, INK);", [("String(row.id)", "String(place + 1)", "rows: a prompt is told by its place"), ("x, y, INK)", "x, y)", "rows: the id is dim")])
each("    label_(ctx, twoPlaces(row.margin), x + ROWS.margin, y, INK);", [("twoPlaces(row.margin)", "twoPlaces(row.chance)", "rows: the chance stands in the place of the margin"), ("x + ROWS.margin, y, INK)", "x + ROWS.margin, y)", "rows: the margin is dim"), ("twoPlaces(row.margin)", "String(row.margin)", "rows: a margin is written without its places")])
RC = "    if (place < scene.chances) label_(ctx, twoPlaces(row.chance), x + ROWS.chance, y);"
each(RC, [("place < scene.chances", "place <= scene.chances", "rows: a chance comes before its turn"), ("twoPlaces(row.chance)", "String(row.chance)", "rows: a chance is written without its places"), ("x + ROWS.chance, y);", "x + ROWS.chance, y, INK);", "rows: the chance is bright"),
          ("twoPlaces(row.chance), x + ROWS.chance", "twoPlaces(row.chance), x + ROWS.draw", "rows: the chance stands in the column of the draw"), ("twoPlaces(row.chance)", "twoPlaces(row.margin)", "rows: the margin stands in the place of the chance")])
each("    if (place < scene.drawn) {", [("place < scene.drawn", "place <= scene.drawn", "rows: a draw comes before its turn")])
RD = "      label_(ctx, shownDraw(row.draw), x + ROWS.draw, y, row.picked ? INK : DIM);"
each(RD, [("shownDraw(row.draw)", "twoPlaces(row.draw)", "rows: a draw is written with two places"), ("row.picked ? INK : DIM", "row.picked ? DIM : INK", "rows: the draws that pick are dim"), ("row.picked ? INK : DIM", "INK", "rows: every draw is bright"), ("x + ROWS.draw, y", "x + ROWS.agrees, y", "rows: the draw stands in the column of the answer"),
          ("shownDraw(row.draw)", "shownDraw(row.chance)", "rows: the chance stands in the place of the draw")])
RN = "      if (!row.picked) label_(ctx, 'not sent', x + ROWS.agrees, y);"
each(RN, [("if (!row.picked) ", "", "rows: every prompt says not sent"), ("if (!row.picked)", "if (row.picked)", "rows: the prompts that were sent say not sent"), ("'not sent'", "'skipped'", "rows: another word for not sent"), ("x + ROWS.agrees, y);", "x + ROWS.agrees, y, RED);", "rows: not sent is red"),
          ("'not sent', x + ROWS.agrees", "'not sent', x + ROWS.shipped", "rows: not sent stands with the counts")])
each("    if (row.picked && place < scene.counted) {", [("row.picked && place < scene.counted", "place < scene.counted", "rows: a prompt that was not sent has a count"), ("place < scene.counted", "place <= scene.counted", "rows: a plain count comes before its turn"), ("row.picked && place < scene.counted", "row.picked", "rows: the plain counts are there from the start")])
each("      const same = row.weight === 1;", [("row.weight === 1", "row.weight !== 1", "rows: the counts that the rule keeps are the red ones"), ("row.weight === 1", "row.weight <= 2", "rows: a weight of 2 counts as kept by the rule"), ("row.weight === 1", "row.agrees", "rows: a count is red when the student does not agree")])
RA = "      label_(ctx, row.agrees ? 'yes' : 'no', x + ROWS.agrees, y, INK);"
each(RA, [("row.agrees ? 'yes' : 'no'", "row.agrees ? 'no' : 'yes'", "rows: yes and no are swapped"), ("x + ROWS.agrees, y, INK)", "x + ROWS.agrees, y)", "rows: yes and no are dim"), ("row.agrees ? 'yes' : 'no'", "row.picked ? 'yes' : 'no'", "rows: every label is told as agreeing"), ("'yes'", "'agrees'", "rows: another word for yes"),
          ("'no'", "'differs'", "rows: another word for no"), ("x + ROWS.agrees, y", "x + ROWS.draw, y", "rows: yes and no stand on the draw")])
RS = "      label_(ctx, '1', x + ROWS.shipped, y, same ? INK : RED);"
each(RS, [("'1'", "'1.0'", "rows: the plain count has a place"), ("same ? INK : RED", "same ? RED : INK", "rows: the counts that the rule keeps are red"), ("same ? INK : RED", "same ? INK : GREEN", "rows: a count that the rule changes is green"), ("x + ROWS.shipped, y", "x + ROWS.rule, y", "rows: the plain count stands in the column of the rule"),
          ("'1'", "onePlace(row.weight)", "rows: the plain count is the weight")])
BS = "      if (!same) bar(x + ROWS.shipped - ROWS.boxLeft, y - ROWS.boxUp, ROWS.box, ROWS.box, RED);"
each(BS, [("if (!same) ", "", "rows: every plain count has a red box"), ("if (!same)", "if (same)", "rows: the counts that the rule keeps have the red boxes"), ("x + ROWS.shipped - ROWS.boxLeft", "x + ROWS.shipped + ROWS.boxLeft", "rows: the red box stands right of the count"), ("y - ROWS.boxUp", "y + ROWS.boxUp", "rows: the red box stands under the line"),
          ("ROWS.box, ROWS.box, RED", "ROWS.box, ROWS.box, GREEN", "rows: the box of a plain count is green"), ("ROWS.box, ROWS.box, RED", "ROWS.box, ROWS.box + 1, RED", "rows: the red box is higher than wide"), ("bar(x + ROWS.shipped", "bar(X_NOTE + ROWS.shipped", "rows: the red boxes of the right half stand in the left half")])
each("    if (row.picked && place < scene.ruled) {", [("row.picked && place < scene.ruled", "place < scene.ruled", "rows: a prompt that was not sent has a weight"), ("place < scene.ruled", "place <= scene.ruled", "rows: a weight comes before its turn"), ("row.picked && place < scene.ruled", "row.picked", "rows: the weights are there from the start")])
RWT = "      label_(ctx, onePlace(row.weight), x + ROWS.rule, y, GREEN);"
each(RWT, [("onePlace(row.weight)", "String(row.weight)", "rows: a weight is written without its place"), ("onePlace(row.weight)", "twoPlaces(row.chance)", "rows: the chance stands in the place of the weight"), ("x + ROWS.rule, y, GREEN)", "x + ROWS.rule, y, INK)", "rows: the weight is not green"),
           ("x + ROWS.rule, y", "x + ROWS.shipped, y", "rows: the weight stands on the plain count"), ("onePlace(row.weight)", "onePlace(1)", "rows: every weight is told as one")])
BR = "      bar(x + ROWS.rule - ROWS.boxLeft, y - ROWS.boxUp, ROWS.box, ROWS.box, GREEN);"
each(BR, [("x + ROWS.rule - ROWS.boxLeft", "x + ROWS.rule + ROWS.boxLeft", "rows: the green box stands right of the weight"), ("y - ROWS.boxUp", "y + ROWS.boxUp", "rows: the green box stands under the line"), ("ROWS.box, ROWS.box, GREEN", "ROWS.box, ROWS.box, RED", "rows: the box of a weight is red"),
          ("ROWS.box, ROWS.box, GREEN", "ROWS.box + 1, ROWS.box, GREEN", "rows: the green box is wider than high"), ("      bar(x + ROWS.rule - ROWS.boxLeft, y - ROWS.boxUp, ROWS.box, ROWS.box, GREEN);", "      if (row.weight !== 1) bar(x + ROWS.rule - ROWS.boxLeft, y - ROWS.boxUp, ROWS.box, ROWS.box, GREEN);",
                                                                                                          "rows: a weight of one has no green box")])
SL = "  say(scene.sentLine, `sent to the teacher: ${sentWords(trace.groups)}`, X_NOTE, LINES.sent, INK);"
each(SL, [("say(scene.sentLine,", "say(scene.weightsLine,", "lines: the prompts that were sent come with the weights"), ("${sentWords(trace.groups)}", "${weightWords(trace.groups)}", "lines: the weights stand in the line of the prompts that were sent"), ("LINES.sent, INK)", "LINES.sent, DIM)", "lines: the line of the prompts that were sent is dim"),
          ("X_NOTE, LINES.sent", "X_NOTE, LINES.weights", "lines: the prompts that were sent stand on the line of the weights"), ("sent to the teacher:", "sent:", "lines: other words for the prompts that were sent")])
WL = "  say(scene.weightsLine, `a label counts for 1 over its chance: ${weightWords(trace.groups)} make ${onePlace(rule.total)}, for the ${size} prompts`, X_NOTE, LINES.weights, GREEN);"
each(WL, [("say(scene.weightsLine,", "say(scene.sentLine,", "lines: the weights come with the prompts that were sent"), ("${weightWords(trace.groups)} make", "${sentWords(trace.groups)} make", "lines: the prompts that were sent stand in the line of the weights"), ("onePlace(rule.total)", "onePlace(rule.agreed)", "lines: the agreeing weight is told as what the weights make"),
          ("for the ${size} prompts", "for the ${shipped.size} prompts", "lines: the weights are told for the labels"), ("LINES.weights, GREEN)", "LINES.weights, DIM)", "lines: the line of the weights is dim"), ("1 over its chance", "its chance", "lines: other words for the weights"), ("onePlace(rule.total)", "rule.total", "lines: the whole weight is written without its place")])
P1 = "  say(scene.practiceLine, `practice: as shipped ${some(practice.labeled.length, 'label counts', 'labels count')} as ${onePlace(practice.shipped)}, as if every label had the same weight`, X_NOTE, 342, AMBER);"
each(P1, [("some(practice.labeled.length, 'label counts', 'labels count')", "some(shipped.size, 'label counts', 'labels count')", "practice: the labels of the lesson are counted in the first line"), ("'label counts', 'labels count')} as ${onePlace(practice.shipped)}", "'labels count', 'label counts')} as ${onePlace(practice.shipped)}", "practice: one labels count as shipped"),
          ("onePlace(practice.shipped)", "practice.text", "practice: as shipped the answer"), ("onePlace(practice.shipped)", "practice.shipped", "practice: the count as shipped is written without its place"), ("X_NOTE, 342, AMBER)", "X_NOTE, 344, AMBER)", "practice: the first line is lower"), ("342, AMBER)", "342, DIM)", "practice: the first line is dim"),
          ("say(scene.practiceLine, `practice: as shipped", "say(scene.practiceResult, `practice: as shipped", "practice: the first line comes with the result"), ("had the same weight", "weighed the same", "practice: other words in the first line")])
P2 = "  say(scene.practiceLine, `practice: with the answer ${some(practice.labeled.length, 'label counts', 'labels count')} as ${practice.text} of equal weight: the square of ${onePlace(total)} over ${onePlace(squares)}`, X_NOTE, 364, AMBER);"
each(P2, [("some(practice.labeled.length, 'label counts', 'labels count')", "some(shipped.size, 'label counts', 'labels count')", "practice: the labels of the lesson are counted in the second line"), ("'label counts', 'labels count')} as ${practice.text}", "'labels count', 'label counts')} as ${practice.text}", "practice: one labels count with the answer"),
          ("as ${practice.text} of equal weight", "as ${onePlace(practice.shipped)} of equal weight", "practice: the answer is told as shipped"), ("the square of ${onePlace(total)} over ${onePlace(squares)}", "the square of ${onePlace(squares)} over ${onePlace(total)}", "practice: the square of the squares over the sum"),
          ("the square of ${onePlace(total)}", "the square of ${onePlace(rule.total)}", "practice: the weights of the lesson stand in the second line"), ("X_NOTE, 364, AMBER)", "X_NOTE, 366, AMBER)", "practice: the second line is lower"), ("364, AMBER)", "364, DIM)", "practice: the second line is dim"),
          ("say(scene.practiceLine, `practice: with", "say(scene.practiceResult, `practice: with", "practice: the second line comes with the result"), ("over ${onePlace(squares)}", "over ${squares}", "practice: the sum of the squares is written without its place")])
R1 = "  say(scene.oldResult, `as shipped: the student agrees on ${shipped.agreed} of ${some(shipped.size, 'labeled prompt', 'labeled prompts')}, ${shipped.share}`, X_NOTE, 386, RED);"
each(R1, [("say(scene.oldResult,", "say(scene.newResult,", "results: the result as shipped comes with that of the rule"), ("${shipped.agreed} of ${some(shipped.size,", "${truth.agreed} of ${some(shipped.size,", "results: as shipped the agreeing prompts of the table"), ("some(shipped.size, 'labeled prompt', 'labeled prompts')", "some(size, 'labeled prompt', 'labeled prompts')", "results: every prompt is told as labeled"),
          ("'labeled prompt', 'labeled prompts'", "'labeled prompts', 'labeled prompt'", "results: one labeled prompts"), ("${shipped.share}`", "${rule.share}`", "results: as shipped the share of the rule"), ("X_NOTE, 386, RED)", "X_NOTE, 388, RED)", "results: the result as shipped is lower"), ("386, RED)", "386, GREEN)", "results: the result as shipped is green"),
          ("the student agrees on", "the student is right on", "results: other words as shipped")])
R2 = "  say(scene.newResult, `with the rule: on ${onePlace(rule.agreed)} of ${onePlace(rule.total)} by weight, ${rule.share}; on all ${size} prompts it is ${truth.agreed} of ${truth.size}, ${truth.share}`, X_NOTE, 404, GREEN);"
each(R2, [("say(scene.newResult,", "say(scene.oldResult,", "results: the result of the rule comes with that as shipped"), ("${onePlace(rule.agreed)} of ${onePlace(rule.total)} by weight", "${onePlace(rule.total)} of ${onePlace(rule.agreed)} by weight", "results: the weighted count is turned around"),
          ("by weight, ${rule.share};", "by weight, ${shipped.share};", "results: the rule has the plain share"), ("${truth.agreed} of ${truth.size}, ${truth.share}", "${shipped.agreed} of ${truth.size}, ${truth.share}", "results: the table has the agreeing labels"), ("of ${truth.size}, ${truth.share}`", "of ${truth.size}, ${rule.share}`", "results: the table has the share of the rule"),
          ("on all ${size} prompts", "on all ${shipped.size} prompts", "results: the labels are told as all the prompts"), ("X_NOTE, 404, GREEN)", "X_NOTE, 406, GREEN)", "results: the result of the rule is lower"), ("404, GREEN)", "404, RED)", "results: the result of the rule is red"), ("`with the rule: ", "`the rule: ", "results: other words for the rule"),
          ("on ${onePlace(rule.agreed)} of", "on ${rule.agreed} of", "results: the agreeing weight is written without its place")])
R3 = "  say(scene.practiceResult, 'practice: labels of unequal weight are worth fewer labels', X_NOTE, 422, AMBER);"
each(R3, [("say(scene.practiceResult,", "say(scene.practiceLine,", "results: the practice result comes with the practice lines"), ("are worth fewer labels", "are worth less", "results: other words for the practice result"), ("X_NOTE, 422, AMBER)", "X_NOTE, 424, AMBER)", "results: the practice result is lower"),
          ("422, AMBER)", "422, GREEN)", "results: the practice result is green")])
each("  bar(30, 446, 18, 2, RED);", [("bar(30,", "bar(32,", "key: the red mark is farther right"), ("446,", "448,", "key: the red mark is lower"), ("18, 2,", "20, 2,", "key: the red mark is longer"), ("18, 2,", "18, 3,", "key: the red mark is thicker"), ("RED", "GREEN", "key: the first mark is green")])
each("  label_(ctx, 'as shipped: every label counts for 1', 55, 451);", [("every label counts for 1", "all labels count for 1", "key: other words for what shipped"), ("55, 451", "57, 451", "key: the first label is farther right"), ("55, 451", "55, 453", "key: the first label is lower")])
each("  bar(330, 446, 18, 2, GREEN);", [("bar(330,", "bar(332,", "key: the green mark is farther right"), ("446,", "448,", "key: the green mark is lower"), ("18, 2,", "20, 2,", "key: the green mark is longer"), ("GREEN", "RED", "key: the second mark is red")])
each("  label_(ctx, 'the rule: 1 over the chance it was picked with', 355, 451);", [("1 over the chance it was picked with", "1 over its chance", "key: other words for the rule"), ("355, 451", "357, 451", "key: the second label is farther right"), ("355, 451", "355, 453", "key: the second label is lower")])
each("  bar(778, 446, 18, 2, AMBER);", [("bar(778,", "bar(780,", "key: the amber mark is farther right"), ("446,", "448,", "key: the amber mark is lower"), ("18, 2,", "18, 3,", "key: the amber mark is thicker"), ("AMBER", "GREEN", "key: the third mark is green")])
each("  label_(ctx, 'practice', 803, 451);", [("'practice'", "'the practice'", "key: other words for the practice variation"), ("803, 451", "805, 451", "key: the third label is farther right"), ("803, 451", "803, 453", "key: the third label is lower")])

ERRORS = E

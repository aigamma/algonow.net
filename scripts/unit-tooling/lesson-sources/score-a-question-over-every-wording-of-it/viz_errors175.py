"""Deliberate errors for the model of the figure of lesson 175: each is one change of the text of
wordingsModel.js that the figure tests must notice. An entry is (old, new, what)."""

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
each("const count = (marks) => marks.reduce((total, mark) => total + mark, 0);", [("total + mark, 0)", "total + mark, 1)", "count: the count starts at one"), ("total + mark, 0)", "total + 1, 0)", "count: every mark counts as a one"),
                                                                                 ("total + mark, 0)", "total * mark, 0)", "count: the marks are multiplied")])
each("  if (marks.length === 0) throw named('ZeroDivisionError', 'division by zero');", [("  if (marks.length === 0) throw named('ZeroDivisionError', 'division by zero');", "", "first wording: a table without a question is not refused"),
                                                                                         ("named('ZeroDivisionError',", "named('ValueError',", "first wording: a table without a question is another error"), ("marks.length === 0", "marks.length < 2", "first wording: one question is refused")])
FW = "  return count(marks.map((row) => row[0])) / marks.length;"
each(FW, [("row[0]", "row[1]", "first wording: the second wording is counted"), ("/ marks.length", "/ marks[0].length", "first wording: divided by the number of wordings"), (" / marks.length", "", "first wording: the count is not divided"),
          ("row[0]", "row[row.length - 1]", "first wording: the last wording is counted"), ("/ marks.length", "/ (marks.length + 1)", "first wording: divided by one too many")])
each("  let right = 0;", [("= 0", "= 1", "every wording: the right answers start at one")])
each("  let held = 0;", [("= 0", "= 1", "every wording: the held questions start at one")])
EW = "    if (row.length !== marks[0].length) throw named('ValueError', `question ${place + 1} has a row of ${row.length}, and the first a row of ${marks[0].length}`);"
each(EW, [(EW, "", "every wording: a question with another number of wordings is not refused"), ("row.length !== marks[0].length", "row.length < marks[0].length", "every wording: a question with more wordings is not refused"),
          ("row.length !== marks[0].length", "row.length > marks[0].length", "every wording: a question with fewer wordings is not refused"), ("named('ValueError',", "named('TypeError',", "every wording: the refusal is another error"),
          ("${place + 1}", "${place}", "every wording: the refusal counts the questions from zero"), ("has a row of ${row.length}", "has a row of ${marks[0].length}", "every wording: the refusal gives the length of the first row twice"),
          (", and the first a row of", ", and the first one a row of", "every wording: the refusal says something else"), ("the first a row of ${marks[0].length}", "the first a row of ${row.length}", "every wording: the refusal gives the length of the row twice"),
          ("row.length !== marks[0].length", "row.length !== marks[marks.length - 1].length", "every wording: a row is held against the last row")])
each("    right += count(row);", [("count(row)", "count(row.slice(1))", "every wording: the first wording is not counted"), ("count(row)", "row.length", "every wording: every answer counts as right"), ("right += count(row)", "right = count(row)", "every wording: only the last question counts"),
                                  ("count(row)", "row[0]", "every wording: only the first wording is counted")])
EH = "    if (row.every((mark) => mark)) held += 1;"
each(EH, [("row.every((mark) => mark)", "row.some((mark) => mark)", "every wording: a question is held when one wording is answered"), ("held += 1", "held += 2", "every wording: a held question counts for two"),
          ("row.every((mark) => mark)", "row.every((mark) => !mark)", "every wording: a question is held when no wording is answered"), ("row.every((mark) => mark)", "row[0]", "every wording: a question is held when its first wording is answered"),
          ("if (row.every((mark) => mark)) ", "", "every wording: every question is held")])
EI = "  if (marks.length === 0) throw named('IndexError', 'list index out of range');"
each(EI, [(EI, "", "every wording: a table without a question is not refused"), ("named('IndexError',", "named('ValueError',", "every wording: a table without a question is another error"), ("'list index out of range'", "'no question'", "every wording: a table without a question says something else")])
ER = "  return [right / (marks.length * marks[0].length), held / marks.length];"
each(ER, [("right / (marks.length * marks[0].length)", "right / marks.length", "every wording: the right answers are divided by the questions only"), ("held / marks.length", "held / (marks.length * marks[0].length)", "every wording: the held questions are divided by all the answers"),
          ("[right / (marks.length * marks[0].length), held / marks.length]", "[held / marks.length, right / (marks.length * marks[0].length)]", "every wording: the two shares are swapped"),
          ("marks.length * marks[0].length", "marks.length + marks[0].length", "every wording: the questions and the wordings are added"), ("held / marks.length", "held", "every wording: the held questions are not divided"),
          ("right / (marks.length * marks[0].length)", "right / (marks[0].length * marks[0].length)", "every wording: divided by the wordings twice")])
BC = "  if (marks.some((row) => row.length !== marks[0].length)) throw named('ValueError', 'rows of one length');"
each(BC, [(BC, "", "by wording: rows of different lengths are not refused"), ("row.length !== marks[0].length", "row.length < marks[0].length", "by wording: a longer row is not refused"), ("row.length !== marks[0].length", "row.length > marks[0].length", "by wording: a shorter row is not refused"),
          ("named('ValueError',", "named('TypeError',", "by wording: the refusal is another error"), ("'rows of one length'", "'rows of different lengths'", "by wording: the refusal says something else")])
BR = "  return marks.length === 0 ? [] : marks[0].map((mark, place) => count(marks.map((row) => row[place])) / marks.length);"
each(BR, [("marks.length === 0 ? [] : ", "", "by wording: a table without a question is not given an empty list"), ("row[place])) / marks.length", "row[place])) / marks[0].length", "by wording: divided by the number of wordings"), ("row[place]", "row[0]", "by wording: every column is the first"),
          (" / marks.length)", ")", "by wording: the counts are not divided"), ("marks[0].map(", "marks[0].slice(1).map(", "by wording: one wording too few"), ("marks.length === 0 ? [] :", "marks.length === 0 ? [0] :", "by wording: a table without a question gives a zero"),
          ("row[place]", "row[marks[0].length - 1 - place]", "by wording: the columns are told from the last")])
each("  if (scores.length === 0) throw named('ValueError', 'no score');", [("  if (scores.length === 0) throw named('ValueError', 'no score');", "", "ahead: a table without a score is not refused"), ("named('ValueError',", "named('KeyError',", "ahead: a table without a score is another error"),
                                                                        ("'no score'", "'no scores'", "ahead: a table without a score says something else"), ("scores.length === 0", "scores.length < 2", "ahead: one score is refused")])
AH = "  return scores.reduce((best, pair) => (pair[1] > best[1] ? pair : best))[0];"
each(AH, [("pair[1] > best[1]", "pair[1] >= best[1]", "ahead: the last of two equal scores is named"), ("pair[1] > best[1]", "pair[1] < best[1]", "ahead: the lowest score is named"), ("))[0];", "))[1];", "ahead: the score is given and not the name"),
          ("? pair : best", "? best : pair", "ahead: the lower of each two is kept"), ("scores.reduce(", "scores.slice(1).reduce(", "ahead: the first name is left out")])
each("export function depends(marks, answer = true) {", [("answer = true", "answer = false", "depends: as shipped unless it is said")])
each("  if (!answer) return [];", [("if (!answer)", "if (answer)", "depends: the two versions are swapped"), ("return [];", "return [0];", "depends: as shipped a question zero is named")])
DP = "  return marks.map((row, place) => [place + 1, row]).filter(([number, row]) => row.some((mark) => mark) && !row.every((mark) => mark)).map(([number]) => number);"
each(DP, [("[place + 1, row]", "[place, row]", "depends: the questions are counted from zero"), ("row.some((mark) => mark) && !row.every((mark) => mark)", "!row.every((mark) => mark)", "depends: a question that is never answered is named"),
          ("row.some((mark) => mark) && !row.every((mark) => mark)", "row.some((mark) => mark)", "depends: a question that is always answered is named"), ("&& !row.every", "|| !row.every", "depends: every question is named"),
          (".map(([number]) => number);", ".map(([number]) => number).reverse();", "depends: the numbers are in the other order"), (".map(([number]) => number);", ".map(([number]) => String(number));", "depends: the numbers are texts"),
          ("row.some((mark) => mark) && !row.every((mark) => mark)", "row[0] !== row[row.length - 1]", "depends: only the first and the last wording are compared"), (".map(([number]) => number);", ".map(([number]) => number).slice(0, 2);", "depends: at most two questions are named")])
OP = "export const onePlace = (value) => (value * 4 % 4 === 1 ? Math.floor(value) + 0.2 : value).toFixed(1);"
each(OP, [("(value * 4 % 4 === 1 ? Math.floor(value) + 0.2 : value)", "value", "one place: a 5 after the first place is always rounded up"), ("% 4 === 1", "% 4 === 3", "one place: three quarters are cut and a quarter is not"), ("% 4 === 1", "% 2 === 1", "one place: every odd quarter is cut"),
          ("+ 0.2", "+ 0.3", "one place: a quarter is rounded up by hand"), ("toFixed(1)", "toFixed(2)", "one place: two places"), ("toFixed(1)", "toFixed(0)", "one place: no place"), ("Math.floor(value) + 0.2", "0.2", "one place: a quarter loses what stands before the point")])
PC = "export const percent = (share) => `${onePlace(share * 100)}%`;"
each(PC, [("share * 100", "share * 10", "percent: a share times ten"), ("}%`", "} %`", "percent: a space before the sign"), ("onePlace(share * 100)", "(share * 100).toFixed(1)", "percent: a 5 after the first place is rounded up"), ("}%`", "}`", "percent: no sign")])

# ---------------------------------------------------------------- the room of the picture
RM = "export const ROOM = { models: 2, name: 8, questions: [2, 9], wordings: [2, 5] };"
each(RM, [("models: 2", "models: 3", "room: three models"), ("name: 8", "name: 7", "room: a name of eight signs is refused"), ("name: 8", "name: 9", "room: a name of nine signs is let in"), ("questions: [2, 9]", "questions: [1, 9]", "room: one question is let in"),
          ("questions: [2, 9]", "questions: [3, 9]", "room: two questions are refused"), ("questions: [2, 9]", "questions: [2, 8]", "room: nine questions are refused"), ("questions: [2, 9]", "questions: [2, 10]", "room: ten questions are let in"),
          ("wordings: [2, 5]", "wordings: [1, 5]", "room: one wording is let in"), ("wordings: [2, 5]", "wordings: [3, 5]", "room: two wordings are refused"), ("wordings: [2, 5]", "wordings: [2, 4]", "room: five wordings are refused"),
          ("wordings: [2, 5]", "wordings: [2, 6]", "room: six wordings are let in")])
IR = "const isRow = (row, size) => Array.isArray(row) && row.length === size && row.every((mark) => mark === 0 || mark === 1);"
each(IR, [("Array.isArray(row) && ", "", "row: a row that is no list is not looked at"), ("row.length === size && ", "", "row: a row of another length is let in"), ("mark === 0 || mark === 1", "mark == 0 || mark == 1", "row: a mark that is a text or a truth value is let in"),
          ("mark === 0 || mark === 1", "mark >= 0 && mark <= 1", "row: a mark between 0 and 1 is let in"), ("mark === 0 || mark === 1", "Number.isInteger(mark)", "row: a mark of 2 is let in"), ("mark === 0 || mark === 1", "mark === 1", "row: a mark of 0 is refused"),
          ("mark === 0 || mark === 1", "mark === 0 || mark === 1 || mark === 2", "row: a mark of 2 is let in by name"), ("row.every(", "row.slice(1).every(", "row: the first mark of a row is not looked at")])
IT = "const isTable = (marks) => Array.isArray(marks) && marks.length >= ROOM.questions[0] && marks.length <= ROOM.questions[1] && Array.isArray(marks[0]) && marks[0].length >= ROOM.wordings[0] && marks[0].length <= ROOM.wordings[1]"
each(IT, [("Array.isArray(marks) && ", "", "table: marks that are no list are not looked at"), ("marks.length >= ROOM.questions[0] && ", "", "table: too few questions are let in"), (" && marks.length <= ROOM.questions[1]", "", "table: too many questions are let in"),
          ("Array.isArray(marks[0]) && ", "", "table: a first row that is no list is not looked at"), ("marks[0].length >= ROOM.wordings[0] && ", "", "table: too few wordings are let in"), (" && marks[0].length <= ROOM.wordings[1]", "", "table: too many wordings are let in"),
          (">= ROOM.questions[0]", "> ROOM.questions[0]", "table: the fewest questions are refused"), ("<= ROOM.questions[1]", "< ROOM.questions[1]", "table: the most questions are refused"), (">= ROOM.wordings[0]", "> ROOM.wordings[0]", "table: the fewest wordings are refused"),
          ("<= ROOM.wordings[1]", "< ROOM.wordings[1]", "table: the most wordings are refused")])
each("  && marks.every((row) => isRow(row, marks[0].length));", [("isRow(row, marks[0].length)", "isRow(row, row.length)", "table: a row is held against its own length"), ("marks.every(", "marks.slice(0, 1).every(", "table: only the first row is looked at"),
                                                               ("marks.every(", "marks.some(", "table: one good row is enough"), ("marks.every(", "marks.slice(0, -1).every(", "table: the last row is not looked at")])
IP = "const isPair = (models) => Array.isArray(models) && models.length === ROOM.models && models.every((model) => Array.isArray(model) && model.length === 2 && typeof model[0] === 'string' && model[0].length >= 1 && model[0].length <= ROOM.name && isTable(model[1]))"
each(IP, [("Array.isArray(models) && ", "", "pair: models that are no list are not looked at"), ("models.length === ROOM.models && ", "", "pair: another number of models is let in"), ("Array.isArray(model) && ", "", "pair: a model that is no list is not looked at"),
          ("model.length === 2 && ", "", "pair: a model with a third part is let in"), ("typeof model[0] === 'string' && ", "", "pair: a name that is no text is let in"), ("model[0].length >= 1 && ", "", "pair: an empty name is let in"),
          (" && model[0].length <= ROOM.name", "", "pair: a long name is let in"), (" && isTable(model[1]))", ")", "pair: the marks are not looked at"), ("models.every(", "models.slice(1).every(", "pair: the first model is not looked at"),
          ("models.every(", "models.slice(0, 1).every(", "pair: the second model is not looked at")])
IQ = "  && models[0][0] !== models[1][0] && models[0][1].length === models[1][1].length && models[0][1][0].length === models[1][1][0].length;"
each(IQ, [("models[0][0] !== models[1][0] && ", "", "pair: two models of one name are let in"), ("models[0][1].length === models[1][1].length && ", "", "pair: different numbers of questions are let in"),
          (" && models[0][1][0].length === models[1][1][0].length", "", "pair: different numbers of wordings are let in")])
each("  if (!isPair(data.models) || !isPair(data.practice)) {", [("!isPair(data.models) || !isPair(data.practice)", "!isPair(data.models)", "trace: the practice variation is not looked at"), ("!isPair(data.models) || !isPair(data.practice)", "!isPair(data.practice)", "trace: the models are not looked at"),
                                                                 ("||", "&&", "trace: one bad table is let in")])
TH = "    throw named('ValueError', `${ROOM.models} models, and ${ROOM.models} for the practice variation, with different names of 1 to ${ROOM.name} signs, each with ${ROOM.questions[0]} to ${ROOM.questions[1]} questions of ${ROOM.wordings[0]} to ${ROOM.wordings[1]"
each(TH, [("named('ValueError',", "named('TypeError',", "trace: the refusal is another error"), ("for the practice variation, with", "for the practice, with", "trace: the refusal says something else"), ("${ROOM.questions[0]} to ${ROOM.questions[1]} questions", "${ROOM.questions[1]} questions", "trace: the refusal leaves out the fewest questions")])
each("    } wordings; both have the same numbers of questions and wordings, and a mark is a 0 or a 1`);", [("a mark is a 0 or a 1`", "a mark is a 1 or a 0`", "trace: the refusal ends another way")])

# ---------------------------------------------------------------- the trace
each("    const first = firstWording(marks);", [("firstWording(marks)", "byWording(marks)[1]", "trace: the second wording is taken as the first")])
each("    const [over, held] = everyWording(marks);", [("[over, held]", "[held, over]", "trace: the two shares of the rule are swapped")])
each("    const by = byWording(marks);", [("byWording(marks)", "byWording(marks).reverse()", "trace: the shares by wording are in the other order")])
TR = "    return { name, marks, first, all: over, held, by, text: { first: percent(first), all: percent(over), held: percent(held), by: by.map(percent) },"
each(TR, [("all: over, held, by,", "all: held, held, by,", "trace: the share of held questions is given as the share over all"), ("first: percent(first), all: percent(over)", "first: percent(over), all: percent(over)", "trace: the first wording is written as the share over all"),
          ("all: percent(over)", "all: percent(held)", "trace: the share over all is written as the share of held questions"), ("held: percent(held)", "held: percent(over)", "trace: the share of held questions is written as the share over all"),
          ("by: by.map(percent)", "by: by.map(percent).slice(1)", "trace: the first wording is left out of the written shares"), ("{ name, marks, first,", "{ name: name.toLowerCase(), marks, first,", "trace: a name in small letters")])
TC = "      counts: { first: count(marks.map((row) => row[0])), right: count(marks.map(count)), asked: count(marks.map((row) => row.length)), held: marks.filter((row) => row.every((mark) => mark)).length } };"
each(TC, [("first: count(marks.map((row) => row[0]))", "first: count(marks.map((row) => row[1]))", "trace: the count of the first wording is that of the second"), ("right: count(marks.map(count))", "right: count(marks.map((row) => row[0]))", "trace: the right answers are those of the first wording"),
          ("asked: count(marks.map((row) => row.length))", "asked: marks.length", "trace: the answers asked are the questions"), ("row.every((mark) => mark)).length", "row.some((mark) => mark)).length", "trace: a question counts as held when one wording is answered"),
          ("asked: count(marks.map((row) => row.length))", "asked: marks[0].length", "trace: the answers asked are the wordings")])
each("  const old = models.find((model) => model.name === ahead(models.map((model_) => [model_.name, model_.first])));", [("model_.first]", "model_.all]", "trace: as shipped the model of the rule is ahead"), ("model_.first]", "model_.held]", "trace: as shipped the model that holds most is ahead"),
                                                                                                                          ("model_.first]", "-model_.first]", "trace: as shipped the model that is behind is named")])
each("  const fresh = models.find((model) => model.name === ahead(models.map((model_) => [model_.name, model_.all])));", [("model_.all]", "model_.first]", "trace: with the rule the model of the first wording is ahead"), ("model_.all]", "model_.held]", "trace: with the rule the model that holds most is ahead"),
                                                                                                                         ("model_.all]", "-model_.all]", "trace: with the rule the model that is behind is named")])
TQ = "  return { questions: data.models[0][1].length, wordings: data.models[0][1][0].length, models, shipped: { ahead: old.name, text: old.text.first }, rule: { ahead: fresh.name, text: fresh.text.all, held: fresh.text.held },"
each(TQ, [("questions: data.models[0][1].length, wordings: data.models[0][1][0].length", "questions: data.models[0][1][0].length, wordings: data.models[0][1].length", "trace: the questions and the wordings are swapped"), ("questions: data.models[0][1].length", "questions: data.models[0][1].length + 1", "trace: a question too many"),
          ("wordings: data.models[0][1][0].length", "wordings: data.models[0][1][0].length + 1", "trace: a wording too many"), ("ahead: old.name", "ahead: fresh.name", "trace: as shipped the name of the rule is given"), ("text: old.text.first", "text: old.text.all", "trace: as shipped the share over all is given"),
          ("ahead: fresh.name", "ahead: old.name", "trace: with the rule the name as shipped is given"), ("text: fresh.text.all", "text: fresh.text.first", "trace: with the rule the share on the first wording is given"), ("held: fresh.text.held", "held: fresh.text.all", "trace: with the rule the share over all is given twice"),
          ("text: old.text.first", "text: fresh.text.first", "trace: as shipped the share of the other model is given"), ("held: fresh.text.held", "held: old.text.held", "trace: the share of held questions is that of the model as shipped")])
TP = "    practice: { shipped: data.practice.map(([name, marks]) => [name, depends(marks, false)]), answer: data.practice.map(([name, marks]) => [name, depends(marks, true)]) } };"
each(TP, [("depends(marks, false)", "depends(marks, true)", "trace: as shipped the practice variation is the answer"), ("depends(marks, true)", "depends(marks, false)", "trace: the answer of the practice variation is as shipped"),
          ("shipped: data.practice.map(", "shipped: data.models.map(", "trace: as shipped the practice variation reads the models"), ("answer: data.practice.map(", "answer: data.models.map(", "trace: the answer of the practice variation reads the models"),
          ("answer: data.practice.map(([name, marks]) => [name,", "answer: data.practice.map(([name, marks]) => [marks,", "trace: the practice variation gives the marks for the name"), ("answer: data.practice.map(", "answer: data.practice.slice(0, 1).map(", "trace: the practice variation has one model")])

# ---------------------------------------------------------------- the timeline
DU = "const DURATION = { first: 4.2, shipped: 4.2, wordings: 4.4, held: 4.4, rule: 4.4, both: 4.2, practice: 4.2 };"
each(DU, [("first: 4.2", "first: 4.3", "timeline: the first beat is longer"), ("shipped: 4.2", "shipped: 4.3", "timeline: the second beat is longer"), ("wordings: 4.4", "wordings: 4.3", "timeline: the third beat is shorter"), ("held: 4.4", "held: 4.3", "timeline: the fourth beat is shorter"),
          ("rule: 4.4", "rule: 4.3", "timeline: the fifth beat is shorter"), ("both: 4.2", "both: 4.3", "timeline: the sixth beat is longer"), ("practice: 4.2", "practice: 4.3", "timeline: the last beat is longer"), ("first: 4.2", "first: 5.2", "timeline: a beat of more than five seconds")])
JN = "export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);"
each(JN, [("items.length < 2", "items.length < 3", "joined: two items stand without a word between them"), ("} and ${", "}, and ${", "joined: a comma before the last"), (".join(', ')", ".join(' ')", "joined: no commas"), ("items[items.length - 1]", "items[0]", "joined: the first item stands last"),
          ("items.slice(0, -1)", "items.slice(1)", "joined: the first item is left out"), ("items.length < 2 ? items.join('') : ", "", "joined: one item gets a word before it")])
SM = "export const some = (number, one, many) => `${number} ${number === 1 ? one : many}`;"
each(SM, [("number === 1 ? one : many", "number === 1 ? many : one", "some: the singular and the plural are swapped"), ("number === 1", "number <= 1", "some: zero is told in the singular"), ("number === 1 ? one : many", "many", "some: always the plural"), ("`${number} ${", "`${number}${", "some: no space")])
each("  let t = 0;", [("= 0", "= 1", "timeline: the first beat starts late")])
PU = "  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };"
each(PU, [("start: t,", "start: t + 1,", "timeline: every beat starts a second late"), ("t += DURATION[kind];", "t += 4.2;", "timeline: the beats start 4.2 seconds apart"), ("duration: DURATION[kind] }", "duration: 4.2 }", "timeline: every beat lasts 4.2 seconds"), ("{ kind, caption,", "{ kind, caption: kind,", "timeline: a caption is the name of its beat")])
HEAD_T = "  const [one, other] = trace.models;\n  const size = trace.questions;\n  const [[, found], [, more]] = trace.practice.answer;\n  push('first',"
for part, other, what in (("[one, other] = trace.models", "[other, one] = trace.models", "captions: the two models are swapped"), ("size = trace.questions", "size = trace.wordings", "captions: the wordings are given as the questions"),
                          ("[[, found], [, more]] = trace.practice.answer", "[[, more], [, found]] = trace.practice.answer", "captions: the two counts of the practice variation are swapped"),
                          ("= trace.practice.answer", "= trace.practice.shipped", "captions: the practice variation is told as shipped")):
    assert HEAD_T.count(part) == 1, part
    add(HEAD_T, HEAD_T.replace(part, other), what)
C1 = "  push('first', `${size} test questions, each written once, by the team. A 1 is a right answer and a 0 a wrong one. Model ${one.name} answers ${one.counts.first} of them and model ${other.name} ${other.counts.first}.`);"
each(C1, [("${one.counts.first} of them", "${one.counts.held} of them", "caption 1: the held questions of the first model"), ("${other.name} ${other.counts.first}.", "${other.name} ${other.counts.right}.", "caption 1: the right answers of the second model"),
          ("each written once, by the team", "each written once by the team", "caption 1: other words"), ("${size} test questions", "${trace.wordings} test questions", "caption 1: the wordings as the questions"), ("Model ${one.name} answers", "Model ${other.name} answers", "caption 1: the second model twice")])
C2 = "  push('shipped', `As shipped a model is scored on that one wording: ${one.name} has ${one.text.first} and ${other.name} ${other.text.first}. ${trace.shipped.ahead} is ahead, and ships.`);"
each(C2, [("has ${one.text.first} and", "has ${one.text.all} and", "caption 2: the share over all of the first model"), ("${other.name} ${other.text.first}.", "${other.name} ${other.text.all}.", "caption 2: the share over all of the second model"),
          ("${trace.shipped.ahead} is ahead, and ships", "${trace.rule.ahead} is ahead, and ships", "caption 2: the model of the rule ships"), ("on that one wording", "on that wording", "caption 2: other words")])
C3 = "  push('wordings', `Users ask the same things in their own words. So each question is asked in ${some(trace.wordings - 1, 'more wording', 'more wordings')} with the same right answer. By wording, ${one.name} is right on ${joined(one.text.by)} of the questions, and ${"
each(C3, [("some(trace.wordings - 1,", "some(trace.wordings,", "caption 3: one wording too many"), ("${joined(one.text.by)}", "${joined(other.text.by)}", "caption 3: the shares of the second model twice"), ("'more wording', 'more wordings'", "'more wordings', 'more wordings'", "caption 3: one more wordings"),
          ("with the same right answer", "with the same answer", "caption 3: other words"), ("${joined(one.text.by)}", "${one.text.by.join(', ')}", "caption 3: the shares in a row without and")])
each("    other.name} on ${joined(other.text.by)}.`);", [("joined(other.text.by)", "joined(one.text.by)", "caption 3: the shares of the first model twice"), ("other.name} on", "one.name} on", "caption 3: the name of the first model twice")])
C4 = "  push('held', `A question counts as held only when every wording of it is answered. ${one.name} holds ${one.counts.held} of ${size} questions and ${other.name} ${other.counts.held}. A red box marks a first wording that is right while another wording of its question is wrong.`);"
each(C4, [("holds ${one.counts.held} of", "holds ${one.counts.first} of", "caption 4: the first wordings of the first model"), ("${other.name} ${other.counts.held}.", "${other.name} ${other.counts.first}.", "caption 4: the first wordings of the second model"),
          ("A red box marks", "A red mark shows", "caption 4: other words"), ("of ${size} questions", "of ${one.counts.asked} questions", "caption 4: the answers as the questions")])
C5 = "  push('rule', `The rule scores a model over all the wordings. ${one.name} has ${one.counts.right} of ${one.counts.asked} answers right, ${one.text.all}, and ${other.name} ${other.counts.right}, ${other.text.all}.`);"
each(C5, [("has ${one.counts.right} of", "has ${one.counts.first} of", "caption 5: the first wordings of the first model"), ("of ${one.counts.asked} answers", "of ${size} answers", "caption 5: the questions as the answers"), ("${one.text.all}, and", "${one.text.held}, and", "caption 5: the share of held questions of the first model"),
          ("${other.name} ${other.counts.right},", "${other.name} ${other.counts.held},", "caption 5: the held questions of the second model"), ("${other.text.all}.`", "${other.text.first}.`", "caption 5: the share on the first wording of the second model")])
C6 = "  push('both', `With the rule ${trace.rule.ahead} is ahead, with ${trace.rule.text} over all wordings, and holds ${trace.rule.held} of the questions in every wording. As shipped ${trace.shipped.ahead} was ahead, with ${trace.shipped.text} on the first wording.`);"
each(C6, [("With the rule ${trace.rule.ahead}", "With the rule ${trace.shipped.ahead}", "caption 6: with the rule the model as shipped"), ("with ${trace.rule.text} over", "with ${trace.rule.held} over", "caption 6: the share of held questions over all"),
          ("holds ${trace.rule.held} of", "holds ${trace.rule.text} of", "caption 6: the share over all as held"), ("As shipped ${trace.shipped.ahead} was", "As shipped ${trace.rule.ahead} was", "caption 6: as shipped the model of the rule"),
          ("with ${trace.shipped.text} on", "with ${trace.rule.text} on", "caption 6: as shipped the share of the rule")])
C7 = "  push('practice', `Practice variation: which questions depend on the wording? ${some(found.length, 'question', 'questions')} of ${one.name} and ${more.length} of ${other.name} are answered in some wordings and not in others.`);"
each(C7, [("some(found.length,", "some(more.length,", "caption 7: the count of the second model twice"), ("and ${more.length} of", "and ${found.length} of", "caption 7: the count of the first model twice"), ("of ${one.name} and", "of ${other.name} and", "caption 7: the name of the second model twice"),
          ("'question', 'questions'", "'questions', 'questions'", "caption 7: one questions"), ("which questions depend", "what questions depend", "caption 7: other words")])
each("  return { beats, duration: t, markers: beats.map((beat) => beat.start) };", [("duration: t,", "duration: t + 1,", "timeline: a second after the last beat"), ("beat.start)", "beat.start + beat.duration)", "timeline: a marker at the end of every beat")])

# ---------------------------------------------------------------- the scene
each("const clamp01 = (v) => Math.max(0, Math.min(1, v));", [("Math.max(0, Math.min(1, v))", "Math.min(1, v)", "scene: a part can be less than nothing"), ("Math.max(0, Math.min(1, v))", "Math.max(0, v)", "scene: a part can be more than whole")])
each("const ramp = (t, from, duration) => clamp01((t - from) / duration);", [("(t - from) / duration", "(t - from)", "scene: every part takes a second to come"), ("(t - from) / duration", "(t + from) / duration", "scene: every part comes too early")])
each("export const X_NOTE = 28;", [("28", "30", "layout: the left edge is farther right")])
RW = "export const ROWS = { name: 72, head: 90, top: 110, pitch: 21, right: 468, mark: 48, wide: 40, held: 264, box: 6, boxLeft: 12, boxUp: 7 };"
each(RW, [("name: 72", "name: 74", "layout: the names are lower"), ("head: 90", "head: 92", "layout: the headings are lower"), ("top: 110", "top: 112", "layout: the first question is lower"), ("pitch: 21", "pitch: 22", "layout: the questions are farther apart"),
          ("right: 468", "right: 470", "layout: the second table is farther right"), ("mark: 48", "mark: 50", "layout: the first mark is farther right"), ("wide: 40", "wide: 42", "layout: the marks are farther apart"), ("held: 264", "held: 266", "layout: the word held is farther right"),
          ("box: 6,", "box: 7,", "layout: a larger box"), ("boxLeft: 12", "boxLeft: 13", "layout: the box is farther left"), ("boxUp: 7", "boxUp: 8", "layout: the box is higher")])
each("export const LINES = { first: 304, rule: 320 };", [("first: 304", "first: 306", "layout: the line of the first wording is lower"), ("rule: 320", "rule: 322", "layout: the line of the rule is lower")])
each("export const rowY = (place) => ROWS.top + ROWS.pitch * place;", [("ROWS.pitch * place", "ROWS.pitch * (place + 1)", "layout: every question is a line lower"), ("ROWS.top +", "ROWS.head +", "layout: the questions start at the headings")])
each("export const baseX = (model) => (model === 0 ? X_NOTE : ROWS.right);", [("model === 0", "model === 1", "layout: the two tables are swapped"), ("(model === 0 ? X_NOTE : ROWS.right)", "X_NOTE", "layout: both tables stand at the left")])
MX = "export const markX = (model, wording) => baseX(model) + ROWS.mark + ROWS.wide * wording;"
each(MX, [("ROWS.wide * wording", "ROWS.wide * (wording + 1)", "layout: every mark is a column farther right"), ("baseX(model) + ROWS.mark", "baseX(model)", "layout: the first mark stands on the number"), ("ROWS.mark + ROWS.wide * wording", "ROWS.wide + ROWS.mark * wording", "layout: the two widths are swapped"),
          ("baseX(model)", "baseX(0)", "layout: the marks of both tables stand at the left")])
each("  const t = Math.max(0, Math.min(elapsed, timeline.duration));", [("Math.max(0, Math.min(elapsed, timeline.duration))", "Math.min(elapsed, timeline.duration)", "scene: a time before the start is kept"), ("Math.max(0, Math.min(elapsed, timeline.duration))", "Math.max(0, elapsed)", "scene: a time after the end is kept")])
each("  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);", [("t < beat.start + beat.duration", "t <= beat.start + beat.duration", "scene: a beat lasts into the first moment of the next"), ("t < beat.start + beat.duration", "t < beat.start", "scene: a beat is on before it starts")])
each("  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;", [("  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;", "", "scene: no beat at the end"), ("timeline.beats.length - 1", "0", "scene: the first beat at the end")])
each("  const local = t - beat.start;", [("t - beat.start", "t", "scene: the time is not counted from the start of the beat")])
each("  const finished = t >= timeline.duration;", [("t >= timeline.duration", "t > timeline.duration", "scene: never finished"), ("t >= timeline.duration", "t >= timeline.duration - 1", "scene: finished a second early")])
each("  const indexOf_ = (kind) => timeline.beats.findIndex((b) => b.kind === kind);", [("b.kind === kind", "b.kind !== kind", "scene: another beat is looked up")])
ST = "  const state = (kind, from, duration) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0));"
each(ST, [("beatIndex > indexOf_(kind) ? 1 :", "beatIndex > indexOf_(kind) ? 0 :", "scene: a part goes away after its beat"), ("ramp(local, from, duration) : 0", "ramp(local, from, duration) : 1", "scene: a part is there before its beat"), ("ramp(local, from, duration)", "ramp(local, 0, duration)", "scene: a part comes at the start of its beat"),
          ("ramp(local, from, duration)", "ramp(t, from, duration)", "scene: a part comes by the time of the whole picture")])
each("  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,", [("{ t, beatIndex,", "{ t: elapsed, beatIndex,", "scene: the time is given as it was asked"), ("beatIndex, beat:", "beatIndex: beatIndex + 1, beat:", "scene: the beats are counted from one"), ("caption: beat.caption", "caption: beat.kind", "scene: the caption is the name of the beat"),
                                                                             ("beat: beat.kind", "beat: beat.caption", "scene: the beat is its caption")])
SR = "    rows: Math.ceil(state('first', 0.47, 2.71) * trace.questions),"
each(SR, [("0.47", "0.57", "scene: the questions come later"), ("2.71", "2.81", "scene: the questions come more slowly"), ("Math.ceil", "Math.floor", "scene: a question comes when the next is due"), ("Math.ceil", "Math.round", "scene: a question comes halfway to the next"), ("trace.questions", "trace.wordings", "scene: as many questions as wordings"),
          ("'first'", "'shipped'", "scene: the questions come in the second beat"), ("2.71", "2.61", "scene: the questions come faster")])
each("    firstLine: state('shipped', 0.4, 0.5),", [("0.4,", "0.5,", "scene: the line of the first wording comes later"), (", 0.5)", ", 0.6)", "scene: the line of the first wording fades in more slowly"), ("'shipped'", "'first'", "scene: the line of the first wording comes in the first beat")])
each("    oldResult: state('shipped', 1.6, 0.5),", [("1.6,", "1.7,", "scene: the result as shipped comes later"), (", 0.5)", ", 0.6)", "scene: the result as shipped fades in more slowly"), ("'shipped'", "'rule'", "scene: the result as shipped comes in the fifth beat")])
SC = "    columns: Math.ceil(state('wordings', 0.47, 2.7) * (trace.wordings - 1)),"
each(SC, [("0.47", "0.57", "scene: the other wordings come later"), ("2.7)", "2.8)", "scene: the other wordings come more slowly"), ("Math.ceil", "Math.floor", "scene: a wording comes when the next is due"), ("(trace.wordings - 1)", "trace.wordings", "scene: one wording too many comes"), ("'wordings'", "'held'", "scene: the other wordings come in the fourth beat"),
          ("2.7)", "2.6)", "scene: the other wordings come faster"), ("(trace.wordings - 1)", "(trace.wordings - 2)", "scene: the last wording never comes")])
SD = "    told: Math.ceil(state('held', 0.47, 2.71) * trace.questions),"
each(SD, [("0.47", "0.57", "scene: the held questions are told later"), ("2.71", "2.81", "scene: the held questions are told more slowly"), ("Math.ceil", "Math.floor", "scene: a question is told when the next is due"), ("trace.questions", "trace.wordings", "scene: as many questions are told as there are wordings"),
          ("'held'", "'rule'", "scene: the held questions are told in the fifth beat"), ("2.71", "2.61", "scene: the held questions are told faster")])
each("    ruleLine: state('rule', 0.4, 0.5),", [("0.4,", "0.5,", "scene: the line of the rule comes later"), (", 0.5)", ", 0.6)", "scene: the line of the rule fades in more slowly"), ("'rule'", "'held'", "scene: the line of the rule comes in the fourth beat")])
each("    newResult: state('both', 0.4, 0.5),", [("0.4,", "0.5,", "scene: the result of the rule comes later"), (", 0.5)", ", 0.6)", "scene: the result of the rule fades in more slowly"), ("'both'", "'rule'", "scene: the result of the rule comes in the fifth beat")])
each("    practiceLine: state('practice', 0.4, 0.5),", [("0.4,", "0.5,", "scene: the practice lines come later"), (", 0.5)", ", 0.6)", "scene: the practice lines fade in more slowly"), ("'practice'", "'both'", "scene: the practice lines come in the sixth beat")])
each("    practiceResult: state('practice', 2.6, 0.5),", [("2.6,", "2.7,", "scene: the practice result comes later"), (", 0.5)", ", 0.6)", "scene: the practice result fades in more slowly"), ("'practice'", "'both'", "scene: the practice result comes in the sixth beat")])
each("    finished };", [("finished }", "finished: false }", "scene: the last frame is not told as finished")])

# ---------------------------------------------------------------- the drawing
CO = "const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';"
each(CO, [("'#e9edf6'", "'#e9edf7'", "colors: another ink"), ("'#9aa5bd'", "'#9aa5be'", "colors: another dim"), ("'#0d1119'", "'#0d111a'", "colors: another ground")])
CG = "const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';"
each(CG, [("'#62d98a'", "'#62d98b'", "colors: another green"), ("'#f0b94b'", "'#f0b94c'", "colors: another amber"), ("'#e2606c'", "'#e2606d'", "colors: another red")])
each("const MONO = 'ui-monospace, Menlo, Consolas, monospace';", [("ui-monospace, Menlo,", "Menlo,", "font: another family")])
each("function label_(ctx, text, x, y, color = DIM, size = 10.5) {", [("color = DIM", "color = INK", "label: bright unless it is said"), ("size = 10.5", "size = 11", "label: a larger text")])
each("  ctx.font = `${size}px ${MONO}`;", [("px", "pt", "label: the size in points")])
each("  ctx.textAlign = 'left';", [("'left'", "'center'", "label: centered text")])
add("  ctx.fillStyle = color;\n  ctx.fillText(text, x, y);", "  ctx.fillText(text, x, y);", "label: the color is not set")
each("  ctx.fillText(text, x, y);", [("x, y", "y, x", "label: the two places are swapped"), ("x, y", "x, y + 1", "label: every text is a point lower"), ("(text,", "(String(text).toUpperCase(),", "label: capital letters")])
add("  ctx.globalAlpha = 1;\n  ctx.fillStyle = BG;", "  ctx.fillStyle = BG;", "draw: a faint context stays faint")
each("  ctx.fillStyle = BG;", [("BG", "INK", "draw: a bright ground")])
each("  ctx.fillRect(0, 0, W, H);", [("W, H", "W, H - 1", "draw: the canvas is not cleared to its edge"), ("  ctx.fillRect(0, 0, W, H);", "", "draw: the canvas is not cleared")])
each("  ctx.textBaseline = 'alphabetic';", [("'alphabetic'", "'top'", "draw: text hangs from its line")])
each("    if (alpha <= 0) return;", [("    if (alpha <= 0) return;", "", "fade: a part that is not there is drawn with no strength"), ("alpha <= 0", "alpha < 1", "fade: a part is not drawn while it fades in")])
add("    ctx.globalAlpha = alpha;\n    draw();", "    ctx.globalAlpha = 1;\n    draw();", "fade: a part comes at full strength at once")
add("    draw();\n    ctx.globalAlpha = 1;\n  };", "    draw();\n  };", "fade: the strength is not set back")
each("  const say = (alpha, text, x, y, color) => faded(alpha, () => label_(ctx, text, x, y, color));", [("x, y, color));", "x, y));", "say: every fading text is dim"), ("faded(alpha, () =>", "faded(1, () =>", "say: every fading text is there from the start")])
BA = "  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };"
each(BA, [("ctx.fillRect(x, y, wide, high)", "ctx.fillRect(x, y, high, wide)", "bar: the width and the height are swapped"), ("{ ctx.fillStyle = color; ", "{ ", "bar: a box has the color of what was drawn before"), ("ctx.fillRect(x, y, wide, high)", "ctx.fillRect(x + 1, y, wide, high)", "bar: every box is a point farther right")])
HEAD_D = "  const [one, other] = trace.models;\n  const size = trace.questions;\n  const [[, found], [, more]] = trace.practice.answer;\n  label_(ctx,"
for part, other, what in (("[one, other] = trace.models", "[other, one] = trace.models", "draw: the two models are swapped in the lines"), ("size = trace.questions", "size = trace.wordings", "draw: the wordings are given as the questions"),
                          ("[[, found], [, more]] = trace.practice.answer", "[[, more], [, found]] = trace.practice.answer", "draw: the two counts of the practice variation are swapped"),
                          ("= trace.practice.answer", "= trace.practice.shipped", "draw: the practice variation is drawn as shipped")):
    assert HEAD_D.count(part) == 1, part
    add(HEAD_D, HEAD_D.replace(part, other), what)
TI = "  label_(ctx, `${trace.shipped.ahead} is ahead on the first wording, with ${trace.shipped.text}; over all wordings ${trace.rule.ahead} is ahead, with ${trace.rule.text}`, X_NOTE, 30, INK, 13);"
each(TI, [("`${trace.shipped.ahead} is ahead on", "`${trace.rule.ahead} is ahead on", "heading: the model of the rule on the first wording"), ("with ${trace.shipped.text};", "with ${trace.rule.text};", "heading: the share of the rule on the first wording"),
          ("over all wordings ${trace.rule.ahead}", "over all wordings ${trace.shipped.ahead}", "heading: the model as shipped over all wordings"), ("with ${trace.rule.text}`", "with ${trace.rule.held}`", "heading: the share of held questions"), ("X_NOTE, 30, INK, 13", "X_NOTE, 32, INK, 13", "heading: lower"),
          ("X_NOTE, 30, INK, 13", "X_NOTE, 30, DIM, 13", "heading: dim"), ("X_NOTE, 30, INK, 13", "X_NOTE, 30, INK, 14", "heading: larger"), ("X_NOTE, 30, INK, 13", "X_NOTE + 2, 30, INK, 13", "heading: farther right"), ("is ahead on the first wording", "leads on the first wording", "heading: other words")])
SU = "  label_(ctx, 'the first wording of every question was written by the team, and the others by users', X_NOTE, 50, DIM);"
each(SU, [("written by the team", "made by the team", "second line: other words"), ("X_NOTE, 50, DIM", "X_NOTE, 52, DIM", "second line: lower"), ("X_NOTE, 50, DIM", "X_NOTE, 50, INK", "second line: bright"), ("X_NOTE, 50, DIM", "X_NOTE + 2, 50, DIM", "second line: farther right")])
each("  trace.models.forEach((model, at) => {", [("trace.models.forEach(", "trace.models.slice(0, 1).forEach(", "tables: only the first table is drawn"), ("trace.models.forEach(", "trace.models.slice(1).forEach(", "tables: the second table is drawn at the left and alone")])
each("    const x = baseX(at);", [("baseX(at)", "baseX(0)", "tables: both tables begin at the left")])
NA = "    label_(ctx, `model ${model.name}`, x, ROWS.name, INK);"
each(NA, [("`model ${model.name}`", "`Model ${model.name}`", "tables: a capital letter in the name"), ("x, ROWS.name, INK", "x, ROWS.name", "tables: a dim name"), ("x, ROWS.name, INK", "x, ROWS.head, INK", "tables: the name stands on the headings"), ("x, ROWS.name, INK", "x + 2, ROWS.name, INK", "tables: the name is farther right"),
          ("${model.name}", "${trace.models[0].name}", "tables: both tables have the first name")])
each("    label_(ctx, 'no.', x, ROWS.head);", [("'no.'", "'no'", "tables: the heading of the numbers has no point"), ("x, ROWS.head", "x, ROWS.name", "tables: the heading of the numbers stands on the name"), ("x, ROWS.head", "x + 2, ROWS.head", "tables: the heading of the numbers is farther right"),
                                              ("ROWS.head);", "ROWS.head, INK);", "tables: the heading of the numbers is bright")])
each("    label_(ctx, 'first', markX(at, 0), ROWS.head);", [("'first'", "'1'", "tables: the first wording has a number as its heading"), ("markX(at, 0)", "markX(at, 1)", "tables: the heading of the first wording stands a column farther right"), ("ROWS.head);", "ROWS.head, INK);", "tables: the heading of the first wording is bright"),
                                                           ("markX(at, 0), ROWS.head", "markX(at, 0), ROWS.name", "tables: the heading of the first wording stands on the name")])
FO = "    for (let wording = 1; wording <= scene.columns; wording += 1) label_(ctx, String(wording + 1), markX(at, wording), ROWS.head);"
each(FO, [("let wording = 1;", "let wording = 0;", "tables: the first wording has a second heading"), ("wording <= scene.columns", "wording < scene.columns", "tables: the last wording has no heading"), ("String(wording + 1)", "String(wording)", "tables: the headings of the wordings count from one too low"),
          ("markX(at, wording), ROWS.head", "markX(at, wording - 1), ROWS.head", "tables: the headings of the wordings stand a column too far left"), ("wording <= scene.columns", "wording <= trace.wordings - 1", "tables: the headings of the wordings are there from the start"),
          ("ROWS.head);", "ROWS.head, INK);", "tables: the headings of the wordings are bright")])
EV = "    if (scene.told > 0) label_(ctx, 'every', x + ROWS.held, ROWS.head);"
each(EV, [("if (scene.told > 0) ", "", "tables: the heading of the held questions is there from the start"), ("scene.told > 0", "scene.told > 1", "tables: the heading of the held questions comes with the second question"), ("'every'", "'all'", "tables: another heading for the held questions"),
          ("x + ROWS.held, ROWS.head", "x + ROWS.held + 2, ROWS.head", "tables: the heading of the held questions is farther right"), ("ROWS.head);", "ROWS.head, GREEN);", "tables: the heading of the held questions is green")])
each("    model.marks.slice(0, scene.rows).forEach((row, place) => {", [("model.marks.slice(0, scene.rows)", "model.marks", "tables: every question is there from the start"), ("scene.rows)", "scene.rows + 1)", "tables: a question too many is drawn"), ("model.marks.slice(", "trace.models[0].marks.slice(", "tables: both tables show the marks of the first model")])
each("      const y = rowY(place);", [("rowY(place)", "rowY(place + 1)", "tables: every question is drawn a line lower")])
each("      const held = row.every((mark) => mark === 1);", [("row.every(", "row.some(", "tables: a question is drawn as held when one wording is answered"), ("mark === 1", "mark === 0", "tables: a question is drawn as held when no wording is answered")])
each("      label_(ctx, String(place + 1), x, y);", [("String(place + 1)", "String(place)", "tables: the numbers are drawn from zero"), ("x, y);", "x + 2, y);", "tables: the numbers are farther right"), ("x, y);", "x, y, INK);", "tables: the numbers are bright")])
MK = "      row.slice(0, scene.columns + 1).forEach((mark, wording) => label_(ctx, String(mark), markX(at, wording), y, mark === 1 ? INK : DIM));"
each(MK, [("row.slice(0, scene.columns + 1)", "row.slice(0, scene.columns)", "tables: a wording too few is drawn"), ("row.slice(0, scene.columns + 1)", "row", "tables: every wording is there from the start"), ("String(mark)", "String(1 - mark)", "tables: the marks are turned around"),
          ("markX(at, wording), y, mark", "markX(at, wording) + 2, y, mark", "tables: the marks are farther right"), ("mark === 1 ? INK : DIM", "mark === 1 ? DIM : INK", "tables: a wrong answer is bright"), ("mark === 1 ? INK : DIM", "INK", "tables: every mark is bright"),
          ("mark === 1 ? INK : DIM", "mark === 1 ? GREEN : DIM", "tables: a right answer is green"), ("String(mark)", "(mark === 1 ? 'yes' : 'no')", "tables: the marks are words")])
each("      if (place >= scene.told) return;", [("      if (place >= scene.told) return;", "", "tables: every question is told from the start"), ("place >= scene.told", "place > scene.told", "tables: a question too many is told"), ("place >= scene.told", "place >= scene.told - 1", "tables: a question too few is told")])
each("      if (held) {", [("if (held)", "if (!held)", "tables: the questions that are not held are told as held")])
HL = "        label_(ctx, 'held', x + ROWS.held, y, GREEN);"
each(HL, [("'held'", "'holds'", "tables: another word for a held question"), ("y, GREEN", "y, RED", "tables: a held question is red"), ("x + ROWS.held, y,", "x + ROWS.held + 2, y,", "tables: the word held is farther right"), ("x + ROWS.held, y,", "x + ROWS.held, y + 1,", "tables: the word held is lower")])
HB = "        bar(x + ROWS.held - ROWS.boxLeft, y - ROWS.boxUp, ROWS.box, ROWS.box, GREEN);"
each(HB, [("- ROWS.boxLeft", "+ ROWS.boxLeft", "tables: the green box stands on the word"), ("y - ROWS.boxUp", "y", "tables: the green box stands under the line"), ("ROWS.box, GREEN", "ROWS.box, RED", "tables: the box of a held question is red"),
          ("ROWS.box, ROWS.box,", "ROWS.box + 1, ROWS.box,", "tables: the green box is wider"), ("ROWS.box, ROWS.box,", "ROWS.box, ROWS.box + 1,", "tables: the green box is higher"), (HB, "", "tables: a held question has no box")])
RB = "      } else if (row[0] === 1) bar(markX(at, 0) - ROWS.boxLeft, y - ROWS.boxUp, ROWS.box, ROWS.box, RED);"
each(RB, [("row[0] === 1", "row[0] === 0", "tables: a red box before a first wording that is wrong"), ("} else if (row[0] === 1) bar(", "} else bar(", "tables: a red box before every question that is not held"), ("row[0] === 1", "row.some((mark) => mark === 1)", "tables: a red box when any wording is right"),
          ("markX(at, 0) - ROWS.boxLeft", "markX(at, 1) - ROWS.boxLeft", "tables: the red box stands before the second wording"), ("y - ROWS.boxUp", "y", "tables: the red box stands under the line"), ("ROWS.box, RED", "ROWS.box, GREEN", "tables: the box before a lucky first wording is green"),
          ("ROWS.box, ROWS.box,", "ROWS.box + 1, ROWS.box,", "tables: the red box is wider"), ("ROWS.box, ROWS.box,", "ROWS.box, ROWS.box + 1,", "tables: the red box is higher"), ("- ROWS.boxLeft", "- ROWS.boxLeft - 1", "tables: the red box is farther left"),
          (" else if (row[0] === 1) bar(markX(at, 0) - ROWS.boxLeft, y - ROWS.boxUp, ROWS.box, ROWS.box, RED);", "", "tables: no red box")])
L1 = "  say(scene.firstLine, `on the first wording ${one.name} answers ${one.counts.first} of ${size} questions and ${other.name} ${other.counts.first}`, X_NOTE, LINES.first, INK);"
each(L1, [("say(scene.firstLine,", "say(scene.ruleLine,", "lines: the counts of the first wording come with the rule"), ("say(scene.firstLine,", "say(1,", "lines: the counts of the first wording are there from the start"), ("answers ${one.counts.first} of", "answers ${one.counts.held} of", "lines: the held questions of the first model on the first wording"),
          ("${other.name} ${other.counts.first}`", "${other.name} ${other.counts.held}`", "lines: the held questions of the second model on the first wording"), ("of ${size} questions", "of ${one.counts.asked} questions", "lines: the answers as the questions on the first wording"),
          ("X_NOTE, LINES.first, INK", "X_NOTE, LINES.rule, INK", "lines: the counts of the first wording stand on the line of the rule"), ("X_NOTE, LINES.first, INK", "X_NOTE, LINES.first, DIM", "lines: the counts of the first wording are dim"),
          ("X_NOTE, LINES.first, INK", "X_NOTE + 2, LINES.first, INK", "lines: the counts of the first wording are farther right"), ("on the first wording ${one.name} answers", "in the first wording ${one.name} answers", "lines: other words for the first wording")])
L2 = "  say(scene.ruleLine, `over all wordings ${one.name} has ${one.counts.right} of ${one.counts.asked} answers right and ${other.name} ${other.counts.right}; ${one.name} holds ${one.counts.held} of ${size} questions and ${other.name} ${other.counts.held}`, X_NOTE, LINES.rule, GREEN);"
each(L2, [("say(scene.ruleLine,", "say(scene.firstLine,", "lines: the counts of the rule come with the first wording"), ("has ${one.counts.right} of", "has ${one.counts.first} of", "lines: the first wordings of the first model over all"), ("of ${one.counts.asked} answers", "of ${size} answers", "lines: the questions as the answers over all"),
          ("${other.name} ${other.counts.right};", "${other.name} ${other.counts.first};", "lines: the first wordings of the second model over all"), ("holds ${one.counts.held} of", "holds ${one.counts.first} of", "lines: the first wordings of the first model as held"),
          ("${other.name} ${other.counts.held}`", "${other.name} ${other.counts.right}`", "lines: the right answers of the second model as held"), ("X_NOTE, LINES.rule, GREEN", "X_NOTE, LINES.rule, INK", "lines: the counts of the rule are not green"),
          ("X_NOTE, LINES.rule, GREEN", "X_NOTE, LINES.first, GREEN", "lines: the counts of the rule stand on the line of the first wording"), ("X_NOTE, LINES.rule, GREEN", "X_NOTE + 2, LINES.rule, GREEN", "lines: the counts of the rule are farther right"),
          ("answers right and", "right answers and", "lines: other words for the rule")])
P1 = "  say(scene.practiceLine, 'practice: as shipped no question is named', X_NOTE, 342, AMBER);"
each(P1, [("say(scene.practiceLine,", "say(scene.practiceResult,", "practice: the first line comes with the result"), ("no question is named", "no question is given", "practice: other words as shipped"), ("X_NOTE, 342, AMBER", "X_NOTE, 344, AMBER", "practice: the first line is lower"),
          ("X_NOTE, 342, AMBER", "X_NOTE, 342, RED", "practice: the first line is red"), ("X_NOTE, 342, AMBER", "X_NOTE + 2, 342, AMBER", "practice: the first line is farther right")])
P2 = "  say(scene.practiceLine, `practice: with the answer ${some(found.length, 'question', 'questions')} of ${one.name} and ${more.length} of ${other.name} depend on the wording`, X_NOTE, 364, AMBER);"
each(P2, [("say(scene.practiceLine,", "say(scene.practiceResult,", "practice: the second line comes with the result"), ("some(found.length,", "some(more.length,", "practice: the count of the second model twice"), ("'question', 'questions'", "'questions', 'questions'", "practice: one questions"),
          ("and ${more.length} of", "and ${found.length} of", "practice: the count of the first model twice"), ("of ${one.name} and", "of ${other.name} and", "practice: the name of the second model twice"), ("X_NOTE, 364, AMBER", "X_NOTE, 366, AMBER", "practice: the second line is lower"),
          ("X_NOTE, 364, AMBER", "X_NOTE, 364, GREEN", "practice: the second line is green"), ("depend on the wording", "hang on the wording", "practice: other words with the answer"), ("X_NOTE, 364, AMBER", "X_NOTE + 2, 364, AMBER", "practice: the second line is farther right")])
R1 = "  say(scene.oldResult, `as shipped: ${trace.shipped.ahead} is ahead, with ${trace.shipped.text} on the first wording`, X_NOTE, 386, RED);"
each(R1, [("say(scene.oldResult,", "say(scene.newResult,", "results: the result as shipped comes with that of the rule"), ("as shipped: ${trace.shipped.ahead}", "as shipped: ${trace.rule.ahead}", "results: as shipped the model of the rule"), ("with ${trace.shipped.text} on", "with ${trace.rule.text} on", "results: as shipped the share of the rule"),
          ("X_NOTE, 386, RED", "X_NOTE, 388, RED", "results: the result as shipped is lower"), ("X_NOTE, 386, RED", "X_NOTE, 386, GREEN", "results: the result as shipped is green"), ("X_NOTE, 386, RED", "X_NOTE + 2, 386, RED", "results: the result as shipped is farther right"),
          ("on the first wording`", "in the first wording`", "results: other words as shipped")])
R2 = "  say(scene.newResult, `with the rule: ${trace.rule.ahead} is ahead, with ${trace.rule.text} over all wordings, and holds ${trace.rule.held} of the questions in every wording`, X_NOTE, 404, GREEN);"
each(R2, [("say(scene.newResult,", "say(scene.oldResult,", "results: the result of the rule comes with that as shipped"), ("with the rule: ${trace.rule.ahead}", "with the rule: ${trace.shipped.ahead}", "results: with the rule the model as shipped"), ("with ${trace.rule.text} over", "with ${trace.rule.held} over", "results: the share of held questions over all"),
          ("holds ${trace.rule.held} of", "holds ${trace.rule.text} of", "results: the share over all as held"), ("X_NOTE, 404, GREEN", "X_NOTE, 406, GREEN", "results: the result of the rule is lower"), ("X_NOTE, 404, GREEN", "X_NOTE, 404, RED", "results: the result of the rule is red"),
          ("X_NOTE, 404, GREEN", "X_NOTE + 2, 404, GREEN", "results: the result of the rule is farther right"), ("in every wording`", "in each wording`", "results: other words for the rule")])
R3 = "  say(scene.practiceResult, 'practice: the questions that depend on the wording are the ones to look at', X_NOTE, 422, AMBER);"
each(R3, [("say(scene.practiceResult,", "say(scene.practiceLine,", "results: the practice result comes with the practice lines"), ("are the ones to look at", "are the ones to read", "results: other words for the practice variation"), ("X_NOTE, 422, AMBER", "X_NOTE, 424, AMBER", "results: the practice result is lower"),
          ("X_NOTE, 422, AMBER", "X_NOTE, 422, GREEN", "results: the practice result is green"), ("X_NOTE, 422, AMBER", "X_NOTE + 2, 422, AMBER", "results: the practice result is farther right")])

# ---------------------------------------------------------------- the key
each("  bar(30, 446, 18, 2, RED);", [("bar(30,", "bar(32,", "key: the red mark is farther right"), ("446,", "448,", "key: the red mark is lower"), ("18, 2,", "20, 2,", "key: the red mark is longer"), ("18, 2,", "18, 3,", "key: the red mark is thicker"), ("RED", "GREEN", "key: the first mark is green")])
each("  label_(ctx, 'as shipped: the first wording', 55, 451);", [("the first wording", "the wording of the team", "key: other words for what shipped"), ("55, 451", "57, 451", "key: the first label is farther right"), ("55, 451", "55, 453", "key: the first label is lower")])
each("  bar(330, 446, 18, 2, GREEN);", [("bar(330,", "bar(332,", "key: the green mark is farther right"), ("446,", "448,", "key: the green mark is lower"), ("18, 2,", "20, 2,", "key: the green mark is longer"), ("GREEN", "RED", "key: the second mark is red")])
each("  label_(ctx, 'the rule: every wording', 355, 451);", [("every wording", "all wordings", "key: other words for the rule"), ("355, 451", "357, 451", "key: the second label is farther right"), ("355, 451", "355, 453", "key: the second label is lower")])
each("  bar(778, 446, 18, 2, AMBER);", [("bar(778,", "bar(780,", "key: the amber mark is farther right"), ("446,", "448,", "key: the amber mark is lower"), ("18, 2,", "18, 3,", "key: the amber mark is thicker"), ("AMBER", "GREEN", "key: the third mark is green")])
each("  label_(ctx, 'practice', 803, 451);", [("'practice'", "'the practice'", "key: other words for the practice variation"), ("803, 451", "805, 451", "key: the third label is farther right"), ("803, 451", "803, 453", "key: the third label is lower")])

ERRORS = E

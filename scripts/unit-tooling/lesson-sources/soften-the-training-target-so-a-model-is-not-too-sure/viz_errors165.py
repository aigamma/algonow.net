"""Deliberate errors for the model of the figure of lesson 165: each is one change of the text of
softTargetModel.js that the figure tests must notice. An entry is (old, new, what)."""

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
add("const sum = (values) => values.reduce((total, value) => total + value, 0);", "const sum = (values) => values.reduce((total, value) => total + value, 1);", "sum: one too many")
add("  if (scores.length === 0) throw named('ValueError', 'no score');\n", "", "softmax: no score at all gives no error")
add("  if (scores.length === 0) throw named('ValueError', 'no score');", "  if (scores.length === 0) throw named('IndexError', 'no score');", "softmax: no score at all has the name of another error")
add("  const top = Math.max(...scores);", "  const top = Math.min(...scores);", "softmax: the smallest score is taken off")
add("  const top = Math.max(...scores);", "  const top = 0;", "softmax: nothing is taken off the scores")
SM = "  const raised = scores.map((score) => Math.exp(score - top));"
each(SM, [("Math.exp(score - top)", "Math.exp(top - score)", "softmax: the lowest score gets the largest share"), ("Math.exp(score - top)", "2 ** (score - top)", "softmax: two is raised"), ("Math.exp(score - top)", "score - top + 1", "softmax: nothing is raised")])
add("  const total = sum(raised);\n  return raised.map((value) => value / total);", "  const total = Math.max(...raised);\n  return raised.map((value) => value / total);", "softmax: divided by the largest and not by the sum")
add("  const total = sum(raised);\n  return raised.map((value) => value / total);", "  const total = sum(raised);\n  return raised.map((value) => value / raised.length);", "softmax: divided by the number of classes")
T1 = "  if (!(label >= 0 && label < classes)) throw named('ValueError', `label ${label} is none of ${classes} classes`);\n  if (!(soft >= 0 && soft <= 1)) throw named('ValueError', `a soft share of ${soft} is no share`);\n  const wanted = Array(classes).fill(soft / classes);"
each(T1, [("  if (!(label >= 0 && label < classes)) throw named('ValueError', `label ${label} is none of ${classes} classes`);\n", "", "target: a label that is none of the classes is taken"), ("label >= 0 && label < classes", "label < classes", "target: a label below zero is taken"),
          ("label >= 0 && label < classes", "label >= 0 && label <= classes", "target: a label one past the last class is taken"), ("named('ValueError', `label ${label} is none", "named('IndexError', `label ${label} is none", "target: a label that is none has the name of another error"),
          ("`label ${label} is none of ${classes} classes`", "`label ${classes} is none of ${label} classes`", "target: the message has its two numbers the other way round"),
          ("  if (!(soft >= 0 && soft <= 1)) throw named('ValueError', `a soft share of ${soft} is no share`);\n", "", "target: a soft share that is none is taken"), ("soft >= 0 && soft <= 1", "soft >= 0 && soft < 1", "target: a soft share of all is refused"),
          ("soft >= 0 && soft <= 1", "soft > 0 && soft <= 1", "target: no soft share at all is refused"), ("soft >= 0 && soft <= 1", "soft <= 1", "target: a soft share below nothing is taken"), ("`a soft share of ${soft} is no share`", "`a soft share of ${soft} is too large`", "target: a share that is none has other words"),
          ("named('ValueError', `a soft share", "named('RangeError', `a soft share", "target: a share that is none has the name of another error"), ("fill(soft / classes)", "fill(soft / (classes - 1))", "target: the soft share is divided by the other classes alone"),
          ("fill(soft / classes)", "fill(soft)", "target: every class gets the whole soft share")])
add("  const wanted = Array(classes).fill(soft / classes);\n  wanted[label] += 1 - soft;", "  const wanted = Array(classes).fill(soft / classes);\n  wanted[label] = 1 - soft;", "target: the label loses its even share")
add("  const wanted = Array(classes).fill(soft / classes);\n  wanted[label] += 1 - soft;", "  const wanted = Array(classes).fill(soft / classes);\n  wanted[0] += 1 - soft;", "target: the first class gets the rest whatever the label")
add("  const wanted = Array(classes).fill(soft / classes);\n  wanted[label] += 1 - soft;", "  const wanted = Array(classes).fill(soft / classes);\n  wanted[label] += 1;", "target: the label gets all on top of its even share")
add("export function target(label, classes, soft = 0) {", "export function target(label, classes, soft = 0.1) {", "target: a soft share of a tenth is the default")
L1 = "  if (said.length !== wanted.length) throw named('ValueError', 'what is said and what is wanted have other lengths');"
add(L1 + "\n", "", "loss: lists of unequal length have a loss")
each(L1, [("'ValueError'", "'RangeError'", "loss: lists of unequal length have the name of another error"), ("said.length !== wanted.length", "said.length < wanted.length", "loss: a longer list of what is said is cut")])
add("    if (wanted[place] > 0) {", "    if (wanted[place] >= 0) {", "loss: a class that is not wanted is not passed over")
add("    if (wanted[place] > 0) {", "    if (wanted[place] > 0.5) {", "loss: a class that is wanted a little is passed over")
L2 = "      if (!(said[place] > 0)) throw named('ValueError', 'no logarithm of nothing');"
add(L2 + "\n", "", "loss: a share of nothing where something is wanted has a loss without end")
each(L2, [("'ValueError'", "'ZeroDivisionError'", "loss: a share of nothing has the name of another error"), ("!(said[place] > 0)", "said[place] === 0", "loss: a share below nothing has a loss that is no number")])
L3 = "      total -= wanted[place] * Math.log(said[place]);"
each(L3, [("total -=", "total +=", "loss: the loss is below nothing"), ("wanted[place] * Math.log(said[place])", "Math.log(said[place])", "loss: every class counts in full"), ("Math.log(said[place])", "Math.log(wanted[place])", "loss: the target is held against itself"),
          ("Math.log(said[place])", "Math.log2(said[place])", "loss: another logarithm"), ("total -= wanted[place]", "total = -wanted[place]", "loss: only the last class counts")])
S1 = "  if (classes === 1) throw named('ZeroDivisionError', 'one class has no other');"
add(S1 + "\n", "", "saying: one class alone gives a share that is no number")
each(S1, [("'ZeroDivisionError'", "'ValueError'", "saying: one class alone has the name of another error")])
S2 = "  const said = Array(classes).fill((1 - sure) / (classes - 1));"
each(S2, [("(1 - sure) / (classes - 1)", "(1 - sure) / classes", "saying: the rest is divided among all classes"), ("(1 - sure) / (classes - 1)", "sure / (classes - 1)", "saying: the others share what the label has")])
S3 = "  if (!(label >= -classes && label < classes)) throw named('IndexError', `no place ${label} among ${classes}`);"
add(S3 + "\n", "", "saying: a label that is no place is taken")
each(S3, [("label >= -classes && ", "", "saying: a label far below zero is taken"), ("'IndexError'", "'ValueError'", "saying: a label that is no place has the name of another error"), ("label < classes", "label <= classes", "saying: a label one past the end is taken")])
S4 = "  said[label < 0 ? label + classes : label] = sure;"
each(S4, [("label < 0 ? label + classes : label", "label", "saying: a label below zero does not count from the end"), ("label < 0 ? label + classes : label", "0", "saying: the first class is the sure one whatever the label"), ("] = sure;", "] += sure;", "saying: the label keeps its part of the rest")])
TR = "    wanted.forEach((want, place) => { scores[place] -= rate * (said[place] - want); });"
each(TR, [("scores[place] -= rate", "scores[place] += rate", "trained: the scores move away from the target"), ("rate * (said[place] - want)", "(said[place] - want)", "trained: the size of a step is not looked at"), ("rate * (said[place] - want)", "rate * said[place] - want", "trained: the size of a step counts for what is said alone"),
          ("rate * (said[place] - want)", "rate * (said[place] - want) / wanted.length", "trained: a step is divided by the number of classes"), ("scores[place] -= rate", "scores[place] = -rate", "trained: a score is set and not moved")])
add("  for (let step = 0; step < steps; step += 1) {\n    const said = softmax(scores);", "  for (let step = 0; step <= steps; step += 1) {\n    const said = softmax(scores);", "trained: one step too many")
add("  for (let step = 0; step < steps; step += 1) {\n    const said = softmax(scores);", "  for (let step = 1; step < steps; step += 1) {\n    const said = softmax(scores);", "trained: one step too few")
add("  const scores = Array(wanted.length).fill(0);", "  const scores = Array(wanted.length).fill(1);", "trained: the scores start at one")
add("export const evenTarget = (label, counts, soft = 0) => target(label, counts.length, soft);", "export const evenTarget = (label, counts, soft = 0) => target(label, counts.length);", "even target: the soft share is not looked at")
add("export const evenTarget = (label, counts, soft = 0) => target(label, counts.length, soft);", "export const evenTarget = (label, counts, soft = 0) => target(label, counts.length - 1, soft);", "even target: one class too few")
H1 = "  if (!(label >= 0 && label < counts.length)) throw named('ValueError', `label ${label} is none of ${counts.length} classes`);"
add(H1 + "\n", "", "share target: a label that is none of the classes is taken")
each(H1, [("label >= 0 && ", "", "share target: a label below zero is taken"), ("'ValueError'", "'IndexError'", "share target: a label that is none has the name of another error"), ("is none of ${counts.length} classes", "is no class", "share target: a label that is none has other words")])
H2 = "  const total = sum(counts);\n  if (total <= 0) throw named('ValueError', 'no class has a ticket');"
each(H2, [("\n  if (total <= 0) throw named('ValueError', 'no class has a ticket');", "", "share target: tickets of no class give shares that are no numbers"), ("total <= 0", "total < 0", "share target: tickets of no class are not refused"),
          ("'ValueError', 'no class has a ticket'", "'ZeroDivisionError', 'no class has a ticket'", "share target: tickets of no class have the name of another error"), ("'no class has a ticket'", "'no tickets'", "share target: tickets of no class have other words"),
          ("const total = sum(counts);", "const total = 1000;", "share target: the number of tickets is known by heart")])
H3 = "  const wanted = counts.map((count) => soft * count / total);"
each(H3, [("soft * count / total", "soft / counts.length", "share target: the soft share is spread evenly"), ("soft * count / total", "soft * count", "share target: a count is not divided by the tickets"), ("soft * count / total", "count / total", "share target: every class gets its whole share")])
add("  const wanted = counts.map((count) => soft * count / total);\n  wanted[label] += 1 - soft;", "  const wanted = counts.map((count) => soft * count / total);\n  wanted[label] = 1 - soft;", "share target: the label loses its share of the soft part")
add("  const wanted = counts.map((count) => soft * count / total);\n  wanted[label] += 1 - soft;", "  const wanted = counts.map((count) => soft * count / total);\n  wanted[wanted.length - 1] += 1 - soft;", "share target: the last class gets the rest whatever the label")
add("export function shareTarget(label, counts, soft = 0) {\n  if (!(label >= 0 && label < counts.length)) throw named('ValueError', `label ${label} is none of ${counts.length} classes`);\n  if (!(soft >= 0 && soft <= 1)) throw named('ValueError', `a soft share of ${soft} is no share`);",
    "export function shareTarget(label, counts, soft = 0) {\n  if (!(label >= 0 && label < counts.length)) throw named('ValueError', `label ${label} is none of ${counts.length} classes`);", "share target: a soft share that is none is taken")
M1 = "      if (sum(counts) === 0) throw named('ZeroDivisionError', 'no ticket to divide by');"
add(M1 + "\n", "", "mean target: tickets of no class give a mean that is no number")
each(M1, [("'ZeroDivisionError'", "'ValueError'", "mean target: tickets of no class have the name of another error")])
M2 = "      mean[place] += want * count / sum(counts);"
each(M2, [("want * count / sum(counts)", "want / counts.length", "mean target: every class counts alike"), ("want * count / sum(counts)", "want * count", "mean target: the mean is not divided by the tickets"), ("mean[place] +=", "mean[place] =", "mean target: the mean is what the last class adds")])
add("    targetOf(label, counts, soft).forEach((want, place) => {", "    targetOf(label, counts).forEach((want, place) => {", "mean target: the mean is of targets without a soft share")
add("export const nine = (value) => Number(value.toPrecision(9));", "export const nine = (value) => Number(value.toPrecision(8));", "nine: a number is kept to eight digits")
add("export const nine = (value) => Number(value.toPrecision(9));", "export const nine = (value) => Number(value.toFixed(9));", "nine: a number is kept to nine decimals")
add("const lengthOf = (text) => [...text].length;", "const lengthOf = (text) => text.length;", "length: a text is as long as JavaScript counts it")
ROOM = "export const ROOM = { classes: 4, name: 8, soft: [0.01, 0.15], sure: 6, steps: 4, count: 99999, rate: 1, gaps: 101, gap: 10 };"
each(ROOM, [("classes: 4", "classes: 5", "room: five classes"), ("classes: 4", "classes: 3", "room: three classes"), ("name: 8", "name: 9", "room: a name of nine characters"), ("name: 8", "name: 7", "room: a name of seven characters"), ("soft: [0.01, 0.15]", "soft: [0.001, 0.15]", "room: a soft share of a thousandth"),
            ("soft: [0.01, 0.15]", "soft: [0.02, 0.15]", "room: no soft share of a hundredth"), ("soft: [0.01, 0.15]", "soft: [0.01, 0.2]", "room: a soft share of a fifth"), ("soft: [0.01, 0.15]", "soft: [0.01, 0.14]", "room: no soft share of 0.15"), ("sure: 6", "sure: 7", "room: seven shares"),
            ("sure: 6", "sure: 5", "room: five shares"), ("steps: 4", "steps: 5", "room: five numbers of steps"), ("steps: 4", "steps: 3", "room: three numbers of steps"), ("count: 99999", "count: 100000", "room: a hundred thousand steps or tickets"), ("count: 99999", "count: 99998", "room: 99,998 steps or tickets"),
            ("rate: 1", "rate: 2", "room: a step of two"), ("rate: 1,", "rate: 0.9,", "room: no step of one"), ("gaps: 101", "gaps: 102", "room: 102 gaps"), ("gaps: 101", "gaps: 100", "room: 100 gaps"), ("gap: 10 }", "gap: 11 }", "room: a gap of eleven"), ("gap: 10 }", "gap: 9 }", "room: a gap of nine")])

# ---------------------------------------------------------------- the trace
K1 = "  if (classes.length < 2 || classes.length > ROOM.classes || classes.some((name) => lengthOf(name) === 0 || lengthOf(name) > ROOM.name)) throw named('ValueError', `two to ${ROOM.classes} classes, each with a name of ${ROOM.name} characters at most`);"
add(K1 + "\n", "", "trace: any classes are taken")
each(K1, [("classes.length < 2 || ", "", "trace: one class alone is another error"), ("classes.length < 2", "classes.length < 1", "trace: one class alone is taken"), ("classes.length > ROOM.classes || ", "", "trace: five classes are taken"), ("classes.length > ROOM.classes", "classes.length >= ROOM.classes", "trace: four classes are refused"),
          ("lengthOf(name) === 0 || ", "", "trace: a class without a name is taken"), ("lengthOf(name) > ROOM.name)", "lengthOf(name) >= ROOM.name)", "trace: a name of eight characters is refused"), ("'ValueError'", "'KeyError'", "trace: wrong classes have the name of another error"),
          ("classes, each with a name", "classes with a name", "trace: wrong classes have other words")])
K2 = "  if (!(typeof soft === 'number' && soft >= ROOM.soft[0] && soft <= ROOM.soft[1])) throw named('ValueError', `a soft share from ${ROOM.soft[0]} to ${ROOM.soft[1]}`);"
add(K2 + "\n", "", "trace: any soft share is taken")
each(K2, [("typeof soft === 'number' && ", "", "trace: a soft share that is a text is taken"), ("soft >= ROOM.soft[0] && ", "", "trace: a soft share of nothing is taken"), (" && soft <= ROOM.soft[1]", "", "trace: a soft share of 0.16 is taken"), ("soft >= ROOM.soft[0]", "soft > ROOM.soft[0]", "trace: a soft share of 0.01 is refused"),
          ("soft <= ROOM.soft[1]", "soft < ROOM.soft[1]", "trace: a soft share of 0.15 is refused"), ("'ValueError'", "'RangeError'", "trace: a wrong soft share has the name of another error"), ("a soft share from", "a soft share between", "trace: a wrong soft share has other words")])
K3 = "  if (sure.length < 1 || sure.length > ROOM.sure || sure.some((share) => !(share > 0 && share < 1))) throw named('ValueError', `one to ${ROOM.sure} shares between nothing and all`);"
add(K3 + "\n", "", "trace: any shares are taken")
each(K3, [("sure.length < 1 || ", "", "trace: no share at all is taken"), ("sure.length > ROOM.sure || ", "", "trace: seven shares are taken"), ("sure.length > ROOM.sure", "sure.length >= ROOM.sure", "trace: six shares are refused"), ("share > 0 && ", "", "trace: a share of nothing is taken"),
          (" && share < 1", "", "trace: a share of all is taken"), ("'ValueError'", "'RangeError'", "trace: wrong shares have the name of another error"), ("shares between nothing and all", "shares", "trace: wrong shares have other words")])
K4 = "  if (steps.length < 1 || steps.length > ROOM.steps || steps.some((count, place) => !Number.isInteger(count) || count < 1 || count > ROOM.count || (place > 0 && count <= steps[place - 1]))) {"
each(K4, [("steps.length < 1 || ", "", "trace: no number of steps is another error"), ("steps.length > ROOM.steps || ", "", "trace: five numbers of steps are taken"), ("steps.length > ROOM.steps", "steps.length >= ROOM.steps", "trace: four numbers of steps are refused"),
          ("!Number.isInteger(count) || ", "", "trace: a number of steps that is not whole is taken"), ("count < 1 || ", "", "trace: no step at all is taken"), ("count > ROOM.count || ", "", "trace: a hundred thousand steps are another error"),
          (" || (place > 0 && count <= steps[place - 1])", "", "trace: numbers of steps that do not grow are taken"), ("count <= steps[place - 1]", "count < steps[place - 1]", "trace: a number of steps twice is taken"), ("count < 1", "count < 2", "trace: one step is refused")])
K4b = "    throw named('ValueError', `one to ${ROOM.steps} numbers of steps, each a whole number up to ${ROOM.count} and larger than the one before`);"
each(K4b, [("'ValueError'", "'RangeError'", "trace: wrong numbers of steps have the name of another error"), ("and larger than the one before", "and more than the one before", "trace: wrong numbers of steps have other words")])
K5 = "  if (!(typeof rate === 'number' && rate > 0 && rate <= ROOM.rate)) throw named('ValueError', `a step of training above nothing and of ${ROOM.rate} at most`);"
add(K5 + "\n", "", "trace: any size of a step is taken")
each(K5, [("typeof rate === 'number' && ", "", "trace: a size of a step that is a text is taken"), ("rate > 0 && ", "", "trace: a step of nothing is taken"), (" && rate <= ROOM.rate", "", "trace: a step of 1.5 is taken"), ("rate <= ROOM.rate", "rate < ROOM.rate", "trace: a step of one is refused"),
          ("'ValueError'", "'RangeError'", "trace: a wrong size of a step has the name of another error"), ("above nothing and of", "of", "trace: a wrong size of a step has other words")])
K6 = "  if (gaps.length < 2 || gaps.length > ROOM.gaps || gaps[0] !== 0 || gaps.some((gap, place) => !(gap <= ROOM.gap) || (place > 0 && !(gap > gaps[place - 1])))) throw named('ValueError', `two to ${ROOM.gaps} gaps that grow from 0 to ${ROOM.gap} at most`);"
add(K6 + "\n", "", "trace: any gaps are taken")
each(K6, [("gaps.length < 2 || ", "", "trace: one gap alone is taken"), ("gaps.length > ROOM.gaps || ", "", "trace: 102 gaps are taken"), ("gaps.length > ROOM.gaps", "gaps.length >= ROOM.gaps", "trace: 101 gaps are refused"), ("gaps[0] !== 0 || ", "", "trace: gaps that do not start at nothing are taken"),
          ("!(gap <= ROOM.gap) || ", "", "trace: a gap beyond ten is taken"), (" || (place > 0 && !(gap > gaps[place - 1]))", "", "trace: gaps that do not grow are taken"), ("!(gap > gaps[place - 1])", "!(gap >= gaps[place - 1])", "trace: a gap twice is taken"),
          ("'ValueError'", "'RangeError'", "trace: wrong gaps have the name of another error"), ("gaps that grow from 0", "gaps from 0", "trace: wrong gaps have other words")])
K7 = "  if (tickets.length !== classes.length || tickets.some((count) => !Number.isInteger(count) || count < 0 || count > ROOM.count)) throw named('ValueError', `a whole number of tickets for each class, ${ROOM.count} at most`);"
add(K7 + "\n", "", "trace: any tickets are taken")
each(K7, [("tickets.length !== classes.length || ", "", "trace: tickets for three of four classes are taken"), ("!Number.isInteger(count) || ", "", "trace: tickets that are not whole are taken"), ("count < 0 || ", "", "trace: fewer than no tickets are taken"),
          (" || count > ROOM.count", "", "trace: a hundred thousand tickets are taken"), ("count < 0", "count < 1", "trace: a class without a ticket is refused"), ("'ValueError'", "'RangeError'", "trace: wrong tickets have the name of another error"),
          ("a whole number of tickets for each class", "a number of tickets for each class", "trace: wrong tickets have other words")])
add("  const hard = target(0, classes.length);", "  const hard = target(0, classes.length, soft / 2);", "trace: the target as shipped has a soft share too")
add("  const hard = target(0, classes.length);", "  const hard = target(1, classes.length);", "trace: the target as shipped is that of another class")
add("  const softened = target(0, classes.length, soft);", "  const softened = target(0, classes.length, 2 * soft);", "trace: the softened target has twice the soft share")
add("  const softened = target(0, classes.length, soft);", "  const softened = target(0, classes.length);", "trace: the softened target is the one as shipped")
TB = "  const table = sure.map((share) => { const said = saying(share, 0, classes.length); return { sure: share, shipped: nine(loss(said, hard)), rule: nine(loss(said, softened)) }; });"
each(TB, [("saying(share, 0, classes.length)", "saying(share, 1, classes.length)", "trace: the table is of a model that is sure of another class"), ("shipped: nine(loss(said, hard)), rule: nine(loss(said, softened))", "shipped: nine(loss(said, softened)), rule: nine(loss(said, hard))", "trace: the two losses of the table are swapped"),
          ("sure: share,", "sure: 1 - share,", "trace: the table tells what is left for the other classes"), ("shipped: nine(loss(said, hard))", "shipped: loss(said, hard)", "trace: a loss of the table is kept whole")])
CV = "  const curve = gaps.map((gap) => { const said = softmax([gap, ...others]); return { gap, shipped: nine(loss(said, hard)), rule: nine(loss(said, softened)) }; });"
each(CV, [("softmax([gap, ...others])", "softmax([gap, gap, ...others.slice(1)])", "trace: two scores stand above the others along the line of gaps"), ("shipped: nine(loss(said, hard)), rule: nine(loss(said, softened))", "shipped: nine(loss(said, softened)), rule: nine(loss(said, hard))", "trace: the two lines of losses are swapped"),
          ("softmax([gap, ...others])", "softmax([2 * gap, ...others])", "trace: the gaps of the line are doubled"), ("rule: nine(loss(said, softened)) }; });", "rule: loss(said, softened) }; });", "trace: a softened loss of the line is kept whole")])
add("  const others = Array(classes.length - 1).fill(0);", "  const others = Array(classes.length).fill(0);", "trace: one class too many along the line of gaps")
add("    const old = trained(hard, count, rate);", "    const old = trained(hard, count, 2 * rate);", "trace: as shipped the steps are twice as large")
add("    const old = trained(hard, count, rate);", "    const old = trained(softened, count, rate);", "trace: the run as shipped is trained against the softened target")
add("    const fresh = trained(softened, count, rate);", "    const fresh = trained(softened, count + 1, rate);", "trace: the softened run has one step more")
add("    const fresh = trained(softened, count, rate);", "    const fresh = trained(hard, count, rate);", "trace: the softened run is trained against the target as shipped")
ST = "    return { steps: count, shipped: nine(softmax(old)[0]), rule: nine(softmax(fresh)[0]), gaps: { shipped: nine(old[0] - old[1]), rule: nine(fresh[0] - fresh[1]) } };"
each(ST, [("shipped: nine(softmax(old)[0]), rule: nine(softmax(fresh)[0])", "shipped: nine(softmax(fresh)[0]), rule: nine(softmax(old)[0])", "trace: how sure the model is both ways is swapped"), ("nine(softmax(old)[0])", "nine(softmax(old)[1])", "trace: the share of another class is told as shipped"),
          ("shipped: nine(old[0] - old[1]), rule: nine(fresh[0] - fresh[1])", "shipped: nine(fresh[0] - fresh[1]), rule: nine(old[0] - old[1])", "trace: the gaps of the two ways are swapped"), ("nine(old[0] - old[1])", "nine(old[0])", "trace: the score of the label is told as the gap"),
          ("steps: count,", "steps: count + 1,", "trace: one step too many is told"), ("nine(fresh[0] - fresh[1])", "fresh[0] - fresh[1]", "trace: the gap of the softened run is kept whole")])
GP = "  if (stepped.some((row) => row.gaps.shipped > ROOM.gap || row.gaps.rule > ROOM.gap)) throw named('ValueError', `a gap of ${ROOM.gap} at most between the scores after the last number of steps`);"
add(GP + "\n", "", "trace: a run that leaves the picture is taken")
each(GP, [("row.gaps.shipped > ROOM.gap || ", "", "trace: the gap as shipped is not looked at"), ("'ValueError'", "'OverflowError'", "trace: a run that leaves the picture has the name of another error"), ("between the scores after", "after", "trace: a run that leaves the picture has other words")])
PR = "  const practiced = { tickets, shares: tickets.map((count) => nine(count / sum(tickets))), shipped: meanTarget(tickets, practice.soft, evenTarget).map(nine), answer: meanTarget(tickets, practice.soft, shareTarget).map(nine),"
each(PR, [("count / sum(tickets)", "count / tickets.length", "trace: the shares of the tickets are divided by the classes"), ("shipped: meanTarget(tickets, practice.soft, evenTarget).map(nine), answer: meanTarget(tickets, practice.soft, shareTarget).map(nine)",
           "shipped: meanTarget(tickets, practice.soft, shareTarget).map(nine), answer: meanTarget(tickets, practice.soft, evenTarget).map(nine)", "trace: the two versions of the practice variation are swapped"),
          ("shipped: meanTarget(tickets, practice.soft, evenTarget)", "shipped: meanTarget(tickets, soft, evenTarget)", "trace: the practice file as shipped has the soft share of the lesson")])
# (No entry gives the mean of the answer another soft share: the mean of its targets is the share of each class whatever the soft share, so no input can tell.)
PR2 = "    first: nine(shareTarget(0, tickets, practice.soft)[0]), last: nine(shareTarget(last, tickets, practice.soft)[last]) };"
each(PR2, [("first: nine(shareTarget(0, tickets, practice.soft)[0])", "first: nine(evenTarget(0, tickets, practice.soft)[0])", "trace: the target of the first class is the even one"), ("last: nine(shareTarget(last, tickets, practice.soft)[last])", "last: nine(shareTarget(last, tickets, practice.soft)[0])", "trace: the share of the first class is told for the last"),
           ("first: nine(shareTarget(0, tickets, practice.soft)[0])", "first: nine(shareTarget(0, tickets, soft)[0])", "trace: the target of the first class has the soft share of the lesson")])
RT = "  return { classes, soft, targets: { shipped: hard, rule: softened.map(nine) }, table, lowest: nine(softened[0]), gap: nine(Math.log(softened[0] / softened[1])), curve, steps: stepped, practice: practiced };"
each(RT, [("targets: { shipped: hard, rule: softened.map(nine) }", "targets: { shipped: softened.map(nine), rule: hard }", "trace: the two targets are swapped"), ("lowest: nine(softened[0])", "lowest: nine(softened[1])", "trace: the share of another class is told as the lowest point"),
          ("gap: nine(Math.log(softened[0] / softened[1]))", "gap: nine(Math.log(softened[0]))", "trace: the gap of the lowest point is the logarithm of the target alone"), ("gap: nine(Math.log(softened[0] / softened[1]))", "gap: nine(softened[0] / softened[1])", "trace: the gap of the lowest point is no logarithm"),
          ("rule: softened.map(nine)", "rule: softened", "trace: the softened target is kept whole")])

# ---------------------------------------------------------------- the timeline and its words
DUR = "const DURATION = { target: 4.2, hard: 4.2, slide: 4.4, soft: 4.4, rest: 4.4, both: 4.2, practice: 4.2 };"
each(DUR, [("target: 4.2", "target: 4.4", "pace: the target takes longer"), ("hard: 4.2", "hard: 4.0", "pace: the loss as shipped is shorter"), ("slide: 4.4", "slide: 4.2", "pace: the slide is shorter"), ("soft: 4.4", "soft: 4.6", "pace: the softened loss takes longer"),
           ("rest: 4.4", "rest: 4.2", "pace: the rest is shorter"), ("both: 4.2", "both: 4.4", "pace: the two results take longer"), ("practice: 4.2", "practice: 2.9", "pace: the practice variation is under three seconds")])
JOINED = "export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);"
each(JOINED, [("items.length < 2", "items.length < 3", "words: two items are run together"), ("join(', ')} and", "join(', ')}, and", "words: a comma before and"), ("items.slice(0, -1)", "items.slice(1, -1)", "words: the first of several items is left out")])
PCT = "export const percent = (share, places = 1) => `${(share * 100).toFixed(places)}%`;"
each(PCT, [("places = 1", "places = 2", "words: a share has two places when none are asked for"), ("toFixed(places)", "toFixed(1)", "words: a share has one place whatever is asked for"), ("(share * 100)", "(share)", "words: a share is not in a hundred"), ("}%`", "} %`", "words: a blank before the sign")])
CNT = "export const counted = (count) => (count < 1000 ? String(count) : `${Math.floor(count / 1000)},${String(count % 1000).padStart(3, '0')}`);"
each(CNT, [("count < 1000 ?", "count <= 1000 ?", "words: a thousand has no comma"), ("padStart(3, '0')", "padStart(2, '0')", "words: the last three digits lose a nought"), ("},${String", "}.${String", "words: a point before the hundreds"), ("Math.floor(count / 1000)", "Math.round(count / 1000)", "words: the thousands are rounded up")])
OTH = "export const othersSaid = (trace) => (trace.classes.length === 2 ? 'the other class' : `each of the ${trace.classes.length - 1} other classes`);"
each(OTH, [("trace.classes.length === 2", "trace.classes.length === 3", "words: one other class is said in the plural"), ("${trace.classes.length - 1} other", "${trace.classes.length} other", "words: one other class too many"), ("'the other class'", "'the others'", "words: one other class has other words")])
TGS = "export const targetSaid = (wanted) => `${wanted[0].toFixed(3)} on the label, ${wanted[1].toFixed(3)} on ${wanted.length === 2 ? 'the other class' : 'each other class'}`;"
each(TGS, [("wanted[0].toFixed(3)", "wanted[0].toFixed(2)", "words: the label of a target has two places"), ("wanted[1].toFixed(3)", "wanted[0].toFixed(3)", "words: the label is said for the other classes"), ("wanted.length === 2", "wanted.length === 4", "words: three other classes are said as one"),
           ("on the label,", "on the label and", "words: a target has other words")])
LSS = "export const lossesSaid = (trace, way) => joined(trace.table.map((row) => `${row[way].toFixed(4)} at ${percent(row.sure)}`));"
each(LSS, [("row[way].toFixed(4)", "row.shipped.toFixed(4)", "words: the softened losses are said as the shipped ones"), ("row[way].toFixed(4)", "row[way].toFixed(3)", "words: a loss has three places"), ("percent(row.sure)", "percent(row.sure, 2)", "words: a share of the table has two places"),
           ("trace.table.map(", "trace.table.slice(1).map(", "words: the first loss is left out")])
STS = "export const stepsSaid = (trace, way) => joined(trace.steps.map((row, place) => `after ${counted(row.steps)} ${row.steps === 1 ? 'step' : 'steps'} ${place === 0 ? 'the model is ' : ''}${percent(row[way], 2)}${place === 0 ? ' sure' : ''}`));"
each(STS, [("row.steps === 1 ? 'step' : 'steps'", "'steps'", "words: one step is said in the plural"), ("percent(row[way], 2)", "percent(row.shipped, 2)", "words: the softened shares are said as the shipped ones"), ("percent(row[way], 2)", "percent(row[way])", "words: a share after some steps has one place"),
           ("counted(row.steps)", "row.steps", "words: a number of steps has no comma"), ("place === 0 ? 'the model is ' : ''", "'the model is '", "words: the model is named after every number of steps"), ("place === 0 ? ' sure' : ''", "''", "words: the word sure is left out")])
B1 = "  push('target', `A ticket of the class ${label}. As shipped its target is all on the label: 1 for ${label}, and 0 for ${othersSaid(trace)}. The loss says how far what the model says is from the target.`);"
each(B1, [("A ticket of the class ${label}.", "A ticket of the class ${trace.classes[1]}.", "caption 1: another class is named"), ("0 for ${othersSaid(trace)}", "0 for the others", "caption 1: the other classes are not counted"), ("1 for ${label}", "0.9 for ${label}", "caption 1: the label is said to get nine tenths as shipped")])
B2 = "  push('hard', `As shipped the loss is lower the surer the model is of the label: ${lossesSaid(trace, 'shipped')}. It has no lowest point.`);"
each(B2, [("${lossesSaid(trace, 'shipped')}", "${lossesSaid(trace, 'rule')}", "caption 2: the softened losses are said as the shipped ones"), ("It has no lowest point.", "It has a lowest point.", "caption 2: the loss as shipped is said to have a lowest point"), ("the loss is lower the surer", "the loss is higher the surer", "caption 2: the loss is said to rise")])
B3 = "  push('slide', `So training has no place to stop: ${stepsSaid(trace, 'shipped')}.`);"
each(B3, [("${stepsSaid(trace, 'shipped')}", "${stepsSaid(trace, 'rule')}", "caption 3: the softened run is said as the shipped one"), ("has no place to stop", "has a place to stop", "caption 3: training is said to stop")])
B4 = "  push('soft', `The rule leaves a share of ${trace.soft} of the target for all the classes: ${targetSaid(trace.targets.rule)}. Against it the loss is lowest when the model is ${percent(trace.lowest)} sure: ${lossesSaid(trace, 'rule')}.`);"
each(B4, [("a share of ${trace.soft} of", "a share of ${trace.lowest} of", "caption 4: the lowest point is said as the soft share"), ("${targetSaid(trace.targets.rule)}", "${targetSaid(trace.targets.shipped)}", "caption 4: the target as shipped is said as the softened one"),
          ("the model is ${percent(trace.lowest)} sure", "the model is ${percent(1 - trace.soft)} sure", "caption 4: the lowest point is said to be all less the soft share"), ("${lossesSaid(trace, 'rule')}", "${lossesSaid(trace, 'shipped')}", "caption 4: the shipped losses are said as the softened ones")])
B5 = "  push('rest', `There training comes to rest: ${stepsSaid(trace, 'rule')}.`);"
each(B5, [("${stepsSaid(trace, 'rule')}", "${stepsSaid(trace, 'shipped')}", "caption 5: the shipped run is said as the softened one"), ("comes to rest", "goes on", "caption 5: training is said to go on")])
B6 = "  push('both', `As shipped a longer run always ends surer, whatever is true of the tickets. With a softened target the model is trained to be ${percent(trace.lowest)} sure and no more, however long the run.`);"
each(B6, [("${percent(trace.lowest)} sure and no more", "${percent(trace.steps[0].rule)} sure and no more", "caption 6: the share after the first steps is said as the limit"), ("a longer run always ends surer", "a longer run ends no surer", "caption 6: a longer run is said to change nothing as shipped")])
B7 = "  push('practice', `Practice variation: the classes are not equally common. The class ${trace.classes[rare]} is ${percent(trace.practice.shares[rare])} of ${counted(sum(trace.practice.tickets))} tickets. Spread evenly, the soft share makes the targets say ${"
each(B7, [("The class ${trace.classes[rare]} is", "The class ${trace.classes[0]} is", "caption 7: the first class is named as the rare one"), ("${percent(trace.practice.shares[rare])} of", "${percent(trace.practice.shares[0])} of", "caption 7: the share of the first class is said"),
          ("${counted(sum(trace.practice.tickets))} tickets", "${counted(trace.practice.tickets[0])} tickets", "caption 7: the tickets of the first class are said as all")])
B7b = "    percent(trace.practice.shipped[rare])} for it on average; spread by the share of each class, ${percent(trace.practice.answer[rare])}.`);"
each(B7b, [("percent(trace.practice.shipped[rare])} for it", "percent(trace.practice.answer[rare])} for it", "caption 7: the answer is said for what ships"), ("${percent(trace.practice.answer[rare])}.`", "${percent(trace.practice.shipped[rare])}.`", "caption 7: what ships is said for the answer")])
add("  const rare = trace.classes.length - 1;\n  push('target',", "  const rare = 0;\n  push('target',", "captions: the first class is taken for the last")
add("  return { beats, duration: t, markers: beats.map((beat) => beat.start) };", "  return { beats, duration: t + 1, markers: beats.map((beat) => beat.start) };", "pace: a second after the last beat")
add("  return { beats, duration: t, markers: beats.map((beat) => beat.start) };", "  return { beats, duration: t, markers: beats.slice(1).map((beat) => beat.start) };", "pace: no marker at the start")
add("  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };", "  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind] + 0.1; };", "pace: a gap between the beats")

# ---------------------------------------------------------------- the scene
add("const clamp01 = (v) => Math.max(0, Math.min(1, v));", "const clamp01 = (v) => Math.min(1, v);", "scene: a part can be less than not there")
add("const clamp01 = (v) => Math.max(0, Math.min(1, v));", "const clamp01 = (v) => Math.max(0, v);", "scene: a part can be more than all there")
add("const ramp = (t, from, duration) => clamp01((t - from) / duration);", "const ramp = (t, from, duration) => clamp01((t - from) * duration);", "scene: a ramp is multiplied by its length")
add("const ramp = (t, from, duration) => clamp01((t - from) / duration);", "const ramp = (t, from, duration) => clamp01(t / duration);", "scene: a ramp begins with its beat")
PLOT = "export const PLOT = { left: 80, right: 820, top: 72, bottom: 226, gaps: 10, losses: 1.4, dot: 2, mark: 7, foot: 3, ticks: [0, 2, 4, 6, 8, 10], heights: [0, 0.5, 1], said: 420 };"
each(PLOT, [("left: 80", "left: 82", "places: the axes begin further right"), ("right: 820", "right: 810", "places: the axis of the gaps is shorter"), ("top: 72", "top: 76", "places: the axis of the loss is shorter"), ("bottom: 226", "bottom: 228", "places: the axis of the gaps is lower"),
            ("gaps: 10", "gaps: 11", "places: the axis has room for a gap of eleven"), ("losses: 1.4", "losses: 1.5", "places: the axis has room for a loss of 1.5"), ("dot: 2", "dot: 3", "places: a dot is larger"), ("mark: 7", "mark: 6", "places: a mark is smaller"), ("foot: 3", "foot: 4", "places: a small mark is larger"),
            ("ticks: [0, 2, 4, 6, 8, 10]", "ticks: [0, 2, 4, 6, 8]", "places: no mark at a gap of ten"), ("ticks: [0, 2, 4, 6, 8, 10]", "ticks: [0, 2, 5, 6, 8, 10]", "places: a mark at a gap of five"), ("heights: [0, 0.5, 1]", "heights: [0, 0.5]", "places: no mark at a loss of one"),
            ("heights: [0, 0.5, 1]", "heights: [0, 0.6, 1]", "places: a mark at a loss of 0.6"), ("said: 420", "said: 430", "places: the targets are said further right")])
TABLE = "export const TABLE = { head: 270, old: 286, fresh: 302, columns: [250, 330, 410, 490] };"
each(TABLE, [("head: 270", "head: 272", "places: the head of the table is lower"), ("old: 286", "old: 284", "places: the shipped line of the table is higher"), ("fresh: 302", "fresh: 304", "places: the softened line of the table is lower"), ("columns: [250, 330, 410, 490]", "columns: [252, 330, 410, 490]", "places: the first column is further right"),
             ("columns: [250, 330, 410, 490]", "columns: [250, 330, 410, 480]", "places: the last column is further left")])
add("export const X_NOTE = 28;", "export const X_NOTE = 30;", "places: the lines of text begin further right")
add("export const xOf = (gap) => PLOT.left + (PLOT.right - PLOT.left) * gap / PLOT.gaps;", "export const xOf = (gap) => PLOT.left + (PLOT.right - PLOT.left) * (gap + 1) / PLOT.gaps;", "places: every gap stands one further right")
add("export const yOf = (height) => PLOT.bottom - (PLOT.bottom - PLOT.top) * height / PLOT.losses;", "export const yOf = (height) => PLOT.top + (PLOT.bottom - PLOT.top) * height / PLOT.losses;", "places: a higher loss stands lower")
GA1 = "  const stops = [0, ...trace.steps.map((row) => row.gaps[way])];"
each(GA1, [("[0, ...trace.steps", "[...trace.steps", "mark: a mark starts at the first number of steps"), ("row.gaps[way]", "row.gaps.shipped", "mark: the softened mark goes the way of the shipped one")])
GA2 = "  const place = Math.min(Math.floor(gone), stops.length - 2);"
each(GA2, [("Math.min(Math.floor(gone), stops.length - 2)", "Math.floor(gone)", "mark: a mark that has gone all the way stands nowhere"), ("Math.floor(gone)", "Math.round(gone)", "mark: a mark jumps half way to the next number of steps")])
GA3 = "  return stops[place] + (stops[place + 1] - stops[place]) * (gone - place);"
each(GA3, [("* (gone - place)", "", "mark: a mark jumps to the next number of steps at once"), ("stops[place] + (stops[place + 1] - stops[place]) * (gone - place)", "stops[place]", "mark: a mark stands still between two numbers of steps")])
LA = "export const lossAt = (trace, way, gap) => loss(softmax([gap, ...Array(trace.classes.length - 1).fill(0)]), way === 'shipped' ? trace.targets.shipped : target(0, trace.classes.length, trace.soft));"
each(LA, [("way === 'shipped' ? trace.targets.shipped : target(0, trace.classes.length, trace.soft)", "trace.targets.shipped", "mark: the softened mark stands on the shipped line"), ("way === 'shipped' ?", "way === 'rule' ?", "mark: each mark stands on the line of the other"),
          ("Array(trace.classes.length - 1).fill(0)", "Array(trace.classes.length).fill(0)", "mark: a mark is worked out with one class too many")])
add("  const t = Math.max(0, Math.min(elapsed, timeline.duration));", "  const t = Math.min(elapsed, timeline.duration);", "scene: a time before the start is not set to the start")
add("  const t = Math.max(0, Math.min(elapsed, timeline.duration));", "  const t = Math.max(0, elapsed);", "scene: a time after the end is not set to the end")
add("  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);", "  let beatIndex = timeline.beats.findIndex((beat) => t <= beat.start + beat.duration);", "scene: a beat is still on at the first moment of the next")
add("  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;", "  if (beatIndex < 0) beatIndex = 0;", "scene: at the end the first beat is on")
add("  const local = t - beat.start;", "  const local = t;", "scene: the time of a beat is counted from the start of the figure")
add("  const finished = t >= timeline.duration;", "  const finished = t > timeline.duration;", "scene: the figure is never finished")
STATE = "  const state = (kind, from, duration) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0));"
each(STATE, [("beatIndex > indexOf_(kind) ? 1", "beatIndex > indexOf_(kind) ? 0", "scene: a part is gone after its beat"), ("ramp(local, from, duration) : 0", "ramp(local, from, duration) : 1", "scene: a part is there before its beat"), ("ramp(local, from, duration)", "ramp(local, from, duration * 2)", "scene: every part comes at half the pace")])
add("  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,", "  return { t, beatIndex, beat: beat.kind, caption: timeline.beats[0].caption, trace,", "scene: every beat has the first caption")
add("  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,", "  return { t: elapsed, beatIndex, beat: beat.kind, caption: beat.caption, trace,", "scene: the time is told as it was asked")
F1 = "    targetOld: state('target', 0.6, 0.5),"
each(F1, [("0.6, 0.5", "0.8, 0.5", "scene: the target as shipped comes later"), ("0.6, 0.5", "0.6, 0.9", "scene: the target as shipped fades in more slowly"), ("state('target', 0.6, 0.5)", "state('hard', 0.6, 0.5)", "scene: the target as shipped comes a beat late")])
F2 = "    oldDots: Math.ceil(state('hard', 0.4, 2.6) * trace.curve.length),"
each(F2, [("Math.ceil(", "Math.floor(", "scene: a dot comes when its time is over"), ("0.4, 2.6", "0.5, 2.6", "scene: the dots as shipped begin later"), ("0.4, 2.6", "0.4, 2.2", "scene: the dots as shipped come faster"), ("'hard'", "'slide'", "scene: the dots as shipped come a beat late"),
          ("* trace.curve.length", "* (trace.curve.length - 1)", "scene: the last dot as shipped never comes")])
F3 = "    oldGone: state('slide', 0.45, 3.2) * trace.steps.length,"
each(F3, [("0.45, 3.2", "0.55, 3.2", "scene: the shipped mark starts later"), ("0.45, 3.2", "0.45, 2.8", "scene: the shipped mark slides faster"), ("'slide'", "'soft'", "scene: the shipped mark slides a beat late"), ("* trace.steps.length", "* (trace.steps.length - 1)", "scene: the shipped mark stops one number of steps early")])
F4 = "    targetNew: state('soft', 0.4, 0.5),"
each(F4, [("0.4, 0.5", "0.6, 0.5", "scene: the softened target comes later"), ("0.4, 0.5", "0.4, 0.9", "scene: the softened target fades in more slowly"), ("state('soft', 0.4, 0.5)", "state('slide', 0.4, 0.5)", "scene: the softened target comes a beat early")])
F5 = "    newDots: Math.ceil(state('soft', 1.0, 2.2) * trace.curve.length),"
each(F5, [("Math.ceil(", "Math.floor(", "scene: a softened dot comes when its time is over"), ("1.0, 2.2", "1.1, 2.2", "scene: the softened dots begin later"), ("1.0, 2.2", "1.0, 1.8", "scene: the softened dots come faster"), ("'soft'", "'rest'", "scene: the softened dots come a beat late"),
          ("* trace.curve.length", "* (trace.curve.length - 1)", "scene: the last softened dot never comes")])
F6 = "    lowest: state('soft', 3.5, 0.5),"
each(F6, [("3.5, 0.5", "3.7, 0.5", "scene: the lowest point comes later"), ("3.5, 0.5", "3.5, 0.8", "scene: the lowest point fades in more slowly"), ("state('soft', 3.5, 0.5)", "state('rest', 3.5, 0.5)", "scene: the lowest point comes a beat late")])
F7 = "    newGone: state('rest', 0.45, 3.2) * trace.steps.length,"
each(F7, [("0.45, 3.2", "0.55, 3.2", "scene: the softened mark starts later"), ("0.45, 3.2", "0.45, 2.8", "scene: the softened mark slides faster"), ("'rest'", "'both'", "scene: the softened mark slides a beat late"), ("* trace.steps.length", "* (trace.steps.length + 1)", "scene: the softened mark goes one number of steps too far")])
F8 = "    oldLine: state('both', 0.4, 0.5),"
each(F8, [("0.4, 0.5", "0.6, 0.5", "scene: the result as shipped comes later"), ("0.4, 0.5", "0.4, 0.9", "scene: the result as shipped fades in more slowly"), ("state('both', 0.4, 0.5)", "state('rest', 0.4, 0.5)", "scene: the result as shipped comes a beat early")])
F9 = "    newLine: state('both', 2.0, 0.5),"
each(F9, [("2.0, 0.5", "2.2, 0.5", "scene: the result of the rule comes later"), ("2.0, 0.5", "2.0, 0.9", "scene: the result of the rule fades in more slowly"), ("state('both', 2.0, 0.5)", "state('practice', 2.0, 0.5)", "scene: the result of the rule comes a beat late")])
F10 = "    practice: state('practice', 0.4, 0.5),"
each(F10, [("0.4, 0.5", "0.6, 0.5", "scene: the practice variation comes later"), ("0.4, 0.5", "0.4, 0.9", "scene: the practice variation fades in more slowly"), ("state('practice', 0.4, 0.5)", "state('both', 0.4, 0.5)", "scene: the practice variation comes a beat early")])
F11 = "    practiceLine: state('practice', 2.6, 0.5),"
each(F11, [("2.6, 0.5", "2.8, 0.5", "scene: the result of the practice variation comes later"), ("2.6, 0.5", "2.6, 0.9", "scene: the result of the practice variation fades in more slowly"), ("state('practice', 2.6, 0.5)", "state('both', 2.6, 0.5)", "scene: the result of the practice variation comes a beat early")])

# ---------------------------------------------------------------- the drawing
INKS = "const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';"
each(INKS, [("BG = '#0d1119'", "BG = '#0d1118'", "colors: another ground"), ("INK = '#e9edf6'", "INK = '#e9edf7'", "colors: another white"), ("DIM = '#9aa5bd'", "DIM = '#9aa5be'", "colors: another grey"), ("TRACK = '#33405c'", "TRACK = '#33405d'", "colors: another axis")])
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
add("  const end = trace.steps[trace.steps.length - 1];", "  const end = trace.steps[0];", "heading: the first number of steps is told")
add("  const rare = trace.classes.length - 1;\n  label_(ctx,", "  const rare = 0;\n  label_(ctx,", "drawing: the first class is taken for the last")
HEADING = "  label_(ctx, `after ${counted(end.steps)} ${end.steps === 1 ? 'step' : 'steps'} the model is ${percent(end.shipped, 2)} sure as shipped, and ${percent(end.rule, 2)} with a softened target`, X_NOTE, 30, INK, 13);"
each(HEADING, [("${percent(end.shipped, 2)} sure as shipped", "${percent(end.rule, 2)} sure as shipped", "heading: the softened share is said as the shipped one"), ("and ${percent(end.rule, 2)} with", "and ${percent(end.shipped, 2)} with", "heading: the shipped share is said for the rule"),
               ("end.steps === 1 ? 'step' : 'steps'", "'steps'", "heading: one step is said in the plural"), ("X_NOTE, 30, INK, 13", "X_NOTE, 30, INK, 12", "heading: a smaller heading"), ("X_NOTE, 30, INK, 13", "X_NOTE, 32, INK, 13", "heading: a lower heading"), ("X_NOTE, 30, INK, 13", "X_NOTE, 30, DIM, 13", "heading: a grey heading"),
               ("${counted(end.steps)}", "${end.steps}", "heading: the number of steps has no comma"), ("percent(end.shipped, 2)", "percent(end.shipped)", "heading: the shipped share has one place")])
SECOND = "  label_(ctx, 'the loss of one ticket, by how far the score of its label stands above the others; softened, it has a lowest point', X_NOTE, 50, DIM);"
each(SECOND, [("X_NOTE, 50, DIM", "X_NOTE, 52, DIM", "heading: the second line is lower"), ("X_NOTE, 50, DIM", "X_NOTE, 50, INK", "heading: the second line is white"), ("softened, it has a lowest point", "softened it has a lowest point", "heading: other words in the second line")])
A1 = "  bar(PLOT.left, PLOT.top, 1, PLOT.bottom - PLOT.top, TRACK);"
each(A1, [("PLOT.top, 1,", "PLOT.top, 2,", "axes: the axis of the loss is thicker"), ("PLOT.bottom - PLOT.top, TRACK", "PLOT.bottom - PLOT.top, DIM", "axes: the axis of the loss is grey"), ("PLOT.bottom - PLOT.top,", "PLOT.bottom - PLOT.top - 4,", "axes: the axis of the loss ends above the other")])
A2 = "  bar(PLOT.left, PLOT.bottom, PLOT.right - PLOT.left, 1, TRACK);"
each(A2, [("PLOT.right - PLOT.left, 1,", "PLOT.right - PLOT.left, 2,", "axes: the axis of the gaps is thicker"), ("1, TRACK", "1, DIM", "axes: the axis of the gaps is grey"), ("PLOT.right - PLOT.left,", "PLOT.right - PLOT.left - 10,", "axes: the axis of the gaps ends early")])
A3 = "  label_(ctx, 'loss', X_NOTE, PLOT.top + 8);"
each(A3, [("'loss'", "'the loss'", "axes: the word loss is longer"), ("PLOT.top + 8", "PLOT.top + 10", "axes: the word loss is lower"), ("PLOT.top + 8);", "PLOT.top + 8, INK);", "axes: the word loss is white")])
A4 = "    bar(PLOT.left - 4, yOf(height), 4, 1, TRACK);"
each(A4, [("PLOT.left - 4, yOf", "PLOT.left - 6, yOf", "axes: the marks of the losses stand further left"), ("4, 1, TRACK", "4, 2, TRACK", "axes: the marks of the losses are thicker"), ("1, TRACK", "1, DIM", "axes: the marks of the losses are grey")])
A5 = "    label_(ctx, height.toFixed(1), PLOT.left - 26, yOf(height) + 4);"
each(A5, [("height.toFixed(1)", "height.toFixed(2)", "axes: a loss on the axis has two places"), ("PLOT.left - 26", "PLOT.left - 24", "axes: the losses stand further right"), ("yOf(height) + 4", "yOf(height) + 6", "axes: the losses stand lower"), ("yOf(height) + 4);", "yOf(height) + 4, INK);", "axes: the losses are white")])
A6 = "  label_(ctx, 'sure:', X_NOTE, PLOT.bottom + 14);"
each(A6, [("'sure:'", "'sure'", "axes: the word sure has no colon"), ("PLOT.bottom + 14", "PLOT.bottom + 16", "axes: the word sure is lower"), ("PLOT.bottom + 14);", "PLOT.bottom + 14, INK);", "axes: the word sure is white")])
A7 = "    bar(xOf(gap), PLOT.bottom, 1, 4, TRACK);"
each(A7, [("PLOT.bottom, 1, 4", "PLOT.bottom, 2, 4", "axes: the marks of the gaps are thicker"), ("1, 4, TRACK", "1, 6, TRACK", "axes: the marks of the gaps are longer"), ("4, TRACK", "4, DIM", "axes: the marks of the gaps are grey"), ("xOf(gap), PLOT.bottom", "xOf(gap) + 1, PLOT.bottom", "axes: the marks of the gaps stand one to the right")])
A8 = "    label_(ctx, percent(softmax([gap, ...Array(rare).fill(0)])[0], 2), xOf(gap) - 14, PLOT.bottom + 14);"
each(A8, [("[0], 2)", "[0])", "axes: a share under the axis has one place"), ("xOf(gap) - 14", "xOf(gap) - 12", "axes: the shares under the axis stand further right"), ("PLOT.bottom + 14);", "PLOT.bottom + 16);", "axes: the shares under the axis stand lower"),
          ("softmax([gap, ...Array(rare).fill(0)])[0]", "softmax([gap, ...Array(rare).fill(0)])[1]", "axes: the share of another class stands under the axis"), ("Array(rare).fill(0)", "Array(rare + 1).fill(0)", "axes: the shares under the axis are worked out with one class too many"),
          ("PLOT.bottom + 14);", "PLOT.bottom + 14, INK);", "axes: the shares under the axis are white")])
T1D = "  say(scene.targetOld, `target as shipped: ${targetSaid(trace.targets.shipped)}`, PLOT.said, PLOT.top + 14, RED);"
each(T1D, [("say(scene.targetOld,", "say(scene.targetNew,", "targets: the target as shipped comes with the softened one"), ("${targetSaid(trace.targets.shipped)}", "${targetSaid(trace.targets.rule)}", "targets: the softened target is said as the shipped one"), ("PLOT.top + 14, RED", "PLOT.top + 16, RED", "targets: the target as shipped is lower"),
           ("PLOT.top + 14, RED", "PLOT.top + 14, GREEN", "targets: the target as shipped is green"), ("`target as shipped: ", "`as shipped: ", "targets: other words for the target as shipped")])
T2D = "  say(scene.targetNew, `target, softened: ${targetSaid(trace.targets.rule)}`, PLOT.said, PLOT.top + 30, GREEN);"
each(T2D, [("say(scene.targetNew,", "say(scene.lowest,", "targets: the softened target comes with the lowest point"), ("${targetSaid(trace.targets.rule)}", "${targetSaid(trace.targets.shipped)}", "targets: the target as shipped is said as the softened one"), ("PLOT.top + 30, GREEN", "PLOT.top + 32, GREEN", "targets: the softened target is lower"),
           ("PLOT.top + 30, GREEN", "PLOT.top + 30, RED", "targets: the softened target is red"), ("PLOT.said, PLOT.top + 30", "PLOT.said + 2, PLOT.top + 30", "targets: the softened target is two to the right")])
DOTS = "  [['shipped', scene.oldDots, RED], ['rule', scene.newDots, GREEN]].forEach(([way, dots, color]) => {"
each(DOTS, [("['shipped', scene.oldDots, RED]", "['shipped', scene.oldDots, GREEN]", "dots: the line as shipped is green"), ("['rule', scene.newDots, GREEN]", "['rule', scene.newDots, RED]", "dots: the softened line is red"), ("['shipped', scene.oldDots,", "['rule', scene.oldDots,", "dots: both lines are the softened one"),
            ("['rule', scene.newDots,", "['rule', scene.oldDots,", "dots: the softened line comes with the shipped one")])
DOT = "    trace.curve.slice(0, dots).forEach((row) => bar(xOf(row.gap) - PLOT.dot / 2, yOf(row[way]) - PLOT.dot / 2, PLOT.dot, PLOT.dot, color));"
each(DOT, [("trace.curve.slice(0, dots)", "trace.curve", "dots: every dot is there from the start"), ("xOf(row.gap) - PLOT.dot / 2", "xOf(row.gap)", "dots: a dot begins at its gap"), ("yOf(row[way]) - PLOT.dot / 2", "yOf(row[way])", "dots: a dot begins at its loss"),
           ("PLOT.dot, PLOT.dot, color", "PLOT.dot, PLOT.dot + 1, color", "dots: a dot is higher than it is wide"), ("trace.curve.slice(0, dots)", "trace.curve.slice(1, dots)", "dots: the first dot is left out")])
LW0 = "  if (scene.lowest > 0) {\n    ctx.globalAlpha = scene.lowest;"
add(LW0, "  if (scene.lowest > 0) {", "lowest: the lowest point is drawn in full at once")
add(LW0, "  if (scene.lowest >= 0) {\n    ctx.globalAlpha = scene.lowest;", "lowest: the lowest point is drawn with no strength from the start")
LW1 = "    bar(xOf(trace.gap), yOf(lossAt(trace, 'rule', trace.gap)), 1, PLOT.bottom - yOf(lossAt(trace, 'rule', trace.gap)), GREEN);"
each(LW1, [("bar(xOf(trace.gap), yOf", "bar(xOf(trace.gap) - 1, yOf", "lowest: the line of the lowest point stands one to the left"), ("), 1, PLOT.bottom", "), 2, PLOT.bottom", "lowest: the line of the lowest point is thicker"), ("trace.gap)), GREEN);", "trace.gap)), RED);", "lowest: the line of the lowest point is red"),
           ("PLOT.bottom - yOf(lossAt(trace, 'rule', trace.gap))", "PLOT.bottom - yOf(lossAt(trace, 'rule', trace.gap)) - 4", "lowest: the line of the lowest point ends above the axis"), ("yOf(lossAt(trace, 'rule', trace.gap)), 1,", "yOf(lossAt(trace, 'shipped', trace.gap)), 1,", "lowest: the line of the lowest point begins at the shipped line")])
LW2 = "    label_(ctx, `lowest at ${percent(trace.lowest)}`, xOf(trace.gap) + 6, PLOT.bottom - 20, GREEN);\n    ctx.globalAlpha = 1;"
each(LW2, [("percent(trace.lowest)", "percent(trace.lowest, 2)", "lowest: the lowest point has two places"), ("xOf(trace.gap) + 6", "xOf(trace.gap) + 8", "lowest: the words of the lowest point stand further right"), ("PLOT.bottom - 20", "PLOT.bottom - 18", "lowest: the words of the lowest point stand lower"),
           ("PLOT.bottom - 20, GREEN", "PLOT.bottom - 20, RED", "lowest: the words of the lowest point are red"), ("`lowest at ", "`lowest: ", "lowest: other words"), ("\n    ctx.globalAlpha = 1;", "", "lowest: the strength is not set back after the lowest point")])
WAYS = "  [['shipped', scene.oldGone, RED, TABLE.old, 'as shipped, sure of the label'], ['rule', scene.newGone, GREEN, TABLE.fresh, 'softened, sure of the label']].forEach(([way, gone, color, y, name]) => {"
each(WAYS, [("['shipped', scene.oldGone, RED, TABLE.old,", "['shipped', scene.oldGone, GREEN, TABLE.old,", "marks: the shipped mark and its line of the table are green"), ("['rule', scene.newGone, GREEN, TABLE.fresh,", "['rule', scene.newGone, RED, TABLE.fresh,", "marks: the softened mark and its line of the table are red"),
            ("['shipped', scene.oldGone,", "['rule', scene.oldGone,", "marks: the shipped mark goes the way of the softened one"), ("['rule', scene.newGone,", "['rule', scene.oldGone,", "marks: the softened mark slides with the shipped one"),
            ("'as shipped, sure of the label'", "'as shipped'", "marks: the shipped line of the table has a shorter name"), ("'softened, sure of the label'", "'softened'", "marks: the softened line of the table has a shorter name"), ("TABLE.old, 'as shipped", "TABLE.fresh, 'as shipped", "marks: both lines of the table stand at one height")])
add("    if (!(gone > 0)) return;", "    if (!(gone >= 0)) return;", "marks: a mark stands at the start before it slides")
add("    const reached = Math.floor(gone);", "    const reached = Math.ceil(gone);", "marks: a number of steps counts as passed while the mark slides towards it")
FOOT = "      bar(xOf(row.gaps[way]) - PLOT.foot / 2, yOf(lossAt(trace, way, row.gaps[way])) - PLOT.foot / 2, PLOT.foot, PLOT.foot, INK);"
each(FOOT, [("xOf(row.gaps[way]) - PLOT.foot / 2", "xOf(row.gaps[way])", "marks: a small mark begins at its gap"), ("PLOT.foot, PLOT.foot, INK", "PLOT.foot, PLOT.foot, DIM", "marks: the small marks are grey"), ("yOf(lossAt(trace, way, row.gaps[way])) - PLOT.foot / 2", "yOf(lossAt(trace, way, row.gaps[way]))", "marks: a small mark begins at its loss"),
            ("lossAt(trace, way, row.gaps[way])", "lossAt(trace, 'shipped', row.gaps[way])", "marks: the small marks of the softened run stand on the shipped line")])
VAL = "      label_(ctx, percent(row[way], 2), TABLE.columns[place], y, color);"
each(VAL, [("percent(row[way], 2)", "percent(row[way])", "table: a share has one place"), ("percent(row[way], 2)", "percent(row.shipped, 2)", "table: the shipped shares stand in both lines"), ("TABLE.columns[place], y, color", "TABLE.columns[place], y + 2, color", "table: the shares stand lower"),
           ("TABLE.columns[place], y, color", "TABLE.columns[place], y, INK", "table: the shares are white"), ("TABLE.columns[place]", "TABLE.columns[0]", "table: every share stands in the first column")])
MK = "    bar(xOf(gap) - PLOT.mark / 2, yOf(lossAt(trace, way, gap)) - PLOT.mark / 2, PLOT.mark, PLOT.mark, color);"
each(MK, [("xOf(gap) - PLOT.mark / 2", "xOf(gap)", "marks: a mark begins at its gap"), ("yOf(lossAt(trace, way, gap)) - PLOT.mark / 2", "yOf(lossAt(trace, way, gap))", "marks: a mark begins at its loss"), ("PLOT.mark, PLOT.mark, color", "PLOT.mark, PLOT.mark, INK", "marks: the marks are white"),
          ("PLOT.mark, PLOT.mark, color", "PLOT.mark, PLOT.mark - 1, color", "marks: a mark is lower than it is wide")])
add("    const gap = gapAt(trace, way, gone);\n", "    const gap = gapAt(trace, way, reached);\n", "marks: a mark jumps from one number of steps to the next")
NM = "    label_(ctx, name, X_NOTE, y, color);"
each(NM, [("X_NOTE, y, color", "X_NOTE, y, DIM", "table: the names of its lines are grey"), ("X_NOTE, y, color", "X_NOTE + 2, y, color", "table: the names of its lines stand further right")])
HD = "  if (scene.oldGone > 0) {\n    label_(ctx, 'steps of training', X_NOTE, TABLE.head);"
each(HD, [("if (scene.oldGone > 0) {", "if (scene.newGone > 0) {", "table: its head comes with the softened run"), ("'steps of training'", "'steps'", "table: its head is shorter"), ("X_NOTE, TABLE.head);", "X_NOTE, TABLE.head, INK);", "table: its head is white")])
HD2 = "    trace.steps.forEach((row, place) => label_(ctx, counted(row.steps), TABLE.columns[place], TABLE.head));"
each(HD2, [("counted(row.steps)", "String(row.steps)", "table: a number of steps has no comma"), ("TABLE.columns[place], TABLE.head", "TABLE.columns[place] + 2, TABLE.head", "table: the numbers of steps stand further right"), ("trace.steps.forEach(", "trace.steps.slice(1).forEach(", "table: the first number of steps is left out")])
P1 = "  say(scene.practice, `practice: ${trace.classes[rare]} is ${percent(trace.practice.shares[rare])} of ${counted(sum(trace.practice.tickets))} tickets; spread evenly, the targets give it ${percent(trace.practice.shipped[rare])} on average`, X_NOTE, 342, AMBER);"
each(P1, [("say(scene.practice, `practice: ${trace.classes[rare]}", "say(scene.practiceLine, `practice: ${trace.classes[rare]}", "practice: the first line comes with the result"), ("${percent(trace.practice.shares[rare])} of", "${percent(trace.practice.answer[0])} of", "practice: the share of the first class is said for the rare one"),
          ("give it ${percent(trace.practice.shipped[rare])} on", "give it ${percent(trace.practice.answer[rare])} on", "practice: the answer is said for the even spread"), ("X_NOTE, 342, AMBER", "X_NOTE, 344, AMBER", "practice: the first line is lower"), ("X_NOTE, 342, AMBER", "X_NOTE, 342, GREEN", "practice: the first line is green"),
          ("${counted(sum(trace.practice.tickets))} tickets", "${sum(trace.practice.tickets)} tickets", "practice: the number of tickets has no comma")])
P2 = "  say(scene.practice, `practice: spread by the share of each class they give it ${percent(trace.practice.answer[rare])}, and a ticket of the class ${trace.classes[0]} has a target of ${trace.practice.first.toFixed(3)}`, X_NOTE, 364, AMBER);"
each(P2, [("say(scene.practice, `practice: spread", "say(scene.practiceLine, `practice: spread", "practice: the second line comes with the result"), ("give it ${percent(trace.practice.answer[rare])},", "give it ${percent(trace.practice.shipped[rare])},", "practice: the even spread is said for the answer"),
          ("${trace.practice.first.toFixed(3)}", "${trace.practice.last.toFixed(3)}", "practice: the target of the rare class is said for the first"), ("the class ${trace.classes[0]} has", "the class ${trace.classes[rare]} has", "practice: the rare class is named for the target of the first"),
          ("X_NOTE, 364, AMBER", "X_NOTE, 366, AMBER", "practice: the second line is lower"), ("X_NOTE, 364, AMBER", "X_NOTE, 364, RED", "practice: the second line is red"), ("first.toFixed(3)", "first.toFixed(2)", "practice: the target of the first class has two places")])
R1 = "  say(scene.oldLine, 'as shipped: the loss rewards every step towards being sure, so a long run ends sure of everything', X_NOTE, 386, RED);"
each(R1, [("say(scene.oldLine,", "say(scene.newLine,", "results: the result as shipped comes with that of the rule"), ("X_NOTE, 386, RED", "X_NOTE, 388, RED", "results: the first result is lower"), ("X_NOTE, 386, RED", "X_NOTE, 386, GREEN", "results: the first result is green"),
          ("so a long run ends sure of everything", "so a long run ends sure", "results: other words in the first result")])
R2 = "  say(scene.newLine, 'with the rule: the loss is lowest at the target, and training comes to rest there', X_NOTE, 404, GREEN);"
each(R2, [("say(scene.newLine,", "say(scene.oldLine,", "results: the result of the rule comes with that as shipped"), ("X_NOTE, 404, GREEN", "X_NOTE, 406, GREEN", "results: the second result is lower"), ("X_NOTE, 404, GREEN", "X_NOTE, 404, RED", "results: the second result is red"),
          ("and training comes to rest there", "and training stops there", "results: other words in the second result")])
R3 = "  say(scene.practiceLine, 'practice: the soft share is spread by the share of each class among the tickets', X_NOTE, 422, AMBER);"
each(R3, [("say(scene.practiceLine,", "say(scene.practice,", "results: the result of the practice variation comes with its lines"), ("X_NOTE, 422, AMBER", "X_NOTE, 424, AMBER", "results: the third result is lower"), ("X_NOTE, 422, AMBER", "X_NOTE, 422, GREEN", "results: the third result is green"),
          (" among the tickets", "", "results: the third result is shorter")])
add("  bar(30, 446, 18, 2, RED);", "  bar(30, 446, 18, 2, GREEN);", "key: the first mark is green")
add("  bar(30, 446, 18, 2, RED);", "  bar(30, 447, 18, 2, RED);", "key: the first mark is lower")
add("  label_(ctx, 'as shipped: all on the label', 55, 451);", "  label_(ctx, 'as shipped', 55, 451);", "key: the first label is shorter")
add("  label_(ctx, 'as shipped: all on the label', 55, 451);", "  label_(ctx, 'as shipped: all on the label', 57, 451);", "key: the first label is further right")
add("  bar(330, 446, 18, 2, GREEN);", "  bar(330, 446, 18, 2, AMBER);", "key: the second mark is amber")
add("  bar(330, 446, 18, 2, GREEN);", "  bar(330, 446, 20, 2, GREEN);", "key: the second mark is longer")
add("  label_(ctx, 'the rule: a soft share for all classes', 355, 451);", "  label_(ctx, 'the rule', 355, 451);", "key: the second label is shorter")
add("  label_(ctx, 'the rule: a soft share for all classes', 355, 451);", "  label_(ctx, 'the rule: a soft share for all classes', 355, 452);", "key: the second label is lower")
add("  bar(778, 446, 18, 2, AMBER);", "  bar(778, 446, 18, 2, RED);", "key: the third mark is red")
add("  bar(778, 446, 18, 2, AMBER);", "  bar(776, 446, 18, 2, AMBER);", "key: the third mark is further left")
add("  label_(ctx, 'practice', 803, 451);", "  label_(ctx, 'practice variation', 803, 451);", "key: the third label is longer")
add("  label_(ctx, 'practice', 803, 451);", "  label_(ctx, 'practice', 803, 451, AMBER);", "key: the third label is amber")
add("export const W = 900;", "export const W = 880;", "size: a narrower picture")
add("export const H = 486;", "export const H = 480;", "size: a lower picture")
add("export const STEP_MS = 50;", "export const STEP_MS = 40;", "size: a shorter tick")

ERRORS = E

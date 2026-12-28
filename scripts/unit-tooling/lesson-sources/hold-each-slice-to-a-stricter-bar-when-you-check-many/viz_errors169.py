"""Deliberate errors for the model of the figure of lesson 169: each is one change of the text of
stricterBarModel.js that the figure tests must notice. An entry is (old, new, what)."""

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
each("  if (some > all) return 0;", [("some > all", "some >= all", "comb: all of the things can be chosen in no way"), ("return 0;", "return 1;", "comb: more things than there are can be chosen in one way")])
each("  let ways = 1;", [("let ways = 1;", "let ways = 0;", "comb: no way at all")])
C3 = "  for (let step = 1; step <= some; step += 1) ways = (ways * (all - step + 1)) / step;"
each(C3, [("step <= some", "step < some", "comb: one step too few"), ("(all - step + 1)", "(all - step)", "comb: one thing too few at every step"), ("/ step;", "/ (step + 1);", "comb: divided by one too many"), ("let step = 1", "let step = 2", "comb: the first step is left out")])
CH1 = "  if (lost < 0 || won < 0) throw named('ValueError', 'a count of questions cannot be negative');"
each(CH1, [("lost < 0 || won < 0", "lost < 0", "chance: a negative number of wins passes"), ("lost < 0 || won < 0", "won < 0", "chance: a negative number of losses passes"), ("lost < 0 || won < 0", "lost < 0 && won < 0", "chance: only two negative counts are refused"),
           ("'ValueError'", "'TypeError'", "chance: another error"), ("'a count of questions cannot be negative'", "'negative'", "chance: another message")])
each("  const changed = lost + won;", [("lost + won", "lost + won + 1", "chance: one changed question too many"), ("lost + won", "Math.max(lost, won)", "chance: the larger count stands for all changed questions")])
each("  let ways = 0;", [("let ways = 0;", "let ways = 1;", "chance: one way too many")])
CH4 = "  for (let losses = lost; losses <= changed; losses += 1) ways += comb(changed, losses);"
each(CH4, [("losses <= changed", "losses < changed", "chance: the way with every question lost is left out"), ("let losses = lost;", "let losses = lost + 1;", "chance: more than so many losses"), ("let losses = lost;", "let losses = won;", "chance: at least so many wins"),
           ("comb(changed, losses)", "comb(changed, lost)", "chance: every term is that of the losses themselves"), ("ways += comb", "ways = comb", "chance: only the last way is kept")])
each("  return ways / 2 ** changed;", [("2 ** changed", "2 ** lost", "chance: the ways of the losses alone are all ways"), ("ways / 2 ** changed", "ways / changed ** 2", "chance: the square in place of the power"), ("ways / 2 ** changed", "ways / 2 ** changed / 2", "chance: half of it")])
CS = "export const chances = (slices) => slices.map(([name, lost, won]) => [name, chance(lost, won)]);"
each(CS, [("([name, lost, won])", "([name, won, lost])", "chances: the two counts are swapped"), ("[name, chance(lost, won)]", "[name, 1 - chance(lost, won)]", "chances: the chance of fewer losses"), ("[name, chance(lost, won)]", "[lost, chance(lost, won)]", "chances: the chances stand beside the losses")])
IO = "export const inOrder = (values) => [...values].sort((one, other) => one[1] - other[1]);"
each(IO, [("one[1] - other[1]", "other[1] - one[1]", "order: the largest chance first"), ("[...values].sort(", "values.sort(", "order: the list that is handed in is sorted itself"), (".sort((one, other) => one[1] - other[1])", "", "order: the chances stay as they came in"),
          ("one[1] - other[1]", "(one[0] < other[0] ? -1 : 1)", "order: by the letters of the names")])
FL = "export const flagged = (values, bar) => inOrder(values).filter((pair) => pair[1] <= bar).map((pair) => pair[0]);"
each(FL, [("pair[1] <= bar", "pair[1] < bar", "flagged: a chance that is the bar is not flagged"), ("pair[1] <= bar", "pair[1] >= bar", "flagged: the slices over the bar"), ("inOrder(values).filter", "values.filter", "flagged: the names are in the order they came in"),
          (".map((pair) => pair[0])", ".map((pair) => pair[1])", "flagged: the chances are given and not the names")])
each("export const eachAlone = (values, alpha) => flagged(values, alpha);", [("flagged(values, alpha)", "flagged(values, alpha / 2)", "each alone: half the bar"), ("flagged(values, alpha)", "flagged(values, alpha / values.length)", "each alone: the rule shipped"),
                                                                           ("flagged(values, alpha)", "flagged(values, 0.05)", "each alone: another alpha is not listened to")])
AT = "export const allTogether = (values, alpha) => flagged(values, alpha / values.length);"
each(AT, [("alpha / values.length", "alpha * values.length", "all together: the bar is multiplied"), ("alpha / values.length", "alpha / (values.length - 1)", "all together: one slice too few"), ("alpha / values.length", "alpha / 8", "all together: always divided by eight"),
          ("alpha / values.length", "alpha", "all together: the bar is not divided"), ("alpha / values.length", "0.05 / values.length", "all together: another alpha is not listened to")])
each("export function inTurn(values, alpha, answer = true) {", [("answer = true", "answer = false", "in turn: as shipped by default")])
each("  if (!answer) return allTogether(values, alpha);", [("if (!answer) ", "if (answer) ", "in turn: the two versions are swapped"), ("return allTogether(values, alpha)", "return eachAlone(values, alpha)", "in turn: as shipped every slice is held to alpha")])
each("  for (const [name, value] of inOrder(values)) {", [("inOrder(values)", "values", "in turn: the slices are taken in the order they came in")])
IT = "    if (value > alpha / (values.length - names.length)) break;"
each(IT, [("value > alpha", "value >= alpha", "in turn: a chance that is its bar ends it"), ("(values.length - names.length)", "values.length", "in turn: one bar for all"), ("(values.length - names.length)", "(values.length - names.length - 1)", "in turn: the first bar is too loose"),
          ("(values.length - names.length)", "(names.length + 1)", "in turn: the bars get stricter"), ("alpha / (values", "0.05 / (values", "in turn: another alpha is not listened to")])
each("    names.push(name);", [("names.push(name)", "names.unshift(name)", "in turn: the names come out the other way round")])

# ---------------------------------------------------------------- the room of the picture
each("export const ROOM = { slices: [2, 8], name: 9, changed: 40 };", [("slices: [2, 8]", "slices: [2, 9]", "room: nine slices"), ("slices: [2, 8]", "slices: [3, 8]", "room: three slices at least"), ("name: 9", "name: 10", "room: names of ten letters"),
                                                                    ("changed: 40", "changed: 41", "room: 41 changed questions")])
PC = "export const PERCENT = [[0.01, '1%'], [0.05, '5%'], [0.1, '10%']];"
each(PC, [("[0.01, '1%'], ", "", "room: an alpha of 0.01 is refused"), (", [0.1, '10%']", "", "room: an alpha of 0.1 is refused"), ("[0.05, '5%']", "[0.05, '5 %']", "room: the percent has a blank"), ("[0.1, '10%']", "[0.1, '1%']", "room: ten in a hundred is told as one"),
          ("[0.01, '1%']", "[0.01, '10%']", "room: one in a hundred is told as ten"), (", [0.1, '10%']", ", [0.1, '10%'], [0.2, '20%']", "room: an alpha of 0.2 passes")])
IN = "const isName = (name) => typeof name === 'string' && name.length >= 1 && name.length <= ROOM.name && [...name].every((sign) => sign >= 'a' && sign <= 'z');"
each(IN, [("typeof name === 'string' && ", "", "room: what is no text is not refused by name"), ("name.length >= 1 && ", "", "room: an empty name passes"), ("name.length <= ROOM.name", "name.length < ROOM.name", "room: a name of the full length is refused"),
          ("name.length <= ROOM.name && ", "", "room: a longer name passes"), ("sign >= 'a'", "sign > 'a'", "room: the letter a is refused"), ("sign <= 'z'", "sign < 'z'", "room: the letter z is refused"), ("[...name].every(", "[...name].some(", "room: one small letter is enough")])
IC = "const isCount = (count) => Number.isInteger(count) && count >= 0;"
each(IC, [("Number.isInteger(count) && ", "", "room: a count with a fraction passes"), (" && count >= 0", "", "room: a negative count is not refused by the room"), ("count >= 0", "count > 0", "room: a count of nothing is refused")])
AL = "  if (!PERCENT.some((pair) => pair[0] === alpha)) throw named('ValueError', 'an alpha of 0.01, 0.05 or 0.1');"
each(AL, [("named('ValueError', 'an alpha", "named('KeyError', 'an alpha", "room: alpha is refused with another error"), ("'an alpha of 0.01, 0.05 or 0.1'", "'an alpha of 0.05'", "room: another message about alpha"), ("pair[0] === alpha", "pair[0] == alpha", "room: an alpha written as a text passes"),
          ("pair[0] === alpha", "pair[0] <= alpha", "room: any alpha from 0.01 on passes")])
SG = "  if (slices.length < ROOM.slices[0] || slices.length > ROOM.slices[1] || !slices.every(([name, lost, won]) => isName(name) && isCount(lost) && isCount(won) && lost + won <= ROOM.changed) || new Set(slices.map((slice) => slice[0])).size !== slices.length) {"
each(SG, [("slices.length < ROOM.slices[0] || ", "", "room: one slice passes"), ("slices.length > ROOM.slices[1] || ", "", "room: nine slices pass"), ("isName(name) && ", "", "room: any name passes"), ("isCount(lost) && ", "", "room: any number of losses passes"),
          ("isCount(won) && ", "", "room: any number of wins passes"), (" && lost + won <= ROOM.changed", "", "room: any number of changed questions passes"), ("lost + won <= ROOM.changed", "lost + won < ROOM.changed", "room: 40 changed questions are refused"),
          ("lost + won <= ROOM.changed", "lost <= ROOM.changed", "room: the losses alone are counted as changed"), (" || new Set(slices.map((slice) => slice[0])).size !== slices.length", "", "room: a name twice passes"),
          ("ROOM.slices[0] ||", "ROOM.slices[1] ||", "room: fewer than eight slices are refused"), ("slice[0])).size", "slice[1])).size", "room: the losses must differ and not the names")])
SM = "    throw named('ValueError', `${ROOM.slices[0]} to ${ROOM.slices[1]} slices, each with a name of ${ROOM.name} small letters at most, once, and two counts from 0 on with ${ROOM.changed} changed questions at most`);"
each(SM, [("named('ValueError', `${ROOM.slices[0]}", "named('TypeError', `${ROOM.slices[0]}", "room: the slices are refused with another error"), ("small letters at most, once", "letters at most, once", "room: the message about the slices has other words"),
          ("${ROOM.slices[0]} to ${ROOM.slices[1]} slices", "${ROOM.slices[1]} to ${ROOM.slices[0]} slices", "room: the message about the slices has its numbers swapped"), ("a name of ${ROOM.name}", "a name of ${ROOM.changed}", "room: the message gives a name the length of 40"),
          ("with ${ROOM.changed} changed", "with ${ROOM.name} changed", "room: the message gives nine changed questions")])

# ---------------------------------------------------------------- the trace
each("  const names = inOrder(values).map((pair) => pair[0]);", [("inOrder(values).map", "values.map", "trace: the slices stay in the order of the input")])
each("  const alone = eachAlone(values, alpha);", [("eachAlone(values, alpha)", "allTogether(values, alpha)", "trace: as shipped the rule")])
each("  const together = allTogether(values, alpha);", [("allTogether(values, alpha)", "eachAlone(values, alpha)", "trace: the rule is what shipped"), ("allTogether(values, alpha)", "inTurn(values, alpha)", "trace: the rule is the answer of the practice variation")])
each("  const turn = inTurn(values, alpha);", [("inTurn(values, alpha)", "inTurn(values, alpha, false)", "trace: the practice variation as shipped stands for the answer")])
TS = "    slices: names.map((name) => ({ name, lost: counts.get(name)[0], won: counts.get(name)[1], chance: value.get(name), alone: alone.includes(name), together: together.includes(name) })),"
each(TS, [("lost: counts.get(name)[0], won: counts.get(name)[1]", "lost: counts.get(name)[1], won: counts.get(name)[0]", "trace: the two counts are swapped"), ("alone: alone.includes(name), together: together.includes(name)", "alone: together.includes(name), together: alone.includes(name)", "trace: the two flags are swapped"),
          ("chance: value.get(name)", "chance: 1 - value.get(name)", "trace: the chance of fewer losses"), ("together: together.includes(name)", "together: turn.includes(name)", "trace: the flag of the rule is that of the practice variation")])
TB = "    bars: { alone: alpha, together: alpha / slices.length }, flagged: { alone, together },"
each(TB, [("together: alpha / slices.length", "together: alpha", "trace: the bar of the rule is alpha"), ("alone: alpha,", "alone: alpha / slices.length,", "trace: the bar as shipped is that of the rule"), ("flagged: { alone, together }", "flagged: { alone: together, together: alone }", "trace: the two lists are swapped")])
TP = "    practice: { shipped: inTurn(values, alpha, false), turn, bars: names.slice(0, turn.length + 1).map((name, place) => alpha / (names.length - place)), ends: turn.length < names.length ? names[turn.length] : null } };"
each(TP, [("shipped: inTurn(values, alpha, false)", "shipped: inTurn(values, alpha)", "trace: the practice variation as shipped is the answer"), ("names.slice(0, turn.length + 1)", "names.slice(0, turn.length)", "trace: the slice that ends it has no bar"),
          ("names.slice(0, turn.length + 1)", "names", "trace: every slice has a bar"), ("alpha / (names.length - place)", "alpha / names.length", "trace: every bar of the practice variation is the first"),
          ("alpha / (names.length - place)", "alpha / (names.length - place - 1)", "trace: every bar of the practice variation is the next"), ("turn.length < names.length ? names[turn.length] : null", "names[turn.length]", "trace: nothing ends it and it is not said so"),
          ("names[turn.length] : null", "names[turn.length - 1] : null", "trace: the last flagged slice ends it"), ("turn.length < names.length ?", "turn.length > 0 ?", "trace: a slice ends it only when one is flagged")])

# ---------------------------------------------------------------- the timeline
D = "const DURATION = { slices: 4.2, chances: 4.2, each: 4.4, many: 4.4, rule: 4.4, both: 4.2, practice: 4.2 };"
each(D, [("slices: 4.2", "slices: 4.4", "timeline: a longer first beat"), ("chances: 4.2", "chances: 4.4", "timeline: a longer second beat"), ("each: 4.4", "each: 4.2", "timeline: a shorter third beat"), ("many: 4.4", "many: 4.2", "timeline: a shorter fourth beat"),
         ("rule: 4.4", "rule: 4.2", "timeline: a shorter fifth beat"), ("both: 4.2", "both: 4.4", "timeline: a longer sixth beat"), ("practice: 4.2", "practice: 4.4", "timeline: a longer last beat")])
J = "export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);"
each(J, [("items.length < 2", "items.length < 3", "joined: two items stand without and"), ("items.length < 2", "items.length < 1", "joined: one item stands after and"), ("join(', ')} and ", "join(', ')}, and ", "joined: a comma before and"),
         ("join(', ')", "join(' ')", "joined: no commas"), ("items.slice(0, -1)", "items.slice(0, -2)", "joined: the item before the last is left out"), ("items[items.length - 1]", "items[0]", "joined: the first item stands last")])
each("export const flagsSaid = (names) => (names.length === 0 ? 'no slice' : joined(names));", [("names.length === 0 ? 'no slice' : joined(names)", "joined(names)", "flags: no slice is told as nothing"), ("'no slice'", "'none'", "flags: another word for no slice"),
                                                                                           ("names.length === 0", "names.length <= 1", "flags: one slice is told as none")])
each("export const percent = (alpha) => PERCENT.find((pair) => pair[0] === alpha)[1];", [("pair[0] === alpha)[1]", "pair[0] === alpha)[0]", "percent: the number stands for the percent")])
# Left out as the same thing: the first percent whose alpha is large enough. The three alphas stand in rising order,
# and the picture takes no other alpha, so the first that is large enough is the one that is equal.
F1 = "  const scaled = value * 1e4;"
each(F1, [("value * 1e4", "value * 1e3", "four: three places are counted")])
each("  const low = Math.floor(scaled);", [("Math.floor(scaled)", "Math.ceil(scaled)", "four: the number above is taken for the one below")])
F3 = "  return ((scaled - low === 0.5 && low % 2 === 0 ? low : Math.round(scaled)) / 1e4).toFixed(4);"
each(F3, [("scaled - low === 0.5 && low % 2 === 0 ? low : Math.round(scaled)", "Math.round(scaled)", "four: a chance just between two numbers goes up"), ("low % 2 === 0 ? low", "low % 2 === 1 ? low", "four: a chance just between two numbers goes to the odd one"),
          ("Math.round(scaled))", "Math.floor(scaled))", "four: every chance is cut and not rounded"), (".toFixed(4)", ".toFixed(3)", "four: three places are shown"), ("scaled - low === 0.5 && ", "", "four: every chance over an even number goes down")])
each("export const five = (value) => String(Number(value.toFixed(5)));", [("value.toFixed(5)", "value.toFixed(4)", "five: four places"), ("String(Number(value.toFixed(5)))", "value.toFixed(5)", "five: the noughts at the end stay")])
BC = "export const byChance = (alpha, count) => Math.round((1 - (1 - alpha) ** count) * 100);"
each(BC, [("(1 - alpha) ** count", "(1 - alpha) * count", "by chance: the chances are multiplied by the count"), ("Math.round(", "Math.floor(", "by chance: cut and not rounded"), ("1 - (1 - alpha) ** count", "alpha * count", "by chance: the chances are added up"),
          ("(1 - (1 - alpha) ** count)", "((1 - alpha) ** count)", "by chance: the releases without a flag are counted")])
PUSH = "  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };"
each(PUSH, [("start: t,", "start: t + 0.1,", "timeline: a beat starts late"), ("t += DURATION[kind];", "t += DURATION[kind] + 0.1;", "timeline: a pause between the beats")])
each("  const first = trace.slices[0];", [("trace.slices[0]", "trace.slices[1]", "caption: the second slice is the first")])
each("  const last = trace.slices[size - 1];", [("trace.slices[size - 1]", "trace.slices[size - 2]", "caption: the slice before the last is the last")])
each("  const bar = five(trace.bars.together);", [("trace.bars.together", "trace.bars.alone", "caption: the bar of the rule is told as alpha")])
add("  const size = trace.slices.length;\n  const { alpha } = trace;\n  const first", "  const size = trace.slices.length + 1;\n  const { alpha } = trace;\n  const first", "caption: one slice too many is counted")
CP1 = "  push('slices', `${size} slices of a test set. For each, the questions on which the old model and the new one differ: ${first.name} has ${first.lost} that the new model lost and ${first.won} that it won.`);"
each(CP1, [("${first.name} has ${first.lost} that the new model lost and ${first.won} that it won", "${first.name} has ${first.won} that the new model lost and ${first.lost} that it won", "caption: the two counts of the first slice are swapped"),
           ("${first.name} has", "${last.name} has", "caption: the last slice is named with the counts of the first"), ("slices of a test set", "parts of a test set", "caption: other words in the first beat")])
CP2 = "  push('chances', `If nothing had changed, a loss and a win would be equally likely. The chance of so many losses is then ${four(first.chance)} for ${first.name} and ${four(last.chance)} for ${last.name}. A longer bar is a smaller chance.`);"
each(CP2, [("${four(first.chance)} for ${first.name} and ${four(last.chance)} for ${last.name}", "${four(last.chance)} for ${first.name} and ${four(first.chance)} for ${last.name}", "caption: the two chances are swapped"), ("A longer bar is a smaller chance", "A longer bar is a larger chance", "caption: a longer bar is a larger chance")])
CP3 = "  push('each', `As shipped every slice is held to ${alpha} by itself: a bar that reaches the red line is flagged. That flags ${flagsSaid(trace.flagged.alone)}.`);"
each(CP3, [("flagsSaid(trace.flagged.alone)", "flagsSaid(trace.flagged.together)", "caption: the third beat tells what the rule flags"), ("the red line", "the green line", "caption: the green line as shipped"), ("held to ${alpha} by itself", "held to ${bar} by itself", "caption: as shipped the bar of the rule")])
CP4 = "  push('many', `But ${size} checks at ${pct} each are ${size} chances to be wrong. If each is wrong ${pct} of the time and the slices have nothing to do with each other, at least one is wrong in ${byChance(alpha, size)} of 100 releases that change nothing.`);"
each(CP4, [("byChance(alpha, size)", "byChance(alpha, size - 1)", "caption: one check too few"), ("byChance(alpha, size)", "byChance(trace.bars.together, size)", "caption: the checks of the rule are counted"), ("at least one is wrong", "every one is wrong", "caption: every one is wrong")])
CP5 = "  push('rule', `The rule: the ${pct} is for all ${size} checks together, so each slice is held to ${alpha} / ${size} = ${bar}, the green line. That flags ${flagsSaid(trace.flagged.together)}.`);"
each(CP5, [("flagsSaid(trace.flagged.together)", "flagsSaid(trace.flagged.alone)", "caption: the fifth beat tells what shipped flags"), ("flagsSaid(trace.flagged.together)", "flagsSaid(trace.practice.turn)", "caption: the fifth beat tells what the practice variation flags"),
           ("${alpha} / ${size} = ${bar}", "${alpha} * ${size} = ${bar}", "caption: the bar is multiplied"), ("the green line", "the red line", "caption: the red line of the rule")])
CP6 = "  push('both', `At ${alpha} each: ${trace.flagged.alone.length} of ${size} slices flagged. At ${bar} each: ${trace.flagged.together.length} of ${size}. Together the ${size} bars of ${bar} add up to ${alpha}, so at most ${pct} of the releases that change nothing get a flag.`);"
each(CP6, [("${trace.flagged.alone.length} of ${size} slices flagged. At ${bar} each: ${trace.flagged.together.length} of", "${trace.flagged.together.length} of ${size} slices flagged. At ${bar} each: ${trace.flagged.alone.length} of", "caption: the two numbers of flags are swapped"),
           ("so at most ${pct}", "so at least ${pct}", "caption: at least"), ("bars of ${bar} add up to ${alpha}", "bars of ${alpha} add up to ${bar}", "caption: the sum is told the other way round")])
CP7 = "  push('practice', `Practice variation: the slices are taken in turn, each held to ${alpha} over the number still open: ${alpha} / ${size}, then ${alpha} / ${size - 1}, and so on. That flags ${flagsSaid(trace.practice.turn)}${trace.practice.ends === null ? '' : `, and ${trace.practice.ends} ends it`}.`);"
each(CP7, [("flagsSaid(trace.practice.turn)", "flagsSaid(trace.practice.shipped)", "caption: the practice variation tells what it flags as shipped"), ("then ${alpha} / ${size - 1}", "then ${alpha} / ${size + 1}", "caption: the second bar is stricter"),
           ("trace.practice.ends === null ? '' : `, and ${trace.practice.ends} ends it`", "`, and ${trace.practice.ends} ends it`", "caption: nothing ends it and null is named"), ("ends it`}", "is flagged`}", "caption: the slice that ends it is told as flagged")])
TL = "  return { beats, duration: t, markers: beats.map((beat) => beat.start) };"
each(TL, [("beats.map((beat) => beat.start)", "beats.map((beat) => beat.start + beat.duration)", "timeline: a marker at the end of every beat"), ("duration: t,", "duration: t + 1,", "timeline: a second after the last beat")])

# ---------------------------------------------------------------- the scene
each("const clamp01 = (v) => Math.max(0, Math.min(1, v));", [("Math.max(0, Math.min(1, v))", "Math.min(1, v)", "ramp: a part is less than nothing before its moment"), ("Math.max(0, Math.min(1, v))", "Math.max(0, v)", "ramp: a part is more than all of it after its moment")])
each("const ramp = (t, from, duration) => clamp01((t - from) / duration);", [("(t - from) / duration", "(t - from) * duration", "ramp: a longer fade is a faster one"), ("(t - from)", "(t + from)", "ramp: a part comes before its moment")])
each("export const X_NOTE = 28;", [("28", "30", "layout: the left edge is at 30")])
RW = "export const ROWS = { head: 74, top: 96, pitch: 24, counts: 110, chance: 222, each: 280, all: 345 };"
each(RW, [("head: 74", "head: 76", "layout: the headings are lower"), ("top: 96", "top: 98", "layout: the slices are lower"), ("pitch: 24", "pitch: 25", "layout: the slices are farther apart"), ("counts: 110", "counts: 112", "layout: the counts are farther right"),
          ("chance: 222", "chance: 224", "layout: the chances are farther right"), ("each: 280", "each: 282", "layout: the first verdicts are farther right"), ("all: 345", "all: 347", "layout: the second verdicts are farther right")])
SC = "export const SCALE = { left: 430, decade: 135, most: 432, high: 8, up: 8, marks: [1, 0.1, 0.01, 0.001], lineTop: 84, lineUnder: 6, label: 14, tickUp: 11, tickHigh: 14 };"
each(SC, [("left: 430", "left: 432", "layout: the bars start farther right"), ("decade: 135", "decade: 136", "layout: a longer step of the scale"), ("most: 432", "most: 430", "layout: a shorter scale"), ("high: 8,", "high: 9,", "layout: thicker bars"), ("up: 8,", "up: 9,", "layout: higher bars"),
          ("marks: [1, 0.1, 0.01, 0.001]", "marks: [1, 0.1, 0.01]", "layout: three marks on the scale"), ("marks: [1, 0.1, 0.01, 0.001]", "marks: [1, 0.5, 0.01, 0.001]", "layout: a mark at a half"), ("lineTop: 84", "lineTop: 86", "layout: the lines start lower"),
          ("lineUnder: 6", "lineUnder: 7", "layout: the lines end lower"), ("label: 14", "label: 15", "layout: the bars under the lines stand lower"), ("tickUp: 11", "tickUp: 12", "layout: higher ticks"), ("tickHigh: 14", "tickHigh: 15", "layout: longer ticks")])
each("export const rowY = (place) => ROWS.top + ROWS.pitch * place;", [("ROWS.top + ROWS.pitch * place", "ROWS.head + ROWS.pitch * place", "layout: the first slice stands on the headings"), ("ROWS.pitch * place", "ROWS.pitch * (place + 1)", "layout: the first slice stands a line lower")])
RC = "export const reach = (value) => Math.min(SCALE.most, Math.round(SCALE.decade * Math.log10(1 / value) * 100) / 100);"
each(RC, [("Math.min(SCALE.most, ", "Math.max(0, ", "reach: a bar can be longer than the scale"), ("Math.log10(1 / value)", "Math.log10(value)", "reach: the bars go to the left"), ("Math.log10(1 / value)", "Math.log(1 / value)", "reach: another logarithm"),
          ("* 100) / 100", "* 10) / 10", "reach: kept to a tenth"), ("Math.round(SCALE.decade * Math.log10(1 / value) * 100) / 100", "SCALE.decade * (1 - value)", "reach: a bar is as long as the chance is short of 1"), ("Math.round(", "Math.floor(", "reach: cut and not rounded")])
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
add("  const size = trace.slices.length;\n  return { t, beatIndex,", "  const size = trace.practice.bars.length;\n  return { t, beatIndex,", "scene: as many slices come as the practice variation has bars")
L1 = "    rows: Math.ceil(state('slices', 0.45, 2.4) * size),"
each(L1, [("0.45, 2.4)", "0.55, 2.4)", "scene: the slices come later"), ("0.45, 2.4)", "0.45, 2.0)", "scene: the slices come faster"), ("state('slices',", "state('chances',", "scene: the slices come in the second beat"), ("Math.ceil(", "Math.floor(", "scene: a slice comes when its turn is over")])
L2 = "    grown: state('chances', 0.45, 2.0),"
each(L2, [("0.45, 2.0)", "0.55, 2.0)", "scene: the bars grow later"), ("0.45, 2.0)", "0.45, 2.4)", "scene: the bars grow slower"), ("state('chances',", "state('slices',", "scene: the bars grow in the first beat")])
each("    redLine: state('each', 0.4, 0.5),", [("0.4, 0.5)", "0.5, 0.5)", "scene: the red line comes later"), ("0.4, 0.5)", "0.4, 0.7)", "scene: the red line comes slower"), ("state('each',", "state('chances',", "scene: the red line comes in the second beat")])
L4 = "    redMarks: Math.ceil(state('each', 1.15, 2.4) * size),"
each(L4, [("1.15, 2.4)", "1.25, 2.4)", "scene: the verdicts as shipped come later"), ("1.15, 2.4)", "1.15, 2.0)", "scene: the verdicts as shipped come faster"), ("state('each',", "state('many',", "scene: the verdicts as shipped come in the fourth beat"),
          ("Math.ceil(", "Math.floor(", "scene: a verdict as shipped comes when its turn is over")])
each("    oldResult: state('many', 0.4, 0.5),", [("0.4, 0.5)", "0.5, 0.5)", "scene: the first result comes later"), ("0.4, 0.5)", "0.4, 0.7)", "scene: the first result comes slower"), ("state('many',", "state('each',", "scene: the first result comes in the third beat")])
each("    greenLine: state('rule', 0.4, 0.5),", [("0.4, 0.5)", "0.5, 0.5)", "scene: the green line comes later"), ("0.4, 0.5)", "0.4, 0.7)", "scene: the green line comes slower"), ("state('rule',", "state('many',", "scene: the green line comes in the fourth beat")])
L7 = "    greenMarks: Math.ceil(state('rule', 1.15, 2.4) * size),"
each(L7, [("1.15, 2.4)", "1.25, 2.4)", "scene: the verdicts of the rule come later"), ("1.15, 2.4)", "1.15, 2.0)", "scene: the verdicts of the rule come faster"), ("state('rule',", "state('both',", "scene: the verdicts of the rule come in the sixth beat"),
          ("Math.ceil(", "Math.floor(", "scene: a verdict of the rule comes when its turn is over")])
each("    newResult: state('both', 0.4, 0.5),", [("0.4, 0.5)", "0.5, 0.5)", "scene: the second result comes later"), ("0.4, 0.5)", "0.4, 0.7)", "scene: the second result comes slower"), ("state('both',", "state('rule',", "scene: the second result comes in the fifth beat")])
each("    practiceLine: state('practice', 0.4, 0.5),", [("0.4, 0.5)", "0.5, 0.5)", "scene: the practice lines come later"), ("0.4, 0.5)", "0.4, 0.7)", "scene: the practice lines come slower"), ("state('practice',", "state('both',", "scene: the practice lines come in the sixth beat")])
L10 = "    ticks: Math.ceil(state('practice', 0.45, 1.5) * trace.practice.bars.length),"
each(L10, [("0.45, 1.5)", "0.55, 1.5)", "scene: the ticks come later"), ("0.45, 1.5)", "0.45, 2.0)", "scene: the ticks come slower"), ("state('practice',", "state('both',", "scene: the ticks come in the sixth beat"), ("Math.ceil(", "Math.floor(", "scene: a tick comes when its turn is over"),
           ("* trace.practice.bars.length", "* trace.practice.turn.length", "scene: the slice that ends it has no tick"), ("* trace.practice.bars.length", "* size", "scene: as many ticks come as there are slices")])
each("    practiceResult: state('practice', 2.6, 0.5),", [("2.6, 0.5)", "2.7, 0.5)", "scene: the practice result comes later"), ("2.6, 0.5)", "2.6, 0.7)", "scene: the practice result comes slower"), ("state('practice',", "state('both',", "scene: the practice result comes in the sixth beat")])

# ---------------------------------------------------------------- the drawing
INKS = "const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';"
each(INKS, [("INK = '#e9edf6'", "INK = '#e9edf7'", "colors: another ink"), ("DIM = '#9aa5bd'", "DIM = '#9aa5be'", "colors: another dim"), ("BG = '#0d1119'", "BG = '#0d111a'", "colors: another ground"), ("TRACK = '#33405c'", "TRACK = '#33405d'", "colors: another track")])
COLS = "const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';"
each(COLS, [("GREEN = '#62d98a'", "GREEN = '#62d98b'", "colors: another green"), ("AMBER = '#f0b94b'", "AMBER = '#f0b94c'", "colors: another amber"), ("RED = '#e2606c'", "RED = '#e2606d'", "colors: another red")])
each("const MONO = 'ui-monospace, Menlo, Consolas, monospace';", [("'ui-monospace, Menlo, Consolas, monospace'", "'monospace'", "fonts: another family")])
each("function label_(ctx, text, x, y, color = DIM, size = 10.5) {", [("color = DIM", "color = INK", "label: the default color is ink"), ("size = 10.5", "size = 11", "label: a larger default size")])
each("  ctx.font = `${size}px ${MONO}`;", [("${size}px ${MONO}", "${size}pt ${MONO}", "label: points and not pixels")])
each("  ctx.textAlign = 'left';", [("'left'", "'center'", "label: the texts are centered")])
add("  ctx.fillStyle = color;\n  ctx.fillText(text, x, y);", "  ctx.fillText(text, x, y);\n  ctx.fillStyle = color;", "label: the color is set after the text")
add("  ctx.fillStyle = color;\n  ctx.fillText(text, x, y);", "  ctx.fillStyle = color;\n  ctx.fillText(text, y, x);", "label: the two places of a text are swapped")
add("  ctx.globalAlpha = 1;\n  ctx.fillStyle = BG;", "  ctx.fillStyle = BG;", "draw: a faint context stays faint")
add("  ctx.fillRect(0, 0, W, H);\n  ctx.textBaseline = 'alphabetic';", "  ctx.fillRect(0, 0, W, H);\n  ctx.textBaseline = 'top';", "draw: the texts hang from their line")
add("  ctx.fillRect(0, 0, W, H);\n  ctx.textBaseline = 'alphabetic';", "  ctx.textBaseline = 'alphabetic';", "draw: the canvas is not cleared")
add("  ctx.fillRect(0, 0, W, H);\n  ctx.textBaseline = 'alphabetic';", "  ctx.fillRect(0, 0, W, H - 1);\n  ctx.textBaseline = 'alphabetic';", "draw: the last line of the canvas is not cleared")
add("    if (alpha <= 0) return;\n", "", "fade: what has not come is drawn with nothing")
add("    if (alpha <= 0) return;\n", "    if (alpha < 1) return;\n", "fade: a part comes at once at the end of its fade")
add("    ctx.globalAlpha = alpha;\n    draw();", "    ctx.globalAlpha = 1;\n    draw();", "fade: no fading")
add("    draw();\n    ctx.globalAlpha = 1;", "    draw();", "fade: the strength is not set back")
each("  const say = (alpha, text, x, y, color) => faded(alpha, () => label_(ctx, text, x, y, color));", [("label_(ctx, text, x, y, color)", "label_(ctx, text, x, y)", "say: every faded line is dim")])
BAR = "  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };"
each(BAR, [("ctx.fillStyle = color; ", "", "bar: a box has the color of the text before it"), ("ctx.fillRect(x, y, wide, high)", "ctx.fillRect(x, y, high, wide)", "bar: the two sizes of a box are swapped")])
add("  const size = trace.slices.length;\n  const { alpha } = trace;\n  const pct", "  const size = trace.slices.length - 1;\n  const { alpha } = trace;\n  const pct", "draw: one slice too few is counted")
TI = "  label_(ctx, `flagged at ${pct} each: ${alone.length} of ${size} slices; at ${pct} for all of them together: ${together.length} of ${size}`, X_NOTE, 30, INK, 13);"
each(TI, [("${alone.length} of ${size} slices; at ${pct} for all of them together: ${together.length} of", "${together.length} of ${size} slices; at ${pct} for all of them together: ${alone.length} of", "title: the two numbers are swapped"), ("X_NOTE, 30, INK, 13)", "X_NOTE, 32, INK, 13)", "title: lower"),
          ("30, INK, 13)", "30, DIM, 13)", "title: dim"), ("INK, 13)", "INK, 12)", "title: smaller"), ("for all of them together", "for each of them", "title: other words")])
SUB = "  label_(ctx, 'each bar shows how unlikely so many losses are if nothing changed; a bar that reaches a line is flagged', X_NOTE, 50, DIM);"
each(SUB, [("X_NOTE, 50, DIM)", "X_NOTE, 52, DIM)", "subtitle: lower"), ("X_NOTE, 50, DIM)", "X_NOTE, 50, INK)", "subtitle: ink"), ("how unlikely", "how likely", "subtitle: other words")])
each("  label_(ctx, 'slice', X_NOTE, ROWS.head);", [("'slice'", "'slices'", "headings: another first heading"), ("X_NOTE, ROWS.head", "X_NOTE, ROWS.top", "headings: the first heading stands on the first slice")])
each("  label_(ctx, 'lost, won', ROWS.counts, ROWS.head);", [("'lost, won'", "'won, lost'", "headings: another second heading"), ("ROWS.counts, ROWS.head", "ROWS.chance, ROWS.head", "headings: the second heading stands over the chances")])
add("  if (scene.grown > 0) {\n    label_(ctx, 'chance', ROWS.chance, ROWS.head);", "  if (scene.grown >= 0) {\n    label_(ctx, 'chance', ROWS.chance, ROWS.head);", "headings: the scale is there from the start")
add("  if (scene.grown > 0) {\n    label_(ctx, 'chance', ROWS.chance, ROWS.head);", "  if (scene.grown > 0.5) {\n    label_(ctx, 'chance', ROWS.chance, ROWS.head);", "headings: the scale comes when the bars are half grown")
each("    label_(ctx, 'chance', ROWS.chance, ROWS.head);", [("'chance'", "'chances'", "headings: another third heading"), ("ROWS.chance, ROWS.head", "ROWS.each, ROWS.head", "headings: the third heading stands over the verdicts")])
M1 = "      bar(SCALE.left + reach(mark), ROWS.head + 4, 1, 4, DIM);"
each(M1, [("SCALE.left + reach(mark)", "SCALE.left + reach(mark) + 1", "scale: the marks stand farther right"), ("ROWS.head + 4, 1, 4, DIM", "ROWS.head + 5, 1, 4, DIM", "scale: the marks stand lower"), ("1, 4, DIM", "1, 5, DIM", "scale: longer marks"), ("1, 4, DIM", "1, 4, INK", "scale: ink marks")])
M2 = "      label_(ctx, String(mark), SCALE.left + reach(mark) + 4, ROWS.head);"
each(M2, [("reach(mark) + 4", "reach(mark) + 5", "scale: the numbers of the marks stand farther right"), ("String(mark)", "four(mark)", "scale: the marks have four places"), ("+ 4, ROWS.head)", "+ 4, ROWS.head, INK)", "scale: the numbers of the marks are ink")])
H4 = "  if (scene.redMarks > 0) label_(ctx, `${pct} each`, ROWS.each, ROWS.head);"
each(H4, [("if (scene.redMarks > 0) ", "", "headings: the heading as shipped is there from the start"), ("scene.redMarks > 0", "scene.redMarks > 1", "headings: the heading as shipped comes with the second verdict"), ("`${pct} each`", "`${alpha} each`", "headings: alpha and not the percent as shipped"),
          ("ROWS.each, ROWS.head", "ROWS.all, ROWS.head", "headings: the heading as shipped stands over the rule")])
H5 = "  if (scene.greenMarks > 0) label_(ctx, `${pct} in all`, ROWS.all, ROWS.head);"
each(H5, [("if (scene.greenMarks > 0) ", "", "headings: the heading of the rule is there from the start"), ("scene.greenMarks > 0", "scene.redMarks > 0", "headings: the heading of the rule comes with that as shipped"), ("`${pct} in all`", "`${pct} all`", "headings: another heading of the rule"),
          ("ROWS.all, ROWS.head", "ROWS.all, ROWS.top", "headings: the heading of the rule stands on the first slice")])
R0 = "  trace.slices.slice(0, scene.rows).forEach((slice, place) => {"
each(R0, [("slice(0, scene.rows)", "slice(0, scene.rows + 1)", "slices: a slice comes before its turn"), ("trace.slices.slice(0, scene.rows).forEach", "trace.slices.forEach", "slices: all slices are there at once")])
each("    const y = rowY(place);", [("rowY(place)", "rowY(place + 1)", "slices: the first slice stands a line lower")])
each("    label_(ctx, slice.name, X_NOTE, y, INK);", [("X_NOTE, y, INK", "X_NOTE, y", "slices: the names are dim"), ("slice.name", "slice.name.toUpperCase()", "slices: the names are in capital letters")])
R3 = "    label_(ctx, `${slice.lost} lost, ${slice.won} won`, ROWS.counts, y);"
each(R3, [("${slice.lost} lost, ${slice.won} won", "${slice.won} lost, ${slice.lost} won", "slices: the two counts are swapped"), ("ROWS.counts, y);", "ROWS.counts, y, INK);", "slices: the counts are ink"), ("ROWS.counts, y);", "ROWS.counts, y + 1);", "slices: the counts stand lower")])
add("    if (scene.grown > 0) {\n      label_(ctx, four(slice.chance)", "    if (scene.grown >= 0) {\n      label_(ctx, four(slice.chance)", "slices: the chances are there from the start")
R5 = "      label_(ctx, four(slice.chance), ROWS.chance, y, INK);"
each(R5, [("four(slice.chance)", "slice.chance.toFixed(3)", "slices: the chances have three places"), ("ROWS.chance, y, INK", "ROWS.chance, y, DIM", "slices: the chances are dim"), ("ROWS.chance, y, INK", "ROWS.chance, y + 1, INK", "slices: the chances stand lower")])
R6 = "      const green = slice.together && place < scene.greenMarks;"
each(R6, [("slice.together && place < scene.greenMarks", "slice.together", "slices: a bar is green before the rule has come to it"), ("place < scene.greenMarks", "place <= scene.greenMarks", "slices: a bar turns green a slice early"), ("slice.together &&", "slice.alone &&", "slices: a bar turns green for what shipped flags")])
R7 = "      const red = slice.alone && place < scene.redMarks;"
each(R7, [("slice.alone && place < scene.redMarks", "slice.alone", "slices: a bar is red before its verdict has come"), ("place < scene.redMarks", "place <= scene.redMarks", "slices: a bar turns red a slice early"), ("slice.alone &&", "!slice.alone &&", "slices: the bars that are not flagged turn red")])
R8 = "      bar(SCALE.left, y - SCALE.up, reach(slice.chance) * scene.grown, SCALE.high, green ? GREEN : (red ? RED : TRACK));"
each(R8, [("reach(slice.chance) * scene.grown", "reach(slice.chance)", "slices: the bars are there at once"), ("y - SCALE.up", "y + SCALE.up", "slices: the bars stand under the line"), ("green ? GREEN : (red ? RED : TRACK)", "red ? RED : (green ? GREEN : TRACK)", "slices: a bar that both flag stays red"),
          ("(red ? RED : TRACK)", "(red ? RED : DIM)", "slices: a bar that is not flagged is dim"), ("green ? GREEN :", "green ? AMBER :", "slices: a bar that the rule flags is amber"), ("bar(SCALE.left, y", "bar(SCALE.left + 1, y", "slices: the bars start farther right")])
R9 = "    if (place < scene.redMarks) label_(ctx, slice.alone ? 'flagged' : '-', ROWS.each, y, slice.alone ? RED : DIM);"
each(R9, [("if (place < scene.redMarks) ", "", "slices: the verdicts as shipped are there from the start"), ("place < scene.redMarks", "place <= scene.redMarks", "slices: a verdict as shipped comes a slice early"), ("slice.alone ? 'flagged' : '-'", "slice.together ? 'flagged' : '-'", "slices: the first column shows the rule"),
          ("slice.alone ? RED : DIM", "slice.alone ? RED : INK", "slices: a dash as shipped is ink"), ("slice.alone ? RED : DIM", "slice.alone ? GREEN : DIM", "slices: flagged as shipped is green"), ("'flagged' : '-', ROWS.each", "'flagged' : 'no', ROWS.each", "slices: no and not a dash as shipped"),
          ("ROWS.each, y,", "ROWS.each, y + 1,", "slices: the verdicts as shipped stand lower")])
R10 = "    if (place < scene.greenMarks) label_(ctx, slice.together ? 'flagged' : '-', ROWS.all, y, slice.together ? GREEN : DIM);"
each(R10, [("if (place < scene.greenMarks) ", "", "slices: the verdicts of the rule are there from the start"), ("place < scene.greenMarks", "place < scene.redMarks", "slices: the verdicts of the rule come with those as shipped"),
           ("slice.together ? 'flagged' : '-'", "slice.alone ? 'flagged' : '-'", "slices: the second column shows what shipped"), ("slice.together ? GREEN : DIM", "slice.together ? RED : DIM", "slices: flagged by the rule is red"),
           ("slice.together ? GREEN : DIM", "slice.together ? GREEN : INK", "slices: a dash of the rule is ink"), ("ROWS.all, y,", "ROWS.all, y + 1,", "slices: the verdicts of the rule stand lower")])
each("  const lineEnd = rowY(size - 1) + SCALE.lineUnder;", [("rowY(size - 1)", "rowY(size)", "lines: the lines end a slice lower"), ("+ SCALE.lineUnder", "- SCALE.lineUnder", "lines: the lines end above the last slice")])
add("  faded(scene.redLine, () => {", "  faded(scene.greenLine, () => {", "lines: the red line comes with the green one")
LR1 = "    bar(SCALE.left + reach(trace.bars.alone), SCALE.lineTop, 1, lineEnd - SCALE.lineTop, RED);"
each(LR1, [("reach(trace.bars.alone)", "reach(trace.bars.together)", "lines: the red line stands where the green one does"), ("SCALE.lineTop, 1, lineEnd", "SCALE.lineTop, 2, lineEnd", "lines: a thicker red line"), ("lineEnd - SCALE.lineTop, RED", "lineEnd - SCALE.lineTop, GREEN", "lines: the red line is green"),
           ("lineEnd - SCALE.lineTop, RED", "lineEnd, RED", "lines: the red line is as long as its end is low")])
LR2 = "    label_(ctx, String(alpha), SCALE.left + reach(trace.bars.alone) + 4, lineEnd + SCALE.label, RED);"
each(LR2, [("String(alpha)", "percent(alpha)", "lines: the red bar is told as a percent"), ("reach(trace.bars.alone) + 4", "reach(trace.bars.alone) + 5", "lines: the red bar stands farther right"), ("lineEnd + SCALE.label, RED", "lineEnd + SCALE.label, DIM", "lines: the red bar is dim"),
           ("lineEnd + SCALE.label, RED", "lineEnd, RED", "lines: the red bar stands on the end of its line")])
add("  faded(scene.greenLine, () => {", "  faded(scene.redLine, () => {", "lines: the green line comes with the red one")
LG1 = "    bar(SCALE.left + reach(trace.bars.together), SCALE.lineTop, 1, lineEnd - SCALE.lineTop, GREEN);"
each(LG1, [("reach(trace.bars.together)", "reach(trace.bars.alone)", "lines: the green line stands where the red one does"), ("SCALE.lineTop, 1, lineEnd", "SCALE.lineTop, 2, lineEnd", "lines: a thicker green line"), ("lineEnd - SCALE.lineTop, GREEN", "lineEnd - SCALE.lineTop, RED", "lines: the green line is red")])
LG2 = "    label_(ctx, `${alpha} / ${size}`, SCALE.left + reach(trace.bars.together) + 4, lineEnd + SCALE.label, GREEN);"
each(LG2, [("`${alpha} / ${size}`", "five(trace.bars.together)", "lines: the green bar is told as a number"), ("reach(trace.bars.together) + 4", "reach(trace.bars.together) + 5", "lines: the green bar stands farther right"), ("lineEnd + SCALE.label, GREEN", "lineEnd + SCALE.label, DIM", "lines: the green bar is dim")])
TK = "  bars.slice(0, scene.ticks).forEach((held, place) => bar(SCALE.left + reach(held), rowY(place) - SCALE.tickUp, 2, SCALE.tickHigh, AMBER));"
each(TK, [("bars.slice(0, scene.ticks).forEach", "bars.forEach", "ticks: all ticks are there from the start"), ("SCALE.left + reach(held)", "SCALE.left + reach(trace.bars.together)", "ticks: every tick stands on the green line"), ("rowY(place) - SCALE.tickUp", "rowY(place + 1) - SCALE.tickUp", "ticks: a tick stands a slice lower"),
          ("2, SCALE.tickHigh, AMBER", "1, SCALE.tickHigh, AMBER", "ticks: thinner ticks"), ("2, SCALE.tickHigh, AMBER", "2, SCALE.tickHigh, GREEN", "ticks: green ticks"), ("- SCALE.tickUp", "+ SCALE.tickUp", "ticks: the ticks stand under the line")])
PR1 = "  say(scene.practiceLine, `practice: flagged in turn: ${flagsSaid(turn)}`, X_NOTE, 342, AMBER);"
each(PR1, [("say(scene.practiceLine, `practice: flagged in turn", "say(scene.practiceResult, `practice: flagged in turn", "practice: the first line comes with the result"), ("flagsSaid(turn)", "flagsSaid(together)", "practice: the first line tells what the rule flags"),
           ("X_NOTE, 342, AMBER", "X_NOTE, 344, AMBER", "practice: the first line stands lower"), ("X_NOTE, 342, AMBER", "X_NOTE, 342, GREEN", "practice: the first line is green")])
PR2 = "  say(scene.practiceLine, ends === null ? `practice: every slice is flagged, and the last is held to ${alpha} / 1` : `practice: ${ends} ends it, with ${four(trace.slices[turn.length].chance)} over ${alpha} / ${size - turn.length} = ${five(bars[turn.length])}`, X_NOTE, 364, AMBER);"
each(PR2, [("say(scene.practiceLine, ends === null", "say(scene.practiceResult, ends === null", "practice: the second line comes with the result"), ("ends === null ? `", "ends !== null ? `", "practice: the two second lines are swapped"),
           ("four(trace.slices[turn.length].chance)", "four(trace.slices[0].chance)", "practice: the chance of the first slice is told for the one that ends it"), ("${alpha} / ${size - turn.length} =", "${alpha} / ${size} =", "practice: the bar of the slice that ends it is told as the first"),
           ("five(bars[turn.length])", "five(bars[0])", "practice: the first bar is told for the slice that ends it"), ("the last is held to ${alpha} / 1`", "the last is held to ${alpha}`", "practice: other words when every slice is flagged"),
           ("X_NOTE, 364, AMBER", "X_NOTE, 366, AMBER", "practice: the second line stands lower"), ("X_NOTE, 364, AMBER", "X_NOTE, 364, RED", "practice: the second line is red")])
RO = "  say(scene.oldResult, `flagged at ${alpha} each: ${alone.length} of ${size} slices`, X_NOTE, 386, RED);"
each(RO, [("say(scene.oldResult,", "say(scene.redLine,", "results: the first result comes with the red line"), ("${alone.length} of ${size} slices`", "${together.length} of ${size} slices`", "results: the first result counts the flags of the rule"),
          ("flagged at ${alpha} each", "flagged at ${pct} each", "results: the first result tells the percent"), ("X_NOTE, 386, RED", "X_NOTE, 388, RED", "results: the first result stands lower"), ("X_NOTE, 386, RED", "X_NOTE, 386, GREEN", "results: the first result is green")])
RN = "  say(scene.newResult, `flagged at ${alpha} / ${size} = ${five(trace.bars.together)} each: ${together.length} of ${size} slices`, X_NOTE, 404, GREEN);"
each(RN, [("say(scene.newResult,", "say(scene.oldResult,", "results: the second result comes with the first"), ("${together.length} of ${size} slices`", "${alone.length} of ${size} slices`", "results: the second result counts the flags as shipped"),
          ("five(trace.bars.together)", "five(trace.bars.alone)", "results: the second result tells alpha for its bar"), ("X_NOTE, 404, GREEN", "X_NOTE, 406, GREEN", "results: the second result stands lower"), ("X_NOTE, 404, GREEN", "X_NOTE, 404, RED", "results: the second result is red")])
RP = "  say(scene.practiceResult, `practice: in turn, each slice is held to ${alpha} over the number of slices still open`, X_NOTE, 422, AMBER);"
each(RP, [("say(scene.practiceResult,", "say(scene.practiceLine,", "results: the practice result comes with the practice lines"), ("still open`", "that are left`", "results: the practice result has other words"), ("held to ${alpha} over", "held to ${pct} over", "results: the practice result tells the percent"),
          ("X_NOTE, 422, AMBER", "X_NOTE, 424, AMBER", "results: the practice result stands lower"), ("X_NOTE, 422, AMBER", "X_NOTE, 422, GREEN", "results: the practice result is green")])
each("  bar(30, 446, 18, 2, RED);", [("bar(30, 446", "bar(32, 446", "key: the first mark stands farther right"), ("18, 2, RED", "18, 2, GREEN", "key: the first mark is green"), ("18, 2, RED", "18, 3, RED", "key: the first mark is thicker")])
each("  label_(ctx, `as shipped: ${pct} for each slice`, 55, 451);", [("55, 451)", "57, 451)", "key: the first label stands farther right"), ("`as shipped: ${pct} for each slice`", "'as shipped'", "key: another first label"), ("55, 451)", "55, 451, RED)", "key: the first label is red"),
                                                                  ("${pct} for each", "${alpha} for each", "key: the first label tells alpha")])
each("  bar(330, 446, 18, 2, GREEN);", [("bar(330, 446", "bar(332, 446", "key: the second mark stands farther right"), ("18, 2, GREEN", "18, 2, RED", "key: the second mark is red")])
each("  label_(ctx, `the rule: ${pct} for all slices together`, 355, 451);", [("355, 451)", "357, 451)", "key: the second label stands farther right"), ("`the rule: ${pct} for all slices together`", "'the rule'", "key: another second label")])
each("  bar(778, 446, 18, 2, AMBER);", [("bar(778, 446", "bar(780, 446", "key: the third mark stands farther right"), ("18, 2, AMBER", "18, 2, GREEN", "key: the third mark is green")])
each("  label_(ctx, 'practice', 803, 451);", [("803, 451)", "805, 451)", "key: the third label stands farther right"), ("803, 451)", "803, 451, AMBER)", "key: the third label is amber"), ("'practice'", "'the practice'", "key: another third label")])
add("export const W = 900;", "export const W = 880;", "size: a narrower picture")
add("export const H = 486;", "export const H = 480;", "size: a lower picture")
add("export const STEP_MS = 50;", "export const STEP_MS = 40;", "size: a shorter tick")

ERRORS = E

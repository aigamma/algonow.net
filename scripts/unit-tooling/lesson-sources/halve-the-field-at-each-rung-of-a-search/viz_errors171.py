"""Deliberate errors for the model of the figure of lesson 171: each is one change of the text of
halvingModel.js that the figure tests must notice. An entry is (old, new, what)."""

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
each("  const place = index < 0 ? index + list.length : index;", [("index < 0 ? index + list.length : index", "index", "at: an index below zero does not count from the end"), ("index + list.length", "index + list.length - 1", "at: an index below zero counts one too far"),
                                                                ("index < 0 ?", "index <= 0 ?", "at: the first entry is read as one past the end")])
AT2 = "  if (place < 0 || place >= list.length) throw named('IndexError', 'list index out of range');"
each(AT2, [("place < 0 || ", "", "at: an index far below zero is not refused"), ("place >= list.length", "place > list.length", "at: the entry after the last is not refused"), ("named('IndexError',", "named('KeyError',", "at: another error"),
           ("'list index out of range'", "'index out of range'", "at: another message")])
each("  return list[place];", [("list[place]", "list[index]", "at: the entry is read where the index says")])
ROWOF = "const rowOf = (losses, trial) => { if (!losses.has(trial)) throw named('KeyError', String(trial)); return losses.get(trial); };"
each(ROWOF, [("if (!losses.has(trial)) throw named('KeyError', String(trial)); ", "", "row: a trial that is not there is not refused"), ("named('KeyError',", "named('IndexError',", "row: another error"), ("String(trial)", "'trial'", "row: the message does not name the trial")])
TABLEOF = "export const tableOf = (rows) => new Map(rows.map(([trial, row]) => [trial, row.map((loss) => (loss === null ? NaN : (loss === 'inf' ? Infinity : loss)))]));"
each(TABLEOF, [("loss === null ? NaN", "loss === null ? 0", "table: no number is read as zero"), ("loss === 'inf' ? Infinity", "loss === 'inf' ? NaN", "table: infinity is read as no number"), ("[trial, row.map(", "[String(trial), row.map(", "table: the trials are texts"),
               ("([trial, row]) =>", "([row, trial]) =>", "table: the two parts of a row are swapped")])
SORTVALUE = "export const sortValue = (loss) => (Number.isNaN(loss) ? Infinity : loss);"
each(SORTVALUE, [("? Infinity : loss", "? -Infinity : loss", "sort value: no number is ranked first"), ("? Infinity : loss", "? 1e9 : loss", "sort value: a large number stands in for infinity"), ("Number.isNaN(loss)", "!Number.isFinite(loss)", "sort value: minus infinity is ranked last"),
                 (": loss)", ": -loss)", "sort value: the highest number comes first"), ("Number.isNaN(loss) ? Infinity : loss", "loss", "sort value: a loss is ranked by itself")])
RANKED1 = "  const pairs = field.map((trial) => [value(at(rowOf(losses, trial), epoch - 1)), trial]);"
each(RANKED1, [("epoch - 1)", "epoch)", "ranked: it reads the loss of the next epoch"), ("epoch - 1)", "epoch - 2)", "ranked: it reads the loss of the epoch before"), ("value(at(rowOf(losses, trial), epoch - 1))", "at(rowOf(losses, trial), epoch - 1)", "ranked: the value that is handed in is not used"),
               ("at(rowOf(losses, trial), epoch - 1)", "rowOf(losses, trial)[epoch - 1]", "ranked: an epoch that no row has is not refused"), ("rowOf(losses, trial)", "losses.get(trial)", "ranked: a trial that is not there is not refused by name"),
               ("field.map(", "field.slice(1).map(", "ranked: the first trial of the field is left out"), ("field.map((trial)", "[...losses.keys()].map((trial)", "ranked: every trial of the table is ranked")])
RANKED2 = "  pairs.sort((one, other) => (one[0] < other[0] ? -1 : (one[0] > other[0] ? 1 : one[1] - other[1])));"
each(RANKED2, [("one[0] < other[0] ? -1 : (one[0] > other[0] ? 1 :", "one[0] < other[0] ? 1 : (one[0] > other[0] ? -1 :", "ranked: the highest loss comes first"), ("one[1] - other[1]", "other[1] - one[1]", "ranked: on a tie the higher number comes first"),
               ("one[1] - other[1]", "0", "ranked: on a tie the order of the field decides"), ("  pairs.sort((one, other) => (one[0] < other[0] ? -1 : (one[0] > other[0] ? 1 : one[1] - other[1])));", "", "ranked: the pairs are not sorted")])
each("  return pairs.map((pair) => pair[1]);", [("pair[1]", "pair[0]", "ranked: the losses come back and not the trials"), ("pairs.map(", "pairs.slice(0, -1).map(", "ranked: the last of the order is dropped")])
each("  const order = ranked(losses, [...losses.keys()], 1);", [("], 1);", "], last);", "first epoch: it ranks after the last epoch"), ("], 1);", "], 2);", "first epoch: it ranks after two epochs"), ("[...losses.keys()]", "[...losses.keys()].slice(1)", "first epoch: the first trial does not run")])
FE2 = "  return [at(order, 0), order.length + last - 1, [[1, order], [last, order.slice(0, 1)]]];"
each(FE2, [("at(order, 0)", "order[0]", "first epoch: an empty table is not refused"), ("at(order, 0)", "at(order, -1)", "first epoch: the last of the order wins"), ("order.length + last - 1", "order.length + last", "first epoch: the leader pays its first epoch twice"),
           ("order.length + last - 1", "order.length * last", "first epoch: every trial is counted to the end"), ("[[1, order],", "[[0, order],", "first epoch: the first rung is epoch zero"), ("[last, order.slice(0, 1)]", "[last, order]", "first epoch: every trial runs to the end"),
           ("[last, order.slice(0, 1)]", "[last, order.slice(0, 2)]", "first epoch: two trials run to the end"), ("[last, order.slice(0, 1)]", "[last, order.slice(-1)]", "first epoch: the last of the order runs to the end"),
           ("[last, order.slice(0, 1)]", "[last - 1, order.slice(0, 1)]", "first epoch: the leader stops an epoch early"), (", [last, order.slice(0, 1)]]", "]", "first epoch: the run of the leader is not a rung")])
H1 = "  if (!(first >= 1 && first <= last)) throw named('ValueError', 'the first rung lies between epoch 1 and the last epoch');"
each(H1, [("first <= last", "first < last", "halving: a first rung at the last epoch is refused"), ("first >= 1 && first <= last", "first >= 1", "halving: a first rung after the last epoch is taken"), ("first >= 1", "Math.abs(first) >= 1", "halving: a first rung below zero is taken"),
          ("!(first >= 1 && first <= last)", "first < 1 || first > last", "halving: a first rung that is no number is taken"), ("named('ValueError',", "named('IndexError',", "halving: the refusal is another error"),
          ("'the first rung lies between epoch 1 and the last epoch'", "'the first rung is out of range'", "halving: the refusal says something else")])
each("  let field = [...losses.keys()];", [("[...losses.keys()]", "[...losses.keys()].slice(1)", "halving: the first trial does not start"), ("[...losses.keys()]", "[...losses.keys()].slice(0, -1)", "halving: the last trial does not start")])
each("  let paid = 0;", [("0", "1", "halving: the first epoch is free")])
each("  let spent = 0;", [("0", "1", "halving: one epoch is paid before the start")])
H5 = "  for (let epoch = first; ; epoch = Math.min(2 * epoch, last)) {"
each(H5, [("let epoch = first;", "let epoch = 1;", "halving: the first rung is always after one epoch"), ("Math.min(2 * epoch, last)", "2 * epoch", "halving: the doubling may pass the last epoch"), ("Math.min(2 * epoch, last)", "Math.min(epoch + 1, last)", "halving: a rung after every epoch"),
          ("Math.min(2 * epoch, last)", "Math.min(3 * epoch, last)", "halving: the epochs are tripled"), ("Math.min(2 * epoch, last)", "Math.max(2 * epoch, last)", "halving: the second rung is the last epoch"),
          ("Math.min(2 * epoch, last)", "Math.min(epoch + first, last)", "halving: the rungs are the first rung apart")])
each("    spent += field.length * (epoch - paid);", [("field.length * (epoch - paid)", "field.length * epoch", "halving: every rung starts its trials again from nothing"), ("field.length * (epoch - paid)", "epoch - paid", "halving: a rung is paid for one trial"),
                                                    ("spent +=", "spent =", "halving: only the last rung is paid"), ("(epoch - paid)", "(epoch - paid + 1)", "halving: every rung pays one epoch more"), ("field.length *", "losses.size *", "halving: every trial of the table is paid at every rung")])
each("    paid = epoch;", [("    paid = epoch;", "", "halving: what was paid is forgotten")])
H8 = "    field = ranked(losses, field, epoch, value);"
each(H8, [("ranked(losses, field, epoch, value)", "ranked(losses, field, epoch)", "halving: the value that is handed in is not passed on"), ("ranked(losses, field, epoch, value)", "ranked(losses, field, 1, value)", "halving: every rung ranks by the first epoch"),
          ("ranked(losses, field, epoch, value)", "ranked(losses, field, last, value)", "halving: every rung ranks by the last epoch"), ("ranked(losses, field, epoch, value)", "ranked(losses, [...losses.keys()], epoch, value).slice(0, field.length)", "halving: a rung ranks the trials that were stopped too"),
          ("    field = ranked(losses, field, epoch, value);", "", "halving: the field is not ranked")])
each("    rungs.push([epoch, field]);", [("[epoch, field]", "[epoch, field.slice(0, 1)]", "halving: a rung keeps only its leader"), ("[epoch, field]", "[epoch - 1, field]", "halving: a rung is told an epoch early"), ("rungs.push(", "rungs.unshift(", "halving: the rungs come last first")])
H10 = "    if (epoch === last) return [at(field, 0), spent, rungs];"
each(H10, [("epoch === last", "epoch === last || field.length === 1", "halving: a field of one stops before the last epoch"), ("epoch === last", "2 * epoch > last", "halving: the search ends when the doubling would pass the last epoch"),
           ("at(field, 0)", "field[0]", "halving: an empty table is not refused"), ("at(field, 0)", "at(field, -1)", "halving: the last of the last rung wins"), ("spent, rungs]", "spent + 1, rungs]", "halving: one epoch more is told"),
           ("spent, rungs]", "spent, rungs.slice(1)]", "halving: the first rung is not told")])
H11 = "    field = field.slice(0, Math.max(1, Math.floor(field.length / 2)));"
each(H11, [("Math.max(1, Math.floor(field.length / 2))", "Math.floor(field.length / 2)", "halving: a field of one has no better half"), ("field.slice(0, Math.max(1, Math.floor(field.length / 2)))", "field.slice(-Math.max(1, Math.floor(field.length / 2)))", "halving: the worse half goes on"),
           ("Math.floor(field.length / 2)", "Math.ceil(field.length / 2)", "halving: the half is rounded up"), ("field.length / 2", "field.length / 3", "halving: a third goes on"), ("Math.max(1,", "Math.max(2,", "halving: two trials at least go on"),
           ("Math.floor(field.length / 2)", "field.length - 2", "halving: two trials stop at every rung"), ("Math.floor(field.length / 2)", "Math.floor(losses.size / 2)", "halving: half of the table goes on at every rung")])
S1 = "  for (const [epoch, field] of rungs) for (const trial of field) reached.set(trial, epoch);"
each(S1, [("reached.set(trial, epoch)", "reached.has(trial) || reached.set(trial, epoch)", "stops: the first rung of a trial is kept"), ("reached.set(trial, epoch)", "reached.set(trial, epoch + 1)", "stops: every trial is told an epoch late"),
          ("reached.set(trial, epoch)", "reached.set(trial, field.length)", "stops: the size of the field is kept"), ("of rungs)", "of rungs.slice(0, -1))", "stops: the last rung is not read"), ("of rungs)", "of rungs.slice(1))", "stops: the first rung is not read"),
          ("of field)", "of field.slice(0, 1))", "stops: only the leader of a rung is read"), ("of field)", "of field.slice(1))", "stops: the leader of a rung is not read")])
each("  if (trial === winner) return 'the winner';", [("trial === winner", "trial !== winner", "told: every trial but the winner is the winner"), ("'the winner'", "'winner'", "told: the winner in another word")])
T2 = "  if (!reached.has(trial)) throw named('KeyError', String(trial));"
each(T2, [("  if (!reached.has(trial)) throw named('KeyError', String(trial));", "", "told: a trial that was never ranked is not refused"), ("named('KeyError',", "named('ValueError',", "told: another error"), ("String(trial)", "String(winner)", "told: the message names the winner")])
add("  if (trial === winner) return 'the winner';\n  if (!reached.has(trial)) throw named('KeyError', String(trial));", "  if (!reached.has(trial)) throw named('KeyError', String(trial));\n  if (trial === winner) return 'the winner';", "told: a winner that was never ranked is refused")
each("  return `stopped after ${reached.get(trial)}`;", [("reached.get(trial)", "reached.get(trial) - 1", "told: a trial is told an epoch early"), ("`stopped after ", "`stopped at ", "told: a stop in other words"), ("reached.get(trial)", "reached.get(winner)", "told: every stop is that of the winner")])

# ---------------------------------------------------------------- the room
RM = "export const ROOM = { epochs: [2, 16], trials: [2, 8], number: 99, loss: 9.999, places: 3 };"
each(RM, [("epochs: [2, 16]", "epochs: [1, 16]", "room: a full run of one epoch"), ("epochs: [2, 16]", "epochs: [3, 16]", "room: a full run of two epochs is refused"), ("epochs: [2, 16]", "epochs: [2, 17]", "room: a full run of seventeen epochs"),
          ("epochs: [2, 16]", "epochs: [2, 15]", "room: a full run of sixteen epochs is refused"), ("trials: [2, 8]", "trials: [1, 8]", "room: one trial"), ("trials: [2, 8]", "trials: [3, 8]", "room: two trials are refused"), ("trials: [2, 8]", "trials: [2, 9]", "room: nine trials"),
          ("trials: [2, 8]", "trials: [2, 7]", "room: eight trials are refused"), ("number: 99", "number: 100", "room: a trial with the number 100"), ("number: 99", "number: 98", "room: a trial with the number 99 is refused"), ("loss: 9.999", "loss: 10", "room: a loss of ten"),
          ("loss: 9.999", "loss: 9.998", "room: a loss of 9.999 is refused"), ("places: 3", "places: 4", "room: a loss with four places"), ("places: 3", "places: 2", "room: a loss with three places is refused")])
ISLOSS = "const isLoss = (loss) => loss >= 0 && loss <= ROOM.loss && Math.round(loss * 10 ** ROOM.places) / 10 ** ROOM.places === loss;"
each(ISLOSS, [("loss >= 0 && ", "", "room: a loss below zero passes"), ("loss <= ROOM.loss && ", "", "room: any loss above zero passes"), ("loss >= 0", "loss > 0", "room: a loss of zero is refused"), ("loss <= ROOM.loss", "loss < ROOM.loss", "room: the largest loss is refused"),
              (" && Math.round(loss * 10 ** ROOM.places) / 10 ** ROOM.places === loss", "", "room: a loss with many places passes"), ("=== loss;", "== loss;", "room: a text that reads as a number passes")])
FITS1 = "const fits = (rows, epochs, none) => Array.isArray(rows) && rows.length >= ROOM.trials[0] && rows.length <= ROOM.trials[1]"
each(FITS1, [("Array.isArray(rows) && ", "", "room: what is no list is not refused by name"), ("rows.length >= ROOM.trials[0] && ", "", "room: too few trials pass"), (" && rows.length <= ROOM.trials[1]", "", "room: too many trials pass")])
FITS2 = ("  && rows.every((row) => Array.isArray(row) && row.length === 2 && Number.isInteger(row[0]) && row[0] >= 1 && row[0] <= ROOM.number && Array.isArray(row[1]) && row[1].length === epochs && row[1].every((loss) => isLoss(loss) || (none && loss === null)))"
         " && new Set(rows.map((row) => row[0])).size === rows.length;")
each(FITS2, [("Array.isArray(row) && ", "", "room: a row that is no list is not refused by name"), ("row.length === 2 && ", "", "room: a row with a third part passes"), ("Number.isInteger(row[0]) && ", "", "room: a number of a trial with a fraction passes"),
             ("row[0] >= 1 && ", "", "room: a trial with the number zero passes"), ("row[0] <= ROOM.number && ", "", "room: any number of a trial passes"), ("row[0] >= 1", "row[0] > 1", "room: a trial with the number 1 is refused"),
             ("row[0] <= ROOM.number", "row[0] < ROOM.number", "room: the largest number of a trial is refused"), ("Array.isArray(row[1]) && ", "", "room: losses that are no list are not refused by name"), ("row[1].length === epochs && ", "", "room: a row of another length passes"),
             ("row[1].every(", "row[1].some(", "room: one good loss is enough for a row"), ("isLoss(loss) || (none && loss === null)", "isLoss(loss)", "room: no number is refused in the practice variation too"),
             ("(none && loss === null)", "loss === null", "room: no number passes in the table of the lesson"), (" && new Set(rows.map((row) => row[0])).size === rows.length", "", "room: a number of a trial twice passes"), ("rows.every((row) =>", "rows.some((row) =>", "room: one good row is enough")])
GUARD = "  if (data.epochs < ROOM.epochs[0] || data.epochs > ROOM.epochs[1] || !fits(data.losses, data.epochs, false) || !fits(data.practice, data.epochs, true)) {"
each(GUARD, [("data.epochs < ROOM.epochs[0] || ", "", "room: a full run that is too short passes"), ("data.epochs > ROOM.epochs[1] || ", "", "room: a full run that is too long passes"), ("!fits(data.losses, data.epochs, false) || ", "", "room: any table passes"),
             (" || !fits(data.practice, data.epochs, true)", "", "room: any practice table passes"), ("fits(data.losses, data.epochs, false)", "fits(data.losses, data.epochs, true)", "room: the table of the lesson may lack numbers"),
             ("fits(data.practice, data.epochs, true)", "fits(data.practice, data.epochs, false)", "room: the practice table may not lack numbers")])
MSG1 = "    throw named('ValueError', `a full run of ${ROOM.epochs[0]} to ${ROOM.epochs[1]} epochs, and ${ROOM.trials[0]} to ${ROOM.trials[1]} trials and as many of the practice variation, each with a number from 1 to ${ROOM.number}, once, and a loss from 0 to ${"
each(MSG1, [("named('ValueError', `a full run", "named('TypeError', `a full run", "room: the refusal is another error"), ("${ROOM.epochs[0]} to ${ROOM.epochs[1]} epochs", "${ROOM.epochs[1]} to ${ROOM.epochs[0]} epochs", "room: the message has its numbers swapped"),
            ("a number from 1 to ${ROOM.number}", "a number from 1 to ${ROOM.places}", "room: the message gives a trial the places of a loss"), ("as many of the practice variation", "as many of the practice", "room: the message has other words")])
each("      ROOM.loss} with ${ROOM.places} places at most for every epoch`);", [("ROOM.loss} with", "ROOM.number} with", "room: the message gives a loss the number of a trial"), ("places at most", "places", "room: the message ends in other words")])

# ---------------------------------------------------------------- the trace
each("  const last = data.epochs;", [("data.epochs", "data.epochs - 1", "trace: a full run is an epoch shorter")])
each("  const losses = tableOf(data.losses);", [("tableOf(data.losses)", "tableOf(data.practice)", "trace: the searches run on the practice table")])
each("  const [shipped, costShipped, rungsShipped] = firstEpoch(losses, last);", [("firstEpoch(losses, last)", "halving(losses, 1, last)", "trace: as shipped the rule")])
each("  const [winner, cost, rungs] = halving(losses, 1, last);", [("halving(losses, 1, last)", "halving(losses, 2, last)", "trace: the rule starts after two epochs"), ("halving(losses, 1, last)", "firstEpoch(losses, last)", "trace: the rule is what shipped")])
each("  const was = stops(rungsShipped);", [("stops(rungsShipped)", "stops(rungs)", "trace: as shipped the stops are those of the rule")])
each("  const now = stops(rungs);", [("stops(rungs)", "stops(rungsShipped)", "trace: the stops of the rule are those as shipped")])
each("  const order = ranked(losses, [...losses.keys()], last);", [("], last);", "], 1);", "trace: the order at the end is that after one epoch")])
each("  const tried = tableOf(data.practice);", [("tableOf(data.practice)", "tableOf(data.losses)", "trace: the practice variation runs on the table of the lesson")])
TR7 = "  const [practiceWinner, practiceCost, practiceRungs] = halving(tried, 1, last, sortValue);"
each(TR7, [("halving(tried, 1, last, sortValue)", "halving(tried, 1, last)", "trace: the practice variation ranks a loss by itself"), ("halving(tried, 1, last, sortValue)", "halving(tried, 2, last, sortValue)", "trace: the practice variation starts after two epochs")])
each("  const end = at(tried.get(practiceWinner), -1);", [("-1)", "0)", "trace: the first loss of the practice winner is told as its last")])
TR9 = "    trials: data.losses.map(([trial, row]) => ({ trial, losses: row, shipped: was.get(trial), rule: now.get(trial), told: [told(was, trial, shipped), told(now, trial, winner)] })),"
each(TR9, [("shipped: was.get(trial), rule: now.get(trial)", "shipped: now.get(trial), rule: was.get(trial)", "trace: the two stops of a trial are swapped"), ("[told(was, trial, shipped), told(now, trial, winner)]", "[told(now, trial, winner), told(was, trial, shipped)]", "trace: the two tellings of a trial are swapped"),
           ("told(was, trial, shipped)", "told(was, trial, winner)", "trace: as shipped a trial is told with the winner of the rule"), ("losses: row,", "losses: row.slice(0, -1),", "trace: the last loss of a trial is dropped"), ("({ trial, losses", "({ trial: trial + 1, losses", "trace: the trials are numbered one higher")])
TR10 = "    shipped: { winner: shipped, spent: costShipped, rungs: rungsShipped, ends: at(losses.get(shipped), -1) },"
each(TR10, [("spent: costShipped", "spent: cost", "trace: as shipped the epochs of the rule"), ("rungs: rungsShipped", "rungs", "trace: as shipped the rungs of the rule"), ("at(losses.get(shipped), -1)", "at(losses.get(shipped), 0)", "trace: as shipped the first loss of the winner is its last"),
            ("winner: shipped,", "winner,", "trace: as shipped the winner of the rule")])
TR11 = "    rule: { winner, spent: cost, rungs, ends: at(losses.get(winner), -1) },"
each(TR11, [("spent: cost,", "spent: costShipped,", "trace: the rule has the epochs that shipped"), ("at(losses.get(winner), -1)", "at(losses.get(shipped), -1)", "trace: the rule ends where what shipped ends"), ("{ winner, spent", "{ winner: shipped, spent", "trace: the rule has the winner that shipped"),
            ("cost, rungs, ends", "cost, rungs: rungsShipped, ends", "trace: the rule has the rungs that shipped")])
TR12 = "    full: { winner: order[0], spent: losses.size * last, ends: at(losses.get(order[0]), -1), order },"
each(TR12, [("winner: order[0]", "winner: order[1]", "trace: the second at the end is told as the best"), ("losses.size * last", "losses.size + last", "trace: the epochs of a full search are a sum"), ("at(losses.get(order[0]), -1)", "at(losses.get(order[0]), 0)", "trace: the first loss of the best is told as its last"),
            (", order }", ", order: order.slice(1) }", "trace: the order at the end lacks its first")])
TR13 = ("    practice: { winner: practiceWinner, spent: practiceCost, rungs: practiceRungs, losses: data.practice, lost: data.practice.filter((row) => row[1].includes(null)).map((row) => row[0]), leader: ranked(tried, [...tried.keys()], 1, sortValue)[0],")
each(TR13, [("spent: practiceCost", "spent: cost", "trace: the practice variation has the epochs of the rule"), ("rungs: practiceRungs", "rungs", "trace: the practice variation has the rungs of the rule"), ("winner: practiceWinner", "winner", "trace: the practice variation has the winner of the rule"),
            ("losses: data.practice,", "losses: data.losses,", "trace: the practice variation is told with the table of the lesson"), ("row[1].includes(null)", "row[1][0] === null", "trace: a trial is lost only when its first loss is no number"),
            (".map((row) => row[0]), leader", ".map((row, place) => place + 1), leader", "trace: the lost trials are told by their places"), ("sortValue)[0],", "sortValue)[1],", "trace: the second after one epoch is told as the leader"),
            ("ranked(tried, [...tried.keys()], 1, sortValue)[0]", "ranked(tried, [...tried.keys()], 1)[0]", "trace: the leader of the practice variation is found without the value")])
each("      ends: Number.isNaN(end) ? null : end } };", [("Number.isNaN(end) ? null : end", "end", "trace: no number at the end is not told as none")])

# ---------------------------------------------------------------- the timeline
D = "const DURATION = { field: 4.2, shipped: 4.2, end: 4.4, rungs: 4.4, cost: 4.4, both: 4.2, practice: 4.2 };"
each(D, [("field: 4.2", "field: 4.4", "timeline: a longer first beat"), ("shipped: 4.2", "shipped: 4.4", "timeline: a longer second beat"), ("end: 4.4", "end: 4.2", "timeline: a shorter third beat"), ("rungs: 4.4", "rungs: 4.2", "timeline: a shorter fourth beat"),
         ("cost: 4.4", "cost: 4.2", "timeline: a shorter fifth beat"), ("both: 4.2", "both: 4.4", "timeline: a longer sixth beat"), ("practice: 4.2", "practice: 4.4", "timeline: a longer last beat")])
J = "export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);"
each(J, [("items.length < 2", "items.length < 3", "joined: two items stand without and"), ("items.length < 2", "items.length < 1", "joined: one item stands after and"), ("join(', ')} and ", "join(', ')}, and ", "joined: a comma before and"),
         ("join(', ')", "join(' ')", "joined: no commas"), ("items.slice(0, -1)", "items.slice(0, -2)", "joined: the item before the last is left out"), ("items[items.length - 1]", "items[0]", "joined: the first item stands last")])
SHOWN = "export const shown = (loss) => (loss === null ? 'no number' : loss.toFixed(3));"
each(SHOWN, [("'no number'", "'nan'", "shown: no number in another word"), ("toFixed(3)", "toFixed(2)", "shown: two places"), ("loss === null ? 'no number' : loss.toFixed(3)", "String(loss)", "shown: a loss as it is")])
EP = "export const epochs = (count) => `${count} ${count === 1 ? 'epoch' : 'epochs'}`;"
each(EP, [("count === 1 ?", "count <= 1 ?", "epochs: no epochs are told as one"), ("count === 1 ? 'epoch' : 'epochs'", "'epochs'", "epochs: one epochs"), ("? 'epoch' : 'epochs'", "? 'epochs' : 'epoch'", "epochs: the two words are swapped"), ("`${count} ${", "`${count + 1} ${", "epochs: one too many")])
PL = "export const PLACES = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'];"
each(PL, [("'second', 'third'", "'third', 'second'", "places: second and third are swapped"), ("'first', ", "", "places: the list starts with second"), ("'eighth'", "'last'", "places: the eighth is the last")])
PAID = "export const paid = (rungs) => rungs.map(([epoch, field], place) => [field.length, epoch - (place === 0 ? 0 : rungs[place - 1][0])]);"
each(PAID, [("epoch - (place === 0 ? 0 : rungs[place - 1][0])", "epoch", "paid: every rung pays from the start"), ("rungs[place - 1][0]", "rungs[0][0]", "paid: every rung pays from the first rung on"), ("[field.length, epoch", "[field.length - 1, epoch", "paid: a field is counted one too small"),
            ("[field.length, epoch - (place === 0 ? 0 : rungs[place - 1][0])]", "[epoch - (place === 0 ? 0 : rungs[place - 1][0]), field.length]", "paid: the two parts are swapped")])
PUSH = "  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };"
each(PUSH, [("start: t,", "start: t + 0.1,", "timeline: a beat starts late"), ("t += DURATION[kind];", "t += DURATION[kind] + 0.1;", "timeline: a pause between the beats")])
add("  const size = trace.trials.length;\n  const { shipped, rule, full, practice } = trace;\n  const leader", "  const size = trace.practice.losses.length;\n  const { shipped, rule, full, practice } = trace;\n  const leader", "caption: the practice trials are counted as the trials")
each("  const leader = trace.trials.find((row) => row.trial === shipped.winner);", [("shipped.winner", "rule.winner", "caption: the winner of the rule is told as the leader")])
each("  const place = full.order.indexOf(shipped.winner);", [("shipped.winner", "rule.winner", "caption: the place at the end is that of the winner of the rule"), ("full.order.indexOf(", "shipped.rungs[0][1].indexOf(", "caption: the place at the end is that after one epoch")])
each("  const sizes = rule.rungs.map((rung) => rung[1].length);", [("rule.rungs.map(", "shipped.rungs.map(", "caption: the fields are those as shipped")])
add("  const lost = practice.lost.length;\n  push('field'", "  const lost = practice.losses.length;\n  push('field'", "caption: every practice trial is told as lost")
CP1 = "  push('field', `${size} trials of a search, each with a learning rate of its own. After 1 epoch trial ${shipped.winner} has the lowest loss, ${shown(leader.losses[0])}.`);"
each(CP1, [("leader.losses[0]", "leader.losses[1]", "caption: the loss after two epochs is told as that after one"), ("trial ${shipped.winner} has", "trial ${full.winner} has", "caption: the best at the end is told as the leader"), ("a learning rate of its own", "its own learning rate", "caption: other words in the first beat")])
CP2 = "  push('shipped', `As shipped every trial runs 1 epoch, and the leader runs on alone to epoch ${trace.epochs}: ${shipped.spent} epochs. The winner is trial ${shipped.winner}.`);"
each(CP2, [("${shipped.spent} epochs", "${rule.spent} epochs", "caption: the epochs of the rule are told as shipped"), ("to epoch ${trace.epochs}", "to epoch ${size}", "caption: the number of trials is told as the last epoch"), ("The winner is trial ${shipped.winner}", "The winner is trial ${full.winner}", "caption: the best at the end is told as the winner as shipped"),
           ("runs on alone", "runs on", "caption: other words in the second beat")])
CP3A = "  push('end', place === 0 ? `Run to the end, trial ${shipped.winner} has the lowest loss of the ${size}, ${shown(shipped.ends)}: here the fast start held.`"
each(CP3A, [("place === 0 ?", "place !== 0 ?", "caption: the two sentences of the third beat are swapped"), ("here the fast start held", "the fast start held", "caption: other words when the leader ends lowest"), ("lowest loss of the ${size},", "lowest loss of the ${sizes[1]},", "caption: the better half is told as the field")])
CP3B = "    : `Run to the end, trial ${shipped.winner} is ${PLACES[place]} of ${size} with ${shown(shipped.ends)}: trial ${full.winner} ends lowest, at ${shown(full.ends)}. A fast start did not hold.`);"
each(CP3B, [("PLACES[place]", "PLACES[place - 1]", "caption: the leader is told a place too high"), ("with ${shown(shipped.ends)}", "with ${shown(rule.ends)}", "caption: the leader is told with the loss of the winner of the rule"), ("at ${shown(full.ends)}", "at ${shown(shipped.ends)}", "caption: the best is told with the loss of the leader"),
            ("trial ${full.winner} ends lowest", "trial ${shipped.winner} ends lowest", "caption: the leader is told as the best at the end"), ("did not hold", "held", "caption: a fast start held"), ("of ${size} with", "of ${sizes[1]} with", "caption: the place is told among the better half")])
CP4 = "  push('rungs', `The rule: after 1 epoch the better half of the field goes on, ${sizes[1]} of ${size} trials, and the rest stops. The rungs come after ${joined(rule.rungs.map((rung) => String(rung[0])))} epochs, and at each one the field is ranked again.`);"
each(CP4, [("${sizes[1]} of ${size} trials", "${sizes[0]} of ${size} trials", "caption: the whole field is told as its better half"), ("${sizes[1]} of ${size} trials", "${size} of ${sizes[1]} trials", "caption: the two numbers of the fourth beat are swapped"),
           ("joined(rule.rungs.map(", "joined(shipped.rungs.map(", "caption: the rungs are those as shipped"), ("String(rung[0])", "String(rung[1].length)", "caption: the fields are told as the rungs"), ("better half", "worse half", "caption: the worse half goes on")])
CP5 = "  push('cost', `A rung trains only its field, and only the epochs since the rung before: ${paid(rule.rungs).map(([count, more]) => count * more).join(' + ')} = ${rule.spent} epochs. The winner is trial ${rule.winner}, which ends at ${shown(rule.ends)}.`);"
each(CP5, [("count * more", "count + more", "caption: a rung pays its field plus its epochs"), (".join(' + ')", ".join(', ')", "caption: the rungs stand without a plus"), ("= ${rule.spent} epochs", "= ${shipped.spent} epochs", "caption: the sum is that as shipped"),
           ("The winner is trial ${rule.winner}, which", "The winner is trial ${shipped.winner}, which", "caption: the winner of the rule is told as the one that shipped"), ("ends at ${shown(rule.ends)}", "ends at ${shown(shipped.ends)}", "caption: the rule is told with the loss that shipped"),
           ("paid(rule.rungs)", "paid(shipped.rungs)", "caption: what is paid is that as shipped")])
CP6A = "  push('both', `As shipped: ${shipped.spent} epochs, and a loss of ${shown(shipped.ends)} at the end. With the rule: ${rule.spent} epochs and ${shown(rule.ends)}. ${rule.winner === full.winner"
each(CP6A, [("As shipped: ${shipped.spent} epochs", "As shipped: ${rule.spent} epochs", "caption: the sixth beat has the epochs of the rule as shipped"), ("a loss of ${shown(shipped.ends)}", "a loss of ${shown(rule.ends)}", "caption: the sixth beat has the loss of the rule as shipped"),
            ("With the rule: ${rule.spent} epochs", "With the rule: ${shipped.spent} epochs", "caption: the sixth beat has the epochs that shipped for the rule"), ("epochs and ${shown(rule.ends)}.", "epochs and ${shown(full.ends)}.", "caption: the rule is told with the lowest loss of all"),
            ("rule.winner === full.winner", "rule.winner !== full.winner", "caption: the two endings of the sixth beat are swapped"), ("rule.winner === full.winner", "shipped.winner === full.winner", "caption: the ending is chosen by the winner that shipped")])
CP6B = "    ? `That is the lowest loss of the ${size} trials, which a run of every trial to the end finds for ${full.spent} epochs.`"
each(CP6B, [("for ${full.spent} epochs", "for ${rule.spent} epochs", "caption: a full search is told with the epochs of the rule"), ("the lowest loss", "the highest loss", "caption: the highest loss"), ("of the ${size} trials, which", "of the ${full.spent} trials, which", "caption: the epochs are told as the trials")])
CP6C = "    : `The lowest loss of the ${size} trials is ${shown(full.ends)}, of trial ${full.winner}: the rule stopped it after ${epochs(trace.trials.find((row) => row.trial === full.winner).rule)}.`}`);"
each(CP6C, [("is ${shown(full.ends)}", "is ${shown(rule.ends)}", "caption: the lowest loss is told as that of the rule"), ("of trial ${full.winner}:", "of trial ${rule.winner}:", "caption: the winner of the rule is told as the best"), ("=== full.winner).rule", "=== full.winner).shipped", "caption: the best is told with its stop as shipped"),
            ("row.trial === full.winner).rule", "row.trial === rule.winner).rule", "caption: the stop of the winner is told for the best"), ("the rule stopped it", "the rule kept it", "caption: the rule kept it")])
CP7 = "  push('practice', `Practice variation: ${lost} of ${practice.losses.length} trials ${lost === 1 ? 'reports' : 'report'} a loss that is not a number. Such a loss is ranked behind every number, and the winner is trial ${practice.winner}, for ${practice.spent} epochs.`);"
each(CP7, [("${lost} of ${practice.losses.length} trials", "${practice.losses.length} of ${lost} trials", "caption: the two numbers of the practice variation are swapped"), ("lost === 1 ? 'reports' : 'report'", "lost === 1 ? 'report' : 'reports'", "caption: one trial report"),
           ("the winner is trial ${practice.winner}, for", "the winner is trial ${rule.winner}, for", "caption: the practice variation is told with the winner of the rule"), ("for ${practice.spent} epochs", "for ${rule.spent} epochs", "caption: the practice variation is told with the epochs of the rule"),
           ("behind every number", "before every number", "caption: before every number"), ("of ${practice.losses.length} trials", "of ${size} trials", "caption: the practice variation is told with the trials of the lesson")])
TL = "  return { beats, duration: t, markers: beats.map((beat) => beat.start) };"
each(TL, [("beats.map((beat) => beat.start)", "beats.map((beat) => beat.start + beat.duration)", "timeline: a marker at the end of every beat"), ("duration: t,", "duration: t + 1,", "timeline: a second after the last beat")])

# ---------------------------------------------------------------- the scene
each("const clamp01 = (v) => Math.max(0, Math.min(1, v));", [("Math.max(0, Math.min(1, v))", "Math.min(1, v)", "ramp: a part is less than nothing before its moment"), ("Math.max(0, Math.min(1, v))", "Math.max(0, v)", "ramp: a part is more than all of it after its moment")])
each("const ramp = (t, from, duration) => clamp01((t - from) / duration);", [("(t - from) / duration", "(t - from) * duration", "ramp: a longer fade is a faster one"), ("(t - from)", "(t + from)", "ramp: a part comes before its moment")])
each("export const X_NOTE = 28;", [("28", "30", "layout: the left edge is at 30")])
RW = "export const ROWS = { head: 72, top: 92, pitch: 24, loss: 96, wide: 64, shipped: 450, rule: 640, box: 6, boxLeft: 12, boxUp: 7 };"
each(RW, [("head: 72", "head: 74", "layout: the headings are lower"), ("top: 92", "top: 94", "layout: the trials are lower"), ("pitch: 24", "pitch: 25", "layout: the trials are farther apart"), ("loss: 96", "loss: 98", "layout: the losses are farther right"),
          ("wide: 64", "wide: 66", "layout: the losses are farther apart"), ("shipped: 450", "shipped: 452", "layout: what shipped is farther right"), ("rule: 640", "rule: 642", "layout: the rule is farther right"), ("box: 6,", "box: 7,", "layout: a larger box"),
          ("boxLeft: 12", "boxLeft: 13", "layout: the box is farther left"), ("boxUp: 7", "boxUp: 8", "layout: the box is higher")])
each("export const LINES = { cost: 296, full: 316 };", [("cost: 296", "cost: 298", "layout: what the rule pays is lower"), ("full: 316", "full: 318", "layout: the full search is lower")])
each("export const rowY = (place) => ROWS.top + ROWS.pitch * place;", [("ROWS.top + ROWS.pitch * place", "ROWS.head + ROWS.pitch * place", "layout: the first trial stands on the headings"), ("ROWS.pitch * place", "ROWS.pitch * (place + 1)", "layout: the first trial stands a line lower")])
each("export const lossX = (rung) => ROWS.loss + ROWS.wide * rung;", [("ROWS.wide * rung", "ROWS.wide * (rung + 1)", "layout: the first loss stands a column farther right"), ("ROWS.loss + ROWS.wide * rung", "ROWS.loss + ROWS.pitch * rung", "layout: the losses are a line apart and not a column")])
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
add("  const size = trace.trials.length;\n  return { t, beatIndex,", "  const size = trace.practice.losses.length;\n  return { t, beatIndex,", "scene: as many trials come as the practice variation has")
L1 = "    rows: Math.ceil(state('field', 0.47, 2.7) * size),"
each(L1, [("0.47, 2.7)", "0.57, 2.7)", "scene: the trials come later"), ("0.47, 2.7)", "0.47, 2.4)", "scene: the trials come faster"), ("state('field',", "state('shipped',", "scene: the trials come in the second beat"), ("Math.ceil(", "Math.floor(", "scene: a trial comes when its turn is over"),
          ("* size)", "* (size - 1))", "scene: the last trial never comes")])
L2 = "    shipped: Math.ceil(state('shipped', 0.47, 2.7) * size),"
each(L2, [("0.47, 2.7)", "0.57, 2.7)", "scene: what shipped comes later"), ("0.47, 2.7)", "0.47, 2.4)", "scene: what shipped comes faster"), ("state('shipped',", "state('field',", "scene: what shipped comes in the first beat"), ("Math.ceil(", "Math.floor(", "scene: a trial is told as shipped when its turn is over"),
          ("* size)", "* (size - 1))", "scene: the last trial is never told as shipped")])
each("    rest: state('end', 0.4, 0.5),", [("0.4, 0.5)", "0.5, 0.5)", "scene: the later losses come later"), ("0.4, 0.5)", "0.4, 0.6)", "scene: the later losses fade in more slowly"), ("state('end',", "state('shipped',", "scene: the later losses come in the second beat")])
each("    oldResult: state('end', 1.6, 0.5),", [("1.6, 0.5)", "1.7, 0.5)", "scene: the result as shipped comes later"), ("1.6, 0.5)", "1.6, 0.6)", "scene: the result as shipped fades in more slowly"), ("state('end',", "state('rungs',", "scene: the result as shipped comes in the fourth beat")])
L5 = "    rungs: Math.ceil(state('rungs', 0.47, 2.7) * trace.rule.rungs.length),"
each(L5, [("0.47, 2.7)", "0.57, 2.7)", "scene: the rungs come later"), ("0.47, 2.7)", "0.47, 2.4)", "scene: the rungs come faster"), ("state('rungs',", "state('end',", "scene: the rungs come in the third beat"), ("Math.ceil(", "Math.floor(", "scene: a rung is done when its turn is over"),
          ("trace.rule.rungs.length", "trace.shipped.rungs.length", "scene: as many rungs come as the search that shipped has"), ("trace.rule.rungs.length)", "(trace.rule.rungs.length - 1))", "scene: the last rung never comes")])
each("    costLine: state('cost', 0.4, 0.5),", [("0.4, 0.5)", "0.5, 0.5)", "scene: what the rule pays comes later"), ("0.4, 0.5)", "0.4, 0.6)", "scene: what the rule pays fades in more slowly"), ("state('cost',", "state('rungs',", "scene: what the rule pays comes in the fourth beat")])
each("    newResult: state('cost', 1.6, 0.5),", [("1.6, 0.5)", "1.7, 0.5)", "scene: the result of the rule comes later"), ("1.6, 0.5)", "1.6, 0.6)", "scene: the result of the rule fades in more slowly"), ("state('cost',", "state('both',", "scene: the result of the rule comes in the sixth beat")])
each("    fullLine: state('both', 0.4, 0.5),", [("0.4, 0.5)", "0.5, 0.5)", "scene: the full search comes later"), ("0.4, 0.5)", "0.4, 0.6)", "scene: the full search fades in more slowly"), ("state('both',", "state('cost',", "scene: the full search comes in the fifth beat")])
each("    practiceLine: state('practice', 0.4, 0.5),", [("0.4, 0.5)", "0.5, 0.5)", "scene: the practice lines come later"), ("0.4, 0.5)", "0.4, 0.6)", "scene: the practice lines fade in more slowly"), ("state('practice',", "state('both',", "scene: the practice lines come in the sixth beat")])
each("    practiceResult: state('practice', 2.6, 0.5),", [("2.6, 0.5)", "2.7, 0.5)", "scene: the practice result comes later"), ("2.6, 0.5)", "2.6, 0.6)", "scene: the practice result fades in more slowly"), ("state('practice',", "state('both',", "scene: the practice result comes in the sixth beat")])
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
add("  const lost = practice.lost.length;\n  label_(ctx, `the winner", "  const lost = practice.losses.length;\n  label_(ctx, `the winner", "draw: every practice trial is told as lost")
TITLE = "  label_(ctx, `the winner ends at ${shown(shipped.ends)} as shipped, for ${epochs(shipped.spent)}, and at ${shown(rule.ends)} with the rule, for ${epochs(rule.spent)}`, X_NOTE, 30, INK, 13);"
each(TITLE, [("${shown(shipped.ends)} as shipped", "${shown(rule.ends)} as shipped", "title: as shipped the loss of the rule"), ("${epochs(shipped.spent)}, and at", "${epochs(rule.spent)}, and at", "title: as shipped the epochs of the rule"),
             ("${shown(rule.ends)} with the rule", "${shown(full.ends)} with the rule", "title: the rule has the lowest loss of all"), ("for ${epochs(rule.spent)}`", "for ${epochs(full.spent)}`", "title: the rule has the epochs of a full search"), ("X_NOTE, 30, INK, 13)", "X_NOTE, 32, INK, 13)", "title: lower"),
             ("INK, 13)", "INK, 12)", "title: smaller"), ("30, INK, 13)", "30, DIM, 13)", "title: dim"), ("the winner ends at", "the winner ends with", "title: other words")])
SUB = "  label_(ctx, 'a line for each trial: its loss after some epochs, bright where a search ranks by it, and how far each search lets it run', X_NOTE, 50, DIM);"
each(SUB, [("bright where a search ranks by it", "bright where it is ranked", "second line: other words"), ("X_NOTE, 50, DIM)", "X_NOTE, 52, DIM)", "second line: lower"), ("50, DIM)", "50, INK)", "second line: bright")])
each("  label_(ctx, 'trial', X_NOTE, ROWS.head);", [("'trial'", "'trials'", "head: another first heading"), ("X_NOTE, ROWS.head", "X_NOTE, ROWS.top", "head: the first heading stands on the first trial")])
each("  label_(ctx, 'after 1', lossX(0), ROWS.head);", [("'after 1'", "'after 1 epoch'", "head: another heading of the first loss"), ("lossX(0)", "lossX(1)", "head: the heading of the first loss stands a column right")])
HL = "  faded(scene.rest, () => rule.rungs.slice(1).forEach((rung, place) => label_(ctx, `after ${rung[0]}`, lossX(place + 1), ROWS.head)));"
each(HL, [("faded(scene.rest,", "faded(1,", "head: the later headings are there from the start"), ("rule.rungs.slice(1)", "rule.rungs", "head: the first rung has a heading twice"), ("lossX(place + 1)", "lossX(place)", "head: the later headings stand a column left"),
          ("`after ${rung[0]}`", "`after ${rung[1].length}`", "head: a later heading names the size of the field"), ("rule.rungs.slice(1)", "shipped.rungs.slice(1)", "head: the later headings are those of the search that shipped")])
HS = "  if (scene.shipped > 0) label_(ctx, 'as shipped', ROWS.shipped, ROWS.head);"
each(HS, [("scene.shipped > 0", "scene.rows > 0", "head: as shipped stands when the first trial comes"), ("'as shipped'", "'shipped'", "head: another heading for what shipped"), ("ROWS.shipped, ROWS.head", "ROWS.rule, ROWS.head", "head: as shipped stands over the rule")])
HR = "  if (scene.rungs > 0) label_(ctx, 'with the rule', ROWS.rule, ROWS.head);"
each(HR, [("scene.rungs > 0", "scene.shipped > 0", "head: with the rule stands when the first trial is told as shipped"), ("'with the rule'", "'the rule'", "head: another heading for the rule"), ("ROWS.rule, ROWS.head", "ROWS.shipped, ROWS.head", "head: with the rule stands over what shipped")])
each("  trace.trials.slice(0, scene.rows).forEach((row, place) => {", [("slice(0, scene.rows)", "slice(0, scene.rows + 1)", "rows: one trial too many"), ("trace.trials.slice(0, scene.rows).forEach(", "trace.trials.forEach(", "rows: every trial is there from the start")])
each("    const y = rowY(place);", [("rowY(place)", "rowY(place + 1)", "rows: every trial stands a line lower")])
each("    label_(ctx, String(row.trial), X_NOTE, y, INK);", [("String(row.trial)", "String(place + 1)", "rows: a trial is told by its place"), ("X_NOTE, y, INK)", "X_NOTE, y)", "rows: the number of a trial is dim")])
each("    label_(ctx, shown(row.losses[0]), lossX(0), y, INK);", [("row.losses[0]", "row.losses[1]", "rows: the loss after two epochs stands first"), ("lossX(0), y, INK)", "lossX(0), y)", "rows: the first loss is dim"), ("lossX(0), y", "lossX(1), y", "rows: the first loss stands a column right")])
LATER = "    faded(scene.rest, () => rule.rungs.slice(1).forEach((rung, later) => label_(ctx, shown(row.losses[rung[0] - 1]), lossX(later + 1), y, later + 1 < scene.rungs && row.rule >= rung[0] ? INK : DIM)));"
each(LATER, [("faded(scene.rest,", "faded(1,", "rows: the later losses are there from the start"), ("row.losses[rung[0] - 1]", "row.losses[later + 1]", "rows: the later losses are those of the next epochs"), ("lossX(later + 1)", "lossX(later)", "rows: the later losses stand a column left"),
             ("later + 1 < scene.rungs", "later < scene.rungs", "rows: a loss turns bright a rung early"), ("later + 1 < scene.rungs", "later + 2 < scene.rungs", "rows: a loss turns bright a rung late"), ("row.rule >= rung[0]", "row.rule > rung[0]", "rows: the last loss that a trial was ranked by stays dim"),
             ("row.rule >= rung[0]", "row.shipped >= rung[0]", "rows: the losses are bright where the search that shipped ran"), ("? INK : DIM", "? DIM : INK", "rows: bright and dim are swapped for the later losses"), ("later + 1 < scene.rungs && ", "", "rows: the ranked losses are bright from the start"),
             (" && row.rule >= rung[0]", "", "rows: every loss of a rung that is done is bright"), ("rule.rungs.slice(1)", "rule.rungs.slice(2)", "rows: the losses of the second rung are missing")])
each("    if (place < scene.shipped) {", [("place < scene.shipped", "place <= scene.shipped", "rows: a trial is told as shipped before its turn")])
each("      const won = row.trial === shipped.winner;", [("shipped.winner", "rule.winner", "rows: as shipped the winner of the rule is marked")])
RS = "      label_(ctx, row.told[0], ROWS.shipped, y, won ? RED : DIM);"
each(RS, [("row.told[0]", "row.told[1]", "rows: as shipped a trial is told as with the rule"), ("won ? RED : DIM", "won ? DIM : RED", "rows: as shipped the trials that stop are red"), ("ROWS.shipped, y", "ROWS.rule, y", "rows: what shipped stands in the column of the rule"),
          ("won ? RED : DIM", "won ? GREEN : DIM", "rows: the winner as shipped is green")])
BS = "      if (won) bar(ROWS.shipped - ROWS.boxLeft, y - ROWS.boxUp, ROWS.box, ROWS.box, RED);"
each(BS, [("if (won) ", "", "rows: every trial has a red box"), ("ROWS.shipped - ROWS.boxLeft", "ROWS.shipped + ROWS.boxLeft", "rows: the red box stands right of the text"), ("y - ROWS.boxUp", "y + ROWS.boxUp", "rows: the red box stands under the line"),
          ("ROWS.box, ROWS.box, RED", "ROWS.box, ROWS.box, GREEN", "rows: the box of the winner as shipped is green"), ("ROWS.box, ROWS.box, RED", "ROWS.box, ROWS.box + 1, RED", "rows: the red box is higher than wide")])
RR = "    if (scene.rungs > 0 && row.rule <= rule.rungs[scene.rungs - 1][0]) {"
each(RR, [("row.rule <= rule.rungs[scene.rungs - 1][0]", "row.rule < rule.rungs[scene.rungs - 1][0]", "rows: a trial is told with the rule a rung late"), ("rule.rungs[scene.rungs - 1][0]", "rule.rungs[0][0]", "rows: only the trials of the first rung are told with the rule"),
          ("scene.rungs > 0 && row.rule <= rule.rungs[scene.rungs - 1][0]", "scene.rungs > 0", "rows: every trial is told with the rule at the first rung"), ("row.rule <=", "row.shipped <=", "rows: a trial is told with the rule when it stops as shipped")])
each("      const won = row.trial === rule.winner;", [("rule.winner", "shipped.winner", "rows: with the rule the winner that shipped is marked")])
RU = "      label_(ctx, row.told[1], ROWS.rule, y, won ? GREEN : DIM);"
each(RU, [("row.told[1]", "row.told[0]", "rows: with the rule a trial is told as shipped"), ("won ? GREEN : DIM", "won ? DIM : GREEN", "rows: with the rule the trials that stop are green"), ("ROWS.rule, y", "ROWS.shipped, y", "rows: the rule stands in the column of what shipped"),
          ("won ? GREEN : DIM", "won ? RED : DIM", "rows: the winner of the rule is red")])
BR = "      if (won) bar(ROWS.rule - ROWS.boxLeft, y - ROWS.boxUp, ROWS.box, ROWS.box, GREEN);"
each(BR, [("if (won) ", "", "rows: every trial has a green box"), ("ROWS.rule - ROWS.boxLeft", "ROWS.rule + ROWS.boxLeft", "rows: the green box stands right of the text"), ("y - ROWS.boxUp", "y + ROWS.boxUp", "rows: the green box stands under the line"),
          ("ROWS.box, ROWS.box, GREEN", "ROWS.box, ROWS.box, RED", "rows: the box of the winner of the rule is red"), ("ROWS.box, ROWS.box, GREEN", "ROWS.box + 1, ROWS.box, GREEN", "rows: the green box is wider than high")])
COSTD = "  say(scene.costLine, `the rule pays ${paid(rule.rungs).map(([count, more]) => `${count} x ${more}`).join(' + ')} = ${epochs(rule.spent)}: a field times the epochs since the rung before`, X_NOTE, LINES.cost, GREEN);"
each(COSTD, [("say(scene.costLine,", "say(scene.newResult,", "lines: what the rule pays comes with its result"), ("paid(rule.rungs)", "paid(shipped.rungs)", "lines: what is paid is that as shipped"), ("`${count} x ${more}`", "`${more} x ${count}`", "lines: the two numbers of a rung are swapped"),
             (".join(' + ')", ".join(', ')", "lines: the rungs stand without a plus"), ("= ${epochs(rule.spent)}", "= ${epochs(shipped.spent)}", "lines: the sum is that as shipped"), ("LINES.cost, GREEN)", "LINES.cost, DIM)", "lines: what the rule pays is dim"),
             ("X_NOTE, LINES.cost", "X_NOTE, LINES.full", "lines: what the rule pays stands on the line of the full search"), ("a field times the epochs", "a field for the epochs", "lines: other words for what is paid")])
FULLD = "  say(scene.fullLine, `every trial to the end: ${epochs(full.spent)}, and the lowest loss is ${shown(full.ends)}, of trial ${full.winner}`, X_NOTE, LINES.full, INK);"
each(FULLD, [("say(scene.fullLine,", "say(scene.costLine,", "lines: the full search comes with what the rule pays"), ("${epochs(full.spent)}", "${epochs(rule.spent)}", "lines: the full search has the epochs of the rule"), ("${shown(full.ends)}", "${shown(rule.ends)}", "lines: the lowest loss is told as that of the rule"),
             ("of trial ${full.winner}", "of trial ${rule.winner}", "lines: the winner of the rule is told as the best"), ("LINES.full, INK)", "LINES.full, DIM)", "lines: the full search is dim"), ("every trial to the end", "all trials to the end", "lines: other words for the full search")])
P1 = "  say(scene.practiceLine, `practice: trial ${practice.leader} leads after 1 epoch, and ${lost} of ${practice.losses.length} trials ${lost === 1 ? 'reports' : 'report'} a loss that is not a number`, X_NOTE, 342, AMBER);"
each(P1, [("trial ${practice.leader} leads", "trial ${practice.winner} leads", "practice: the winner is told as the leader"), ("${lost} of ${practice.losses.length} trials", "${practice.losses.length} of ${lost} trials", "practice: the two numbers of the first line are swapped"),
          ("lost === 1 ? 'reports' : 'report'", "lost === 1 ? 'report' : 'reports'", "practice: one trial report"), ("X_NOTE, 342, AMBER)", "X_NOTE, 344, AMBER)", "practice: the first line is lower"), ("342, AMBER)", "342, DIM)", "practice: the first line is dim"),
          ("say(scene.practiceLine, `practice: trial", "say(scene.practiceResult, `practice: trial", "practice: the first line comes with the result"), ("leads after 1 epoch", "leads after 2 epochs", "practice: other words in the first line")])
P2 = "  say(scene.practiceLine, `practice: with such a loss behind every number, the winner is trial ${practice.winner}, with ${shown(practice.ends)} at the end, for ${epochs(practice.spent)}`, X_NOTE, 364, AMBER);"
each(P2, [("the winner is trial ${practice.winner}", "the winner is trial ${practice.leader}", "practice: the leader is told as the winner"), ("${shown(practice.ends)}", "${shown(rule.ends)}", "practice: the winner is told with the loss of the rule"), ("${epochs(practice.spent)}", "${epochs(rule.spent)}", "practice: the winner is told with the epochs of the rule"),
          ("X_NOTE, 364, AMBER)", "X_NOTE, 366, AMBER)", "practice: the second line is lower"), ("364, AMBER)", "364, DIM)", "practice: the second line is dim"), ("say(scene.practiceLine, `practice: with", "say(scene.practiceResult, `practice: with", "practice: the second line comes with the result"),
          ("behind every number", "before every number", "practice: other words in the second line")])
R1 = "  say(scene.oldResult, `as shipped: ${epochs(shipped.spent)}, and the winner is trial ${shipped.winner}, which ends at ${shown(shipped.ends)}`, X_NOTE, 386, RED);"
each(R1, [("say(scene.oldResult,", "say(scene.newResult,", "results: the result as shipped comes with that of the rule"), ("${epochs(shipped.spent)}", "${epochs(rule.spent)}", "results: as shipped the epochs of the rule"), ("trial ${shipped.winner}", "trial ${rule.winner}", "results: as shipped the winner of the rule"),
          ("${shown(shipped.ends)}", "${shown(rule.ends)}", "results: as shipped the loss of the rule"), ("X_NOTE, 386, RED)", "X_NOTE, 388, RED)", "results: the result as shipped is lower"), ("386, RED)", "386, GREEN)", "results: the result as shipped is green"),
          ("which ends at", "which ends with", "results: other words as shipped")])
R2 = "  say(scene.newResult, `with the rule: ${epochs(rule.spent)}, and the winner is trial ${rule.winner}, which ends at ${shown(rule.ends)}`, X_NOTE, 404, GREEN);"
each(R2, [("say(scene.newResult,", "say(scene.oldResult,", "results: the result of the rule comes with that as shipped"), ("${epochs(rule.spent)}", "${epochs(shipped.spent)}", "results: the rule has the epochs that shipped"), ("trial ${rule.winner}", "trial ${shipped.winner}", "results: the rule has the winner that shipped"),
          ("${shown(rule.ends)}", "${shown(shipped.ends)}", "results: the rule has the loss that shipped"), ("X_NOTE, 404, GREEN)", "X_NOTE, 406, GREEN)", "results: the result of the rule is lower"), ("404, GREEN)", "404, RED)", "results: the result of the rule is red"),
          ("`with the rule: ", "`the rule: ", "results: other words for the rule")])
R3 = "  say(scene.practiceResult, 'practice: a loss that is not a number is ranked last', X_NOTE, 422, AMBER);"
each(R3, [("say(scene.practiceResult,", "say(scene.practiceLine,", "results: the practice result comes with the practice lines"), ("ranked last", "ranked first", "results: ranked first"), ("X_NOTE, 422, AMBER)", "X_NOTE, 424, AMBER)", "results: the practice result is lower"),
          ("422, AMBER)", "422, GREEN)", "results: the practice result is green")])
each("  bar(30, 446, 18, 2, RED);", [("bar(30,", "bar(32,", "key: the red mark is farther right"), ("446,", "448,", "key: the red mark is lower"), ("18, 2,", "20, 2,", "key: the red mark is longer"), ("18, 2,", "18, 3,", "key: the red mark is thicker"), ("RED", "GREEN", "key: the first mark is green")])
each("  label_(ctx, 'as shipped: the leader after 1 epoch', 55, 451);", [("the leader after 1 epoch", "the leader", "key: other words for what shipped"), ("55, 451", "57, 451", "key: the first label is farther right"), ("55, 451", "55, 453", "key: the first label is lower")])
each("  bar(330, 446, 18, 2, GREEN);", [("bar(330,", "bar(332,", "key: the green mark is farther right"), ("446,", "448,", "key: the green mark is lower"), ("18, 2,", "20, 2,", "key: the green mark is longer"), ("GREEN", "RED", "key: the second mark is red")])
each("  label_(ctx, 'the rule: the better half at each rung', 355, 451);", [("the better half at each rung", "the better half", "key: other words for the rule"), ("355, 451", "357, 451", "key: the second label is farther right"), ("355, 451", "355, 453", "key: the second label is lower")])
each("  bar(778, 446, 18, 2, AMBER);", [("bar(778,", "bar(780,", "key: the amber mark is farther right"), ("446,", "448,", "key: the amber mark is lower"), ("18, 2,", "18, 3,", "key: the amber mark is thicker"), ("AMBER", "GREEN", "key: the third mark is green")])
each("  label_(ctx, 'practice', 803, 451);", [("'practice'", "'the practice'", "key: other words for the practice variation"), ("803, 451", "805, 451", "key: the third label is farther right"), ("803, 451", "803, 453", "key: the third label is lower")])

ERRORS = E

import sys, pathlib
root = pathlib.Path('repo/scenarios/score-an-extraction-field-by-field/python').resolve()
sys.path.insert(0, str(root / 'src')); sys.path.insert(0, str(root / 'tests'))
from field_scores.solution import exact_shipped, by_field, totals
import lesson_support as L
for name, make in (('focused', L.focused), ('scattered', L.scattered)):
    wanted, got = make()
    counts, made_up = by_field(wanted, got, L.NAMES)
    p, r = totals(counts, made_up)
    print(name, 'exact', exact_shipped(wanted, got), 'of', len(wanted), 'precision', round(100 * p, 2), 'recall', round(100 * r, 2), 'made up', made_up)
    print('   ', {f: (c['right'], c['wrong'], c['missing']) for f, c in counts.items()})
    worst = min(L.NAMES, key=lambda f: counts[f]['right'])
    print('    worst field', worst, counts[worst])

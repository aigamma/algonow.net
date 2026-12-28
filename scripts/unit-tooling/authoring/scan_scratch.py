"""Run the repository's prose scanner rules over scratch lessons that are not integrated yet.
Usage: python scan_scratch.py <scanner path> <proto dir> [<proto dir> ...]"""
import glob, json, os, runpy, sys
scanner = os.path.abspath(sys.argv[1])
total = 0
protos = [os.path.abspath(proto) for proto in sys.argv[2:]]
for proto in protos:
    root = os.path.join(proto, "repo")
    saved = sys.argv
    sys.argv = [scanner, root]
    space = runpy.run_path(scanner, run_name="scan_scratch")
    sys.argv = saved
    os.chdir(root)
    hits = 0
    hits += space["scan_text_files"](sorted(glob.glob("scenarios/*/content.jsx")), "PAGE")
    hits += space["scan_text_files"](sorted(glob.glob("src/content/*.narration.js")), "NARR")
    hits += space["scan_text_files"](sorted(glob.glob("scenarios/*/python/src/*/*.py")), "PY")
    hits += space["scan_text_files"](sorted(glob.glob("scenarios/*/scenario.json")), "JSON")
    records = sorted(glob.glob(os.path.join(proto, "record*.py")))
    hits += space["scan_text_files"](records, "REG")
    print(f"{os.path.basename(proto)}: {hits} candidate line(s)")
    total += hits
print("TOTAL", total)
sys.exit(1 if total else 0)

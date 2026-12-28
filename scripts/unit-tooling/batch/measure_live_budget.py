"""Measure what Home would weigh with more scenarios published: temporarily
mark the named draft records published with stub manifests (never committed),
run the full build, report the gzipped size of the prerendered home page and
of the catalog chunk, and restore everything in a finally block. Main thread
only, one at a time (it writes dist/).
Usage: python build/tools/measure_live_budget.py <slug> [<slug> ...]"""
import gzip
import pathlib
import shutil
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
slugs = sys.argv[1:]
registry = ROOT / "src/data/engineering.js"
stub_source = ROOT / "src/data/narration/kalman-covariance-correction.json"
original = registry.read_text(encoding="utf-8")
stubs = []
try:
    text = original
    for slug in slugs:
        i = text.index(f"slug: '{slug}'")
        end = text.index("\n  },", i)
        record = text[i:end]
        assert "status: 'draft'," in record, f"{slug} is not a draft"
        text = text[:i] + record.replace("status: 'draft',", "status: 'published', added: '2026-10-17', listenMinutes: 10,", 1) + text[end:]
        manifest = ROOT / f"src/data/narration/{slug}.json"
        if not manifest.exists():
            shutil.copy(stub_source, manifest)
            stubs.append(manifest)
    registry.write_text(text, encoding="utf-8")
    npm = "npm.cmd" if sys.platform == "win32" else "npm"
    result = subprocess.run([npm, "run", "build"], cwd=ROOT, capture_output=True, text=True, timeout=1200)
    print("build exit", result.returncode)
    if result.returncode != 0:
        print(result.stdout[-2000:], result.stderr[-2000:])
    home = ROOT / "dist/index.html"
    print(f"published now: {text.count(chr(39) + 'published' + chr(39))}")
    print(f"home html: {len(gzip.compress(home.read_bytes(), 9)) / 1024:.2f} KB gz (limit 24)")
    for path in sorted((ROOT / "dist/assets").glob("catalog-engineering-*.js")):
        print(f"{path.name}: {len(gzip.compress(path.read_bytes(), 9)) / 1024:.2f} KB gz (limit 20)")
finally:
    registry.write_text(original, encoding="utf-8")
    for manifest in stubs:
        if manifest.exists():
            manifest.unlink()
    print("restored registry; stub manifests removed:", len(stubs))

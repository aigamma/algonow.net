"""Measure the real Vite chunk for ONE draft scenario by slug: temporarily mark
that record published with a stub manifest (never committed), run `vite build`
only (no prerender), report gzipped sizes, and restore everything in a finally
block. Main thread only, one at a time (it writes dist/).
Usage: python scripts/unit-tooling/measure_chunk_for.py <slug>"""
import pathlib
import re
import shutil
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
SLUG = sys.argv[1]
registry = ROOT / "src/data/engineering.js"
manifest = ROOT / f"src/data/narration/{SLUG}.json"
stub_source = ROOT / "src/data/narration/kalman-covariance-correction.json"
original = registry.read_text(encoding="utf-8")
created_stub = False


def gz_size(path):
    """The gzipped size as scripts/check.mjs measures it: Node's zlib at its default level. Python's gzip gives other
    sizes (2026-12-29, one built scenario chunk: 20024 bytes at level 9 and 20083 at level 6, where Node gives 20126),
    and the level 9 this script used to report read about 100 bytes under the budget check."""
    script = "process.stdout.write(String(require('zlib').gzipSync(require('fs').readFileSync(process.argv[1])).length))"
    return int(subprocess.run(["node", "-e", script, str(path)], capture_output=True, text=True, check=True).stdout)



try:
    i = original.index(f"slug: '{SLUG}'")
    end = original.index("\n  },", i)      # the closing line of the record: a summary may hold a brace and a comma of its own
    record = original[i:end]
    assert "status: 'draft'," in record, "record is not a draft"
    flipped = original[:i] + record.replace("status: 'draft',", "status: 'published', added: '2026-10-17', listenMinutes: 10,", 1) + original[end:]
    registry.write_text(flipped, encoding="utf-8")
    if not manifest.exists():
        shutil.copy(stub_source, manifest)
        created_stub = True
    npx = "npx.cmd" if sys.platform == "win32" else "npx"
    result = subprocess.run([npx, "vite", "build"], cwd=ROOT, capture_output=True, text=True, timeout=600)
    print("vite build exit", result.returncode)
    if result.returncode != 0:
        print(result.stdout[-3000:], result.stderr[-3000:])
    assets = ROOT / "dist/assets"
    for path in sorted(assets.glob("*.js")):
        if SLUG in path.name or path.name.startswith("ScenarioPage") or path.name.startswith("LessonTimelineViz"):
            data = path.read_bytes()
            gz = gz_size(path)
            verdict = (f"OK, {20 * 1024 - gz} bytes of room" if gz <= 20 * 1024 else f"OVER 20KB by {gz - 20 * 1024} bytes") if path.name.startswith("scenario-") else ""
            print(f"{path.name}: raw {len(data)/1024:.1f} KB, gz {gz} bytes ({gz/1024:.2f} KB) {verdict}")
    html = ROOT / f"dist/scenarios/{SLUG}/index.html"
    if html.exists():
        print("html gz KB", round(gz_size(html) / 1024, 2))
        print("scripts in html:", re.findall(r'src="([^"]+)"', html.read_text(encoding="utf-8")))
finally:
    registry.write_text(original, encoding="utf-8")
    if created_stub and manifest.exists():
        manifest.unlink()
    print("restored registry; stub manifest removed:", created_stub)

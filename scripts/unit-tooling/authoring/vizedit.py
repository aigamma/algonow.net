"""Exact-match, exactly-once text replacement for the figure repacing passes."""
import pathlib

ROOT = pathlib.Path(r"D:\domains\algonow.net")


def edit(name, pairs):
    path = ROOT / "src" / "viz" / f"{name}Viz.jsx"
    text = path.read_text(encoding="utf-8")
    for old, new in pairs:
        count = text.count(old)
        if count != 1:
            raise SystemExit(f"{name}: expected exactly one match, found {count} for: {old[:90]!r}")
        text = text.replace(old, new)
    path.write_text(text, encoding="utf-8", newline="\n")
    print("edited", name)


def constant(name, key, old, new):
    """Change `const KEY = old;` to `const KEY = new;`."""
    edit(name, [(f"const {key} = {old};", f"const {key} = {new};")])


def add_import(name, symbol):
    path = ROOT / "src" / "viz" / f"{name}Viz.jsx"
    text = path.read_text(encoding="utf-8")
    marker = " } from './useCanvasLoop.js';"
    line = next(l for l in text.splitlines() if l.endswith(marker))
    if symbol in line:
        return
    text = text.replace(line, line.replace(marker, f", {symbol}{marker}"), 1)
    path.write_text(text, encoding="utf-8", newline="\n")


def scene_pace(name, step_fn="sceneTick", min_steps=8, seconds=7, stride=360360):
    """Wrap a makeScene/sceneTick figure in startScene + sceneDue.

    The two `scene: makeScene(ARGS)` sites (init and replay) become
    `...startScene((n) => makeScene(ARGS with the seed moved n strides), step, stepMs)`
    and the step call is gated on sceneDue(s).
    """
    import re
    path = ROOT / "src" / "viz" / f"{name}Viz.jsx"
    text = path.read_text(encoding="utf-8")
    step_ms = re.search(r"stepMs: (\d+),", text).group(1)
    sites = [m for m in re.finditer(r"scene: makeScene\(", text)]
    if len(sites) != 2:
        raise SystemExit(f"{name}: {len(sites)} scene sites")
    args = []
    for m in sites:
        depth, i = 1, m.end()
        while depth:
            depth += {"(": 1, ")": -1}.get(text[i], 0)
            i += 1
        args.append(text[m.end(): i - 1])
    if args[0] != args[1]:
        raise SystemExit(f"{name}: scene arguments differ: {args}")
    arg = args[0]
    # The seed is the first argument; later arguments (a variant, a margin) stay.
    depth, cut = 0, len(arg)
    for i, ch in enumerate(arg):
        depth += {"(": 1, "[": 1, ")": -1, "]": -1}.get(ch, 0)
        if ch == "," and depth == 0:
            cut = i
            break
    seeded = f"{arg[:cut]} + n * {stride}{arg[cut:]}"
    options = []
    if min_steps != 8:
        options.append(f"minSteps: {min_steps}")
    if seconds != 7:
        options.append(f"seconds: {seconds}")
    tail = f", {{ {', '.join(options)} }}" if options else ""
    call = f"...startScene((n) => makeScene({seeded}), {step_fn}, {step_ms}{tail})"
    text = text.replace(f"scene: makeScene({arg})", call)
    gate = f"if ({step_fn}(s.scene)) s.done = true;"
    if text.count(gate) != 1:
        raise SystemExit(f"{name}: {text.count(gate)} step gates")
    text = text.replace(gate, f"if (sceneDue(s) && {step_fn}(s.scene)) s.done = true;")
    path.write_text(text, encoding="utf-8", newline="\n")
    add_import(name, "startScene")
    add_import(name, "sceneDue")
    print("paced", name, "seed:", seeded)

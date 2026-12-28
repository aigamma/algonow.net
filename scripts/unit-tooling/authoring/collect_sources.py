"""Copy the authoring material of each lesson from the scratch folders into the repository.

usage: python collect_sources.py <scratchpad> <repo> [--write]
Without --write it only reports what it would copy. For each scratch folder protoN the slug is read from its
make_scenario.py; a loose mutation list in the scratchpad root is matched to the one lesson whose package files
contain every text it changes. Copies of the scenario files (repo/), caches and run logs are left out."""
import json, pathlib, re, shutil, sys

scratch, repo = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
write = '--write' in sys.argv
target_root = repo / 'scripts' / 'unit-tooling' / 'lesson-sources'
KEEP = re.compile(r'^(make_[a-z_]+\.py|practice\d*\.py|record\d*\.py|explore[\w]*\.py|measure[\w]*\.py|simulate[\w]*\.py|trace_check\.mjs|viz_errors\d*\.py|mut-[\w-]+\.json|solution\.py)$')
slugs = {p.name for p in (repo / 'scenarios').iterdir() if (p / 'content.jsx').exists()}
plan, problems = {}, []

def slug_of(folder):
    script = folder / 'make_scenario.py'
    if not script.exists():
        return None
    found = re.findall(r"scenarios/([a-z0-9-]+)", script.read_text(encoding='utf-8'))
    found = [s for s in dict.fromkeys(found) if s in slugs]
    return found[0] if len(found) == 1 else None

for folder in sorted(scratch.glob('proto*'), key=lambda p: int(re.sub(r'\D', '', p.name) or 0)):
    slug = slug_of(folder)
    files = sorted(p for p in folder.iterdir() if p.is_file() and KEEP.match(p.name) and not (p.name == 'solution.py' and slug))
    if not slug:
        problems.append(f'{folder.name}: no slug in make_scenario.py; {len(files)} files left where they are')
        continue
    plan.setdefault(slug, []).extend(files)

def package_text(slug):
    package = next((repo / 'scenarios' / slug / 'python' / 'src').glob('*'), None)
    if package is None:
        return {}
    return {p.name: p.read_text(encoding='utf-8') for p in package.glob('*.py')}

texts = {slug: package_text(slug) for slug in sorted(slugs)}
for loose in sorted(scratch.glob('mut-*.json')):
    try:
        changes = json.loads(loose.read_text(encoding='utf-8'))
    except ValueError:
        problems.append(f'{loose.name}: not JSON')
        continue
    if not isinstance(changes, list) or not changes or not all(isinstance(c, dict) and 'old' in c for c in changes):
        problems.append(f'{loose.name}: not a list of changes')
        continue
    owners = [slug for slug, files in texts.items() if all(c['old'] in files.get(c.get('file', ''), '') for c in changes)]
    if len(owners) != 1:
        problems.append(f'{loose.name}: {len(owners)} lessons hold all its texts {owners[:3]}')
        continue
    plan.setdefault(owners[0], []).append(loose)

copied = 0
for slug, files in sorted(plan.items()):
    names = [f.name for f in files]
    if len(set(names)) != len(names):
        problems.append(f'{slug}: two files named alike {sorted(n for n in names if names.count(n) > 1)}')
        continue
    if write:
        destination = target_root / slug
        destination.mkdir(parents=True, exist_ok=True)
        for f in files:
            shutil.copyfile(f, destination / f.name)
            copied += 1
print(f'{len(plan)} lessons, {sum(len(f) for f in plan.values())} files' + (f', {copied} copied' if write else ' (dry run)'))
for line in problems:
    print('NOT COPIED', line)

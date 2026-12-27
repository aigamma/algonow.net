"""The trace that the animation must replay, derived from the lesson files:
the manifest of the source, the files that arrived that night, what the
loader that shipped reads from them, what the check of the rule finds, and
what the practice variation finds and which hashes it computes."""
from shard_manifest import practice_answer, starter
from shard_manifest.solution import PER_SHARD, RECORDS, check, compared, copied, load, manifest_of, read, write


def practice(module, shards, manifest):
    night, hashed = module.copied(shards), []
    problems = module.check(manifest, night, hashed)
    changed, hashed_again = dict(shards), []
    changed["shard-001"] = night["shard-001"]
    found = module.check(manifest, changed, hashed_again)
    return {"night": {"problems": problems, "hashed": hashed}, "changed": {"problems": found, "hashed": hashed_again}}


def derive_trace():
    shards = write(RECORDS, PER_SHARD)
    manifest = manifest_of(shards)
    arrived = copied(shards)
    got = read(arrived)
    twice, changed, missing = compared(got, RECORDS)
    assert manifest == starter.manifest_of(starter.write(starter.RECORDS, starter.PER_SHARD)), "the practice file has the shards of the worked example"
    return {"per_shard": PER_SHARD, "records": list(RECORDS), "manifest": manifest,
            "arrived": {name: data.decode("utf-8") for name, data in sorted(arrived.items())},
            "shipped": {"records": got, "twice": twice, "changed": changed, "missing": missing},
            "rule": {"problems": check(manifest, arrived)},
            "good": {"problems": check(manifest, shards), "records": len(load(manifest, shards))},
            "practice": {"shipped": practice(starter, shards, manifest), "answer": practice(practice_answer, shards, manifest)}}

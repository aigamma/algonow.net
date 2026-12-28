"""Lesson 170, first look: a cache of model answers keyed by the prompt alone, against a key made of everything
that changes the answer, a flush at every deploy, a time to live, and keys with too little or too much in them."""
import hashlib, json, random

def canonical(request, fields):
    kept = {}
    for name in fields:
        kept[name] = request.get(name)
    return hashlib.sha256(json.dumps(kept, sort_keys=True, separators=(",", ":")).encode("utf-8")).hexdigest()

def truth(request):
    return (request["tenant"], request["model"], request["system"], request["prompt"])

def world(seed, count=20000, prompts=40):
    rng = random.Random(seed)
    weights = [1 / (rank + 1) for rank in range(prompts)]
    made = []
    for number in range(count):
        day = number / count
        tenant = rng.choices(["acme", "bolt", "crest"], [5, 3, 2])[0]
        model = "m2" if day >= 0.5 and rng.random() < 0.1 else "m1"
        system = "s2" if day >= 0.6 else "s1"
        made.append({"id": number, "t": day, "tenant": tenant, "model": model, "system": system, "prompt": f"p{rng.choices(range(prompts), weights)[0]}"})
    return made

def run(requests, key, flush=None, ttl=None):
    cache, hits, wrong, calls, last = {}, 0, 0, 0, None
    for request in requests:
        if flush is not None:
            mark = flush(request)
            if mark != last:
                cache, last = {}, mark
        k = key(request)
        entry = cache.get(k)
        if entry is not None and (ttl is None or request["t"] - entry[1] <= ttl):
            hits += 1
            wrong += entry[0] != truth(request)
        else:
            calls += 1
            cache[k] = (truth(request), request["t"])
    return hits, wrong, calls

if __name__ == "__main__":
    for seed in (17001, 17002):
        requests = world(seed)
        ways = {
            "prompt alone (shipped)": dict(key=lambda r: r["prompt"]),
            "everything that changes it": dict(key=lambda r: canonical(r, ("tenant", "model", "system", "prompt"))),
            "prompt, flushed at deploy": dict(key=lambda r: r["prompt"], flush=lambda r: (r["system"], r["t"] >= 0.5)),
            "prompt and tenant": dict(key=lambda r: canonical(r, ("tenant", "prompt"))),
            "prompt, tenant, flushed": dict(key=lambda r: canonical(r, ("tenant", "prompt")), flush=lambda r: (r["system"], r["t"] >= 0.5)),
            "prompt, ttl 1% of the day": dict(key=lambda r: r["prompt"], ttl=0.01),
            "prompt, ttl 0.1%": dict(key=lambda r: r["prompt"], ttl=0.001),
            "everything and the id": dict(key=lambda r: canonical(r, ("id", "tenant", "model", "system", "prompt"))),
        }
        print("seed", seed, "requests", len(requests))
        for name, way in ways.items():
            hits, wrong, calls = run(requests, **way)
            print(f"   {name:<28} hits {hits:6d}  wrong {wrong:6d}  model calls {calls:6d}")

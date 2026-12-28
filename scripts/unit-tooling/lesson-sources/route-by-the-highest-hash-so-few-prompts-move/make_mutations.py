"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/route-by-the-highest-hash-so-few-prompts-move/python/src/highest_hash')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
NU = '    return int(hashlib.sha256(text.encode()).hexdigest(), 16)\n'
add(S, NU, NU.replace('hashlib.sha256', 'hashlib.sha1'), 'number of: another hash function')
add(S, NU, NU.replace('.hexdigest(), 16)', '.hexdigest()[:8], 16)'), 'number of: only the first eight signs of the hash')
add(S, NU, NU.replace('text.encode()', 'text.lower().encode()'), 'number of: capitals are made small before the hash')
add(S, NU, '    return hash(text)\n', 'number of: the built-in hash, which is another number in every process')
add(S, NU, '    return len(text)\n', 'number of: the length of the text')
add(S, NU, NU.replace('text.encode()', 'text[::-1].encode()'), 'number of: the text is read from the end')
BR = '    return replicas[number_of(prompt) % len(replicas)]\n'
add(S, BR, BR.replace('% len(replicas)', '% (len(replicas) - 1)'), 'by remainder: the last replica is never chosen')
add(S, BR, BR.replace('number_of(prompt) % len(replicas)', '(number_of(prompt) + 1) % len(replicas)'), 'by remainder: one place further')
add(S, BR, '    return replicas[0]\n', 'by remainder: always the first replica')
add(S, BR, BR.replace('number_of(prompt) % len(replicas)', 'len(prompt) % len(replicas)'), 'by remainder: the length of the name in place of its hash')
BH = '    return max(replicas, key=lambda replica: number_of(replica + ":" + prompt))\n'
add(S, BH, BH.replace('max(', 'min('), 'by highest: the lowest hash')
add(S, BH, BH.replace('number_of(replica + ":" + prompt)', 'number_of(prompt)'), 'by highest: the replica is left out of the hash')
add(S, BH, BH.replace('number_of(replica + ":" + prompt)', 'number_of(replica)'), 'by highest: the prompt is left out of the hash')
add(S, BH, BH.replace('replica + ":" + prompt', 'prompt + ":" + replica'), 'by highest: the prompt comes first in the text that is hashed')
add(S, BH, BH.replace('replica + ":" + prompt', 'replica + prompt'), 'by highest: no sign between the replica and the prompt')
add(S, BH, BH.replace('number_of(replica + ":" + prompt)', 'number_of(replica) + number_of(prompt)'), 'by highest: the two hashes are added, so every prompt has the same order of replicas')
add(S, BH, BH.replace('max(replicas,', 'max(replicas[:4],'), 'by highest: only the first four replicas are looked at')
MO = '        if choose(prompt, before) != choose(prompt, after):\n            out.append(prompt)\n    return out\n'
add(S, MO, MO.replace('!=', '=='), 'moved: the prompts that stay are returned')
add(S, MO, MO.replace('choose(prompt, after)', 'choose(prompt, before)'), 'moved: the replicas after the change are not looked at')
add(S, MO, MO.replace('choose(prompt, before) != choose(prompt, after)', 'by_remainder(prompt, before) != by_remainder(prompt, after)'), 'moved: always by remainder, whatever way is handed in')
add(S, MO, MO.replace('out.append(prompt)', 'out.append(choose(prompt, after))'), 'moved: the new replicas are returned in place of the prompts')
add(S, 'ADDED = "node5"', 'ADDED = "node6"', 'the replica that is added has another name')
add(S, 'REPLICAS = ["node1", "node2", "node3", "node4"]', 'REPLICAS = ["node1", "node2", "node4", "node3"]', 'two replicas of the input are in another order')
add(S, '    "support-bot", "faq-bot", "billing-bot", "intake-form", "triage", "summary",\n', '    "support-bot", "faq-bot", "billing-bot", "intake-form", "triage", "summaries",\n', 'one prompt of the input has another name')
add(S, '        old = f"{by_remainder(prompt, REPLICAS)} -> {by_remainder(prompt, more)}"\n', '        old = f"{by_remainder(prompt, more)} -> {by_remainder(prompt, REPLICAS)}"\n', 'the output gives before and after the other way round')
add(S, '        new = f"{by_highest(prompt, REPLICAS)} -> {by_highest(prompt, more)}"\n', '        new = f"{by_highest(prompt, REPLICAS)} -> {by_highest(prompt, REPLICAS)}"\n', 'the output shows no prompt moving by highest hash')
add(S, '    shipped = moved(PROMPTS, REPLICAS, more, by_remainder)\n    ruled = moved(PROMPTS, REPLICAS, more, by_highest)\n', '    shipped = moved(PROMPTS, REPLICAS, more, by_highest)\n    ruled = moved(PROMPTS, REPLICAS, more, by_remainder)\n', 'the output gives the two counts under each other\'s name')
add(S, '    more = REPLICAS + [ADDED]\n', '    more = [ADDED] + REPLICAS\n', 'the output puts the new replica first in the list')

A = 'practice_answer.py'
AN = '    up = []\n    for replica in replicas:\n        if replica not in down:\n            up.append(replica)\n    return by_highest(prompt, up)\n# --- answer ends ---'
add(A, AN, AN.replace('if replica not in down:', 'if replica in down:'), 'answer: the replicas that are down are the candidates')
add(A, AN, AN.replace('return by_highest(prompt, up)', 'return up[0]'), 'answer: the first replica that is up')
add(A, AN, AN.replace('return by_highest(prompt, up)', 'return by_highest(prompt, replicas)'), 'answer: the set of replicas that are down is not looked at')
add(A, AN, AN.replace('return by_highest(prompt, up)', 'return by_highest(prompt, up[1:])'), 'answer: the first replica that is up is left out')
add(A, AN, AN.replace('for replica in replicas:', 'for replica in sorted(replicas, reverse=True)[:3]:'), 'answer: only three replicas are looked at')
add(A, 'DOWN = {"node3"} ', 'DOWN = {"node2"} ', 'answer: another replica is down')
add(A, "        print(f\"{prompt:<15}{by_highest(prompt, REPLICAS):<9}{now}\")\n", "        print(f\"{prompt:<15}{now:<9}{by_highest(prompt, REPLICAS)}\")\n", 'answer: the output puts the two columns the other way round')
add(A, '        load[now] = load.get(now, 0) + 1\n', '        load[now] = load.get(now, 1) + 1\n', 'answer: the first prompt of a replica counts twice')

R2 = 'starter.py'
add(R2, '    if got != "node4":\n', '    if got == "node4":\n', 'starter: the first check is turned around')
add(R2, '    if got != "node2":\n', '    if got == "node2":\n', 'starter: the second check is turned around')
add(R2, '    if got != "node1":\n', '    if got == "node1":\n', 'starter: the last check is turned around')
add(R2, '    got = route("billing-bot", REPLICAS, {"node3"})\n', '    got = route("code-review", REPLICAS, {"node3"})\n    got = "node2" if got == "node4" else got\n', 'starter: the second check asks about the prompt of the first check again')
add(R2, '    got = route("billing-bot", REPLICAS, {"node2", "node3"})\n', '    got = route("support-bot", REPLICAS, {"node2", "node3"})\n', 'starter: the last check asks about a prompt whose replica is up')
add(R2, '    got = route("code-review", REPLICAS, {"node3"})\n', '    got = route("code-review", REPLICAS, {"node1"})\n    got = "node4" if got == "node3" else got\n', 'starter: the first check takes down a replica that the prompt is not on')
add(R2, "its next choice, node4; got {got!r}\")\n        sys.exit(1)\n", "its next choice, node4; got {got!r}\")\n        sys.exit(0)\n", 'starter: the first check reports and exits with zero')
add(R2, "after node3 in the list; got {got!r}\")\n        sys.exit(1)\n", "after node3 in the list; got {got!r}\")\n", 'starter: the second check reports and goes on')
add(R2, "its third choice, node1; got {got!r}\")\n        sys.exit(1)\n", "its third choice, node1; got {got!r}\")\n", 'starter: the last check reports and goes on')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-highest-hash.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)

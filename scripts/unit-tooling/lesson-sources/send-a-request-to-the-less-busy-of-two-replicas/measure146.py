"""Run from the lesson's python directory: the numbers of the seeded run, before they are pinned."""
import random, sys, time
sys.path.insert(0, 'src'); sys.path.insert(0, 'tests')
import lesson_support as ls
from two_choices import solution

began = time.time()
print("the run as it is set (report every 10 ticks, 4 balancers): mean wait, the wait 99 in 100 stay under, longest line, requests")
for name, policy, own in (("least of all", "least", False), ("two at random", "two", False), ("at random", "random", False), ("in turn", "turn", False), ("least of all + own", "least", True), ("two + own", "two", True)):
    print(f"   {name:<20} {ls.waits(policy, own)}")
print("by the age of the report (4 balancers)")
for every in (1, 4, 10, 30):
    print(f"   every {every:>2}: least {ls.waits('least', False, every)[:3]}  two {ls.waits('two', False, every)[:3]}  least + own {ls.waits('least', True, every)[:3]}  two + own {ls.waits('two', True, every)[:3]}")
print("by the number of balancers (report every 10)")
for balancers in (1, 4, 16):
    print(f"   {balancers:>2} balancers: least {ls.waits('least', False, 10, balancers)[:3]}  two {ls.waits('two', False, 10, balancers)[:3]}  least + own {ls.waits('least', True, 10, balancers)[:3]}  two + own {ls.waits('two', True, 10, balancers)[:3]}")
print("by the number of replicas (report every 10, 4 balancers)")
for replicas in (4, 8, 32):
    print(f"   {replicas:>2} replicas: least {ls.waits('least', False, 10, 4, ls.RUN['seed'], replicas)[:3]}  two {ls.waits('two', False, 10, 4, ls.RUN['seed'], replicas)[:3]}  random {ls.waits('random', False, 10, 4, ls.RUN['seed'], replicas)[:3]}")
print("another seed")
for name, policy, own in (("least of all", "least", False), ("two at random", "two", False), ("at random", "random", False), ("in turn", "turn", False), ("least of all + own", "least", True), ("two + own", "two", True)):
    print(f"   {name:<20} {ls.waits(policy, own, 10, 4, ls.RUN['seed'] + 1)}")
# the burst of the lesson with 1,000 other seeds: the busiest replica after it
counts = {}
for seed in range(1000):
    drawn, sends = solution.by_the_rule(solution.REPORT, solution.BURST, random.Random(seed))
    busiest = max(solution.loads(solution.REPORT, sends).values())
    counts[busiest] = counts.get(busiest, 0) + 1
print("the burst of the lesson with seeds 0 to 999: the busiest holds", dict(sorted(counts.items())))
# the share of a burst that the replica with the fewest in the report gets, with 4 and with 8 replicas
for replicas in (4, 8, 32):
    report = {f"r{place + 1:02d}": place for place in range(replicas)}
    rng = random.Random(1)
    drawn, sends = solution.by_the_rule(report, 20000, rng)
    got = solution.loads({name: 0 for name in report}, sends)
    print(f"   {replicas} replicas with different counts: of 20,000 requests the least busy gets {got['r01']}, the busiest of the report {got[f'r{replicas:02d}']}, 2/n would be {2 * 20000 // replicas}")
print(f"{time.time() - began:.1f} seconds")

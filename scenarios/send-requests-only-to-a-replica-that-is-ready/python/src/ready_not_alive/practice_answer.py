"""Answer to the practice variation: a replica is restarted when its
process does not run, or when it has been alive for more than LIMIT
seconds without becoming ready. Everything outside the marked region is
the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import sys

LIMIT = 120         # seconds that a process may take to become ready
EVERY = 30          # the supervisor looks at a replica every 30 seconds
GIVE_UP = 600       # the seconds after which the demonstration stops
LOADS = [20, 45, 90, 200]       # how long four models take to load


# --- answer begins ---
def verdict(is_alive, is_ready, waited):
    """What the supervisor does with a replica whose process came up
    `waited` seconds ago: "restart" when the process does not run, or
    when it is not ready after more than LIMIT seconds; "leave" otherwise."""
    if not is_alive:
        return "restart"
    if not is_ready and waited > LIMIT:
        return "restart"
    return "leave"
# --- answer ends ---


def start(load, every, give_up):
    """A replica whose model takes `load` seconds to load, looked at by
    the supervisor every `every` seconds. Returns the second at which it
    is ready and how often it was restarted; None for the second when it
    is not ready after `give_up` seconds."""
    restarts = 0
    since = 0           # the second at which its process last came up
    for second in range(every, give_up + 1, every):
        waited = second - since
        is_ready = waited >= load
        if is_ready:
            return since + load, restarts
        if verdict(True, is_ready, waited) == "restart":
            restarts += 1
            since = second
    return None, restarts


if __name__ == "__main__":
    got = verdict(True, False, 20)
    if got != "leave":
        print(f"NOT OK: alive for 20 seconds and still loading: leave; got {got!r}")
        sys.exit(1)
    got = verdict(False, False, 20)
    if got != "restart":
        print(f"NOT OK: a process that does not run: restart; got {got!r}")
        sys.exit(1)
    got = verdict(True, False, 130)
    if got != "restart":
        print(f"NOT OK: alive for 130 seconds and not ready, past the limit: restart; got {got!r}")
        sys.exit(1)
    got = verdict(True, True, 500)
    if got != "leave":
        print(f"NOT OK: a replica that is ready, however long it took: leave; got {got!r}")
        sys.exit(1)
    got = verdict(True, False, LIMIT)
    if got != "leave":
        print(f"NOT OK: at exactly the limit there is still time: leave; got {got!r}")
        sys.exit(1)

    print(f"the supervisor looks every {EVERY} seconds; the limit is {LIMIT} seconds\n")
    for load in LOADS:
        second, restarts = start(load, EVERY, GIVE_UP)
        if second is None:
            print(f"a model that loads in {load} seconds: not ready after {GIVE_UP} seconds,",
                  f"{restarts} restarts")
        else:
            print(f"a model that loads in {load} seconds: ready at second {second},",
                  f"{restarts} restarts")
    print("\nOK")

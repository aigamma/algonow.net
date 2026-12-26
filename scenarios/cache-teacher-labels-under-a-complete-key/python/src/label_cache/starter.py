"""Practice: change one behavior of the worked example.

The cache moves into a file, and the keys of a file have to be text. As
this file is written, text_key writes the three parts one after another.
Then two different requests can share a key: the parts "ab" and "c" run
together exactly as "a" and "bc" do. Change text_key so that different
parts can never give the same text.

Hint: json.dumps of a list of the three parts puts each part in quotes and
escapes any quote inside it, so that no part can run into the next.

Expected: the twelve prompts under two teachers have 24 different keys, and
the pairs of requests in the checks no longer share one.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import json
import sys

OLD = "Label the ticket as billing, outage, or account."
NEW = "Label the ticket as billing, refund, outage, or account."

PROMPTS = [
    "refund for a double charge", "the invoice shows the wrong tax", "dashboard is down since noon",
    "cannot log in after the update", "change the email on my profile", "refund the unused seats",
    "error 502 on every page", "charge appeared twice this month", "log in loop on the mobile app",
    "where is my refund", "add a teammate to the workspace", "export is down for one region",
]


def text_key_shipped(model, instruction, prompt):
    """What shipped: the three parts, one after another."""
    return model + instruction + prompt


def text_key(model, instruction, prompt):
    """Your change goes here. As shipped the three parts run together."""
    return model + instruction + prompt


if __name__ == "__main__":
    key = text_key("teacher-v1", OLD, PROMPTS[0])
    if not isinstance(key, str):
        print(f"NOT OK: the key has to be text, so that it can be a key in a file; got a {type(key).__name__}")
        sys.exit(1)
    for name, one, other in (("model", text_key("m1", "i", "p"), text_key("m2", "i", "p")),
                             ("instruction", text_key("m", "i1", "p"), text_key("m", "i2", "p")),
                             ("prompt", text_key("m", "i", "p1"), text_key("m", "i", "p2"))):
        if one == other:
            print(f"NOT OK: each of the three parts has to be in the key: two requests that differ in the {name} alone share the key {one!r}")
            sys.exit(1)
    if text_key("m", "ab", "c") == text_key("m", "a", "bc"):
        print(f"NOT OK: the instruction 'ab' with the prompt 'c' and the instruction 'a' with the prompt 'bc' are two requests, and they share the key {text_key('m', 'ab', 'c')!r}")
        sys.exit(1)
    for mark in ("|", ":", "-", " ", ",", "/"):
        if text_key("m", "a" + mark + "b", "c") == text_key("m", "a", "b" + mark + "c"):
            print(f"NOT OK: a mark between the parts does not help when the mark can stand inside a part: two requests share the key {text_key('m', 'a', 'b' + mark + 'c')!r}")
            sys.exit(1)

    print(f"as shipped, two requests share the key {text_key_shipped('m', 'ab', 'c')!r}")
    print(f"with the change they have the keys {text_key('m', 'ab', 'c')} and {text_key('m', 'a', 'bc')}")
    keys = {}
    for model, instruction in (("teacher-v1", OLD), ("teacher-v2", NEW)):
        for prompt in PROMPTS:
            keys[text_key(model, instruction, prompt)] = (model, prompt)
    print(f"\n{len(PROMPTS)} prompts under 2 teachers: {len(keys)} keys, all different, and each of them text")
    print("\nOK")

"""Practice: change one behavior of the worked example.

Dropping an output loses its ticket, and the outputs that were cut off
belong to the longest tickets. So do not only drop: list what is worth a
second try. Write to_send_again: the ids of the outputs that the teacher
should be asked for again. An output that ran into the limit can be asked
for again with a higher limit, and one that broke off can be asked for again
as it is. One that a filter stopped would be stopped again.

Hint: problem(output) gives "length" for an output that ran into the limit,
"broken" for one whose text is not a complete object, another reason for anything
else that did not finish, and None for an output that is fine. Collect the
id when the reason is "length" or "broken".

Expected: t2, t5, and t6 are sent again, and t7 is dropped for good.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import json
import sys

LIMIT = 32          # the output tokens the teacher was allowed
# What the teacher returned. "finish" is its reason for ending: stop when it
# was done, length when it ran into the limit, filtered when a filter cut in.
OUTPUTS = [
    {"id": "t1", "finish": "stop", "tokens": 22, "words": 38, "text": '{"category": "billing", "summary": "charged twice in May", "next": "refund one charge"}'},
    {"id": "t2", "finish": "length", "tokens": 32, "words": 212, "text": '{"category": "outage", "summary": "dashboard down for all users in the EU since 9:00, the API still answers, the status page was'},
    {"id": "t3", "finish": "stop", "tokens": 23, "words": 45, "text": '{"category": "access", "summary": "cannot reset the password", "next": "send a reset link"}'},
    {"id": "t4", "finish": "stop", "tokens": 25, "words": 52, "text": '{"category": "billing", "summary": "wants the invoice as a PDF", "next": "send the March invoice"}'},
    {"id": "t5", "finish": "length", "tokens": 32, "words": 180, "text": '{"category": "billing", "summary": "three invoices for March disagree with the usage export, asks for a corrected invoice and a'},
    {"id": "t6", "finish": "stop", "tokens": 12, "words": 41, "text": '{"category": "access", "summary": "a new admin can'},
    {"id": "t7", "finish": "filtered", "tokens": 0, "words": 64, "text": ""},
]
WHY = {
    "length": f"cut off at the limit of {LIMIT} tokens",
    "filtered": "stopped by a filter",
    "broken": "the text is not a complete JSON object",
}


def problem(output):
    """Why an output cannot be a training target, or None when it can. The
    teacher has to have finished it, and the text has to be a complete JSON
    object."""
    if output["finish"] != "stop":
        return output["finish"]
    try:
        answer = json.loads(output["text"])
    except json.JSONDecodeError:
        return "broken"
    if not isinstance(answer, dict):
        return "broken"
    return None


def to_send_again(outputs):
    """Your change goes here. As shipped nothing is sent again."""
    return []


if __name__ == "__main__":
    again = to_send_again(OUTPUTS)
    if "t2" not in again or "t5" not in again:
        print(f"NOT OK: t2 and t5 ran into the limit, and are worth a second try with a higher one; got {' '.join(again) or 'nothing'}")
        print('Collect the id of an output when problem(output) is "length" or "broken".')
        sys.exit(1)
    if "t7" in again:
        print("NOT OK: t7 was stopped by a filter, which would stop it again; it is not sent again")
        sys.exit(1)
    if "t6" not in again:
        print("NOT OK: t6 broke off although the teacher said it was done; it is worth a second try")
        sys.exit(1)
    if again != ["t2", "t5", "t6"]:
        print(f"NOT OK: an output that is fine is not sent again; got {' '.join(again)}")
        sys.exit(1)

    for_good = []
    for output in OUTPUTS:
        why = problem(output)
        if why is not None and output["id"] not in again:
            for_good.append(output["id"])
    print(f"send to the teacher again: {' '.join(again)}")
    print(f"dropped for good: {' '.join(for_good)}")
    words = total = 0
    for output in OUTPUTS:
        total += output["words"]
        if output["id"] in again:
            words += output["words"]
    print(f"the tickets that get a second try have {words} of the {total} words in the {len(OUTPUTS)} tickets")
    print("\nOK")

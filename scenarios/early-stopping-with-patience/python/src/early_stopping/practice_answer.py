"""Answer to the practice variation: early_stopping_min_delta counts an epoch
as a new best only when it beats the best loss by at least min_delta.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import sys

# The validation loss after each epoch, in order. Lower is better.
LOSSES = [0.92, 0.71, 0.74, 0.62, 0.55, 0.57, 0.56, 0.58, 0.61, 0.66]
PATIENCE = 2


def early_stopping(losses, patience):
    """Walk the losses epoch by epoch and stop after `patience` epochs in a row
    without a new best. Returns the epoch to keep, its loss, and how many
    epochs were run."""
    if patience < 1:
        raise ValueError("patience must be at least 1")
    best_loss = float("inf")                    # any real loss is lower than infinity
    best_epoch = 0
    waited = 0
    epochs_run = 0
    for epoch, loss in enumerate(losses, start=1):
        epochs_run = epoch
        if loss < best_loss:
            best_loss = loss
            best_epoch = epoch
            waited = 0                          # a new best: start counting again
        else:
            waited += 1
            if waited >= patience:
                break                           # no later epoch is run
    if best_epoch == 0:
        raise ValueError("no epoch set a best loss")
    return {"keep": best_epoch, "loss": best_loss, "epochs_run": epochs_run}


# A plateau: the loss keeps falling, by less and less.
PLATEAU = [0.900, 0.700, 0.600, 0.595, 0.592, 0.590, 0.589, 0.588]


# --- answer begins ---
def early_stopping_min_delta(losses, patience, min_delta):
    """Like early_stopping, but an epoch counts as a new best only when it
    beats the best loss by at least min_delta."""
    if patience < 1:
        raise ValueError("patience must be at least 1")
    if min_delta < 0:
        raise ValueError("min_delta must not be negative")
    best_loss = float("inf")
    best_epoch = 0
    waited = 0
    epochs_run = 0
    for epoch, loss in enumerate(losses, start=1):
        epochs_run = epoch
        if loss < best_loss - min_delta:            # the one comparison that changed
            best_loss = loss
            best_epoch = epoch
            waited = 0
        else:
            waited += 1
            if waited >= patience:
                break
    if best_epoch == 0:
        raise ValueError("no epoch set a best loss")
    return {"keep": best_epoch, "loss": best_loss, "epochs_run": epochs_run}
# --- answer ends ---


if __name__ == "__main__":
    result = early_stopping_min_delta(PLATEAU, PATIENCE, 0.01)
    if result != {"keep": 3, "loss": 0.6, "epochs_run": 5}:
        print(f"NOT OK: on the plateau expected 5 epochs run and epoch 3 kept; got {result['epochs_run']} run and epoch {result['keep']} kept")
        print("Count an epoch as a new best only when its loss is below the best loss minus min_delta.")
        sys.exit(1)
    for losses in [LOSSES, [0.5, 0.5, 0.5]]:
        if early_stopping_min_delta(losses, PATIENCE, 0.0) != early_stopping(losses, PATIENCE):
            print("NOT OK: with a min_delta of 0 the result has to equal the worked function, equal losses included")
            sys.exit(1)

    print("a plateau: the loss keeps falling, by less and less")
    for epoch, loss in enumerate(PLATEAU, start=1):
        print(f"  epoch {epoch:>2}  {loss:.3f}")
    plain = early_stopping(PLATEAU, PATIENCE)
    print(f"patience {PATIENCE} alone: {plain['epochs_run']} epochs run, epoch {plain['keep']} kept, loss {plain['loss']:.3f}")
    print(f"with a min_delta of 0.01: {result['epochs_run']} epochs run, epoch {result['keep']} kept, loss {result['loss']:.3f}")
    lesson = early_stopping_min_delta(LOSSES, PATIENCE, 0.01)
    print(f"the lesson's run is unchanged: {lesson['epochs_run']} epochs run, epoch {lesson['keep']} kept, loss {lesson['loss']:.2f}")

    assert plain["epochs_run"] == len(PLATEAU), "every epoch of the plateau is a new best, so patience alone never stops"
    assert lesson == early_stopping(LOSSES, PATIENCE)
    print("\nOK")

"""Worked example: stop fine-tuning when validation loss stops improving.

Orbit fine-tunes its ticket router and measures the loss on a validation set
after every epoch. The run that shipped trained for a fixed 10 epochs and
deployed the last checkpoint. But the validation loss had reached its lowest
value at epoch 5 and climbed from there: the model had started to memorise its
training tickets. This file walks the same losses epoch by epoch, stops when
no epoch has set a new best for a while, and names the checkpoint to keep.

Input: the validation loss after each of ten epochs, inline.
Output: what each patience runs and keeps, beside what shipped.
Run alone: python solution.py
"""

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


def last_checkpoint(losses):
    """What shipped: run every epoch and keep the last one."""
    return {"keep": len(losses), "loss": losses[-1], "epochs_run": len(losses)}


if __name__ == "__main__":
    print(f"validation loss after each of {len(LOSSES)} epochs")
    for epoch, loss in enumerate(LOSSES, start=1):
        print(f"  epoch {epoch:>2}  {loss:.2f}")

    print(f"\n{'patience':<10}{'epochs run':<12}{'keeps epoch':<13}{'loss'}")
    for patience in [1, 2, 3]:
        result = early_stopping(LOSSES, patience)
        print(f"{patience:<10}{result['epochs_run']:<12}{result['keep']:<13}{result['loss']:.2f}")

    shipped = last_checkpoint(LOSSES)
    chosen = early_stopping(LOSSES, PATIENCE)
    print(f"\nwhat shipped ran {shipped['epochs_run']} epochs and kept epoch {shipped['keep']}: loss {shipped['loss']:.2f}")
    print(f"a patience of {PATIENCE} runs {chosen['epochs_run']} epochs and keeps epoch {chosen['keep']}: loss {chosen['loss']:.2f}")

    try:
        early_stopping(LOSSES, 0)
    except ValueError as error:
        print(f"\nrejected: {error}")
    try:
        early_stopping([], PATIENCE)
    except ValueError as error:
        print(f"rejected: {error}")

    assert chosen == {"keep": 5, "loss": 0.55, "epochs_run": 7}
    assert chosen["loss"] == min(LOSSES) and chosen["loss"] < shipped["loss"], "the lowest loss of the run, not the last"
    assert early_stopping(LOSSES, 1)["keep"] == 2, "too little patience stops at the first bump"
    print("\nOK")

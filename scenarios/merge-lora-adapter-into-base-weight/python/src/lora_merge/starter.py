"""Practice: change one behavior of the worked example.

One base model serves several adapters. Switching from one to another means
taking the first adapter back out of the merged weight before merging the
next: nobody wants to reload the base weight from disk for every switch. Write
unmerge, which returns the weight with the adapter removed:
merged - (alpha / r) B A.

Hint: merge adds scale times B A to every cell. To take it back out, subtract
the same thing. You can write the two loops again with a minus sign, or notice
that subtracting is merging with alpha negated.

Expected: unmerge(merge(W, B, A, ALPHA), B, A, ALPHA) gives W back, and a
second adapter merged into the recovered weight gives the same outputs as
merging it into W. Run alone: python starter.py   (it prints NOT OK until the
change is made)
"""
import sys

W = [                       # the frozen weight: 3 outputs by 3 inputs
    [1.0, 0.0, 2.0],
    [0.0, 1.0, -1.0],
    [3.0, 1.0, 0.0],
]
A = [                       # the adapter's first matrix: rank 2 by 3 inputs
    [1.0, 0.0, 1.0],
    [0.0, 2.0, -1.0],
]
B = [                       # the adapter's second matrix: 3 outputs by rank 2
    [0.5, 0.0],
    [0.0, 0.25],
    [-0.5, 0.5],
]
ALPHA = 4.0                 # with rank 2 the scale is alpha / r = 2.0
X = [1.0, 2.0, 3.0]


A2 = [                      # a second adapter for the same weight
    [0.0, 1.0, 0.0],
    [1.0, 0.0, 0.0],
]
B2 = [
    [1.0, 0.0],
    [0.0, -1.0],
    [0.5, 0.5],
]


def matmul(left, right):
    """The matrix product of two lists of rows."""
    if len(left[0]) != len(right):
        raise ValueError(f"cannot multiply {len(left)}x{len(left[0])} by {len(right)}x{len(right[0])}")
    product = []
    for i in range(len(left)):
        row = []
        for j in range(len(right[0])):
            total = 0.0
            for k in range(len(right)):
                total += left[i][k] * right[k][j]
            row.append(total)
        product.append(row)
    return product


def apply(matrix, vector):
    """A matrix times a vector: one number per row of the matrix."""
    result = []
    for row in matrix:
        total = 0.0
        for weight, value in zip(row, vector, strict=True):     # a vector of the wrong length is an error
            total += weight * value
        result.append(total)
    return result


def merge(weight, lora_b, lora_a, alpha):
    """A new weight with the adapter folded in: W + (alpha / r) B A."""
    rank = len(lora_a)
    delta = matmul(lora_b, lora_a)
    if len(delta) != len(weight) or len(delta[0]) != len(weight[0]):
        raise ValueError(f"the adapter is {len(delta)}x{len(delta[0])} and the weight is {len(weight)}x{len(weight[0])}")
    scale = alpha / rank
    merged = []
    for i in range(len(weight)):
        row = []
        for j in range(len(weight[0])):
            row.append(weight[i][j] + scale * delta[i][j])
        merged.append(row)
    return merged


def unmerge(merged, lora_b, lora_a, alpha):
    """Your change goes here: return the weight with the adapter taken back
    out, merged - (alpha / r) B A."""
    return merged


def show(matrix):
    """A matrix as printed: one line per row."""
    for row in matrix:
        line = ""
        for value in row:
            line += f"{value:7.2f}"
        print(f"  {line}")


if __name__ == "__main__":
    merged = merge(W, B, A, ALPHA)
    recovered = unmerge(merged, B, A, ALPHA)
    largest = 0.0
    for recovered_row, row in zip(recovered, W, strict=True):
        for recovered_value, value in zip(recovered_row, row, strict=True):
            largest = max(largest, abs(recovered_value - value))
    if largest > 1e-12:
        print(f"NOT OK: expected the recovered weight to equal W; the largest difference is {largest}")
        print("Subtract (alpha / r) B A from every cell of the merged weight.")
        sys.exit(1)
    if merged == recovered or merged != merge(W, B, A, ALPHA):
        print("NOT OK: unmerge must return a new matrix and leave the merged weight alone")
        sys.exit(1)

    print("merged, then the adapter taken back out")
    show(recovered)
    print(f"largest difference from W: {largest}")

    switched = apply(merge(recovered, B2, A2, ALPHA), X)
    direct = apply(merge(W, B2, A2, ALPHA), X)
    print(f"\nthe second adapter on the recovered weight: {switched}")
    print(f"the second adapter on W:                    {direct}")

    assert switched == direct, "switching adapters through unmerge is the same as starting from W"
    print("\nOK")

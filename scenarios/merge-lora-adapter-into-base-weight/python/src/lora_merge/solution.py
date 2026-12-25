"""Worked example: merge a LoRA adapter into its base weight.

Orbit fine-tuned a low-rank adapter: the weight W stays frozen, and two small
matrices B and A are trained so that the layer computes
W x + (alpha / r) B (A x). For serving, the adapter is merged into the weight
once, W + (alpha / r) B A, so no request pays for the extra steps. The merge
script that shipped added B A and left out alpha / r, and the served model was
not the model that had been evaluated. This file does the merge by hand and
proves that the merged weight gives the outputs the adapter gave.

Input: a 3 by 3 weight, a rank 2 adapter, and one input vector, inline.
Output: the product, the merged weight, and the outputs computed three ways.
Run alone: python solution.py
"""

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


def adapter_forward(weight, lora_b, lora_a, alpha, vector):
    """What the layer computes during training: W x + (alpha / r) B (A x)."""
    base = apply(weight, vector)
    low = apply(lora_a, vector)             # down to r numbers
    up = apply(lora_b, low)                 # back up to one number per output
    scale = alpha / len(lora_a)
    output = []
    for base_value, up_value in zip(base, up, strict=True):
        output.append(base_value + scale * up_value)
    return output


def show(matrix):
    """A matrix as printed: one line per row."""
    for row in matrix:
        line = ""
        for value in row:
            line += f"{value:7.2f}"
        print(f"  {line}")


if __name__ == "__main__":
    rank = len(A)
    print(f"W is {len(W)}x{len(W[0])}, B is {len(B)}x{len(B[0])}, A is {len(A)}x{len(A[0])}; rank {rank}, alpha {ALPHA}, scale {ALPHA / rank}")
    print("\nB A")
    show(matmul(B, A))
    merged = merge(W, B, A, ALPHA)
    print("\nmerged weight, W + 2.0 B A")
    show(merged)

    trained = adapter_forward(W, B, A, ALPHA, X)
    served = apply(merged, X)
    shipped = apply(merge(W, B, A, alpha=rank), X)      # what shipped: W + B A, which is a scale of 1
    print(f"\noutputs for x = {X}")
    print(f"  adapter during training  {trained}")
    print(f"  merged weight            {served}")
    print(f"  what shipped             {shipped}")

    zeros = [[0.0, 0.0], [0.0, 0.0], [0.0, 0.0]]
    print(f"\nwith B all zeros the merged weight equals W: {merge(W, zeros, A, ALPHA) == W}")
    for outputs, inputs, r in [(3, 3, 2), (4096, 4096, 8)]:
        print(f"a {outputs}x{inputs} layer at rank {r}: the adapter trains {r * (outputs + inputs)} numbers, the weight has {outputs * inputs}")

    try:
        merge(W, B[:2], A, ALPHA)
    except ValueError as error:
        print(f"\nrejected: {error}")

    for trained_value, served_value in zip(trained, served, strict=True):
        assert abs(trained_value - served_value) < 1e-12, "the merged weight computes what the adapter computed"
    assert shipped != served, "without the scale the served outputs are different"
    assert W[0] == [1.0, 0.0, 2.0], "merging returns a new matrix and leaves W alone"
    print("\nOK")

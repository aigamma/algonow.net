def usage(rows, limit, receipt):
    if limit <= 0:
        raise ValueError("Page size must be positive")
    total = 0
    # --- practice begins ---
    offset = 0
    # Create an empty set here.
    while True:
        page = rows[offset:offset + limit]
        print("offset", offset, "rows", len(page))
        for key, cents in page:
            # Replace this line with the duplicate check and update the set.
            raise NotImplementedError("Complete the practice change.")
            total += cents
    # --- practice ends ---
        if len(page) < limit:
            break
        offset += limit
    if total != receipt:
        raise ValueError("Receipts disagree")
    return total


ROWS = [("A", 12), ("B", 8), ("C", 22), ("B", 8)]

if __name__ == "__main__":
    try:
        usage(ROWS, 2, 50)
    except ValueError as error:
        print(error)
        assert str(error) == "Repeated row"
    else:
        raise AssertionError("A repeated row escaped")
    print("OK")

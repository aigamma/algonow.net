def usage(rows, limit, receipt):
    if limit <= 0:
        raise ValueError("Page size must be positive")
    total = 0
    offset = 0
    while True:
        page = rows[offset:offset + limit]
        print("offset", offset, "rows", len(page))
        for key, cents in page:
            total += cents
        if len(page) < limit:
            break
        offset += limit
    if total != receipt:
        raise ValueError("Receipts disagree")
    return total


ROWS = [("A", 12), ("B", 8), ("C", 22), ("D", 8)]

if __name__ == "__main__":
    result = usage(ROWS, 2, 50)
    print(result, "cents")
    assert result == 50
    print("OK")

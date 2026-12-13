def reconcile(gateway, server):
    balance = {}
    for key in gateway:
        balance[key] = balance.get(key, 0) + 1
    for key in server:
        balance[key] = balance.get(key, 0) - 1
    # --- answer begins ---
    differences = {}
    for key in balance:
        if balance[key] != 0:
            differences[key] = balance[key]
    return differences
    # --- answer ends ---


GATEWAY = ["A", "B", "A", "C"]
SERVER = ["C", "B", "A", "B"]

if __name__ == "__main__":
    result = reconcile(GATEWAY, SERVER)
    print(result)
    assert result == {"A": 1, "B": -1}
    print("OK")

"""A simulated export: tickets in five languages, to measure what the packer that shipped does."""
import json, random, statistics, sys
sys.path.insert(0, '.')
from solution import line_of, pack, pack_shipped, ids_in

WORDS = {
    "en": ["refund", "order", "please", "card", "declined", "invoice", "password", "reset", "link", "expired", "charged", "twice", "delivery", "late", "cancel", "subscription", "thanks", "account", "locked", "support"],
    "fr": ["remboursement", "commande", "reçu", "débité", "deux", "fois", "où", "est", "ma", "livraison", "retardée", "annuler", "abonnement", "merci", "compte", "bloqué", "problème", "déjà", "payé", "aidez-moi"],
    "de": ["Rückerstattung", "Bestellung", "bitte", "Karte", "abgelehnt", "Rechnung", "Passwort", "zurücksetzen", "Lieferung", "verspätet", "kündigen", "Abonnement", "danke", "Konto", "gesperrt", "für", "über", "zweimal", "gebucht", "Grüße"],
    "es": ["reembolso", "pedido", "favor", "tarjeta", "rechazada", "factura", "contraseña", "restablecer", "envío", "tardío", "cancelar", "suscripción", "gracias", "cuenta", "bloqueada", "¿dónde", "está", "número", "cobrado", "veces"],
    "ja": ["返金", "注文", "お願いします", "カード", "拒否", "請求書", "パスワード", "再設定", "配送", "遅延", "キャンセル", "定期購入", "ありがとう", "アカウント", "ロック", "二回", "請求", "されました", "番号", "です"],
}
MIX = [("en", 0.55), ("fr", 0.12), ("de", 0.10), ("es", 0.11), ("ja", 0.12)]


def simulated_records(seed=4601, count=20000):
    rng = random.Random(seed)
    records = []
    for number in range(count):
        roll, language = rng.random(), "en"
        total = 0.0
        for name, share in MIX:
            total += share
            if roll < total:
                language = name
                break
        words = [rng.choice(WORDS[language]) for _ in range(rng.randint(6, 40))]
        text = ("" if language == "ja" else " ").join(words)
        if rng.random() < 0.05:
            text += " \U0001f64f"
        records.append({"id": f"t{number:05d}", "lang": language, "text": text})
    return records


if __name__ == "__main__":
    records = simulated_records()
    limit = 65536
    lines = [line_of(r) for r in records]
    chars, size = sum(len(l) for l in lines), sum(len(l.encode("utf-8")) for l in lines)
    print('records', len(records), 'characters', chars, 'bytes', size, 'ratio', f"{size / chars:.3f}")
    by = {}
    for r, l in zip(records, lines):
        c, b = by.get(r["lang"], (0, 0, 0))[:2] if False else (by.get(r["lang"], [0, 0, 0])[0], by.get(r["lang"], [0, 0, 0])[1])
        n = by.get(r["lang"], [0, 0, 0])[2]
        by[r["lang"]] = [c + len(l), b + len(l.encode("utf-8")), n + 1]
    for lang, (c, b, n) in by.items():
        print(' ', lang, n, 'tickets, bytes per character', f"{b / c:.3f}")
    shipped = pack_shipped(records, limit)
    sizes = [len(s.encode("utf-8")) for s in shipped]
    over = [s for s in sizes if s > limit]
    print('as shipped:', len(shipped), 'shards,', len(over), 'over the limit, largest', max(sizes), f"({max(sizes) / limit - 1:.1%} over)", 'smallest', min(sizes), 'chars max', max(len(s) for s in shipped))
    shards, too_big = pack(records, limit)
    print('in bytes:', len(shards), 'shards, largest', max(len(s) for s in shards), 'too big', too_big, 'over', sum(len(s) > limit for s in shards), 'mean fill', f"{statistics.mean(len(s) for s in shards[:-1]) / limit:.3%}")
    # sorted by language: the batch arrives market by market
    ordered = sorted(records, key=lambda r: r["lang"] != "en")  # english first, the rest after in arrival order
    by_market = sorted(records, key=lambda r: ["en", "fr", "de", "es", "ja"].index(r["lang"]))
    shipped2 = pack_shipped(by_market, limit); sizes2 = [len(s.encode("utf-8")) for s in shipped2]
    print('by market, as shipped:', len(shipped2), 'shards,', sum(s > limit for s in sizes2), 'over, largest', max(sizes2), f"({max(sizes2) / limit - 1:.1%} over)")
    shards2, big2 = pack(by_market, limit); print('by market, in bytes:', len(shards2), 'shards, over', sum(len(s) > limit for s in shards2))
    # escaped
    escaped = sum(len(json.dumps(r, sort_keys=True)) + 1 for r in records)
    print('escaped to ASCII:', escaped, 'bytes,', f"{escaped / size - 1:.1%} more;", 'japanese only:', f"{sum(len(json.dumps(r, sort_keys=True)) + 1 for r in records if r['lang'] == 'ja') / sum(len(line_of(r).encode('utf-8')) for r in records if r['lang'] == 'ja') - 1:.1%} more")
    # fixed number of records per shard: sized for the average line
    mean_line = size / len(records)
    per = int(limit // mean_line)
    fixed = [b"".join(line_of(r).encode("utf-8") for r in records[i:i + per]) for i in range(0, len(records), per)]
    fs = [len(s) for s in fixed]
    print('fixed', per, 'records per shard:', len(fixed), 'shards, over', sum(s > limit for s in fs), 'largest', max(fs), 'smallest full', min(fs[:-1]))
    worst = max(len(l.encode("utf-8")) for l in lines); per_safe = limit // worst
    fixed2 = [sum(len(line_of(r).encode("utf-8")) for r in records[i:i + per_safe]) for i in range(0, len(records), per_safe)]
    print('longest line', worst, 'bytes; safe fixed count', per_safe, '->', len(fixed2), 'shards, mean fill', f"{statistics.mean(fixed2[:-1]) / limit:.1%}")
    # a margin on the character count: count characters against a lower limit
    for margin in (0.9, 0.8, 0.7, 0.5, 1 / 3):
        sh = pack_shipped(records, int(limit * margin)); ss = [len(s.encode("utf-8")) for s in sh]
        sh2 = pack_shipped(by_market, int(limit * margin)); ss2 = [len(s.encode("utf-8")) for s in sh2]
        print('characters against', f"{margin:.2f}", 'of the limit:', len(sh), 'shards, over', sum(s > limit for s in ss), '| by market:', len(sh2), 'shards, over', sum(s > limit for s in ss2))

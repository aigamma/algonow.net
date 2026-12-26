"""Shared by the lesson's two test modules: run one file alone in an empty
directory, a packer written another way (it sees only a list of sizes, and
knows nothing of lines or bytes), seeded random records in several scripts,
and a simulated export of support tickets in five languages."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "shard_packing"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
EXPORT = {"seed": 4601, "tickets": 20000, "limit": 65536}

# Twenty words for each language of the simulated export.
WORDS = {
    "en": ["refund", "order", "please", "card", "declined", "invoice", "password", "reset", "link", "expired", "charged", "twice", "delivery", "late", "cancel", "subscription", "thanks", "account", "locked", "support"],
    "fr": ["remboursement", "commande", "reçu", "débité", "deux", "fois", "où", "est", "ma", "livraison", "retardée", "annuler", "abonnement", "merci", "compte", "bloqué", "problème", "déjà", "payé", "aidez-moi"],
    "de": ["Rückerstattung", "Bestellung", "bitte", "Karte", "abgelehnt", "Rechnung", "Passwort", "zurücksetzen", "Lieferung", "verspätet", "kündigen", "Abonnement", "danke", "Konto", "gesperrt", "für", "über", "zweimal", "gebucht", "Grüße"],
    "es": ["reembolso", "pedido", "favor", "tarjeta", "rechazada", "factura", "contraseña", "restablecer", "envío", "tardío", "cancelar", "suscripción", "gracias", "cuenta", "bloqueada", "¿dónde", "está", "número", "cobrado", "veces"],
    "ja": ["返金", "注文", "お願いします", "カード", "拒否", "請求書", "パスワード", "再設定", "配送", "遅延", "キャンセル", "定期購入", "ありがとう", "アカウント", "ロック", "二回", "請求", "されました", "番号", "です"],
}
MIX = [("en", 0.55), ("fr", 0.12), ("de", 0.10), ("es", 0.11), ("ja", 0.12)]
MARKETS = ["en", "fr", "de", "es", "ja"]
# Characters of one, two, three, and four bytes, and some that a line of JSON has to escape or that only some line splitters cut at.
PIECES = ["abc xyz 019", "éàüñ¿ß", "返金注文カード。", "\U0001f64f\U0001f4b3", "\"\\\n\r\t", "\u2028\u2029\u0085\x0b\x0c"]


def run_in_empty_directory(name, place):
    """Run one file by itself with python -I -S and a minimal environment: no
    package, no import path, no siblings. `place` puts the file there."""
    env = {key: value for key, value in os.environ.items() if key.upper() in KEEP}
    with tempfile.TemporaryDirectory() as empty:
        place(Path(empty) / name)
        return subprocess.run([sys.executable, "-I", "-S", name], cwd=empty, env=env,
                              capture_output=True, text=True, timeout=60)


def run_alone(name):
    """Copy one lesson file by itself into an empty directory and run it there."""
    return run_in_empty_directory(name, lambda target: shutil.copyfile(PACKAGE / name, target))


def run_source_alone(source):
    """Run an edited copy of a lesson file by itself in an empty directory."""
    return run_in_empty_directory("lesson.py", lambda target: target.write_text(source, encoding="utf-8", newline="\n"))


def expected(name):
    return (FIXTURES / name).read_text(encoding="utf-8")


def groups_by_size(sizes, limit):
    """Pack by sizes alone: for every group the indexes of its items, and
    the indexes of the items that fit in no group. It walks forward from the
    start of a group for as long as the sum of the sizes allows; there is no
    running group that is added to, and nothing here is a line or bytes."""
    fitting = [index for index, size in enumerate(sizes) if size <= limit]
    too_big = [index for index, size in enumerate(sizes) if size > limit]
    groups = []
    start = 0
    while start < len(fitting):
        end = start + 1
        while end < len(fitting) and sum(sizes[index] for index in fitting[start:end + 1]) <= limit:
            end += 1
        groups.append(fitting[start:end])
        start = end
    return groups, too_big


def random_records(rng, most=30):
    """Up to `most` records whose texts mix characters of one to four bytes
    with characters that JSON escapes and some that it does not."""
    records = []
    for number in range(rng.randint(0, most)):
        text = "".join(rng.choice(rng.choice(PIECES)) for _ in range(rng.randint(0, 60)))
        records.append({"id": f"r{number}", "text": text})
    return records


def ascii_records(rng, most=30):
    """Up to `most` records of plain letters, digits, and spaces."""
    records = []
    for number in range(rng.randint(0, most)):
        records.append({"id": f"a{number}", "text": "".join(rng.choice(PIECES[0]) for _ in range(rng.randint(0, 60)))})
    return records


def simulated_records(seed=EXPORT["seed"], count=EXPORT["tickets"]):
    """Support tickets in five languages, a little more than half of them
    in English, of six to forty words each; one in twenty ends with an
    emoji. Japanese words are written without spaces between them."""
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


def by_market(records):
    """The same tickets as they arrive when every market is exported in
    turn: English first, Japanese last, and in the old order inside each."""
    return sorted(records, key=lambda record: MARKETS.index(record["lang"]))

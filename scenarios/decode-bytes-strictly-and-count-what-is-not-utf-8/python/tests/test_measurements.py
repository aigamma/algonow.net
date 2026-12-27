"""The measurement of what shipped, on seeded records.

A seeded world (lesson_support.py): 10,000 records. 8 in 10 come from the new
helpdesk as UTF-8, the others from the old one as Windows-1252, and 1 in 200
is damaged on the way by one byte that does not belong there. 3 records in 10
hold a word with a letter or a sign outside plain ASCII. The text that was
meant is known here, which it is not for real bytes. The shares are made up,
so the numbers show the size of the loss in this world; a real set has to be
counted, and that count is what the rule gives. Every number below was
produced by running the lesson's own functions."""
import unittest

from lesson_support import RUN, decode_another_way, ignoring_another_way, records
from strict_decode import practice_answer, starter
from strict_decode.solution import decode, ignoring

RECORDS = records()
MARK = b"\xef\xbb\xbf"


def wrong(read):
    """How many records come out as another text than the one that was meant;
    a record that is set aside (None) is not counted."""
    return sum(1 for source, text, data, damaged in RECORDS if read(data) is not None and read(data) != text)


class Measurements(unittest.TestCase):
    def test_the_world_is_10000_seeded_records_from_two_helpdesks(self):
        sound = [source for source, text, data, damaged in RECORDS if not damaged]
        broken = [source for source, text, data, damaged in RECORDS if damaged]
        self.assertEqual([RUN["seed"], len(RECORDS), sound.count("new"), sound.count("old"), broken.count("new"), broken.count("old"), sum(1 for source, text, data, damaged in RECORDS if not text.isascii()), sum(len(data) for source, text, data, damaged in RECORDS)],
                         [10601, 10000, 7938, 2008, 44, 10, 3076, 525432], "7,938 sound records from the new helpdesk and 2,008 from the old one, 54 damaged ones, and 3,076 with a word outside plain ASCII")
        self.assertTrue(records() == RECORDS and records(seed=10602) != RECORDS, "the same seed gives the same records")

    def test_on_the_seeded_records_both_functions_are_the_ones_made_by_hand(self):
        for source, text, data, damaged in RECORDS:
            self.assertEqual(decode(data), decode_another_way(data))
            self.assertEqual(ignoring(data), ignoring_another_way(data))

    def test_as_shipped_every_record_of_the_old_helpdesk_with_an_accent_loses_it(self):
        lost = [(source, damaged) for source, text, data, damaged in RECORDS if ignoring(data) != text]
        old_special = sum(1 for source, text, data, damaged in RECORDS if source == "old" and not damaged and not text.isascii())
        self.assertEqual([len(lost), sum(1 for source, damaged in lost if source == "old" and not damaged), old_special, sum(1 for source, damaged in lost if source == "new" and not damaged), sum(len(data) - len(ignoring(data).encode("utf-8")) for source, text, data, damaged in RECORDS)],
                         [650, 645, 645, 0, 1335], "650 records come out wrong: all 645 sound records of the old helpdesk that hold such a word, and 5 damaged ones; 1,335 bytes are dropped")

    def test_by_the_rule_every_sound_record_is_read_as_it_was_meant(self):
        results = [(source, text, damaged, decode(data)) for source, text, data, damaged in RECORDS]
        encodings = [encoding for source, text, damaged, (read, encoding) in results]
        self.assertEqual([encodings.count("utf-8"), encodings.count("cp1252"), encodings.count(None), sum(1 for source, text, damaged, (read, encoding) in results if not damaged and read != text)], [9301, 697, 2, 0],
                         "9,301 records are read as utf-8, 697 as cp1252, and 2 are set aside; no sound record comes out wrong")
        self.assertEqual([sum(1 for source, text, damaged, (read, encoding) in results if source == "old" and not damaged and encoding == "utf-8"), sum(1 for source, text, damaged, (read, encoding) in results if source == "old" and not damaged and encoding == "cp1252")], [1363, 645],
                         "1,363 records of the old helpdesk are plain ASCII and count as utf-8: the count says how many records were not UTF-8, and not how many came from the old helpdesk")

    def test_a_damaged_record_mostly_passes_as_the_second_encoding(self):
        broken = [(text, data) for source, text, data, damaged in RECORDS if damaged]
        self.assertEqual([len(broken), sum(1 for text, data in broken if decode(data)[1] is None), sum(1 for text, data in broken if decode(data)[1] == "cp1252" and decode(data)[0] != text), sum(1 for text, data in broken if ignoring(data) == text)], [54, 2, 52, 49],
                         "of 54 damaged records 2 are set aside and 52 pass as cp1252 with a wrong sign; what shipped put 49 of them right by accident, since the byte that it dropped was the one that did not belong")

    def test_marking_the_place_or_reading_everything_with_one_encoding(self):
        marked = [data.decode("utf-8", errors="replace") for source, text, data, damaged in RECORDS]
        self.assertEqual([sum(1 for text in marked if "\ufffd" in text), sum(text.count("\ufffd") for text in marked), wrong(lambda data: data.decode("utf-8", errors="replace")), wrong(lambda data: data.decode("latin-1"))], [699, 1335, 699, 2721],
                         "with errors replaced, 699 records carry a mark, 1,335 marks in all: nothing is silent, and the letters are still lost; with latin-1 for every record, 2,721 come out wrong")

        def cp1252_first(data):
            for encoding in ("cp1252", "utf-8"):
                try:
                    return data.decode(encoding)
                except UnicodeDecodeError:
                    pass
            return None

        self.assertEqual(wrong(cp1252_first), 2126, "with the two encodings tried the other way round, 2,126 records come out wrong")

    def test_where_the_source_is_known_a_damaged_record_of_the_new_helpdesk_is_set_aside(self):
        right, off, aside = 0, [], []
        for source, text, data, damaged in RECORDS:
            try:
                read = data.decode("utf-8" if source == "new" else "cp1252")
            except UnicodeDecodeError:
                aside.append((source, damaged))
                continue
            right += read == text
            if read != text:
                off.append((source, damaged))
        self.assertEqual([right, off, aside], [9946, [("old", True)] * 10, [("new", True)] * 44],
                         "each record read strictly with the encoding of its own helpdesk: 9,946 right; 44 set aside, which is every damaged record of the new helpdesk; and 10 wrong, the damaged records of the old one")

    def test_a_byte_order_mark_spoils_the_first_record_of_every_file(self):
        new = [(text, data) for source, text, data, damaged in RECORDS if source == "new" and not damaged]
        files = [new[start:start + 100] for start in range(0, len(new), 100)]
        self.assertEqual([len(files), sum(1 for records_of_file in files if starter.text_of(MARK + records_of_file[0][1]) != records_of_file[0][0]), sum(1 for records_of_file in files if practice_answer.text_of(MARK + records_of_file[0][1]) != records_of_file[0][0]),
                          sum(1 for records_of_file in files for text, data in records_of_file[1:] if starter.text_of(data) == practice_answer.text_of(data) == text)], [80, 80, 0, 7858],
                         "the sound records of the new helpdesk in 80 files of 100: as the practice file ships, the first record of all 80 files is wrong; with the change none is, and the other 7,858 records are the same both ways")


if __name__ == "__main__":
    unittest.main()

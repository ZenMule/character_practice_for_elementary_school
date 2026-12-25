#!/usr/bin/env python3
"""
Builds the complete official 统编版小学语文 (Grades 1–6, 12 semesters) curriculum dataset:
- Source 1: 人民教育出版社《义务教育教科书·语文》（统编版）写字表 (2,500 chars, 小一上 ~ 小六下)
- Source 2: 人民教育出版社《义务教育教科书·语文》（统编版）识字表 (3,000 chars, 小一上 ~ 小五下)
- Context words: Highest-frequency everyday 2-character Mandarin words from jieba dict.txt,
  constrained to familiar elementary characters so every character has a natural 2-char word.
- Stroke verification: Checks against node_modules/hanzi-writer-data so Writing Dojo knows
  which characters have stroke order data available locally.

Outputs:
  - src/data/elementaryCurriculum.json
"""
import json
import re
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HANZI_DATA_DIR = ROOT / "node_modules" / "hanzi-writer-data"
OUT_JSON = ROOT / "src" / "data" / "elementaryCurriculum.json"

XIEZI_URL = (
    "https://raw.githubusercontent.com/zispace/hanzi-chars-ext/main/"
    + urllib.parse.quote("地区字表/中国大陆人民教育出版社《义务教育教科书·语文》（统编版）写字表.txt")
)
SHIZI_URL = (
    "https://raw.githubusercontent.com/zispace/hanzi-chars-ext/main/"
    + urllib.parse.quote("地区字表/中国大陆人民教育出版社《义务教育教科书·语文》（统编版）识字表.txt")
)
JIEBA_URL = "https://raw.githubusercontent.com/fxsjy/jieba/master/jieba/dict.txt"

# Official 统编版 写字表 per-semester counts (2500 total across 12 semesters)
XIEZI_SEMESTERS = [
    ("g1a", "小一上", "一年级上册", 100),
    ("g1b", "小一下", "一年级下册", 200),
    ("g2a", "小二上", "二年级上册", 250),
    ("g2b", "小二下", "二年级下册", 250),
    ("g3a", "小三上", "三年级上册", 250),
    ("g3b", "小三下", "三年级下册", 250),
    ("g4a", "小四上", "四年级上册", 250),
    ("g4b", "小四下", "四年级下册", 250),
    ("g5a", "小五上", "五年级上册", 220),
    ("g5b", "小五下", "五年级下册", 180),
    ("g6a", "小六上", "六年级上册", 180),
    ("g6b", "小六下", "六年级下册", 120),
]

# Official 统编版 识字表 per-semester counts (including polyphone marks ※; Grade 6 has no separate 识字表)
SHIZI_SEMESTERS = [
    ("g1a", "小一上", 304),
    ("g1b", "小一下", 406),
    ("g2a", "小二上", 473),
    ("g2b", "小二下", 465),
    ("g3a", "小三上", 278),
    ("g3b", "小三下", 278),
    ("g4a", "小四上", 271),
    ("g4b", "小四下", 269),
    ("g5a", "小五上", 217),
    ("g5b", "小五下", 212),
]

ZH_RE = re.compile(r"^[\u4e00-\u9fff]$")
TWO_ZH_RE = re.compile(r"^[\u4e00-\u9fff]{2}$")


def fetch_text(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": "hanzi-forge"})
    with urllib.request.urlopen(req, timeout=25) as resp:
        return resp.read().decode("utf-8", errors="replace")


def parse_char_lines(text: str) -> list[str]:
    chars: list[str] = []
    for raw in text.splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        # Strip polyphone marker ※ if present
        ch = line.replace("※", "").strip()
        if ZH_RE.match(ch):
            chars.append(ch)
    return chars


def main() -> None:
    print("Fetching 统编版 写字表...")
    xiezi_chars = parse_char_lines(fetch_text(XIEZI_URL))
    print(f"  Parsed {len(xiezi_chars)} 写字表 entries")

    print("Fetching 统编版 识字表...")
    shizi_chars = parse_char_lines(fetch_text(SHIZI_URL))
    print(f"  Parsed {len(shizi_chars)} 识字表 entries")

    # Slice into semesters
    xiezi_by_sem: dict[str, list[str]] = {}
    offset = 0
    for sem_id, label, _, count in XIEZI_SEMESTERS:
        chunk = xiezi_chars[offset : offset + count]
        # Deduplicate within semester preserving order
        deduped = list(dict.fromkeys(chunk))
        xiezi_by_sem[sem_id] = deduped
        offset += count
        print(f"  写字表 {label}: {len(deduped)} chars (first={deduped[0]}, last={deduped[-1]})")

    shizi_by_sem: dict[str, list[str]] = {}
    offset = 0
    for sem_id, label, count in SHIZI_SEMESTERS:
        chunk = shizi_chars[offset : offset + count]
        deduped = list(dict.fromkeys(chunk))
        shizi_by_sem[sem_id] = deduped
        offset += count
        print(f"  识字表 {label}: {len(deduped)} chars (first={deduped[0]}, last={deduped[-1]})")

    all_elem_chars = set(xiezi_chars) | set(shizi_chars)
    print(f"Total unique elementary chars (识字 + 写字): {len(all_elem_chars)}")

    # Fetch jieba dict.txt to assign high-frequency, kid-friendly 2-char context words
    print("Fetching jieba frequency dictionary for natural 2-character context words...")
    jieba_text = fetch_text(JIEBA_URL)

    # Map each char -> best (freq, word)
    best_word_strict: dict[str, tuple[int, str]] = {}
    best_word_loose: dict[str, tuple[int, str]] = {}

    for line in jieba_text.splitlines():
        parts = line.split()
        if len(parts) < 2:
            continue
        word = parts[0]
        if not TWO_ZH_RE.match(word):
            continue
        # Avoid reduplicated single chars like "一一" when a richer word exists
        if word[0] == word[1]:
            continue
        try:
            freq = int(parts[1])
        except ValueError:
            continue

        c0, c1 = word[0], word[1]
        in0 = c0 in all_elem_chars
        in1 = c1 in all_elem_chars
        if not (in0 or in1):
            continue

        # Prefer words where BOTH characters are in the elementary curriculum
        if in0 and in1:
            if freq > best_word_strict.get(c0, (-1, ""))[0]:
                best_word_strict[c0] = (freq, word)
            if freq > best_word_strict.get(c1, (-1, ""))[0]:
                best_word_strict[c1] = (freq, word)
        else:
            if in0 and freq > best_word_loose.get(c0, (-1, ""))[0]:
                best_word_loose[c0] = (freq, word)
            if in1 and freq > best_word_loose.get(c1, (-1, ""))[0]:
                best_word_loose[c1] = (freq, word)

    # Check hanzi-writer-data coverage
    has_stroke = {
        ch for ch in all_elem_chars if (HANZI_DATA_DIR / f"{ch}.json").exists()
    }
    print(f"Stroke JSON coverage in hanzi-writer-data: {len(has_stroke)}/{len(all_elem_chars)}")

    # Build compact JSON:
    # - semesters: [{ id, label, fullLabel, writeChars (string), readChars (string) }]
    # - words: { [char]: twoCharWord }
    semesters_out = []
    all_used_chars: set[str] = set()
    for sem_id, label, full_label, _ in XIEZI_SEMESTERS:
        w_chars = [c for c in xiezi_by_sem.get(sem_id, []) if c in has_stroke]
        # Recognition list for a semester = union of 识字表 + 写字表 for that semester
        r_raw = shizi_by_sem.get(sem_id, []) + xiezi_by_sem.get(sem_id, [])
        r_chars = list(dict.fromkeys(r_raw))
        all_used_chars.update(w_chars)
        all_used_chars.update(r_chars)
        semesters_out.append(
            {
                "id": sem_id,
                "label": label,
                "fullLabel": full_label,
                "writeChars": "".join(w_chars),
                "readChars": "".join(r_chars),
            }
        )

    words_map: dict[str, str] = {}
    missing_word = 0
    for ch in sorted(all_used_chars):
        if ch in best_word_strict:
            words_map[ch] = best_word_strict[ch][1]
        elif ch in best_word_loose:
            words_map[ch] = best_word_loose[ch][1]
        else:
            missing_word += 1

    payload = {
        "source": "人民教育出版社《义务教育教科书·语文》（统编版）一至六年级识字表与写字表",
        "semesters": semesters_out,
        "words": words_map,
    }

    OUT_JSON.write_text(
        json.dumps(payload, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    size_kb = OUT_JSON.stat().st_size / 1024
    print(
        f"Wrote {OUT_JSON} ({size_kb:.1f} KB) | "
        f"{len(all_used_chars)} unique chars | "
        f"{len(words_map)} with 2-char context words ({missing_word} single-char fallback)"
    )


if __name__ == "__main__":
    main()

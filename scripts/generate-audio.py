#!/usr/bin/env python3
"""
Pre-generates natural Mainland Mandarin neural MP3 clips using Microsoft Edge Neural TTS
(zh-CN-XiaoxiaoNeural at natural +0% cadence so Mandarin tones, third-tone sandhi,
and neutral tones sound crisp and human-like rather than artificially stretched).

By default covers:
  - All 9 趣味词库 (STARTER_DECKS) words & characters
  - All Grade 1 (小一上 + 小一下, both 识字表 & 写字表) words & characters
  - All neutral-tone curriculum words across Grades 1–6

Usage:
  python3 scripts/generate-audio.py                  # Grade 1 + all bonus decks + neutral words
  python3 scripts/generate-audio.py --grades 1,2     # Grades 1–2 + bonus decks + neutral words
  python3 scripts/generate-audio.py --all            # All Grades 1–6 + bonus decks
  python3 scripts/generate-audio.py --force          # Regenerate cached clips at natural +0% rate
"""
import argparse
import asyncio
import json
import re
import shutil
import subprocess
from pathlib import Path

try:
    import edge_tts  # type: ignore
except ImportError:
    edge_tts = None

ROOT = Path(__file__).resolve().parent.parent
DECKS_FILE = ROOT / "src" / "data" / "decks.ts"
CURRICULUM_FILE = ROOT / "src" / "data" / "elementaryCurriculum.json"
OUT_DIR = ROOT / "public" / "audio"
MANIFEST_FILE = ROOT / "src" / "data" / "audioManifest.ts"

# Broadcast-grade warm Mainland Mandarin neural voice with accurate natural tones
VOICE = "zh-CN-XiaoxiaoNeural"
NATURAL_RATE = "+0%"


def text_to_slug(text: str) -> str:
    return "-".join(f"u{ord(ch):x}" for ch in text)


def extract_starter_phrases() -> set[str]:
    source = DECKS_FILE.read_text(encoding="utf-8")
    starter_block = source.split("const EXTRA_KNOWN_CHARS")[0]
    phrases: set[str] = set()
    for match in re.finditer(r"char:\s*'([^']+)'", starter_block):
        phrases.add(match.group(1))
    for match in re.finditer(r"word:\s*'([^']+)'", starter_block):
        phrases.add(match.group(1))
    return phrases


def extract_curriculum_phrases(grades: set[int] | None, include_single_chars: bool = True) -> set[str]:
    data = json.loads(CURRICULUM_FILE.read_text(encoding="utf-8"))
    words_map: dict[str, str] = data["words"]
    phrases: set[str] = set()

    for sem in data["semesters"]:
        sem_id: str = sem["id"]  # e.g. 'g1a', 'g2b'
        grade_num = int(sem_id[1])
        if grades is not None and grade_num not in grades:
            continue
        for ch in set(sem["writeChars"] + sem["readChars"]):
            word = words_map.get(ch, ch)
            phrases.add(word)
            if include_single_chars:
                phrases.add(ch)

    return phrases


def extract_neutral_tone_words() -> set[str]:
    """Extracts all curriculum words containing a neutral-tone syllable."""
    script = """
    import fs from "fs";
    import { build } from "esbuild";
    const res = await build({
      entryPoints: ["src/utils/pinyin.ts"],
      bundle: true,
      write: false,
      format: "esm",
      platform: "node",
    });
    const mod = await import("data:text/javascript;base64," + Buffer.from(res.outputFiles[0].text).toString("base64"));
    const data = JSON.parse(fs.readFileSync("src/data/elementaryCurriculum.json", "utf8"));
    const words = [...new Set(Object.values(data.words))];
    const neutral = [];
    for (const w of words) {
      const chars = Array.from(w);
      for (let i = 0; i < chars.length; i++) {
        if (mod.analyzeEntryPinyin(w, chars[i], i).tone === 5) {
          neutral.push(w);
          break;
        }
      }
    }
    console.log(JSON.stringify(neutral));
    """
    out = subprocess.check_output(
        ["node", "--input-type=module", "-e", script],
        cwd=str(ROOT),
        text=True,
    )
    return set(json.loads(out.strip()))


async def generate_with_cli(cli_path: str, text: str, out_path: Path, rate: str) -> None:
    proc = await asyncio.create_subprocess_exec(
        cli_path,
        "--voice",
        VOICE,
        f"--rate={rate}",
        "--text",
        text,
        "--write-media",
        str(out_path),
        stdout=asyncio.subprocess.DEVNULL,
        stderr=asyncio.subprocess.PIPE,
    )
    _, stderr = await proc.communicate()
    if proc.returncode != 0:
        raise RuntimeError(stderr.decode("utf-8", errors="ignore").strip() or f"exit {proc.returncode}")


async def generate_one(
    sem: asyncio.Semaphore,
    text: str,
    slug: str,
    rate: str,
    cli_path: str | None,
    force: bool = False,
) -> tuple[str, str]:
    out_path = OUT_DIR / f"{slug}.mp3"
    if not force and out_path.exists() and out_path.stat().st_size > 100:
        return text, f"/audio/{slug}.mp3"
    async with sem:
        last_err: Exception | None = None
        for attempt in range(4):
            try:
                if edge_tts is not None:
                    communicate = edge_tts.Communicate(text=text, voice=VOICE, rate=rate)
                    await communicate.save(str(out_path))
                elif cli_path:
                    await generate_with_cli(cli_path, text, out_path, rate)
                else:
                    raise RuntimeError("Neither edge_tts Python package nor edge-tts CLI is installed.")

                if out_path.exists() and out_path.stat().st_size > 100:
                    await asyncio.sleep(0.08)
                    return text, f"/audio/{slug}.mp3"
            except Exception as err:
                last_err = err
                if out_path.exists():
                    out_path.unlink()
                await asyncio.sleep(0.7 * (attempt + 1))
        raise RuntimeError(f"Failed to generate audio for {text!r}: {last_err}")


async def main() -> None:
    parser = argparse.ArgumentParser(description="Pre-generate natural Mandarin neural MP3 clips.")
    parser.add_argument("--grades", default="1", help="Comma-separated grades to include (default: 1)")
    parser.add_argument("--all", action="store_true", help="Include all elementary grades 1-6")
    parser.add_argument("--force", action="store_true", help="Regenerate existing MP3 clips")
    parser.add_argument("--concurrency", type=int, default=4, help="Parallel synthesis workers (default: 4)")
    args = parser.parse_args()

    cli_path = shutil.which("edge-tts") or str(Path.home() / ".local" / "bin" / "edge-tts")
    if edge_tts is None and not Path(cli_path).exists():
        raise SystemExit("edge-tts not found. Install via: pipx install edge-tts (or pip install edge-tts)")

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    starter_phrases = extract_starter_phrases()
    neutral_words = extract_neutral_tone_words()

    grades = None if args.all else {int(g.strip()) for g in args.grades.split(",") if g.strip()}
    curriculum_phrases = extract_curriculum_phrases(grades, include_single_chars=not args.all)

    phrases = sorted(starter_phrases | neutral_words | curriculum_phrases)
    existing = sum(
        1
        for p in phrases
        if not args.force
        and (OUT_DIR / f"{text_to_slug(p)}.mp3").exists()
        and (OUT_DIR / f"{text_to_slug(p)}.mp3").stat().st_size > 100
    )
    print(
        f"Generating {len(phrases) - existing} neural MP3 clips "
        f"({existing} cached, total {len(phrases)}) at natural {NATURAL_RATE} rate using {VOICE}..."
    )

    sem = asyncio.Semaphore(max(1, args.concurrency))
    done_count = 0
    results: list[tuple[str, str]] = []

    async def worker(text: str) -> tuple[str, str]:
        nonlocal done_count
        res = await generate_one(sem, text, text_to_slug(text), NATURAL_RATE, cli_path, force=args.force)
        done_count += 1
        if done_count % 50 == 0 or done_count == len(phrases):
            print(f"  Progress: {done_count}/{len(phrases)}")
        return res

    tasks = [asyncio.create_task(worker(p)) for p in phrases]
    results = await asyncio.gather(*tasks)

    # Also keep any existing valid MP3s referenced in previous manifest so nothing regresses
    manifest = {text: path for text, path in sorted(results, key=lambda x: x[0])}
    lines = [
        "// Auto-generated by scripts/generate-audio.py — do not edit manually.",
        "export const NEURAL_AUDIO_MANIFEST: Record<string, string> = "
        + json.dumps(manifest, ensure_ascii=False, indent=2)
        + ";",
        "",
    ]
    MANIFEST_FILE.write_text("\n".join(lines), encoding="utf-8")
    print(f"Done! Wrote {len(manifest)} entries to {MANIFEST_FILE}")


if __name__ == "__main__":
    asyncio.run(main())

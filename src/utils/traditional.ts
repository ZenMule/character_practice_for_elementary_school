import { Converter } from 'opencc-js';

const toTraditionalConverter = Converter({ from: 'cn', to: 't' });

/**
 * Converts a Simplified Chinese character or context word to its Traditional form.
 * When a target character is inside a 2-character context word (e.g. "台风" -> "颱風",
 * "云朵" -> "雲朵"), converting the full word resolves context-dependent mappings accurately.
 */
export function toTraditional(text: string): string {
  if (!text) return text;
  try {
    return toTraditionalConverter(text);
  } catch {
    return text;
  }
}

export function getTraditionalCharInContext(
  word: string,
  targetChar: string,
  charIndex?: number
): { char: string; word: string; differs: boolean } {
  const effectiveWord = word && word.includes(targetChar) ? word : targetChar;
  const idx =
    charIndex !== undefined && charIndex >= 0
      ? charIndex
      : effectiveWord.indexOf(targetChar);
  const tradWord = toTraditional(effectiveWord);
  const tradWordChars = Array.from(tradWord);
  const tradChar = (idx >= 0 ? tradWordChars[idx] : undefined) ?? toTraditional(targetChar);

  return {
    char: tradChar,
    word: tradWord,
    differs: tradChar !== targetChar,
  };
}

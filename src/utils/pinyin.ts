import { customPinyin, pinyin } from 'pinyin-pro';

/**
 * Standard Mandarin (《现代汉语词典》) neutral-tone (轻声) corrections and
 * false-positive fixes not covered by pinyin-pro's default dictionary.
 */
customPinyin({
  // Diminutive / suffix 儿 (轻声 er; distinct from full-tone 婴儿/胎儿/儿童/女儿/男儿)
  娃儿: 'wá er',
  侄儿: 'zhí er',
  舀儿: 'yǎo er',
  花儿: 'huā er',
  鸟儿: 'niǎo er',
  月儿: 'yuè er',
  鱼儿: 'yú er',
  船儿: 'chuán er',
  星儿: 'xīng er',
  草儿: 'cǎo er',
  树儿: 'shù er',
  叶儿: 'yè er',
  果儿: 'guǒ er',
  云儿: 'yún er',
  风儿: 'fēng er',
  雨儿: 'yǔ er',
  雪儿: 'xuě er',
  猫儿: 'māo er',
  狗儿: 'gǒu er',
  马儿: 'mǎ er',
  羊儿: 'yáng er',
  牛儿: 'niú er',
  鸡儿: 'jī er',
  鸭儿: 'yā er',
  鹅儿: 'é er',
  虫儿: 'chóng er',
  伴儿: 'bàn er',
  玩儿: 'wán er',
  画儿: 'huà er',
  歌儿: 'gē er',
  词儿: 'cí er',
  字儿: 'zì er',
  事儿: 'shì er',
  劲儿: 'jìn er',
  味儿: 'wèi er',
  头儿: 'tóu er',
  边儿: 'biān er',
  块儿: 'kuài er',
  点儿: 'diǎn er',
  会儿: 'huì er',
  个儿: 'gè er',
  门儿: 'mén er',
  哪儿: 'nǎ er',
  这儿: 'zhè er',
  那儿: 'nà er',
  孩儿: 'hái er',
  人儿: 'rén er',
  心儿: 'xīn er',
  眼儿: 'yǎn er',
  手儿: 'shǒu er',
  脚儿: 'jiǎo er',
  嘴儿: 'zuǐ er',
  脸儿: 'liǎn er',
  芽儿: 'yá er',
  枝儿: 'zhī er',
  根儿: 'gēn er',
  瓣儿: 'bàn er',
  盖儿: 'gài er',
  袋儿: 'dài er',
  球儿: 'qiú er',
  圈儿: 'quān er',
  洞儿: 'dòng er',
  影儿: 'yǐng er',
  水儿: 'shuǐ er',

  // Noun-suffix 子 (轻声 zi; distinct from 孟子/粒子/原子/分子/莲子)
  傻子: 'shǎ zi',
  凳子: 'dèng zi',
  勺子: 'sháo zi',
  匣子: 'xiá zi',
  呆子: 'dāi zi',
  妻子: 'qī zi',
  婶子: 'shěn zi',
  帘子: 'lián zi',
  椰子: 'yē zi',
  橘子: 'jú zi',
  毽子: 'jiàn zi',
  炉子: 'lú zi',
  獐子: 'zhāng zi',
  瘦子: 'shòu zi',
  眸子: 'móu zi',
  瞎子: 'xiā zi',
  碟子: 'dié zi',
  稿子: 'gǎo zi',
  笛子: 'dí zi',
  箱子: 'xiāng zi',
  粽子: 'zòng zi',
  罐子: 'guàn zi',
  肠子: 'cháng zi',
  蚊子: 'wén zi',
  裙子: 'qún zi',
  裤子: 'kù zi',
  褂子: 'guà zi',
  轿子: 'jiào zi',
  镯子: 'zhuó zi',
  靴子: 'xuē zi',
  鞭子: 'biān zi',
  饺子: 'jiǎo zi',
  驴子: 'lǘ zi',
  袋子: 'dài zi',
  肚子: 'dù zi',
  虫子: 'chóng zi',
  桃子: 'táo zi',
  杏子: 'xìng zi',
  李子: 'lǐ zi',
  栗子: 'lì zi',
  梨子: 'lí zi',
  豆子: 'dòu zi',
  梯子: 'tī zi',
  剪子: 'jiǎn zi',
  锤子: 'chuí zi',
  钩子: 'gōu zi',
  链子: 'liàn zi',
  褥子: 'rù zi',
  车子: 'chē zi',
  轮子: 'lún zi',
  院子: 'yuàn zi',
  屋子: 'wū zi',
  村子: 'cūn zi',
  镇子: 'zhèn zi',
  牌子: 'pái zi',
  旗子: 'qí zi',
  扣子: 'kòu zi',
  袖子: 'xiù zi',
  领子: 'lǐng zi',
  鞋子: 'xié zi',
  毯子: 'tǎn zi',
  垫子: 'diàn zi',
  席子: 'xí zi',
  柜子: 'guì zi',
  架子: 'jià zi',
  盆子: 'pén zi',
  梳子: 'shū zi',
  钳子: 'qián zi',
  锯子: 'jù zi',
  斧子: 'fǔ zi',
  铲子: 'chǎn zi',
  叉子: 'chā zi',
  筐子: 'kuāng zi',

  // Noun-suffix 头 (轻声 tou; distinct from 点头/抬头/摇头/剃头/码头)
  斧头: 'fǔ tou',
  砖头: 'zhuān tou',
  罐头: 'guàn tou',
  木头: 'mù tou',
  骨头: 'gǔ tou',
  石头: 'shí tou',
  馒头: 'mán tou',
  指头: 'zhǐ tou',
  念头: 'niàn tou',
  甜头: 'tián tou',
  苦头: 'kǔ tou',
  奔头: 'bèn tou',
  日头: 'rì tou',
  上头: 'shàng tou',
  下头: 'xià tou',
  前头: 'qián tou',
  后头: 'hòu tou',
  里头: 'lǐ tou',
  外头: 'wài tou',

  // Common Standard Mandarin neutral-tone words missed by default dict
  时候: 'shí hou',
  朋友: 'péng you',
  眼睛: 'yǎn jing',
  舒服: 'shū fu',
  葡萄: 'pú tao',
  玻璃: 'bō li',
  糊涂: 'hú tu',
  吩咐: 'fēn fu',
  嘱咐: 'zhǔ fu',
  脾气: 'pí qi',
  客气: 'kè qi',
  力气: 'lì qi',
  福气: 'fú qi',
  阔气: 'kuò qi',
  小气: 'xiǎo qi',
  知道: 'zhī dao',
  先生: 'xiān sheng',
  姑娘: 'gū niang',
  消息: 'xiāo xi',
  月亮: 'yuè liang',
  星星: 'xīng xing',
  地方: 'dì fang',
  故事: 'gù shi',
  名字: 'míng zi',
  意思: 'yì si',
  清楚: 'qīng chu',
  热闹: 'rè nao',
  暖和: 'nuǎn huo',
  宝贝: 'bǎo bei',
  猛地: 'měng de',
  干吗: 'gàn ma',
  哎呀: 'āi ya',
  老爷: 'lǎo ye',
  徒弟: 'tú di',
  锅巴: 'guō ba',

  // False-positive neutral-tone fix
  网吧: 'wǎng bā',
});

export const ZERO_INITIAL = '∅';

/**
 * Indivisible syllables that do NOT consist of an initial (声母) + final (韵母):
 * - The 7 apical-vowel whole-recognition syllables (整体认读音节): zhi, chi, shi, ri, zi, ci, si
 * - The special retroflex syllable (特殊音节): er
 */
export const WHOLE_SYLLABLES: readonly string[] = [
  'zhi', 'chi', 'shi', 'ri',
  'zi', 'ci', 'si',
  'er',
];

const WHOLE_SYLLABLE_SET = new Set<string>(WHOLE_SYLLABLES);

/**
 * The 21 true Mandarin initials (声母) plus zero-initial (∅ 零声母).
 * Per 《汉语拼音方案》, y and w are orthographic glide markers, not initials.
 */
export const ALL_INITIALS: string[] = [
  'b', 'p', 'm', 'f',
  'd', 't', 'n', 'l',
  'g', 'k', 'h',
  'j', 'q', 'x',
  'zh', 'ch', 'sh', 'r',
  'z', 'c', 's',
  ZERO_INITIAL,
];

export const ALL_FINALS: string[] = [
  'a', 'o', 'e', 'i', 'u', 'ü',
  'ai', 'ei', 'ui', 'ao', 'ou', 'iu', 'ie', 'üe',
  'an', 'en', 'in', 'un', 'ün',
  'ang', 'eng', 'ing', 'ong',
  'ia', 'iao', 'ian', 'iang', 'iong',
  'ua', 'uo', 'uai', 'uan', 'uang', 'ueng', 'üan',
];

/**
 * Maps orthographic zero-initial y-/w- syllables to their true phonological finals (韵母).
 */
const ZERO_INITIAL_SYLLABLE_TO_FINAL: Record<string, string> = {
  // i-group (y-)
  yi: 'i',
  yin: 'in',
  ying: 'ing',
  ya: 'ia',
  ye: 'ie',
  yao: 'iao',
  you: 'iu',
  yan: 'ian',
  yang: 'iang',
  yong: 'iong',
  // ü-group (yu-)
  yu: 'ü',
  yue: 'üe',
  yuan: 'üan',
  yun: 'ün',
  // u-group (w-)
  wu: 'u',
  wa: 'ua',
  wo: 'uo',
  wai: 'uai',
  wei: 'ui',
  wan: 'uan',
  wen: 'un',
  wang: 'uang',
  weng: 'ueng',
};

/**
 * Inverse map for live synthesis preview: ∅ + true final -> standard Pinyin spelling.
 */
const ZERO_INITIAL_FINAL_TO_SPELLING: Record<string, string> = {
  i: 'yi',
  in: 'yin',
  ing: 'ying',
  ia: 'ya',
  ie: 'ye',
  iao: 'yao',
  iu: 'you',
  ian: 'yan',
  iang: 'yang',
  iong: 'yong',
  ü: 'yu',
  üe: 'yue',
  üan: 'yuan',
  ün: 'yun',
  u: 'wu',
  ua: 'wa',
  uo: 'wo',
  uai: 'wai',
  ui: 'wei',
  uan: 'wan',
  un: 'wen',
  uang: 'wang',
  ueng: 'weng',
};

export interface AnalyzedPinyin {
  char: string;
  word: string;
  charIndex: number;
  wordPinyins: string[];
  marked: string;
  plain: string;
  isWholeSyllable: boolean; // true for zhi/chi/shi/ri/zi/ci/si and special syllable er
  wholeSyllable: string | null; // e.g. 'zhi', 'zi', 'er', or null if decomposable
  initial: string; // '' for whole syllables; '∅' for zero-initial syllables like àn, yu, wan
  surfaceFinal: string; // '' for whole syllables; e.g. 'üe' in xue, 'ü' in lü
  underlyingFinal: string; // '' for whole syllables; e.g. 'üe' in xue, 'ü' in lü
  tone: 1 | 2 | 3 | 4 | 5;
  keyboardCanonical: string; // e.g. 'qing1', 'lv4', 'xue3'
  acceptedTypingInputs: string[];
  hasUmlautRule: boolean;
}

/**
 * Confusion-pair map for Initials (声母) so the Synthesizer board
 * specifically exercises real phonological distinctions 7-year-olds mix up.
 */
const INITIAL_CONFUSIONS: Record<string, string[]> = {
  b: ['p', 'd', 'm', 'f', 't', 'g'],
  p: ['b', 'q', 't', 'm', 'f', 'k'],
  m: ['n', 'b', 'p', 'f', 'l', ZERO_INITIAL],
  f: ['h', 'b', 'p', 'm', 't', ZERO_INITIAL],
  d: ['t', 'b', 'n', 'l', 'g', 'z'],
  t: ['d', 'p', 'k', 'q', 'n', 'l'],
  n: ['l', 'm', 'r', 'd', 't', 'zh'],
  l: ['n', 'r', 'd', 't', 'm', ZERO_INITIAL],
  g: ['k', 'h', 'd', 'j', 'zh', 'b'],
  k: ['g', 'h', 't', 'q', 'ch', 'p'],
  h: ['f', 'k', 'g', 'x', 'sh', ZERO_INITIAL],
  j: ['q', 'x', 'zh', 'z', 'g', ZERO_INITIAL],
  q: ['j', 'x', 'ch', 'c', 'p', 'k'],
  x: ['sh', 's', 'q', 'j', 'h', ZERO_INITIAL],
  zh: ['z', 'ch', 'sh', 'j', 'r', 'd'],
  ch: ['c', 'zh', 'sh', 'q', 'k', 't'],
  sh: ['s', 'zh', 'ch', 'x', 'r', 'h'],
  r: ['l', 'n', 'zh', 'sh', 'z', ZERO_INITIAL],
  z: ['zh', 'c', 's', 'j', 'd', 'r'],
  c: ['ch', 'z', 's', 'q', 't', 'k'],
  s: ['sh', 'z', 'c', 'x', 'f', 'h'],
  [ZERO_INITIAL]: ['j', 'q', 'x', 'l', 'n', 'h', 'r', 'f', 'm'],
};

/**
 * Confusion-pair map for Finals (韵母) targeting front/back nasals,
 * iu/ui, uo/ou, u/ü, ie/ei, etc.
 */
const FINAL_CONFUSIONS: Record<string, string[]> = {
  a: ['ai', 'ao', 'an', 'ia', 'ua', 'e'],
  o: ['uo', 'ou', 'ao', 'e', 'ong', 'u'],
  e: ['o', 'ei', 'ie', 'en', 'eng', 'a'],
  i: ['ü', 'u', 'ei', 'ie', 'in', 'ui'],
  u: ['ü', 'ou', 'uo', 'ui', 'un', 'i'],
  ü: ['u', 'i', 'ui', 'üe', 'ün', 'iu'],
  ai: ['ei', 'ao', 'an', 'uai', 'ui', 'a'],
  ei: ['ie', 'ai', 'ui', 'en', 'eng', 'i'],
  ui: ['iu', 'ei', 'ai', 'un', 'uo', 'uai'],
  ao: ['ou', 'iao', 'ai', 'uo', 'an', 'ang'],
  ou: ['uo', 'ao', 'iu', 'u', 'ong', 'o'],
  iu: ['ui', 'ou', 'iao', 'ie', 'u', 'ü'],
  ie: ['ei', 'üe', 'ia', 'iu', 'ian', 'e'],
  ue: ['ie', 'uo', 'ui', 'uan', 'un', 'ei'],
  üe: ['ie', 'uo', 'ui', 'ü', 'ün', 'ei'],
  an: ['ang', 'en', 'uan', 'ian', 'ai', 'ao'],
  en: ['eng', 'in', 'an', 'un', 'ei', 'ing'],
  in: ['ing', 'en', 'eng', 'ian', 'un', 'i'],
  un: ['ui', 'en', 'in', 'uan', 'ong', 'eng'],
  ün: ['un', 'in', 'ü', 'ing', 'en', 'üe'],
  ang: ['an', 'eng', 'uang', 'iang', 'ong', 'ao'],
  eng: ['en', 'ing', 'ang', 'ong', 'in', 'un'],
  ing: ['in', 'eng', 'en', 'iang', 'iong', 'ong'],
  ong: ['eng', 'ang', 'iong', 'ou', 'un', 'uo'],
  ia: ['ie', 'ua', 'iao', 'ian', 'a', 'ai'],
  iao: ['ao', 'iu', 'ian', 'iang', 'ia', 'ou'],
  ian: ['in', 'an', 'iang', 'uan', 'iao', 'ie'],
  iang: ['ang', 'ian', 'ing', 'uang', 'iong', 'iao'],
  iong: ['ong', 'ing', 'iang', 'eng', 'iu', 'un'],
  ua: ['uo', 'ia', 'uai', 'uan', 'uang', 'a'],
  uo: ['ou', 'o', 'ua', 'ui', 'ue', 'ao'],
  uai: ['ai', 'ui', 'uan', 'ua', 'uang', 'ei'],
  uan: ['an', 'un', 'uang', 'ian', 'uai', 'ua'],
  uang: ['ang', 'uan', 'iang', 'ong', 'ua', 'uai'],
  ueng: ['eng', 'ong', 'uang', 'un', 'uo', 'ang'],
  üan: ['uan', 'ian', 'an', 'ün', 'üe', 'un'],
};

const TONE_MARKS: Record<string, [string, string, string, string]> = {
  a: ['ā', 'á', 'ǎ', 'à'],
  o: ['ō', 'ó', 'ǒ', 'ò'],
  e: ['ē', 'é', 'ě', 'è'],
  i: ['ī', 'í', 'ǐ', 'ì'],
  u: ['ū', 'ú', 'ǔ', 'ù'],
  ü: ['ǖ', 'ǘ', 'ǚ', 'ǜ'],
};

/**
 * Applies standard Mandarin tone mark placement rules:
 * 1. 'a' or 'e' always takes the mark
 * 2. 'ou' marks 'o'
 * 3. 'iu' or 'ui' marks the second vowel
 * 4. Otherwise mark the first vowel found
 */
export function applyToneToSyllable(plainSyllable: string, tone: number): string {
  if (!plainSyllable || tone < 1 || tone > 4) return plainSyllable;
  const idx = tone - 1;

  if (plainSyllable.includes('a')) {
    return plainSyllable.replace('a', TONE_MARKS.a[idx]);
  }
  if (plainSyllable.includes('e')) {
    return plainSyllable.replace('e', TONE_MARKS.e[idx]);
  }
  if (plainSyllable.includes('ou')) {
    return plainSyllable.replace('o', TONE_MARKS.o[idx]);
  }
  if (plainSyllable.includes('iu')) {
    return plainSyllable.replace('u', TONE_MARKS.u[idx]);
  }
  if (plainSyllable.includes('ui')) {
    return plainSyllable.replace('i', TONE_MARKS.i[idx]);
  }

  for (const ch of plainSyllable) {
    if (TONE_MARKS[ch]) {
      return plainSyllable.replace(ch, TONE_MARKS[ch][idx]);
    }
  }
  return plainSyllable;
}

/**
 * Combines user-selected [Initial] + [Final] + [Tone] into a surface Pinyin preview string,
 * applying both zero-initial y-/w- orthography (∅ + ü -> yu, ∅ + uan -> wan, etc.)
 * and j/q/x + ü -> u dot-dropping rules automatically.
 */
export function synthesizePinyinPreview(
  initial: string | null,
  final: string | null,
  tone: number | null,
  wholeSyllable: string | null = null
): string {
  if (wholeSyllable) {
    if (tone && tone >= 1 && tone <= 4) {
      return applyToneToSyllable(wholeSyllable, tone);
    }
    return wholeSyllable;
  }
  if (!initial && !final) return '···';
  const isZero = initial === ZERO_INITIAL;
  const onset = !initial || isZero ? '' : initial;
  let rime = final ?? '';

  if (isZero) {
    if (!rime) return '∅';
    const spelled = ZERO_INITIAL_FINAL_TO_SPELLING[rime] ?? rime;
    if (tone && tone >= 1 && tone <= 4) {
      return applyToneToSyllable(spelled, tone);
    }
    return spelled;
  }

  if (['j', 'q', 'x'].includes(onset) && rime.startsWith('ü')) {
    rime = 'u' + rime.slice(1);
  }

  const combined = `${onset}${rime}`;
  if (!combined) return '···';
  if (tone && tone >= 1 && tone <= 4 && rime) {
    return applyToneToSyllable(combined, tone);
  }
  return combined;
}

export interface PinyinPracticeItem {
  char: string;
  word: string;
  charIndex: number;
}

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Builds a randomized practice queue with ONE question per unique word.
 * For each multi-character word, randomly picks which character (e.g. 1st or 2nd)
 * is in question, and shuffles the word order on every launch/sprint.
 */
export function buildPinyinPracticeQueue(
  entries: Array<{ char: string; word: string }>
): PinyinPracticeItem[] {
  const seenWords = new Set<string>();
  const items: PinyinPracticeItem[] = [];

  for (const entry of entries) {
    const cleanWord = entry.word.trim() || entry.char;
    if (seenWords.has(cleanWord)) continue;
    seenWords.add(cleanWord);

    const chars = Array.from(cleanWord);
    const zhIndices = chars
      .map((ch, i) => (/[\u4e00-\u9fff]/.test(ch) ? i : -1))
      .filter((i) => i >= 0);

    if (zhIndices.length === 0) {
      items.push({ char: entry.char, word: cleanWord, charIndex: 0 });
      continue;
    }

    const pickedIdx = zhIndices[Math.floor(Math.random() * zhIndices.length)];
    items.push({
      char: chars[pickedIdx],
      word: cleanWord,
      charIndex: pickedIdx,
    });
  }

  return shuffleArray(items);
}

/**
 * Parses a target character inside its 2-character context word using `pinyin-pro`
 * so polyphonic characters (多音字) resolve accurately in context.
 */
export function analyzeEntryPinyin(
  word: string,
  targetChar: string,
  explicitIndex?: number
): AnalyzedPinyin {
  const cleanWord = word.trim() || targetChar;
  const wordChars = Array.from(cleanWord);
  let charIndex =
    explicitIndex !== undefined &&
    explicitIndex >= 0 &&
    explicitIndex < wordChars.length
      ? explicitIndex
      : wordChars.indexOf(targetChar);
  const effectiveWord = charIndex >= 0 ? cleanWord : targetChar;
  if (charIndex < 0) charIndex = 0;

  const markedAll = pinyin(effectiveWord, { type: 'all', toneType: 'symbol' });
  const plainAll = pinyin(effectiveWord, { type: 'all', toneType: 'none' });

  const markedItem = markedAll[charIndex] ?? markedAll[0];
  const plainItem = plainAll[charIndex] ?? plainAll[0];

  const marked = markedItem?.pinyin || targetChar;
  const plain = plainItem?.pinyin || targetChar;
  const rawInitial = plainItem?.initial ?? '';

  const isWholeSyllable = WHOLE_SYLLABLE_SET.has(plain);
  const wholeSyllable = isWholeSyllable ? plain : null;

  let initial = '';
  let surfaceFinal = '';
  let underlyingFinal = '';

  if (!isWholeSyllable) {
    // Treat y and w as orthographic zero-initial markers (零声母), not true initials (声母)
    const isZeroInitial = rawInitial === '' || rawInitial === 'y' || rawInitial === 'w';
    initial = isZeroInitial ? ZERO_INITIAL : rawInitial;

    if (isZeroInitial) {
      const mappedFinal = ZERO_INITIAL_SYLLABLE_TO_FINAL[plain] ?? plain;
      surfaceFinal = mappedFinal;
      underlyingFinal = mappedFinal;
    } else {
      surfaceFinal = plain.slice(rawInitial.length);
      underlyingFinal = plainItem?.final || surfaceFinal;
      // Normalize j/q/x + u/ue/uan/un to their true ü-series finals for consistency in the tray
      if (['j', 'q', 'x'].includes(rawInitial) && underlyingFinal.startsWith('ü')) {
        surfaceFinal = underlyingFinal;
      }
    }
  }

  const rawTone = markedItem?.num ?? 1;
  const tone = (rawTone >= 1 && rawTone <= 4 ? rawTone : 5) as 1 | 2 | 3 | 4 | 5;

  const hasUmlautRule =
    plain.includes('ü') ||
    underlyingFinal.includes('ü') ||
    plain.startsWith('yu');

  // Keyboard canonical form uses 'v' for remaining 'ü' (e.g. lü4 -> lv4)
  const vPlain = plain.replace(/ü/g, 'v');
  const toneSuffix = tone === 5 ? '5' : String(tone);
  const keyboardCanonical = `${vPlain}${toneSuffix}`;

  const acceptedSet = new Set<string>();
  acceptedSet.add(keyboardCanonical.toLowerCase());
  acceptedSet.add(`${plain}${toneSuffix}`.toLowerCase());
  if (plain.includes('ü')) {
    acceptedSet.add(`${plain.replace(/ü/g, 'u:')}${toneSuffix}`.toLowerCase());
  }
  if (tone === 5) {
    acceptedSet.add(vPlain.toLowerCase());
    acceptedSet.add(`${vPlain}0`.toLowerCase());
  }

  return {
    char: targetChar,
    word: effectiveWord,
    charIndex,
    wordPinyins: markedAll.map((item) => item.pinyin),
    marked,
    plain,
    isWholeSyllable,
    wholeSyllable,
    initial,
    surfaceFinal,
    underlyingFinal,
    tone,
    keyboardCanonical,
    acceptedTypingInputs: Array.from(acceptedSet),
    hasUmlautRule,
  };
}

/**
 * Checks whether the child's chosen final matches the target final,
 * accepting both ü-series ('üe', 'üan', 'ün') and surface 'u'-series after j/q/x.
 */
export function isFinalMatch(
  selectedFinal: string | null,
  target: AnalyzedPinyin
): boolean {
  if (!selectedFinal || target.isWholeSyllable) return false;
  if (selectedFinal === target.surfaceFinal || selectedFinal === target.underlyingFinal) {
    return true;
  }
  if (['j', 'q', 'x'].includes(target.initial)) {
    const normalizedSelected = selectedFinal.replace(/^ü/, 'u');
    const normalizedTarget = target.surfaceFinal.replace(/^ü/, 'u');
    return normalizedSelected === normalizedTarget;
  }
  return false;
}

function deterministicShuffle<T>(arr: T[], seedStr: string): T[] {
  const copy = [...arr];
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let i = copy.length - 1; i > 0; i--) {
    hash ^= i + 17;
    hash = Math.imul(hash, 16777619);
    const j = Math.abs(hash) % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Builds a focused 10-button choice bank of Initials containing the target initial
 * plus its closest phonological confusion pairs.
 * When targetInitial is '' (for whole syllables), builds a plausible distractor set.
 */
export function buildInitialChoices(targetInitial: string, seed: string, count = 10): string[] {
  const set = new Set<string>();
  if (targetInitial) {
    set.add(targetInitial);
    const confusions = INITIAL_CONFUSIONS[targetInitial] ?? [];
    for (const c of confusions) {
      if (set.size >= count) break;
      set.add(c);
    }
  } else {
    for (const d of ['zh', 'ch', 'sh', 'r', 'z', 'c', 's', 'j', 'q', ZERO_INITIAL]) {
      if (set.size >= count) break;
      set.add(d);
    }
  }
  for (const fallback of ALL_INITIALS) {
    if (fallback === ZERO_INITIAL && targetInitial !== ZERO_INITIAL && targetInitial !== '') continue;
    if (set.size >= count) break;
    set.add(fallback);
  }
  return deterministicShuffle(Array.from(set), `init-${seed}`);
}

/**
 * Builds a focused 10-button choice bank of Finals containing the target surface final
 * plus its closest phonological confusion pairs (e.g. in vs ing, u vs ü, iu vs ui).
 * When targetSurfaceFinal is '' (for whole syllables), builds a plausible distractor set.
 */
export function buildFinalChoices(targetSurfaceFinal: string, seed: string, count = 10): string[] {
  const set = new Set<string>();
  if (targetSurfaceFinal) {
    set.add(targetSurfaceFinal);
    const confusions = FINAL_CONFUSIONS[targetSurfaceFinal] ?? [];
    for (const c of confusions) {
      if (c === 'ue' || c === 'er') continue;
      if (set.size >= count) break;
      set.add(c);
    }
  } else {
    for (const d of ['i', 'e', 'ei', 'ie', 'u', 'ü', 'in', 'ing', 'en', 'eng']) {
      if (set.size >= count) break;
      set.add(d);
    }
  }
  const commonPool = ['a', 'e', 'i', 'u', 'ü', 'ai', 'ei', 'ui', 'ao', 'ou', 'iu', 'ie', 'an', 'en', 'in', 'ang', 'eng', 'ing', 'uo', 'uan'];
  for (const fallback of commonPool) {
    if (set.size >= count) break;
    set.add(fallback);
  }
  return deterministicShuffle(Array.from(set), `fin-${seed}`);
}

/**
 * Parses raw Chinese text pasted by a parent (words or characters separated by spaces,
 * commas, newlines, or continuous prose) into `(char, contextWord)` pairs.
 */
export function parseParentTextToPairs(rawText: string): Array<{ char: string; word: string }> {
  const tokens = rawText
    .split(/[\s,，、;；。！？!?\n\r\t/]+/)
    .map((t) => t.replace(/[^\u4e00-\u9fff]/g, ''))
    .filter(Boolean);

  const seenChars = new Set<string>();
  const results: Array<{ char: string; word: string }> = [];

  for (const token of tokens) {
    const chars = Array.from(token);
    if (chars.length === 1) {
      const ch = chars[0];
      if (!seenChars.has(ch)) {
        seenChars.add(ch);
        results.push({ char: ch, word: ch });
      }
    } else if (chars.length === 2) {
      // Classic 2-character vocabulary word: create entries for each unique character using this word as context!
      for (const ch of chars) {
        if (!seenChars.has(ch)) {
          seenChars.add(ch);
          results.push({ char: ch, word: token });
        }
      }
    } else {
      // Longer phrase: pair each character with an adjacent character for natural 2-char context
      for (let i = 0; i < chars.length; i++) {
        const ch = chars[i];
        if (!seenChars.has(ch)) {
          seenChars.add(ch);
          const contextWord = i + 1 < chars.length ? `${chars[i]}${chars[i + 1]}` : `${chars[i - 1]}${chars[i]}`;
          results.push({ char: ch, word: contextWord });
        }
      }
    }
  }

  return results;
}

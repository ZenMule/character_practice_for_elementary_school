import { MistakeCategory, MistakeRecord, QuestTab } from '../types';
import { AnalyzedPinyin } from './pinyin';

export interface MistakeCategoryMeta {
  id: MistakeCategory;
  label: string;
  shortLabel: string;
  color: string;
  parentTip: string;
}

export const MISTAKE_CATEGORY_META: Record<MistakeCategory, MistakeCategoryMeta> = {
  flat_retroflex: {
    id: 'flat_retroflex',
    label: '平翘舌混淆 (z/c/s vs zh/ch/sh)',
    shortLabel: '平翘舌',
    color: '#FF6B6B',
    parentTip: '带孩子对比练习平舌（舌尖抵下齿背）与翘舌（舌尖上卷抵硬腭），如「四/十」「字/知」。',
  },
  n_l_confusion: {
    id: 'n_l_confusion',
    label: '鼻音/边音混淆 (n / l / r)',
    shortLabel: 'n / l 混淆',
    color: '#FF8C42',
    parentTip: '发 n 时捂住鼻子会有嗡嗡声（气流从鼻腔出），发 l 时舌尖轻弹、气流从舌头两侧出来。',
  },
  f_h_confusion: {
    id: 'f_h_confusion',
    label: 'f / h 混淆',
    shortLabel: 'f / h 混淆',
    color: '#FFB703',
    parentTip: '发 f 时上门牙轻咬下嘴唇（如「飞机」），发 h 时嘴巴微张不咬唇（如「黑板」）。',
  },
  initial_other: {
    id: 'initial_other',
    label: '其他声母易混 (b/p/d/q, j/q/x 等)',
    shortLabel: '声母易混',
    color: '#4EA8DE',
    parentTip: '注意 b/d、p/q 字形镜像区别，以及送气与不送气音（把手放嘴前感受气流大小）。',
  },
  front_back_nasal: {
    id: 'front_back_nasal',
    label: '前后鼻音混淆 (-n vs -ng)',
    shortLabel: '前后鼻音',
    color: '#9B72CF',
    parentTip: '前鼻音（an/en/in）舌尖抵上齿龈收尾；后鼻音（ang/eng/ing）舌根后抬、声音更浑厚共鸣。',
  },
  umlaut_rule: {
    id: 'umlaut_rule',
    label: 'u / ü 及去点规则 (v 键)',
    shortLabel: 'u / ü 规则',
    color: '#EC4899',
    parentTip: '牢记口诀「j q x y 见小 ü，擦掉眼泪去掉两点」；键盘打 lv / nv 时用 v 代替 ü。',
  },
  final_swap: {
    id: 'final_swap',
    label: '复韵母混淆 (iu/ui, ei/ie, ou/uo)',
    shortLabel: '复韵母易混',
    color: '#8B5CF6',
    parentTip: '通过口型滑动方向记顺序：先发哪个音就先写哪个字母（如 ui 是 u 滑向 i，iu 是 i 滑向 u）。',
  },
  yw_rewrite: {
    id: 'yw_rewrite',
    label: '零声母 y / w 改写规则',
    shortLabel: 'y / w 改写',
    color: '#14B8A6',
    parentTip: '无声母且以 i/u/ü 开头时，i/u 改写为 y/w（如 uang→wang、ian→yan、ui→wei），不用重复写 i/u。',
  },
  tone_error: {
    id: 'tone_error',
    label: '声调辨别 (一/二/三/四/轻声)',
    shortLabel: '声调辨别',
    color: '#EAB308',
    parentTip: '可以边读边用手势画声调曲线（一声平、二声扬、三声拐弯、四声降），多放慢听词对比。',
  },
  typing_spelling: {
    id: 'typing_spelling',
    label: '键盘拼写错误',
    shortLabel: '键盘拼写',
    color: '#6366F1',
    parentTip: '先在心里拆成「声母 + 韵母 + 声调数字」，再逐个敲键盘，不必急着抢速度。',
  },
  component_structure: {
    id: 'component_structure',
    label: '偏旁部首结构混淆',
    shortLabel: '偏旁结构',
    color: '#A855F7',
    parentTip: '结合字义讲偏旁（如 氵和水有关、木和树有关、讠和说话有关），孩子记得最牢。',
  },
  stroke_order: {
    id: 'stroke_order',
    label: '汉字书写笔顺失误',
    shortLabel: '书写笔顺',
    color: '#10B981',
    parentTip: '记住核心笔顺规律：先横后竖、先撇后捺、从上到下、从左到右、先外后内再封口。',
  },
};

export const MODE_LABELS: Record<QuestTab, string> = {
  synthesizer: '选拼音',
  typing: '打拼音',
  forge: '拼汉字',
  dojo: '学写字',
};

const FLAT_SET = new Set(['z', 'c', 's', 'zi', 'ci', 'si']);
const RETROFLEX_SET = new Set(['zh', 'ch', 'sh', 'zhi', 'chi', 'shi']);

const FRONT_BACK_PAIRS: Array<[string, string]> = [
  ['an', 'ang'],
  ['en', 'eng'],
  ['in', 'ing'],
  ['ian', 'iang'],
  ['uan', 'uang'],
  ['un', 'ong'],
];

const SWAP_FINALS = new Set(['iu', 'ui', 'ei', 'ie', 'ou', 'uo', 'ao', 'ai', 'ia', 'ua', 'iao', 'uai']);

export function classifyInitialMistake(expected: string, actual: string): MistakeCategory {
  if (
    (FLAT_SET.has(expected) && RETROFLEX_SET.has(actual)) ||
    (RETROFLEX_SET.has(expected) && FLAT_SET.has(actual))
  ) {
    return 'flat_retroflex';
  }
  const nlSet = new Set(['n', 'l', 'r']);
  if (nlSet.has(expected) && nlSet.has(actual)) {
    return 'n_l_confusion';
  }
  if ((expected === 'f' && actual === 'h') || (expected === 'h' && actual === 'f')) {
    return 'f_h_confusion';
  }
  return 'initial_other';
}

export function classifyFinalMistake(expected: string, actual: string): MistakeCategory {
  for (const [a, b] of FRONT_BACK_PAIRS) {
    if ((expected === a && actual === b) || (expected === b && actual === a)) {
      return 'front_back_nasal';
    }
  }
  if (expected.includes('ü') || actual.includes('ü')) {
    return 'umlaut_rule';
  }
  if (SWAP_FINALS.has(expected) || SWAP_FINALS.has(actual)) {
    return 'final_swap';
  }
  return 'final_swap';
}

export function classifyTypingMistake(
  analyzed: AnalyzedPinyin,
  typedLetters: string,
  typedTone: string | null
): { category: MistakeCategory; expected: string; actual: string } {
  const expectedLetters = analyzed.plain.replace(/ü/g, 'v');
  const lettersOk = typedLetters === expectedLetters;

  if (lettersOk) {
    return {
      category: 'tone_error',
      expected: `${analyzed.tone === 5 ? '轻声(5)' : `${analyzed.tone}声`}`,
      actual: typedTone ? `${typedTone === '5' ? '轻声(5)' : `${typedTone}声`}` : '未输声调',
    };
  }

  // Umlaut / v-key confusion
  if (
    analyzed.hasUmlautRule &&
    (typedLetters.includes('u') || typedLetters.includes('v'))
  ) {
    return {
      category: 'umlaut_rule',
      expected: expectedLetters,
      actual: typedLetters || '空',
    };
  }

  // Zero-initial y/w rewrite mistake when typing
  if (
    analyzed.syllableKind === 'yw_rewrite' &&
    (typedLetters.startsWith('i') ||
      typedLetters.startsWith('u') ||
      typedLetters.startsWith('y') ||
      typedLetters.startsWith('w'))
  ) {
    return {
      category: 'yw_rewrite',
      expected: expectedLetters,
      actual: typedLetters || '空',
    };
  }

  // Front/back nasal mismatch at the end of typed letters
  for (const [front, back] of FRONT_BACK_PAIRS) {
    if (
      (expectedLetters.endsWith(front) && typedLetters.endsWith(back)) ||
      (expectedLetters.endsWith(back) && typedLetters.endsWith(front))
    ) {
      return {
        category: 'front_back_nasal',
        expected: expectedLetters,
        actual: typedLetters || '空',
      };
    }
  }

  // Flat vs retroflex initial mismatch
  if (analyzed.syllableKind === 'regular' || analyzed.syllableKind === 'whole') {
    const expInit = analyzed.isWholeSyllable
      ? analyzed.wholeSyllable?.replace(/i$/, '') ?? ''
      : analyzed.initial;
    const typedInitMatch = typedLetters.match(/^(zh|ch|sh|[bpmfdtnlgkhjqxrzcs])/);
    const actInit = typedInitMatch?.[1] ?? '';
    if (expInit && actInit && expInit !== actInit) {
      return {
        category: classifyInitialMistake(expInit, actInit),
        expected: expectedLetters,
        actual: typedLetters || '空',
      };
    }
  }

  return {
    category: 'typing_spelling',
    expected: expectedLetters,
    actual: typedLetters || '空',
  };
}

export function getTodayDateString(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createMistakeRecord(params: {
  char: string;
  word: string;
  targetPinyin: string;
  mode: QuestTab;
  category: MistakeCategory;
  expected: string;
  actual: string;
}): MistakeRecord {
  const now = Date.now();
  return {
    id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: now,
    date: getTodayDateString(),
    ...params,
  };
}

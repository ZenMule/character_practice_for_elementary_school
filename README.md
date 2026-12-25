# 汉字工坊 · Hanzi Forge

[中文说明](#中文说明) | [English](#english)

---

## 中文说明

**汉字工坊（Hanzi Forge）** 是一款面向小学生的本地优先（Local-First）、平板与手机友好的汉字与拼音互动练习应用。专为**已具备较好阅读能力、需要系统巩固拼音拼写、轻声辨析、偏旁结构与规范书写**的孩子打造。

- **在线体验（GitHub Pages）**：`https://zenmule.github.io/character_practice_for_elementary_school/`
- **iPhone / iPad 安装为桌面应用**：用 **Safari** 打开上述网址 → 点击底部 **分享** 按钮 → **添加到主屏幕**，即可全屏运行并支持离线缓存。

### 核心功能

1. **统编版小学语文 1–6 年级完整字库（默认主词库）**
   - 覆盖 **小一上 ～ 小六下** 全部 12 个学期，支持下拉菜单多选学期与年级快捷预设（`一年级`、`二年级`、`1–2年级`、`1–3年级`、`全部 1–6年级`）。
   - 支持一键切换 **识字表（3,000 字）** 与 **写字表（2,500 字）**，共收录 2,997 个去重汉字，100% 内置离线笔顺数据。
   - 右侧提供 **🎁 趣味拓展 · Bonus** 下拉词库（自然与动物、世界与太空、科学与元素）及家长自定义词库。

2. **四大闯关训练模式**
   - **🧩 拼音合成（Pinyin Synthesizer）**：基于词境随机抽测其中一个汉字（未考字仍显示拼音辅助语境），点选 `声母 + 韵母 + 声调` 选齐即自动实时验证，错项即时标红提示。
   - **⌨️ 键盘闯关（Pinyin Typing Quest）**：支持连击闯关与 60 秒限时冲刺，内置触屏键盘（含 `v` 代替 `ü` 与 `1–5` 声调键）与可解锁勋章墙。
   - **⚒️ 偏旁锻造（Component Forge）**：按结构拼装偏旁与部件，加深汉字构形记忆。
   - **✍️ 三阶习字（Writing Dojo）**：基于 `hanzi-writer` 的三阶书写训练（笔顺演示 → 描红临摹 → 盲写挑战），支持触屏手写与实时纠错。

3. **严谨的汉语拼音与语音支持**
   - **严格遵循《汉语拼音方案》**：21 个标准声母 + 零声母 `∅`（`y`、`w` 不作为声母，自动还原 `yu → ∅ + ü`、`wan → ∅ + uan` 等音系规则并实时生成规范拼写预览）。
   - **轻声（Neutral Tone）专项优化**：内置《现代汉语词典》常用轻声词修正表（如 `娃儿`、`笛子`、`斧头`、`时候`、`朋友`、`眼睛` 等）；所有 5 种声调（含轻声）常驻显示，不泄露答案。
   - **高质量离线语音**：预生成 245 条 `zh-CN-XiaoxiaoNeural` 神经网络普通话音频（涵盖所有拓展词库与全部 162 个年级轻声词），其余自定义词自动回退至浏览器优选普通话语音。
   - **繁体对照**：使用 `opencc-js` 按语境在目标字旁展示对应的繁体字形（`繁`）。

4. **家长控制台（数学题解锁）**
   - 一键粘贴任意中文词语或课文，自动生成带上下文词境的专属词库。
   - 本地记录每个字的**拼音掌握度**与**书写掌握度**，所有数据仅保存在浏览器 `localStorage` 中，保护隐私。

### 本地运行与构建

```bash
# 安装依赖
npm install

# 启动本地开发服务器
npm run dev

# 局域网手机测试（同一 Wi-Fi 下用 iPhone Safari 访问终端输出的 Network 地址）
npx vite --host --port 5173

# 构建生产包（自动打包全部 2,998 个笔顺 JSON 与 245 条音频至 dist/）
npm run build
```

### 自动部署到 GitHub Pages

项目已内置 [.github/workflows/deploy-pages.yml](.github/workflows/deploy-pages.yml)。在 GitHub 仓库的 **Settings → Pages → Source** 中选择 **GitHub Actions**，每次推送至 `main` 分支即可自动构建并发布。

---

## English

**Hanzi Forge (汉字工坊)** is a local-first, iPad/iPhone-friendly interactive Chinese Pinyin and handwriting practice web app designed for elementary school learners who can already read fluently and want to sharpen **Pinyin encoding, neutral tones, radical structure, and stroke-order writing**.

- **Live App (GitHub Pages)**: `https://zenmule.github.io/character_practice_for_elementary_school/`
- **Install on iPhone / iPad**: Open the URL in **Safari** → tap **Share** → **Add to Home Screen**. Launches full-screen like a native app with offline caching via Service Worker.

### Key Features

1. **Complete Elementary School Curriculum (Grades 1–6)**
   - Covers all 12 semesters (**小一上** through **小六下**) of China's official *Tongbian* (统编版) elementary Chinese curriculum via a multi-select dropdown with quick grade presets.
   - Instant toggle between **识字表 (Recognition, 3,000 chars)** and **写字表 (Writing, 2,500 chars)** — 2,997 unique characters with 100% bundled offline stroke-order data.
   - Includes a **🎁 Bonus** dropdown for themed decks (*Nature & Animals*, *World & Space*, *Science & Elements*) plus parent-created custom decks.

2. **Four Practice Modes**
   - **Pinyin Synthesizer (拼音合成)**: Quizzes one randomly selected character per context word (while keeping Pinyin visible above the companion character). Auto-verifies immediately once initial, final, and tone are selected, highlighting any incorrect slot in place.
   - **Pinyin Typing Quest (键盘闯关)**: Streak mode and 60-second timed sprint with a touch-friendly QWERTY + tone (`1–5`) keyboard, `v` → `ü` coaching, and unlockable badges.
   - **Component Forge (偏旁锻造)**: Assemble characters from radicals and components to reinforce structural awareness.
   - **Writing Dojo (三阶习字)**: Three-stage stroke-order mastery (*Demo → Guided Trace → Free Recall*) powered by `hanzi-writer`.

3. **Standard Mandarin Phonology & Audio**
   - **True Mandarin Initials (`《汉语拼音方案》`)**: 21 standard initials plus zero-initial `∅` (`y` and `w` are treated as orthographic glide markers rather than initials, with live orthographic preview).
   - **Neutral Tone (轻声) Accuracy**: Custom *Modern Chinese Dictionary* neutral-tone overrides (e.g., `娃儿 wá er`, `笛子 dí zi`, `斧头 fǔ tou`, `时候 shí hou`) with all 5 tones always displayed.
   - **Offline Neural Mandarin Audio**: 245 pre-generated `zh-CN-XiaoxiaoNeural` MP3 clips covering starter decks and all 162 curriculum neutral-tone words, with ranked Web Speech fallback for custom words.
   - **Context-Aware Traditional Forms**: Displays Traditional Chinese (`繁`) alongside target characters using `opencc-js`.

4. **Math-Locked Parent Dashboard**
   - Paste any Chinese words or text to auto-generate custom practice decks via `pinyin-pro`.
   - Tracks per-character Pinyin vs. Writing mastery locally in `localStorage` with zero external tracking.

### Local Development & Build

```bash
# Install dependencies
npm install

# Start local dev server
npm run dev

# Preview on iPhone over the same Wi-Fi
npx vite --host --port 5173

# Production build (bundles 2,998 stroke JSONs + 245 neural MP3s into dist/)
npm run build
```

### Tech Stack

- **Frontend**: React 19, TypeScript, Vite 6, Tailwind CSS v4, `lucide-react`
- **Chinese NLP & Stroke Data**: `pinyin-pro`, `hanzi-writer`, `hanzi-writer-data`, `opencc-js`
- **Offline Audio & PWA**: `edge-tts` (`zh-CN-XiaoxiaoNeural`), Web App Manifest, Service Worker (`public/sw.js`)

# 工作台设计系统：现状审计与 Token 契约

审计对象是当前源码：`src/index.css` 与 `src/components/` 下的 `Gallery.tsx`、`SpecimenStage.tsx`、`CalloutOverlay.tsx`、`AnnotationLayer.tsx`、`SpecDocDrawer.tsx`。这些文件没有定义任何 `--cl-*` 变量。第一节到第四节记录已实现的硬编码。第五节是供 Phase 2 实现的目标契约，当前构建不会消费它。

案例自己的 `tokens.json` 与标本内部颜色不在本审计的硬编码清单里。二者的边界见第六节。

仓库只在 `src/index.css` 写了 `@import "tailwindcss"`，没有第二份主题。未改写的工具类使用 Tailwind 默认色板。`dark:` 变体因此跟随系统 `prefers-color-scheme`，不跟随舞台上的明暗开关。舞台明暗由 `theme === 'dark'` 分支成两套类名，类名挂在舞台根节点：暗色为 `studio-canvas-dark text-zinc-100`，亮色为 `studio-canvas text-zinc-900`。

`:root` 还设置了 `color-scheme: light`。暗色舞台下，未单独覆写的原生控件仍按浅色方案绘制。

## 全局样式

`src/index.css` 的字族是：

```text
-apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", "PingFang SC", "Hiragino Sans GB", sans-serif
```

| 选择器 | 属性 | 值 |
| --- | --- | --- |
| `body` | `background-color` | `#f4f4f5` |
| `body` | `color` | `#18181b` |
| `.studio-canvas` | `background-color` | `#f1f2f4` |
| `.studio-canvas` | 点 | `radial-gradient(rgba(24, 24, 27, 0.085) 1px, transparent 1px)` |
| `.studio-canvas-dark` | `background-color` | `#0e1013` |
| `.studio-canvas-dark` | 点 | `radial-gradient(rgba(255, 255, 255, 0.075) 1px, transparent 1px)` |

两套点阵的 `background-size` 都是 `20px 20px`。画廊不使用这两个 class，页面底色另写为 `#f5f5f7`。于是工作台同时存在三套接近的浅灰底：`#f4f4f5`、`#f5f5f7`、`#f1f2f4`。

## 表面、边框与文字

亮色舞台的重复配方：

- 底：`bg-white/70`、`bg-white/80`、`bg-white/90`、`bg-white/92`、`bg-white/95`、`bg-white/96`、`bg-white/98`，顶栏是 `bg-[#f1f2f4]/85`。
- 边：`border-zinc-900/10`，顶栏是 `border-zinc-900/[0.07]`，画廊顶栏是 `border-zinc-900/[0.06]`，输入框多用 `border-zinc-200` 或 `border-zinc-300`。
- 字：主色 `text-zinc-900` 或 `text-zinc-800`，次级 `text-zinc-700`、`text-zinc-600`、`text-zinc-500`，更弱则靠 `opacity-45` 到 `opacity-60`，画廊辅助行用 `text-zinc-400`。
- 悬停：`hover:bg-zinc-900/[0.06]`、`hover:bg-current/[0.05]`、`hover:bg-current/10`。

暗色舞台的重复配方：

- 底：`bg-[#0e1013]/85`、`bg-zinc-900/88`、`bg-zinc-900/90`、`bg-zinc-900/94`、`bg-zinc-900/95`、`bg-zinc-900/96`，以及 `bg-white/[0.04]`。
- 边：`border-white/10`、`border-white/12`、`border-white/[0.07]`、`border-white/[0.08]`、`border-white/[0.12]`、`border-white/15`。
- 字：`text-zinc-100`、`text-zinc-200`、`text-zinc-300`、`text-zinc-400`。
- 悬停：`hover:bg-white/[0.07]`、`hover:bg-white/10`、`hover:bg-white/14`。

选中的模式胶囊是反色，不是品牌色：亮色 `bg-zinc-900 text-white`，暗色 `bg-white text-zinc-950`。主按钮（保存、添加自定义状态）同样是 `bg-zinc-900 text-white`，并带一条不跟随舞台开关的 `dark:bg-white dark:text-zinc-950`。

`Gallery.tsx` 只实现浅色：页面与顶栏 `#f5f5f7`（顶栏另有 `/85`）。案例卡片是 `rounded-2xl border-zinc-900/[0.08] bg-white shadow-2xs`，悬停改为 `border-zinc-900/[0.16]` 与 `shadow-md`。标题悬停 `text-indigo-600`，外链图标 `text-zinc-300`，悬停 `text-indigo-500`。`upgrade` 类型胶囊是 `bg-indigo-50 text-indigo-700`，普通案例胶囊是 `bg-zinc-100 text-zinc-500` 并显示 `category`。标签是 `border-zinc-200/80 bg-zinc-50 text-zinc-500`。顶栏待处理计数使用 `border-rose-500/20`、`bg-rose-500/8`、`text-rose-700`；卡片上的待处理文字是 `text-rose-600`。

## 语义色

状态点与徽章来自 `src/lib/status.ts`，未命中预设时用 violet。

| 预设 | 点 | 徽章文字 |
| --- | --- | --- |
| 拆解中、方案推演 | `bg-amber-500` | `text-amber-700` |
| 复刻中、迭代中 | `bg-indigo-500` | `text-indigo-700` |
| 已沉淀、已合入 | `bg-emerald-500` | `text-emerald-700` |
| 已归档 | `bg-zinc-400` | `text-zinc-600` |
| 现状诊断 | `bg-rose-500` | `text-rose-700` |
| 待验收 | `bg-sky-500` | `text-sky-700` |
| 自定义 | `bg-violet-500` | `text-violet-700` |

徽章底都是对应色的 `/10`，边是 `/20`。

批注标签在 `AnnotationLayer.tsx` 的 `TAG_META`：

| `tag` | 字 | 底与边 |
| --- | --- | --- |
| `tweak` | `text-rose-600` | `bg-rose-500/10 border-rose-500/25` |
| `adopt` | `text-emerald-600` | `bg-emerald-500/10 border-emerald-500/25` |
| `question` | `text-amber-600` | `bg-amber-500/10 border-amber-500/25` |
| `pattern` | `text-indigo-600` | `bg-indigo-500/10 border-indigo-500/25` |

其他固定语义用法：

- 待处理钉与待处理计数：`bg-rose-500`。已处理钉与勾选：`bg-emerald-500`。已处理结论底：`bg-emerald-50 text-emerald-800`（只写了浅色）。
- 批注模式、当前图层、滑杆与焦点：`indigo-500` / `indigo-600` / `indigo-400`。选区框是 `border-indigo-500 bg-indigo-500/8`。
- 拆解标注缺省强调色是字面量 `#E11D48`（`CalloutOverlay.tsx`、`SpecDocDrawer.tsx`）。有 `accent` 时用该字符串，激活卡片阴影为 ``0 10px 26px -6px ${color}33``，虚线框填充为 ``${color}12``。
- 迷你地图：`bg-sky-50/60`、`border-sky-400/40`、`bg-sky-200/45`、`border-sky-500/75`、`bg-sky-400/15`。暗色只改了地图底板为 `bg-zinc-950/60` 与 `border-white/25`。
- 设计系统页的间距条：`bg-rose-500/70` 与 `text-rose-500`。这是工作台装饰，不是案例 Token 的颜色。

## 圆角、字号与阴影

圆角按出现面分组：

| 值 | 用途 |
| --- | --- |
| `rounded-[2px]` | favicon、迷你地图里的视口矩形 |
| `rounded`（默认 4px） | 小图标按钮、色值芯片 |
| `rounded-md`（6px） | 输入框、小按钮、批注标签 |
| `rounded-lg`（8px） | 工具条按钮、卡片内按钮 |
| `rounded-xl`（12px） | 下拉菜单、窗口框、批注卡片、浮层里的次级块 |
| `rounded-2xl`（16px） | 右侧对照 / 调参 / 收件箱浮层，底部 dock |
| `rounded-full` | 状态点、待处理计数、批注钉 |

任意字号（单位 px）有：`9.5`、`10`、`10.5`、`11`、`11.5`、`12`、`12.5`、`13.5`、`14`、`15`、`16`。画廊标题是 `text-[15px]` 与卡片 `text-[16px]`，舞台标题是 `text-[13.5px]`，多数控件是 `11px`–`12.5px`。另有少量 `text-xs`。行高出现过 `leading-relaxed`、`leading-snug`、`leading-tight` 和 `leading-[1.48]`。

阴影：

| 写法 | 位置 |
| --- | --- |
| `shadow-2xs` | 画廊卡片静止态 |
| `shadow-xs`、`shadow-sm` | 分段控件选中态、模式胶囊、小钉 |
| `shadow-md` | 批注钉、截图上的文件名 |
| `shadow-lg` | 迷你地图面板 |
| `shadow-xl`、`shadow-2xl` | 下拉菜单与右侧浮层 |
| `0 4px 14px -4px rgba(0,0,0,0.08)` | 未激活的拆解卡片 |
| `0 24px 64px -16px rgba(15,23,42,0.18)` 加 `ring-zinc-900/[0.10]` | 亮色案例窗口 |
| `0 28px 80px -16px rgba(0,0,0,0.75)` 加 `ring-white/[0.12]` | 暗色案例窗口 |

窗口框圆角是 `rounded-xl`。浮层多数带 `backdrop-blur-md` 或 `backdrop-blur-xl`。

## 目标契约 `--cl-*`

本节是 Phase 2 的实现合同。现在源码中不存在这些变量，组件仍使用上一节的工具类与字面量。落地时用变量替换工作台外壳的颜色、边框和阴影；不要在同一轮改动里重写案例 `tokens.json` 的结构。

变量挂在 `[data-craft-lab-shell]` 上。亮色不写主题属性，暗色写 `data-cl-theme="dark"`。不要只靠系统颜色方案切换，舞台开关必须改这个属性。取值来自上一节已经出现的字面量和默认色板里实际用到的 indigo、rose、emerald、amber、sky。

```css
[data-craft-lab-shell] {
  --cl-bg: #f5f5f7;
  --cl-surface: rgb(255 255 255 / 0.94);
  --cl-canvas: #f1f2f4;
  --cl-canvas-dot: rgb(24 24 27 / 0.085);
  --cl-border: rgb(24 24 27 / 0.10);
  --cl-border-strong: rgb(24 24 27 / 0.16);
  --cl-text: #18181b;
  --cl-text-muted: #71717a;
  --cl-text-faint: #a1a1aa;
  --cl-hover: rgb(24 24 27 / 0.06);
  --cl-inverse: #18181b;
  --cl-inverse-text: #ffffff;
  --cl-accent: #171717;
  --cl-accent-soft: rgb(0 0 0 / 0.06);
  --cl-accent-text: #171717;
  --cl-danger: #f43f5e;
  --cl-success: #10b981;
  --cl-warning: #f59e0b;
  --cl-info: #0ea5e9;
  --cl-shadow-float: 0 4px 14px -4px rgb(0 0 0 / 0.08);
  --cl-shadow-window: 0 24px 64px -16px rgb(15 23 42 / 0.18);
  --cl-radius-control: 8px;
  --cl-radius-panel: 16px;
  --cl-radius-window: 12px;
  color-scheme: light;
}

[data-craft-lab-shell][data-cl-theme="dark"] {
  --cl-bg: #0e1013;
  --cl-surface: rgb(24 24 27 / 0.94);
  --cl-canvas: #0e1013;
  --cl-canvas-dot: rgb(255 255 255 / 0.075);
  --cl-border: rgb(255 255 255 / 0.10);
  --cl-border-strong: rgb(255 255 255 / 0.16);
  --cl-text: #f4f4f5;
  --cl-text-muted: #a1a1aa;
  --cl-text-faint: rgb(244 244 245 / 0.55);
  --cl-hover: rgb(255 255 255 / 0.08);
  --cl-inverse: #ffffff;
  --cl-inverse-text: #09090b;
  --cl-accent: #ededed;
  --cl-accent-soft: rgb(255 255 255 / 0.10);
  --cl-accent-text: #ededed;
  --cl-danger: #f43f5e;
  --cl-success: #10b981;
  --cl-warning: #f59e0b;
  --cl-info: #38bdf8;
  --cl-shadow-float: 0 10px 26px -6px rgb(0 0 0 / 0.45);
  --cl-shadow-window: 0 28px 80px -16px rgb(0 0 0 / 0.75);
  color-scheme: dark;
}
```

点阵格距保持 `20px`。Phase 2 若要把它也收成变量，使用 `--cl-canvas-dot-size: 20px`，并让亮暗共用。

对应关系：

| 变量 | 替换对象 |
| --- | --- |
| `--cl-bg` | 画廊页底 `#f5f5f7`。`body` 的 `#f4f4f5` 并入这一值，不再单独存在。 |
| `--cl-surface` | 顶栏、dock、浮层、拆解卡片的白或 `zinc-900` 半透明底。 |
| `--cl-canvas` / `--cl-canvas-dot` | `.studio-canvas` 与 `.studio-canvas-dark`。 |
| `--cl-border` | `border-zinc-900/10` 与 `border-white/10`。 |
| `--cl-border-strong` | 输入框的 `border-zinc-300` 与暗色 `border-white/15`。 |
| `--cl-text` / `--cl-text-muted` / `--cl-text-faint` | `zinc-900`–`zinc-800`、`zinc-500`、`zinc-400` 与暗色对应阶。纯透明度弱化文字改为 `--cl-text-faint`。 |
| `--cl-hover` | `hover:bg-zinc-900/[0.06]` 与 `hover:bg-white/10` 一类覆层。 |
| `--cl-inverse` / `--cl-inverse-text` | 选中的模式胶囊与实心主按钮。 |
| `--cl-accent` / `--cl-accent-soft` / `--cl-accent-text` | 焦点、选中图层、批注选区，默认黑白灰；全局设置可选石板蓝、森林绿、暖琥珀、玫瑰灰或自定义 Hex。 |
| `--cl-danger` | rose 待处理、批注模式、`tweak`。 |
| `--cl-success` | emerald 已处理、`adopt`、状态「已沉淀 / 已合入」。 |
| `--cl-warning` | amber 预设与 `question`。 |
| `--cl-info` | sky 预设与迷你地图。 |
| `--cl-shadow-float` / `--cl-shadow-window` | 拆解卡片阴影与案例窗口阴影。 |
| `--cl-radius-control` / `--cl-radius-panel` / `--cl-radius-window` | `rounded-lg`、`rounded-2xl`、窗口 `rounded-xl`。 |

`9.5px` 到 `16px` 的任意字号在 Phase 2 收成四档即可：说明 `11px`、正文 `12.5px`、标题 `15px`、展示 `16px`。契约不强制为字号建立 `--cl-*` 颜色以外的变量名；若需要变量，使用 `--cl-font-caption`、`--cl-font-body`、`--cl-font-title`、`--cl-font-display`。字族沿用 `index.css` 现有栈，变量名为 `--cl-font-sans`。

状态预设继续允许自定义字符串。已知预设映射到 `--cl-warning`、`--cl-accent`、`--cl-success`、`--cl-text-faint`、`--cl-danger`、`--cl-info`。未命中预设时使用 `--cl-accent`，不再引入单独的 violet 变量。

## 与标本主题隔离

工作台外壳与案例窗口是两套主题。

- `--cl-*` 只作用于带 `data-craft-lab-shell` 的工作台节点：画廊、舞台工具条、dock、浮层、拆解卡片、批注钉。
- 标本根节点和 `/_live/`、`/_local/` 的 iframe 不使用这些变量。标本的明暗只看 `SpecimenProps.theme`，颜色来自定义在标本里的样式或案例 `tokens.json`。
- 点阵画布画在窗口框外面，属于外壳，使用 `--cl-canvas`。窗口框内的产品表面不属于 `--cl-canvas`。
- 不要把 `--cl-*` 设到标本根上，也不要让标本的 CSS 变量写回外壳。iframe 页面的样式天然隔开；同文档渲染的 `specimen/index.tsx` 必须靠独立根节点隔开，不能继承外壳的语义色作为自己的设计系统。
- 舞台传给标本的 `theme` 可以与外壳的 `data-cl-theme` 同时切换，这只表示用户期望两边一起变。标本如何绘制仍由标本自己决定。

`CalloutOverlay` 的 `accent` 与 `#E11D48` 是单条标注的颜色，覆盖在案例画面上。Phase 2 可以保留每条 callout 的 `accent`。缺省色改为 `var(--cl-danger)`，因为该缺省值属于外壳标注，不属于被拆解产品的色板。

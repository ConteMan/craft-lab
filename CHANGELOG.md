# Changelog

本文件记录 Craft Lab 的主要变更，采用 [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) 格式和[语义化版本](https://semver.org/lang/zh-CN/)。

## [Unreleased]

## [0.31.2] - 2026-12-24

### Fixed
- **Nested and open-shadow scrollports keep the wheel / 嵌套与开放 Shadow DOM 滚动口优先消费滚轮**：Pointer wheel over a real nested scrollport, including an open Shadow DOM scrollport inside the hit specimen, scrolls that content instead of panning the canvas. A container with no scroll range, such as the original activity drawer, still pans the canvas. Ctrl/Meta zoom, the hand tool, and wheels that are already cancelled or not cancelable stay unchanged. 指针滚轮落在真实嵌套滚动口上时，包括命中标本内的开放 Shadow DOM 滚动口，改为滚动该内容而不是平移画布。没有滚动范围的容器（例如原活动抽屉）仍平移画布。Ctrl/Meta 缩放、抓手，以及已取消或不可取消的滚轮保持原行为。

## [0.31.1] - 2026-12-22

### Changed
- **Divider-free quiet modals & zero-shift accent selector / 弹窗去分隔线、共同区域分组与零跳动主题色选择器**：Remove header and section divider lines across Settings, Quick Guide, and About modals in favor of whitespace separation, soft grouped surfaces with uniform 42px rows, and concise non-redundant copy; upgrade Custom accent into a 6th equal-width peer button in a fixed 3×2 grid with a floating color popover so switching themes never shifts layout. 去掉全局设置、快速指南与 About 弹窗的标题栏及分区横线，改用共同区域柔和分组、等高行与精简文案；主题色改为固定 3×2 等宽网格（5 预设 + 平级「自定义」按钮 + 原地浮出取色弹层），切换零跳动。

## [0.31.0] - 2026-12-22

### Added
- **Global Settings modal (`,`) & Monochrome / Custom Accent Theme System / 全局设置弹窗（单键 `,`）与默认黑白灰 / 自定义主题色系统**：Restore zero-chroma monochrome (`#171717` / `#ededed`) as the default accent across the workbench, add 4 restrained accent presets plus custom `#RRGGBB` color picking with automatic light/dark contrast adaptation, and consolidate appearance, accent color, language, default specimen theme, rulers, and snap preferences into a unified Global Settings modal accessible from the Projects topbar gear, the canvas top-left `[Logo ▾]` menu, or single-key `,`. 将工作台默认主题色回归零色偏纯黑白灰（`#171717` / `#ededed`），新增 4 个克制色预设与自由 `#RRGGBB` 取色（浅/深色自动适配对比度）；新增全局设置弹窗集中管理外观、主题色、语言与画布默认偏好（标本主题、标尺、吸附），可通过项目列表顶栏齿轮、画布左上角 `[Logo ▾]` 主菜单或单键 `,` 呼出。

## [0.30.1] - 2026-12-22

### Fixed
- **Crisper shortcut keycaps & calmer modal focus / 快捷键符号清晰度与弹窗初始焦点优化**：Switch Quick Guide `<kbd>` keycaps to the system UI font stack so macOS modifiers (`⌘ ⇧ ⌥ ↑ ↓ ← →`) render at full optical size, and focus the `<dialog>` container instead of the close button when opening Quick Guide or About modals so the Close tooltip no longer pops up immediately. 快速指南 `<kbd>` 改用系统字体栈修复 `⌘ ⇧ ⌥ ↑ ↓ ← →` 符号偏小问题；打开快速指南与 About 弹窗时改为聚焦 `<dialog>` 容器本身，避免默认高亮右上角关闭按钮并弹出「关闭」提示。

## [0.30.0] - 2026-12-22

### Changed
- **Top-left Craft Lab main menu & streamlined topbar / 左上角 pen.dev 风格主菜单与顶栏瘦身**：Move canvas document actions, theme/locale/ruler preferences, Quick Guide, and About Craft Lab into a unified top-left `[BrandLogo ▾]` menu paired with a quick Projects button, slimming the top-right bar to primary workspace actions (`Docs & Specs` and `Inbox`) and unifying "Gallery" terminology to **Projects / 项目列表**. 画布左上角升级为 `[BrandLogo ▾]` 主菜单 + 极简一键返回项目列表图标，完整收编画布文档、主题/语言/标尺偏好、快速指南与关于弹窗；右上角彻底瘦身仅留「文档 · 规范」与「批注清单」，全站「画廊」收敛为「项目列表」。
- **Cleaner Quick Guide & minimalist status menu / 快速指南减噪与状态下拉极简化**：Group shortcuts into three borderless sections with larger `12px` keycaps, unify Agent CLI commands into a single soft container with hover-revealed copy icons, remove the redundant website link, and simplify the status dropdown to single-line presets without internal file hints or outdated progress summaries. 快速指南去掉密集横线改为三组自然分组、放大按键至 `12px`、右侧命令合并为单容器并移除多余官网链接；状态下拉去掉 `manifest.json` 提示、过时阶段描述与底部进度条，收敛为纯净单行选择。

## [0.29.1] - 2026-12-22

### Fixed
- **Translucent annotation hover & inner element picking / 批注半透明高亮与子元素精准选中**：Replace the opaque hover fill on DOM annotation highlights with a 12% translucent accent tint so underlying UI stays readable, and stop `[data-callout]` ancestors from hijacking inner buttons, badges, and text while preserving `[data-callout]` as a stable selector prefix. 将批注悬停高亮由不透明实色改为 12% 半透明强调色，不再遮挡下方内容；修复 `[data-callout]` 外层容器劫持内部具体子元素的问题，同时保留其作为稳定选择器前缀。
- **Draggable canvas & image annotation pins / 自由批注与参考图批注点位支持拖拽定位**：Draft `+` pins and saved canvas/image pins can now be dragged freely to any position with live popover tracking and `PATCH` anchor persistence to `annotations.json`. 草稿 `+` 点位与已保存的自由/参考图批注点位均支持直接拖拽定位，关联弹层实时跟随并持久化写回 `annotations.json`。

## [0.29.0] - 2026-12-22

### Changed
- **Quieter note & callout cards with floating toolbar and custom colors / 说明卡与拆解卡减噪、外沿轻工具条与自由选色**：Hide color pickers and action buttons on idle note and callout cards, revealing a compact floating top toolbar on hover, selection, or open menus (`grip + color swatch + primary action + More …`) that never overflows narrow cards. The single color swatch opens presets plus custom color picker / `#RRGGBB` hex input and neutral reset. 自由说明卡与锚定拆解卡静态态完全隐藏颜色与操作按钮，Hover/选中时在卡片顶部外沿浮出紧凑轻工具栏（拖拽 + 单色点 + 高频动作 + 更多 `…`），窄卡永不溢出；单色点支持语义预设、原生自由取色与 `#RRGGBB` 输入。
- **Two-axis card resizing with minimum bounds / 说明卡与拆解卡宽高双向缩放**：Both free notes and anchored callouts now support width, height, and corner resizing (`min 180 × 88`), internal scroll when text overflows a fixed height, double-click/menu fit-to-content height reset, persistence to `canvas.json` / `callouts.json`, and full `⌘Z / ⌘⇧Z` undo/redo. 自由说明卡与锚定拆解卡统一支持右边缘调宽、底边缘调高与右下角同时缩放（保留最小尺寸 `180 × 88`）、定高内部滚动与适配内容高度重置，完整持久化并接入撤销栈。

## [0.28.0] - 2026-12-22

### Added
- **Built-in About modal & project links / 工作台内置 About 弹窗与项目闭环**：Click the version badge in Gallery or open **About Craft Lab** from the canvas Environment menu to inspect version and commit info (one-click copy), view upgrade commands when updates are available, jump to the Website, Changelog, GitHub, or npm, and browse recent bilingual release notes offline. 在画廊点击版本号或在画布「环境设置」菜单点击「关于 Craft Lab」即可打开 About 弹窗，支持一键复制版本与提交号、整合新版本升级命令、直达官网/更新日志/GitHub/npm，并离线浏览最近 5 个版本的中英文更新日志。

## [0.27.0] - 2026-12-21

### Added
- **Page drag & keyboard reordering / 页面拖拽与键盘排序**：Drag the handle in the page switcher (or press `Alt/Option + ↑ / ↓` on a focused page item) to reorder pages with a drop indicator, `canvas.json` persistence, full `⌘Z / ⌘⇧Z` undo/redo support, and stable active-page deep links. 在页面切换器中支持手柄拖拽排序（带单像素落位线）及 `Alt/Option + ↑ / ↓` 键盘调序，顺序持久化至 `canvas.json` 并完整接入撤销/反撤销栈，重排时当前激活页与深链保持稳定。

### Changed
- **Unified Page / Canvas / Artboard terminology & quieter switcher / 三层术语统一与切换器减噪**：Standardize terminology across UI and docs (**Page → Canvas → Artboard** / **页面 → 画布 → 画板**), hide repeated row actions until hover/focus, and remove the isolated active-row gray pill in favor of full-row hover plus check + medium weight. 统一全站「页面 / 画布 / 画板」三层概念命名，页面列表重复操作图标改为 Hover/聚焦显现，选中行去掉孤立灰底块仅以右侧勾选与字重标示。

## [0.26.2] - 2026-12-21

### Changed
- **Verify floating mode dock & artboard headers / 对照底部悬浮栏与画板头**：Move Side by side / Overlay / Slider into a draggable bottom floating dock, attach artboard and Actual labels directly above each frame, add status selection inside check edit/create forms, and visually distinguish Design/Actual bindings from prose summaries. 将并排/叠加/滑杆模式切换移至主屏底部可拖动悬浮栏，画板名称与实机信息归位至各自画板顶部，核验表单补齐状态选择并强化右侧对照源信息层级区分。

## [0.26.1] - 2026-12-21

### Changed
- **Verify UI declutter & term consistency / 验收界面减噪与术语统一**：Collapse Design/Actual source bindings by default, replace repeated row buttons with a single status popover plus hover-revealed icon actions, unify Design/Actual terminology, and widen side-by-side spacing. 默认折叠设计/实机源配置并去线框堆叠，核验清单改为单一状态下拉 + Hover 图标操作，全链路统一「设计 / 实机」术语并优化并排间距。

## [0.26.0] - 2026-12-21

### Added
- **Verify / 对照验收** — Compare a live design artboard with a screenshot or an embedded page in side-by-side, overlay or slider mode. Record findings in the adjustable canvas pane and send differences or follow-ups to canvas annotations. 在可调宽画布分屏对照设计画板与实机截图或页面，支持并排、叠加和滑杆，差异与待跟进项可转为画布批注。
- **Verification reports / 验收摘要** — Store checks in `verify.json` and export Markdown or JSON through the workbench or `craft-lab verify`. Explore both localized examples in the static demo. 以 `verify.json` 保存验收记录，支持工作台和 CLI 导出 Markdown 或 JSON，静态试玩内置中英文示例。

## [0.25.0] - 2026-12-21

### Added
- **Live canvas deep-link sync / 地址栏深链实时同步**：Automatically sync active page, artboard, callout, and annotation state to the URL hash via `history.replaceState` without polluting browser history. 切换页面、选中画板、打开拆解卡或批注时通过 `history.replaceState` 静默同步地址栏，不破坏后退栈。
- **One-click deep-link copy / 一键复制精准深链**：Copy full URLs (or Alt-click for host-free relative hashes) from the page switcher, artboard headers, callout cards, and annotation popovers with unified tooltips. 在页面切换器、画板头、拆解卡与批注弹层新增一键复制精准深链（支持 `Alt` 复制相对路径）与即时反馈。
- **Cold-start annotation & board targeting / 冷启动与刷新精准直达**：Opening a deep link with `?page=&board=&callout=&annotation=` switches pages, centers the target artboard or pin, and degrades gracefully when targets are missing. 从外部系统或刷新打开深链时稳定切页、居中聚焦目标画板或批注，并在目标缺失时优雅降级提示。

## [0.24.0] - 2026-12-19

### Changed
- **Native research workspace / 原生画布研究工作台** — Read teardowns, inspect case callouts and design tokens in one adjustable pane beside the live canvas. 深链直接恢复画布与可调宽阅读分屏，章节与证据可定位和原位评审。
- **Cross-product comparison canvas / 跨产品对比画布** — Compare original captures and observations as draggable canvas nodes with an integrated insights pane. 以产品分组组织可拖拽的原始证据与观察卡，洞察对照可回链定位。
- **Unified gallery / 统一画廊** — Find comparisons through the gallery kind filter. 模式对照融入画廊类型筛选，沿用统一卡片视觉。

## [0.23.0] - 2026-12-19

### Added
- **Cross-product patterns / 跨产品模式** — Compare Pulse and Parallel by the same criteria and follow each observation to the teardown or canvas. 按共同维度对照 Pulse 与 Parallel，并从观察回到拆解文章或画布。
- **Teardowns and evidence / 拆解长文与原始证据** — Read file-backed teardowns and inspect captured desktop and mobile screenshots with their DOM and CSS readings. Query them with `patterns` and `context --doc`. 阅读文件化拆解，查看桌面和移动原始截图及 DOM、CSS 读数，支持 `patterns` 和 `context --doc` 查询。
- **In-place review / 原位图文评审** — Annotate sections, quotes, and evidence images through the same inbox. The public demo includes sample annotations and resolutions. 在同一收件箱跟进章节、引文和证据截图批注，公开试玩展示样例批注与处理结果。

## [0.22.1] - 2026-12-19

### Changed
- **True neutral default surfaces / 纯中性默认底色**：Calibrate the default shell (`#ffffff`) and canvas (`#f5f5f5`) neutrals to zero-chroma white and gray so background tint never biases visual or color inspection. 将默认主界面（`#ffffff`）与画布背景（`#f5f5f5`）校准为零色偏纯中性白灰，避免底色干扰设计配色判断。

## [0.22.0] - 2026-12-19

### Added
- **Four note tones / 说明卡四色切换** — Anchored and free notes share a tone picker; anchored notes update the surface and connectors together, with persistence and undo/redo in the workbench and static demo. 锚定拆解卡与自由说明卡共用四色控件，卡片微染色与引导线同步更新，支持持久保存及工作台和静态试玩的撤销反撤销。

### Changed
- **Shared visual language / 统一视觉语言** — Refine the light and dark palettes, links, surface hierarchy, typography and controls across the website and workbench. 官网与工作台统一浅深色板、链接、表面层级、排版与控件反馈，精简装饰。

### Fixed
- **Callout spacing and dialog tooltips / 拆解卡间距与弹窗提示** — Use measured card heights for side placement and keep tooltip portals inside dialogs. 同侧拆解卡使用实测高度排布，弹窗内提示正常显示。

## [0.21.0] - 2026-12-19

### Added
- **Free callout positioning / 拆解卡自由定位** — Drag anchored cards freely with live connectors, and double-click the grip to restore automatic placement. 自由拖拽锚定拆解卡，实时更新引导线，双击把手恢复自动排布。
- **Unified undo and redo / 全量撤销与反撤销** — Restore up to 50 canvas and callout edits, including both directions of note conversion. 支持最近 50 步画布与拆解卡编辑的撤销和反撤销，双向说明卡转换均可一步恢复。

### Fixed
- **Lazy-loaded targets / 懒加载目标定位** — Remeasure callouts when a specimen mounts, avoiding missing-target reports while it loads. 标本加载完成后及时重测拆解卡锚点，避免加载期间误报目标缺失。

## [0.20.0] - 2026-12-19

### Added
- **Unified note cards / 统一说明卡** — Pick an element to create an anchored note, attach a free note, or move an existing anchor. Press Esc to cancel. 点选元素即可新建锚定说明卡、锚定自由说明卡或重新指向元素，按 Esc 取消拾取。
- **Callout editing / 拆解卡共编** — Edit or delete existing callouts and detach them into free notes on the canvas. The static demo saves changes in the browser. 既有拆解卡可编辑、删除或在原位解除锚定，静态试玩将改动保存在浏览器中。

## [0.19.1] - 2026-12-19

### Changed
- **Selected guide coordinate badge / 参考线选中坐标提示**：Keep the coordinate readout visible beside the ruler edge whenever a guide is selected or nudged with arrow keys. 选中参考线或使用方向键微调时，在标尺边缘持续显示实时像素坐标胶囊。

## [0.19.0] - 2026-12-19

### Added
- **Canvas undo and redo / 画布撤销与反撤销**：Restore up to 50 canvas edits using the dock or keyboard shortcuts. A drag or resize is a single history step and camera movements stay independent. 通过工具栏或快捷键撤销与反撤销最近 50 次画布编辑，每次拖动或缩放节点仅记一步，保留当前视口。
- **Guide nudging / 参考线微调**：Move the selected guide by 1 pixel with the arrow keys or 10 pixels with Shift. 选中参考线后用方向键移动 1px，按住 Shift 移动 10px，支持撤销与反撤销。

## [0.18.0] - 2026-12-19

### Added
- **Smart snapping / 智能吸附**：Align canvas objects as you move or resize them, and hold Alt to bypass snapping. 移动或缩放画布节点时自动对齐，按住 Alt 可临时关闭吸附。
- **Rulers and guides / 标尺与参考线**：Use Shift + R to toggle rulers, then drag guides into the canvas and save them with the page. 按 Shift + R 切换标尺，可拖出参考线并随页面保存。

## [0.17.0] - 2026-12-19

### Added
- **Draggable Canvas Dock / 可拖拽浮动工具栏**：Move the canvas tools anywhere within the viewport, retain the position across sessions, and double-click the grip to reset. 画布工具栏支持拖拽、位置记忆与双击复位。

### Changed
- **Stage Topbar / 舞台顶栏**：Group Docs and Inbox as primary actions, separate auxiliary controls, and align Environment menu icons. 文档与批注清单独立为主操作区，辅助按钮与环境菜单图标统一对齐。
- **Native Save As / 原生另存为**：Choose a filename and location in supported browsers, with a JSON download fallback elsewhere. 支持原生文件选择对话框及兼容浏览器的 JSON 下载。

## [0.16.1] - 2026-12-19

### Changed
- **npm Public Package Metadata** / **开放 npm 公开包元信息**：移除 `"private": true`，补齐 `repository`、`bugs`、`keywords` 字段并同步 Homebrew / Scoop 打包清单，正式就绪发布 `craft-lab` 至 npm。

## [0.16.0] - 2026-12-19

### Added
- **Chinese Starter Showcase (`examples/starter-showcase-zh`)** / **新增中文示例案例（轻脉 · 极简专注计时）**：完整中文活界面、参考图、多页画布、多态批注与设计系统，官网中文态点「在线试玩」自动直达中文示例，英文态直达英文示例。
- **Website `/changelog` Page** / **官网专属更新日志页**：基于中英双语结构化数据源呈现标准版本时间线，支持随官网语言自动切换。
- **Demo Return-to-Website Link (`SiteHomeLink`)** / **在线 Demo 返回官网入口**：仅在静态 Demo 构建（`VITE_SITE_HOME_URL=/`）时显示，方便访客在画廊与画布舞台一键返回官网。

### Changed
- **English Default README** / **仓库 README 默认英文**：`README.md` 切换为英文默认，中文移至 `README.zh-CN.md`（移除 `README.en.md`），统一官网与 README 的 CLI 说明。
- **Standardized `pnpm lab:*` Scripts** / **规范化仓库脚本命令**：将仓库内 `pnpm study:*` 统一升级为更专业的 `pnpm lab:*`（`lab:demo / lab:new / lab:context / lab:inbox / lab:resolve / lab:audit`），与全局 `craft-lab` CLI 保持一致。
- **Open-Source Privacy Cleanup** / **开源脱敏清理**：清理文档与脚手架中残存的私有项目示例词，仓库达到 GitHub 公开标准。

## [0.15.0] - 2026-12-19

### Added

- 跨平台 `craft-lab` CLI，支持从任意目录启动工作台、导入示例、创建、读取、处理批注与审计案例，并通过 `--dir` 指定研究目录。
- 24 小时缓存的后台更新检测、六种安装渠道识别、`craft-lab upgrade [--check]`，以及画廊版本胶囊内的一键复制升级命令。
- npm CLI 打包配置、Homebrew Formula / Scoop Manifest 生成器及发布指引。

### Changed

- 官网及中英文 README 同步 v0.15.0 和 CLI 使用方式。

## [0.14.0] - 2026-12-19

### Added

- 独立产品官网 `website/`，支持简体中文与英文、三态主题、真实产品截图、可切换文件预览及一键复制快速开始命令。
- `pnpm site:build` 使用隔离的临时研究目录打包内置 Starter Showcase，在 `/demo/` 提供零后端在线演示；新增 Cloudflare 静态部署配置。

### Fixed

- `/study-shots/` 素材 URL 在子路径部署时遵循 Vite `BASE_URL`，保留现有 `VITE_ASSET_BASE_URL` 远程覆盖能力。

## [0.13.2] - 2026-12-19

### Changed

- 抽象统一共享组件 `SelectField`（基于 `CanvasPopover`，并支持原生 `<dialog>` 顶层挂载），替换掉「新建项目」弹窗中全站最后一个原生 `<select>` 以及画廊排序下拉。
- 将右上角语言切换（`LocaleToggle`）改为与 `?`、主题按钮完全一致的无边框纯图标风格（`Languages` 图标），点击打开下拉菜单选择语言，便于后续扩展多语言。

## [0.13.1] - 2026-12-19

### Changed

- 将画廊 Slogan 精简为「设计研究与上下文工作台 / Design research & context workbench」并轻收至 52px 顶栏品牌右侧，「新建项目」并入工具栏第一行，顶部由三行压缩为两行。
- 统一卡片右上角类型标签语义（固定展示「外部拆解」或「项目升级」），并在 Hover / Focus 时于原位平滑切换为编辑按钮，消除非 Hover 态留白错位。
- 卡片底部视图、标注与待处理批注统计改为 `图标 + 数字`（附带 Tooltip），标题跳转图标改为垂直居中的 `→` 且仅在 Hover / Focus 时滑入显现。
- `CanvasPopover` 菜单项之间新增 `2px` 间隙（`gap-0.5`），分离选中态与 Hover 态的圆角边界。

## [0.13.0] - 2026-12-19

### Added

- 内置 Starter Showcase，包含响应式活界面、设计系统、多页画布、参考图和三类批注锚点。可从画廊或 `pnpm study:init-demo` 导入。
- 画廊和舞台新增 `?` 快速指南，提供快捷键与可复制的 Agent CLI 命令。
- 工作台和内置示例采用 MIT 许可证。

### Changed

- 画廊采用 52px 单行顶栏、紧凑项目卡片及统一排序菜单，空画廊提供首次使用引导。
- 首次访问根据浏览器语言选择简体中文或英文，并保留用户手动切换的设置。

## [0.12.0] - 2026-12-18

### Added

- **素材治理（CLB-4）**：图片导入自动优化为 WebP（最长边 2400 px，质量 0.86），保留 GIF 和 SVG 原始内容；服务端按 SHA-256 复用同内容截图。
- `VITE_ASSET_BASE_URL` 支持将截图渲染到远程素材地址，画布文档继续保存逻辑路径。
- `study:audit` 统计案例体积、大文件、外部设计附件和未引用截图，支持 JSON 输出及显式 `--prune-unused` 清理。

### Changed

- 移除舞台内置打开设计目录入口及 `.pen` 相关 API 和 CLI 扫描，保留旧 manifest 的 `designFile` 兼容性。外部 Agent 可通过 MCP 转换设计文件。

## [0.11.0] - 2026-12-18

### Added

- **统一批注锚点（CLB-10）**：支持在标本 DOM、参考图和画布坐标上添加批注。参考图上的批注随图片移动和缩放，画布上的批注固定在世界坐标，二者的图钉和弹窗在画布缩放时保持屏幕尺寸。
- 收件箱显示批注来源，并可跨页定位到批注。`study:inbox` 和 `study:context` 展示参考图比例坐标或画布坐标，继续读取已有 DOM 批注。

## [0.10.1] - 2026-12-18

### Added

- **画布文档另存与打开恢复**：在顶栏右侧环境菜单新增「画布文档」分区，支持一键**「另存画布文档…（`.json`）」**导出带元信息的标准画布 JSON 文件，以及**「打开 / 恢复画布文档…（`.json`）」**导入校验并即时恢复多页画布内容（同步落盘 `canvas.json`，非法文件给出安全错误提示而不破坏当前画布）。

## [0.10.0] - 2026-12-18

### Added

- **File-First 画布文档落盘（`CLB-9` · `studies/<slug>/canvas.json`）**：将多页画布、画板、参考图、Note 与 Group 编排升级为案例目录下的 `canvas.json`（与 `manifest/callouts/annotations/tokens.json` 同级），本机视口相机状态独立存至 `craft-lab:canvas-camera:v1:<slug>` 避免平移缩放污染 Git diff；首次读取自动无损迁移旧 `localStorage` 布局，仅在用户实际编辑后才落盘。
- **`StorageAdapter` 存储抽象与静态打包**：新增 `src/lib/storageAdapter.ts` 统一封装画布、批注、标注、截图与元信息读写，并支持纯静态只读模式优雅降级；`vite.config.ts` 新增 `GET/PUT /api/studies/:slug/canvas` 原子写入接口（写入 `canvas.json` 不触发整页 HMR 刷新），`vite build` 同步打包 `canvas.json` 与 `dist/study-shots/` 为在线发布做好地基。
- **Agent 上下文同步**：扩展 `scripts/study-context.mjs`，支持在人类可读简报与 `--json` 输出中读取并展示 `canvas.json` 的页面、Note 结论与对比分组摘要。

## [0.9.0] - 2026-12-18

### Added

- **屏幕空间恒定头栏（`CLB-8` · Screen-Space Chrome）**：`ArtboardCard`、`CanvasImageCard` 与 `CanvasGroupFrame` 的头栏通过逆缩放（`scale(1 / zoom)` + `bottom left` 锚点浮于内容框正上方）保持恒定屏幕高度（`30–32px`）与清晰可读字号，无论画布缩放至 `20%` 还是 `240%` 均清晰可点且右缘与内容精确对齐。
- **窄宽渐进收起与恒定拉伸手感**：根据节点屏幕宽度（`width * zoom`）渐进折叠次要操作图标与尺寸/叠加胶囊（hover/选中态自动显现）；边缘与角部拉伸手柄命中区、拖拽实时尺寸徽章（`W × H`）同步做屏幕空间恒定补偿。

### Changed

- **内容框零偏移对齐与 `Fit all` 顶部留白**：节点 `(x, y)` 统一锚定内容框左上角，参考图「对齐叠加到当前画板」直接零偏移像素重合且头栏浮于上方不遮挡画面；`computeFitCamera` 预留顶部安全留白确保 `Fit all` 后头栏不被顶栏或左上角多页胶囊遮挡。

## [0.8.0] - 2026-12-18

### Added

- **Linear 风格即时自定义 Tooltip（`CLB-7`）**：新增 `src/components/CanvasTooltip.tsx`（Portal 渲染至 `[data-craft-lab-shell]`、160ms 快速触发 + 相邻按钮 `0ms` 无缝切换 + `<kbd>` 快捷键键帽 + 边缘自动翻转），全量覆盖舞台顶栏、画板头、小地图、Note、Group、参考图与页面切换器的纯图标按钮，并移除原生 `title` 避免双气泡冲突。
- **新建空白页面与空态引导**：新建页面默认 `0` 画板空白起步（同时支持删除页面上最后一个画板），提供克制的空态快捷入口（`+ 添加画板` / `上传本地图片` / `+ 添加说明卡`），并在空页添加首个高画板时自动适配视口。
- **拖入 / 粘贴 / 上传本地图片直上画布**：`vite.config.ts` 新增 `POST /api/studies/:slug/shots` 原子落盘接口（20 MiB 限额、6 种图片 MIME 校验与并发同名防覆盖），支持将本地图片直接拖放到画布落点、非输入态 `⌘V` 粘贴或在 `+ 参考图` 中选取上传，静态预览环境经 `src/lib/canvasImageFiles.ts`（IndexedDB）持久化回读。
- **画板页原地编辑项目信息**：舞台顶栏面包屑新增「编辑项目信息」入口，直接复用 `StudyModal` 原地修改项目标题、版本、状态、Live URL、仓库路径与标签并即时生效，无需返回画廊主页。

### Fixed

- **消除下拉菜单多余滚动条**：重构 `src/components/CanvasPopover.tsx` 高度策略，移除固定 `352px` 截断上限，仅在内容真实超出视口可用空间时才启用滚动，状态、尺寸预设、页面与参考图等常规菜单完整展开无滚动条。

## [0.7.0] - 2026-12-18

### Added

- **画布原生参考图节点（`CLB-6`）**：在 `v2` 多页模型中向后兼容扩展 `images[]`（`CanvasImageNode`），并新增 `src/components/CanvasImageCard.tsx`——将 `studies/<slug>/shots/` 截图作为无限画布一等节点自由拖拽摆位、右缘/右下角等比例缩放宽度、复制与删除，支持放进 `Group` 与画板联动平移、一键贴合与小地图同步映射。
- **叠加与反差像素级核对弹层**：参考图节点内置基于 `CanvasPopover` 的叠加控制（`10%–100%` 透明度滑块、`正常 Normal / 反差 Difference` 混合模式、一键「对齐叠加到当前画板」像素级重合与「还原 100% 不透明」），叠加态自动浮于画板之上并完整持久化。
- **顶栏 `+ 参考图 (I)` 入口**：居中工具胶囊新增快捷键 `I` 入口，展示案例截图列表并支持「并排放入画布」或「直接叠加到当前画板」。

### Changed

- **移除旧「对照（`diff`）」模态模式**：去除 `StageMode` 中的 `'diff'` 模态、旧对照浮层、虚拟参考图卡片与 `ArtboardCard.overlay`，舞台模式精简为 4 项（`1` 交互 / `2` 拆解 / `3` 批注 / `4` 调参），对比回归画布原生空间关系。

## [0.6.0] - 2026-12-18

### Added

- **多页画布与 v1 → v2 无损迁移（`CLB-5` Step 3）**：升级 `src/lib/canvasLayout.ts` 至 `version: 2` 多页模型（`pages[]` 各自独立保存画板、Note、Group 与相机状态），读取旧 `v1` 存储时自动无损迁入第一页；新增左上角页面切换器 `src/components/CanvasPageSwitcher.tsx`，支持新建、切换、重命名、复制与删除页面，并与拆解图层筛选胶囊并排不重叠。
- **画布原生 Note 说明卡**：新增 `src/components/CanvasNoteCard.tsx`，支持顶栏快捷按钮或快捷键 `N` 在画布空白处放置说明卡并自动聚焦、原地编辑标题与自适应高度多行正文、4 档语义色调、自由拖拽、右边拉伸宽度、复制与删除，自然衔接文档型拆解（`CLB-1`）。
- **Group 对比分组框（pen.dev / Artideck 思路）**：新增 `src/components/CanvasGroupFrame.tsx`，支持顶栏按钮或快捷键 `G` 智能框选相邻多画板建立空间对比关系，支持原地编辑主题、预设/自定义状态徽章（对比 / 推荐方案 / 待决策）、4 档色调、一键贴合内部元素、三向拉伸尺寸，**拖动分组框时联动平移框内全部画板与 Note**，删除分组仅移除框体而保留内容。
- **Minimap 全元素映射**：升级 `src/components/CanvasMinimap.tsx`，按等比例同步绘制分组虚线框、Note 卡片、画板与当前视口框；同步补齐 `src/lib/i18n.tsx` 中英双语词条。

## [0.5.0] - 2026-12-17

### Added

- **统一自定义下拉与弹层原语（`CLB-3` Step 2）**：新增 `src/components/CanvasPopover.tsx`，通过 Portal 渲染至 `[data-craft-lab-shell]` 规避画布缩放与裁切，统一全局顶栏状态、环境菜单、画板视图/尺寸胶囊、拆解图层筛选与对照截图选择的视觉样式与键盘无障碍交互（`ArrowUp/Down`、`Home/End`、`Esc` 焦点回退、iframe 内外点击自动关闭）。
- **画板头自定义 `W × H` 直接输入**：在画板头尺寸胶囊弹层顶部新增自定义宽高表单（`320–2400 × 320–4800`），支持回车应用、范围限幅、预设当前项勾选提示与恢复默认尺寸。

### Changed

- **Artideck 式 44px 极简三段顶栏**：重构 `SpecimenStage.tsx` 顶栏为严格居中的三列布局——左段面包屑（返回 / Logo / 项目标题 / 版本 / 状态）、中段紧凑工具胶囊（指针 `V` / 抓手 `H`｜批注 `3` / 拆解 `2` / 对照 `4` / 调参 `5`｜`+` 添加画板）、右段辅助面板与环境（文档规范、批注清单、一键工作台主题与收敛后的环境菜单）。
- **彻底移除底部悬浮模式 Dock**：消除画布底部双行浮层对底部标注卡的遮挡；拆解模式下的标注图层筛选迁至画布左上角轻浮胶囊，右下角 Minimap 收敛至 `bottom-4 right-4`。

## [0.4.0] - 2026-12-17

### Added

- **Artideck 思路单一无限画布底座（`CLB-2` Step 1）**：新增 `src/lib/canvasLayout.ts` 统一 `transform-origin: 0 0` 世界坐标系，彻底取消「单画布 / 多画布」割裂切换——无论 1 个还是 N 个画板均运行在同一张共享无限画布上。
- **独立可拖拽与三向自由拉伸画板**：新增 `src/components/ArtboardCard.tsx`，支持画板头拖拽摆位、右侧/底部/右下角三向自由拉伸宽高（拖拽时展示实时 `W × H` 尺寸胶囊）、移动/平板/桌面视口预设菜单（`375 / 390 / 430 / 768 / 1024 / 1280 / 1440`）、独立视图切换、展开整页/刷新与复制/删除画板；画板坐标、尺寸、视图与镜头状态按研究项目持久化至 `localStorage`（`craft-lab:canvas-layout:v1:<slug>`）。
- **轻浮真实 Minimap 小地图**：新增 `src/components/CanvasMinimap.tsx`，按等比例绘制所有画板与当前可见视口框，支持点击与拖拽实时平移定位、双击适配全部画板，附 `- / % / + / Fit` 缩放控制。
- **无限画布手势与双语词条**：顶栏移除固定宽度预设按钮，新增指针（`V`）/抓手（`H`）工具切换与「+ 添加画板」，支持 `Space` 临时平移、中键/空白处拖拽平移、触控板平移与指针锚点缩放（`F` 适配全部画板、`0` 重置 100% 居中）；同步在 `src/lib/i18n.tsx` 补齐中英双语词条。

### Changed

- **去除对照浮层原生 `<select>`**：`SpecimenStage.tsx` 的参考截图选择改用与工作台一致的自定义下拉菜单；并排对照图直接排布在激活画板左侧 `48px` 的无限画布世界坐标中。
- **iframe 手势与多画板批注兼容**：拖拽、拉伸、抓手或批注模式下自动屏蔽 iframe 事件截断，并透传 iframe 内中键平移、双指缩放与快捷键；每个画板独立挂载 `AnnotationLayer`，激活画板在拆解模式下跟随挂载 `CalloutOverlay`。

## [0.3.0] - 2026-12-10

### Added

- **画廊项目管理升级**：新增六字段实时搜索（`/` 快捷聚焦、`Esc` 清空）、待处理批注快速筛选、三档排序（最近更新 / 待处理优先 / 名称 A-Z）、以及可持久化的卡片网格与紧凑列表双视图切换。
- **界面内新建 / 导入 / 编辑 / 删除项目**：新增原生 `<dialog>` 统一项目弹窗（`src/components/StudyModal.tsx`）与配套 Vite 中间件接口（`POST /api/studies`、增强版 `PATCH /api/studies/:slug/manifest`、`DELETE /api/studies/:slug`），支持字段校验、slug 冲突防护、两步删除确认与按案例目录串行的并发保护。
- **扩展双语词条**：`src/lib/i18n.tsx` 中英词条扩展至 199 组，完整覆盖画廊管理与项目弹窗交互。

### Fixed

- **边缘批注弹层零裁切**：重构 `AnnotationLayer.tsx` 批注表单与详情卡定位，脱离图钉容器按实测尺寸四象限自动翻转，并严格约束在窗口与视口的可见交集内；靠近顶边时悬停选择器标签自动翻转至选区内部。
- **画布调高与内层滚动坐标稳定**：重构 `CalloutOverlay.tsx` 与 `AnnotationLayer.tsx` 共享的 iframe 监听（捕获阶段 `scroll`、窗口/容器 `ResizeObserver`、DOM/图片加载重测、刷新换绑），并在 `SpecimenStage.tsx` 中修复 `fitToScreen` 对真实 `windowHeight` 的适配、支持「展开整页」识别内部滚动容器（如应用壳 `.scroll-pane`），且展开后保持窗口顶部可见不越出视口。
- **并发写入与状态同步加固**：`vite.config.ts` 中批注读写与删除共用案例串行队列并校验 `manifest.json` 存在性，同时在 `manifest.json / annotations.json / callouts.json` 变更时刷新虚拟模块缓存。
- **快捷键与对比度打磨**：`SpecimenStage.tsx` 快捷键忽略组合键与表单编辑态；`src/styles/tokens.css` 提升浅色与深色模式下的弱文字（`--cl-text-faint` / `--cl-text-subtle`）对比度。

## [0.2.0] - 2026-12-09

### Added

- **品牌标识**：定稿 B1 规范版 Logo（64×64u 网格、45° 单轴共线、`+1.5u/-1.5u` 光学补偿、真实 `<mask>` 透明镂空），保留 `design/brand/logo.pen` 可编辑母版，落地 `public/favicon.svg` 与 `BrandLogo` 组件。
- **设计系统与外壳主题**：落地 `src/styles/tokens.css`（`--cl-*` 语义变量）与 `src/lib/theme.tsx`，支持工作台外壳「跟随系统 / 浅色 / 深色」三态切换，且与画布内 specimen / iframe 主题彻底隔离。
- **中英双语界面**：新增零依赖 `src/lib/i18n.tsx`（148+ 类型安全词条）与 `LocaleToggle`，画廊、工作台、批注收件箱与文档抽屉全面支持 `zh-CN / en` 实时切换。
- **文档与工程门禁**：补齐双语 `README.md` / `README.en.md`、`docs/architecture.md`、`docs/study-spec.md`、`docs/design-system.md`、`CONTRIBUTING.md`、GitHub Actions CI（`.github/workflows/ci.yml`）与构建版本页脚注入。

### Fixed

- 修复 `scripts/study-context.mjs` 在 `--json` 或指定 slug 模式下引用未声明 `ROOT_DIR` 的问题。

## [0.1.0] - 2026-12-09

### Added

- 双仓加载器支持独立的私有案例数据仓库和本体的 `./studies` 目录。
- Live 和 Local 同源代理分别加载运行中的项目和本地静态页面。
- 案例工作台提供交互、拆解、批注、对照和调参五种模式。
- CLI 支持创建案例、查看案例上下文、列出待处理批注和标记批注已解决。

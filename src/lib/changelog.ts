type LocalizedText = Record<'en' | 'zh-CN', string>;
export const releaseCategories = ['added', 'changed', 'fixed'] as const;
type ReleaseCategory = typeof releaseCategories[number];

interface Release {
  version: string;
  date: string;
  summary: LocalizedText;
  changes: Partial<Record<ReleaseCategory, LocalizedText[]>>;
}

export const releases: readonly Release[] = [
  {
    version: '0.31.2', date: '2026-12-24',
    summary: { en: 'Pointer wheel scrolls real nested and open Shadow DOM scrollports instead of panning the canvas.', 'zh-CN': '指针滚轮优先滚动真实嵌套与开放 Shadow DOM 滚动口，不再误平移画布。' },
    changes: {
      fixed: [
        { en: 'Scroll a real nested scrollport, including an open Shadow DOM scrollport inside the hit specimen, instead of panning the canvas. A container with no scroll range still pans. Ctrl/Meta zoom, the hand tool, and already-cancelled or non-cancelable wheels stay unchanged.', 'zh-CN': '真实嵌套滚动口，以及命中标本内的开放 Shadow DOM 滚动口，改为消费滚轮。没有滚动范围的容器仍平移画布。Ctrl/Meta 缩放、抓手，以及已取消或不可取消的滚轮保持原行为。' },
      ],
    },
  },
  {
    version: '0.31.1', date: '2026-12-22',
    summary: { en: 'Divider-free quiet modals, uniform grouped rows, and zero-shift custom accent popover.', 'zh-CN': '弹窗去分隔线、等高柔和分组与零跳动自定义主题色弹层。' },
    changes: {
      changed: [
        { en: 'Replace modal header/section dividers with whitespace and soft grouped surfaces with uniform 42px rows and concise copy.', 'zh-CN': '去掉全局设置、快速指南与 About 弹窗的横线切割，改用留白、等高柔和分组与克制文案。' },
        { en: 'Make Custom accent a 6th equal-width peer in a fixed 3×2 grid with a floating color popover for zero layout shift.', 'zh-CN': '主题色改为 3×2 等宽网格 + 平级「自定义」原地浮出取色弹层，切换零跳动。' },
      ],
    },
  },
  {
    version: '0.31.0', date: '2026-12-22',
    summary: { en: 'Monochrome default accent, custom theme colors, and unified Global Settings modal.', 'zh-CN': '默认纯黑白灰主题色、自由自定义配色与全局设置弹窗（单键 ,）。' },
    changes: {
      added: [
        { en: 'Default to zero-chroma monochrome accent (#171717 / #ededed) with 4 restrained presets and custom #RRGGBB color picking.', 'zh-CN': '工作台默认主题色回归纯黑白灰，内置 4 个克制预设并支持 #RRGGBB 自由取色与浅/深色自动对比度适配。' },
        { en: 'Add Global Settings modal (press , or open from Projects topbar / canvas main menu) for appearance, accent color, language, and canvas defaults (specimen theme, rulers, snap).', 'zh-CN': '新增全局设置弹窗（单键 ,、项目列表顶栏齿轮或画布左上角主菜单打开），集中管理外观、主题色、语言及画布默认偏好。' },
      ],
    },
  },
  {
    version: '0.30.1', date: '2026-12-22',
    summary: { en: 'Crisper shortcut modifier glyphs and calmer initial focus in Quick Guide & About modals.', 'zh-CN': '修复快捷键修饰符偏小与打开弹窗默认聚焦关闭按钮的问题。' },
    changes: {
      fixed: [
        { en: 'Render Quick Guide keycaps with the system UI font stack so macOS symbols (⌘ ⇧ ⌥ ↑ ↓ ← →) stay crisp, and focus the dialog container instead of the close button on open.', 'zh-CN': '快速指南按键改用系统字体栈使 ⌘ ⇧ ⌥ ↑ ↓ ← → 清晰等大，打开快速指南与 About 弹窗时不再默认聚焦关闭按钮并误弹提示。' },
      ],
    },
  },
  {
    version: '0.30.0', date: '2026-12-22',
    summary: { en: 'Top-left Craft Lab main menu, cleaner Quick Guide, and minimalist status selector.', 'zh-CN': '左上角 pen.dev 风格主菜单、快速指南减噪与状态下拉极简化。' },
    changes: {
      changed: [
        { en: 'Consolidate canvas document, theme/locale/ruler preferences, Quick Guide, and About into the top-left [Logo ▾] menu next to a quick Projects button, keeping the top-right focused on Docs & Inbox.', 'zh-CN': '左上角重构为 [Logo ▾] 主菜单 + 一键返回项目列表图标，收编画布文档、偏好设置、快速指南与关于弹窗，右上角聚焦「文档 · 规范」与「批注清单」。' },
        { en: 'Refine Quick Guide with grouped borderless shortcuts, 12px keycaps, and a unified CLI list, and streamline the status dropdown to clean single-line presets.', 'zh-CN': '快速指南改为三组无横线分组与 12px 清晰按键并合并命令区；状态下拉精简为单行预设与自定义输入。' },
      ],
    },
  },
  {
    version: '0.29.1', date: '2026-12-22',
    summary: { en: 'Translucent annotation highlights, precise inner-element picking, and draggable annotation pins.', 'zh-CN': '修复批注高亮遮挡与子元素无法选中，支持自由批注点位拖拽定位。' },
    changes: {
      fixed: [
        { en: 'Use a translucent hover highlight in annotate mode and select specific inner elements inside [data-callout] regions instead of snapping to the outer container.', 'zh-CN': '批注悬停高亮改为 12% 半透明不再遮挡内容，并精准选中 [data-callout] 容器内的具体按钮、文字与控件。' },
        { en: 'Support dragging draft and saved canvas/image annotation pins with live popover tracking and persisted coordinates.', 'zh-CN': '草稿 + 点位与已保存的自由/参考图批注点位均支持直接拖拽定位并持久化坐标。' },
      ],
    },
  },
  {
    version: '0.29.0', date: '2026-12-22',
    summary: { en: 'Quieter note & callout cards with floating toolbars, custom hex colors, and two-axis resizing.', 'zh-CN': '说明卡与拆解卡交互减噪：外沿轻工具条、单色点自由选色与宽高双向缩放。' },
    changes: {
      changed: [
        { en: 'Hide card controls at rest and reveal a compact top floating toolbar on hover or selection (color swatch, primary action, and More menu) with presets plus custom hex color picking.', 'zh-CN': '卡片静态态隐藏颜色与操作按钮，Hover/选中时顶部外沿浮出轻工具条（单色点自由取色 + 高频按钮 + 更多菜单），彻底消除窄卡溢出。' },
        { en: 'Support width, height, and corner resizing (min 180 × 88) plus fit-content height reset on both free notes and anchored callouts, persisted with full undo/redo.', 'zh-CN': '自由说明卡与锚定拆解卡统一支持宽高双向缩放（最小 180 × 88）与适配内容高度重置，持久化写入并接入撤销栈。' },
      ],
    },
  },
  {
    version: '0.28.0', date: '2026-12-22',
    summary: { en: 'Built-in About modal with project links, offline release notes, and integrated update prompts.', 'zh-CN': '工作台内置 About 弹窗：项目外链闭环、离线最近更新日志与整合升级提示。' },
    changes: {
      added: [
        { en: 'Open About Craft Lab from the Gallery version badge or canvas Environment menu to copy version/commit info, jump to Website, Changelog, GitHub, and npm, and read recent release notes offline.', 'zh-CN': '画廊版本号与画布环境设置菜单新增「关于 Craft Lab」弹窗，支持一键复制版本与提交号、直达官网/更新日志/GitHub/npm，并离线查看最近 5 个版本更新记录。' },
      ],
    },
  },
  {
    version: '0.27.0', date: '2026-12-21',
    summary: { en: 'Drag and keyboard page reordering, unified Page / Canvas / Artboard terms, and a quieter page switcher.', 'zh-CN': '页面拖拽与键盘排序、统一「页面 / 画布 / 画板」术语与切换器列表减噪。' },
    changes: {
      added: [
        { en: 'Reorder pages in the page switcher by dragging the handle or pressing Alt/Option + ↑ / ↓, persisted to canvas.json with full undo/redo and stable deep links.', 'zh-CN': '页面切换器支持手柄拖拽排序与 Alt/Option + ↑ / ↓ 键盘调序，持久化写入 canvas.json 并接入撤销栈，重排期间深链与当前页保持稳定。' },
      ],
      changed: [
        { en: 'Unify Page, Canvas, and Artboard terminology across UI and docs, reveal repeated page-row actions on hover/focus, and replace the isolated selected pill with clean full-row hover + checkmark.', 'zh-CN': '全站统一「页面 / 画布 / 画板」三层命名，页面行重复操作图标改为 Hover/聚焦显现，选中项改为无孤立灰底的纯净勾选态。' },
      ],
    },
  },
  {
    version: '0.26.2', date: '2026-12-21',
    summary: { en: 'Draggable bottom Verify mode dock, per-frame headers, and check status form field.', 'zh-CN': '对照模式底部可拖动悬浮栏、画板头归位与核验表单状态选择。' },
    changes: {
      changed: [
        { en: 'Move Side by side / Overlay / Slider into a draggable bottom floating dock, move board and Actual labels above each frame, add status selection to check forms, and separate Design/Actual bindings from summary prose.', 'zh-CN': '将并排/叠加/滑杆切换改为底部可拖动悬浮栏，画板名称与实机信息直接置于对应画板顶部，核验增改表单补齐状态选择并强化右侧对照源信息层级。' },
      ],
    },
  },
  {
    version: '0.26.1', date: '2026-12-21',
    summary: { en: 'Quieter Verify panel with unified Design/Actual terms and hover row actions.', 'zh-CN': '验收界面视觉减噪、统一「设计 / 实机」术语并优化列表重复操作。' },
    changes: {
      changed: [
        { en: 'Collapse source binding controls behind a toggle, replace repeated checklist buttons with a compact status popover and hover icon actions, and add clearer spacing between side-by-side comparisons.', 'zh-CN': '默认折叠设计/实机源表单消除线框堆叠，核验清单收敛为单一状态下拉与 Hover 图标操作，统一「设计 / 实机」术语并拉开并排对照间距。' },
      ],
    },
  },
  {
    version: '0.26.0', date: '2026-12-21',
    summary: { en: 'Compare designs with real implementations and record findings on the canvas.', 'zh-CN': '在画布上对照设计与实机并记录验收结论。' },
    changes: {
      added: [
        { en: 'Compare artboards with screenshots or live pages in side-by-side, overlay and slider modes.', 'zh-CN': '用并排、叠加和滑杆对照设计画板与实机截图或活页面。' },
        { en: 'Track checks in the adjustable Verify pane and send differences and follow-ups to canvas annotations.', 'zh-CN': '在可调宽验收分屏维护核验清单，将差异或待跟进项转入画布批注。' },
        { en: 'Export Markdown and JSON from the workbench or CLI. Both Starter demos include sample checks.', 'zh-CN': '工作台与 CLI 支持导出 Markdown 和 JSON，中英文 Starter 均内置核验样例。' },
      ],
    },
  },
  {
    version: '0.25.0', date: '2026-12-21',
    summary: { en: 'Live canvas deep-link sync, one-click link copy, and cold-start targeting.', 'zh-CN': '画布地址栏深链实时同步、一键复制精准链接与冷启动直达定位。' },
    changes: {
      added: [
        { en: 'Sync active page, artboard, callout, and annotation into the URL hash via history.replaceState without breaking back navigation.', 'zh-CN': '切换页面、画板、拆解卡或批注时通过 history.replaceState 静默同步地址栏 Hash，不破坏浏览器后退栈。' },
        { en: 'Copy full deep links (or Alt-click for relative hashes) from page menus, artboard headers, callouts, and annotations.', 'zh-CN': '在页面菜单、画板头、拆解卡与批注卡片上提供一键复制精准深链（按住 Alt 复制相对路径）。' },
        { en: 'Resolve ?page=&board=&callout=&annotation= deep links reliably on cold start and refresh with graceful fallback.', 'zh-CN': '冷启动或刷新打开深链时自动切页、居中聚焦目标画板或批注，目标缺失时优雅降级。' },
      ],
    },
  },
  {
    version: '0.24.0', date: '2026-12-19',
    summary: { en: 'Read and compare research directly within the infinite canvas.', 'zh-CN': '拆解阅读与跨产品对照回归无限画布。' },
    changes: {
      changed: [
        { en: 'Read teardowns, callouts and design tokens in an adjustable pane next to the same live canvas. Inspect original evidence and review annotations in place.', 'zh-CN': '在同一活画布旁调宽阅读拆解、拆解卡与设计规范，原位查看证据及批注。' },
        { en: 'Compare independent products in a shared canvas with draggable evidence, observation cards and source-linked insights.', 'zh-CN': '跨产品模式采用原生画布，证据与观察卡可自由摆放，洞察面板可精准定位。' },
        { en: 'Browse pattern comparisons alongside studies and upgrades in the gallery.', 'zh-CN': '模式对照融入画廊类型筛选及统一卡片视觉。' },
      ],
    },
  },
  {
    version: '0.23.0', date: '2026-12-19',
    summary: { en: 'Read teardowns and trace cross-product patterns back to the evidence.', 'zh-CN': '阅读拆解长文，从跨产品模式追溯到原始证据。' },
    changes: {
      added: [
        { en: 'Compare Pulse and Parallel with links to teardowns, evidence, and canvas callouts. Query the same sources with `patterns` and `context --doc`.', 'zh-CN': '对照 Pulse 与 Parallel，回链到拆解长文、证据与画布拆解卡。用 `patterns` 和 `context --doc` 查询同一份资料。' },
        { en: 'Open desktop and mobile captures at their original size and read the recorded DOM and CSS values.', 'zh-CN': '按原始尺寸查看桌面与移动截图，并读取采集时的 DOM 与 CSS 值。' },
        { en: 'Review sections, quotes, and image pins in one inbox. The public demo includes read-only sample annotations and resolutions.', 'zh-CN': '在同一收件箱评审章节、引文与截图图钉。公开试玩提供只读的样例批注和处理结果。' },
      ],
    },
  },
  {
    version: '0.22.1', date: '2026-12-19',
    summary: { en: 'Zero-chroma neutral white and gray default surfaces for accurate design review.', 'zh-CN': '将默认主界面与画布校准为零色偏纯中性白灰，避免底色干扰设计判断。' },
    changes: {
      changed: [
        { en: 'Calibrate default light and dark surfaces, canvas, borders, and text neutrals to true achromatic values (`#ffffff` / `#f5f5f5` in light mode) so color inspection stays unbiased.', 'zh-CN': '将浅/深色默认界面、画布、边框与中性文字校准为零色偏纯中性色（浅色主背景 `#ffffff`、画布 `#f5f5f5`），消除底色对设计配色的视觉干扰。' },
      ],
    },
  },
  {
    version: '0.22.0', date: '2026-12-19',
    summary: { en: 'Four note tones and a refined visual language across the website and workbench.', 'zh-CN': '说明卡四色统一，官网与工作台视觉细节全面精修。' },
    changes: {
      added: [
        { en: 'Use the same four tone controls for free and anchored notes. Change the card surface, connectors and highlight together, with persistence and undo/redo in the workbench and demo.', 'zh-CN': '自由与锚定说明卡共用四色控件，卡片表面、引导线与高亮同步变化，工作台及试玩均支持持久保存和撤销反撤销。' },
      ],
      changed: [
        { en: 'Share a restrained light and dark palette, link styling, typography and control feedback across both surfaces.', 'zh-CN': '官网与工作台统一克制的浅深色板、链接、排版和控件反馈，精简装饰。' },
      ],
      fixed: [
        { en: 'Space side callouts using their measured heights and keep tooltips visible inside dialogs.', 'zh-CN': '同侧拆解卡按实测高度排布，弹窗内提示正常显示。' },
      ],
    },
  },
  {
    version: '0.21.0', date: '2026-12-19',
    summary: { en: 'Position anchored notes freely and undo all note edits.', 'zh-CN': '锚定说明卡自由定位，支持全量撤销与反撤销。' },
    changes: {
      added: [
        { en: 'Drag anchored notes with live connectors. Double-click the grip to restore automatic placement.', 'zh-CN': '自由拖拽锚定说明卡，引导线实时更新，双击把手恢复自动排布。' },
        { en: 'Undo and redo up to 50 canvas and callout edits, including both directions of note conversion.', 'zh-CN': '支持最近 50 步画布与拆解卡编辑的撤销和反撤销，双向说明卡转换均可一步恢复。' },
      ],
      fixed: [
        { en: 'Remeasure callouts when lazy-loaded specimens mount and avoid missing-target reports during loading.', 'zh-CN': '标本懒加载完成后及时重测拆解卡锚点，避免加载期间误报目标缺失。' },
      ],
    },
  },
  {
    version: '0.20.0', date: '2026-12-19',
    summary: { en: 'Use the same note card freely on the canvas or anchored to an element.', 'zh-CN': '同一张说明卡可自由摆放，也可锚定到画板元素。' },
    changes: {
      added: [
        { en: 'Pick an element to create an anchored note, attach a free note, or move an existing anchor. Press Esc to cancel.', 'zh-CN': '点选元素即可新建锚定说明卡、锚定自由说明卡或重新指向元素，按 Esc 取消拾取。' },
        { en: 'Edit, detach, or delete existing callouts. The static demo saves changes in the browser.', 'zh-CN': '既有拆解卡可编辑、解除锚定或删除，静态试玩将改动保存在浏览器中。' },
      ],
    },
  },
  {
    version: '0.19.1', date: '2026-12-19',
    summary: { en: 'Live coordinate readout when selecting or nudging guides.', 'zh-CN': '选中或方向键微调参考线时实时显示精确坐标。' },
    changes: {
      changed: [
        { en: 'Show a live coordinate badge beside the ruler edge whenever a guide is selected or nudged with arrow keys.', 'zh-CN': '选中参考线或使用方向键逐像素微调时，在标尺边缘持续显示实时坐标胶囊。' },
      ],
    },
  },
  {
    version: '0.19.0', date: '2026-12-19',
    summary: { en: 'Undo canvas edits and adjust guides precisely.', 'zh-CN': '撤销画布编辑，精确微调参考线。' },
    changes: {
      added: [
        { en: 'Undo and redo up to 50 canvas edits from the dock or keyboard. Each drag or resize is one history step, and the current camera is preserved.', 'zh-CN': '通过工具栏或快捷键撤销与反撤销最近 50 次画布编辑，每次拖动或缩放节点仅记一步，并保留当前视口。' },
        { en: 'Nudge a selected guide by 1px with the arrow keys or 10px with Shift, with undo and redo support.', 'zh-CN': '选中参考线后用方向键移动 1px，按住 Shift 移动 10px，支持撤销与反撤销。' },
      ],
    },
  },
  {
    version: '0.18.0', date: '2026-12-19',
    summary: { en: 'Align canvas objects with smart snapping and page guides.', 'zh-CN': '使用智能吸附与页面参考线对齐画布节点。' },
    changes: {
      added: [
        { en: 'Move or resize canvas objects with live alignment lines. Hold Alt to bypass snapping.', 'zh-CN': '移动或缩放画布节点时实时显示对齐线，按住 Alt 可临时关闭吸附。' },
        { en: 'Toggle rulers with Shift + R and drag out guides that are saved with the page.', 'zh-CN': '按 Shift + R 切换标尺，从标尺拖出的参考线会随页面保存。' },
      ],
    },
  },
  {
    version: '0.17.0', date: '2026-12-19',
    summary: { en: 'Keep canvas tools within reach and save documents where you choose.', 'zh-CN': '随手移动画布工具栏，自主选择画布保存位置。' },
    changes: {
      added: [{ en: 'A draggable floating canvas dock remembers its position and resets on a double-click.', 'zh-CN': '画布浮动工具栏支持拖拽、位置记忆和双击复位。' }],
      changed: [
        { en: 'Docs and Inbox form a primary action group, and auxiliary controls and Environment icons are aligned.', 'zh-CN': '文档与批注清单组成主操作区，辅助按钮和环境菜单图标统一对齐。' },
        { en: 'Save As opens the native file picker where supported, with a JSON download fallback.', 'zh-CN': '另存为优先打开原生文件选择对话框，并兼容 JSON 下载。' },
      ],
    },
  },
  {
    version: '0.16.0', date: '2026-12-19',
    summary: { en: 'A bilingual first run for the public project.', 'zh-CN': '为公开项目补齐双语上手体验。' },
    changes: {
      added: [
        { en: 'Explore a Simplified Chinese starter study with a focus timer, weekly review, and all three annotation types.', 'zh-CN': '新增简体中文示例，包含专注计时、每周复盘及三类批注。' },
        { en: 'Browse bilingual release notes on the website and return to it from the demo gallery or canvas.', 'zh-CN': '可在官网阅读双语更新日志，并从演示画廊或画布一键返回官网。' },
      ],
      changed: [{ en: 'The website opens the demo in the selected language. The default README is now English, and both READMEs use the same repository commands.', 'zh-CN': '官网按当前语言打开对应演示。README 默认使用英文，中英两版统一仓库命令。' }],
      fixed: [{ en: 'Removed private project names from public CLI examples.', 'zh-CN': '清理公开 CLI 示例中的私有项目名称。' }],
    },
  },
  {
    version: '0.15.0', date: '2026-12-19',
    summary: { en: 'Run Craft Lab from your own project directory.', 'zh-CN': '在自己的项目目录运行 Craft Lab。' },
    changes: {
      added: [
        { en: 'The portable CLI can launch the workbench, initialize the starter, and manage studies from any directory.', 'zh-CN': '可移植 CLI 支持在任意目录启动工作台、导入示例及管理案例。' },
        { en: 'Added channel-aware update checks, an upgrade command, and Homebrew and Scoop packaging templates.', 'zh-CN': '新增按安装渠道识别的更新检测、升级命令以及 Homebrew 和 Scoop 打包清单。' },
      ],
      changed: [{ en: 'The website and READMEs document the portable CLI workflow.', 'zh-CN': '官网与 README 补齐可移植 CLI 的用法。' }],
    },
  },
  {
    version: '0.14.0', date: '2026-12-19',
    summary: { en: 'A product website and a demo you can open in a browser.', 'zh-CN': '上线独立官网和免安装演示。' },
    changes: {
      added: [{ en: 'A bilingual product website and a static demo built with an isolated copy of the starter study.', 'zh-CN': '新增双语官网，以及从隔离的内置示例构建的静态演示。' }],
      fixed: [{ en: 'Reference images resolve correctly when the workbench is deployed under a subpath.', 'zh-CN': '修复工作台部署到子路径时的参考图地址。' }],
    },
  },
  {
    version: '0.13.2', date: '2026-12-19',
    summary: { en: 'Consistent menus across the workbench.', 'zh-CN': '统一工作台的下拉交互。' },
    changes: {
      changed: [{ en: 'Gallery sorting and project dialogs use a shared select control, and language selection uses a popover.', 'zh-CN': '画廊排序和项目弹窗使用共享选择控件，语言切换改用弹层。' }],
    },
  },
  {
    version: '0.13.1', date: '2026-12-19',
    summary: { en: 'A denser gallery with clearer project cards.', 'zh-CN': '精简画廊布局，理顺项目卡片层级。' },
    changes: {
      changed: [{ en: 'Tightened the header and refined project type labels, card metrics, and menu spacing.', 'zh-CN': '收紧画廊顶栏，统一项目类型标签、卡片统计和菜单间距。' }],
    },
  },
  {
    version: '0.13.0', date: '2026-12-19',
    summary: { en: 'A guided first run with a complete starter study.', 'zh-CN': '用完整示例和快捷指南引导首次使用。' },
    changes: {
      added: [{ en: 'Bundled the Starter Showcase, added a keyboard and CLI guide, and licensed the workbench and example under MIT.', 'zh-CN': '内置 Starter Showcase 和快捷键与 CLI 指南，工作台和示例采用 MIT 许可证。' }],
      changed: [{ en: 'The gallery has a compact header and first-run actions. The workbench defaults to the browser language.', 'zh-CN': '画廊采用紧凑顶栏并提供首次使用入口。工作台默认跟随浏览器语言。' }],
    },
  },
  {
    version: '0.12.0', date: '2026-12-18',
    summary: { en: 'Smaller image imports and easier asset audits.', 'zh-CN': '缩小导入图片，简化素材审计。' },
    changes: {
      added: [{ en: 'Added WebP optimization and content deduplication, an optional remote asset base URL, and a read-only audit command.', 'zh-CN': '新增 WebP 优化、按内容去重、可选远程素材基址及默认只读的审计命令。' }],
      changed: [{ en: 'Removed built-in design-file actions while retaining compatibility with older manifests.', 'zh-CN': '移除内建设计文件操作，保留旧版清单兼容性。' }],
    },
  },
  {
    version: '0.11.0', date: '2026-12-18',
    summary: { en: 'Pin feedback where it belongs.', 'zh-CN': '让批注落在对应的位置。' },
    changes: {
      added: [{ en: 'Pin feedback to reference images or free canvas coordinates as well as live DOM. Locate pins across pages from the inbox.', 'zh-CN': '除活界面 DOM 外，还可在参考图和画布自由坐标上批注，并通过收件箱跨页定位。' }],
    },
  },
  {
    version: '0.10.1', date: '2026-12-18',
    summary: { en: 'Save and restore canvas snapshots.', 'zh-CN': '另存和恢复画布快照。' },
    changes: {
      added: [{ en: 'Export canvas JSON from the Environment menu and validate it when restoring a snapshot.', 'zh-CN': '从环境菜单导出画布 JSON，恢复前校验快照文件。' }],
    },
  },
  {
    version: '0.10.0', date: '2026-12-18',
    summary: { en: 'Canvas layouts live alongside study files.', 'zh-CN': '画布布局随案例文件一起保存。' },
    changes: {
      added: [{ en: 'Save layouts to canvas.json, include page context in the CLI, and bundle canvases and images for static builds.', 'zh-CN': '将布局写入 canvas.json，在 CLI 输出页面上下文，并在静态构建中打包画布和图片。' }],
    },
  },
  {
    version: '0.9.0', date: '2026-12-18',
    summary: { en: 'Readable canvas controls at any zoom.', 'zh-CN': '缩放时保持画布控件清晰。' },
    changes: {
      added: [{ en: 'Node headers and resize handles keep a consistent screen size as the canvas zooms.', 'zh-CN': '节点头栏与拉伸手柄随画布缩放保持固定屏幕尺寸。' }],
      changed: [{ en: 'Fit All leaves room for node headers, and overlays align to the content bounds.', 'zh-CN': '适配全部节点时给头栏留出空间，图片叠加与内容边界对齐。' }],
    },
  },
  {
    version: '0.8.0', date: '2026-12-18',
    summary: { en: 'Start on a blank canvas and bring in an image.', 'zh-CN': '从空白画布开始，随手导入参考图。' },
    changes: {
      added: [{ en: 'Add blank pages, drag or paste images onto the canvas, and edit project details from the stage. Canvas controls gained custom tooltips.', 'zh-CN': '支持空白页、拖放或粘贴参考图，以及在舞台编辑项目信息。画布控件加入自定义提示。' }],
      fixed: [{ en: 'Popover menus scroll only when their contents exceed the viewport.', 'zh-CN': '仅当菜单内容超出可用视口时启用滚动。' }],
    },
  },
  {
    version: '0.7.0', date: '2026-12-18',
    summary: { en: 'Compare reference images directly on the canvas.', 'zh-CN': '直接在画布上对照参考图。' },
    changes: {
      added: [{ en: 'Place and resize reference image nodes, align them to live artboards, and adjust opacity or difference blending.', 'zh-CN': '可放置和缩放参考图节点，与活画板对齐后调节透明度或使用差值混合。' }],
      changed: [{ en: 'Image comparison moved from a dedicated mode onto the shared canvas.', 'zh-CN': '图片对照从独立模式移入共享画布。' }],
    },
  },
  {
    version: '0.6.0', date: '2026-12-18',
    summary: { en: 'Organize larger studies across multiple pages.', 'zh-CN': '用多页画布组织大型案例。' },
    changes: {
      added: [{ en: 'Added pages, editable notes, and groups that move their contents together. Existing layouts migrate to the first page.', 'zh-CN': '新增页面、可编辑便签及能联动移动内部节点的分组，旧布局自动迁入第一页。' }],
    },
  },
  {
    version: '0.5.0', date: '2026-12-17',
    summary: { en: 'A compact stage toolbar with custom artboard sizing.', 'zh-CN': '精简舞台顶栏，支持画板自定义尺寸。' },
    changes: {
      added: [{ en: 'Shared keyboard-accessible popovers and direct width and height inputs for artboards.', 'zh-CN': '新增支持键盘操作的共享弹层，以及画板宽高输入。' }],
      changed: [{ en: 'Stage tools moved into a three-part header, freeing canvas space previously occupied by the floating dock.', 'zh-CN': '舞台工具移入三段式顶栏，释放底部浮动工具条占用的画布空间。' }],
    },
  },
  {
    version: '0.4.0', date: '2026-12-17',
    summary: { en: 'One continuous canvas for all artboards.', 'zh-CN': '所有画板共用一张无限画布。' },
    changes: {
      added: [{ en: 'A shared workspace with independently movable and resizable artboards, pan and zoom gestures, and a live minimap.', 'zh-CN': '统一工作区支持独立移动和缩放画板、平移缩放手势及实时小地图。' }],
      changed: [{ en: 'Comparison images now sit beside the active artboard, and the image picker uses a custom menu.', 'zh-CN': '对照图排在当前画板旁，并用自定义菜单选择图片。' }],
    },
  },
];

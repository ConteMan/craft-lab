# Research and review flow / 研究与评审主流程

`pnpm selftest` compares the entry points below with the router, CLI dispatcher and anchor union, then checks them against the bundled examples.
`pnpm selftest` 双向核对本页与路由、命令分派和锚点类型，再用内置样本检查实际输出。

## Research / 研究

`teardown.md` + `evidence/*/snapshot.json` + `pattern-memberships.json` + `_patterns/*.json` → `scripts/lib/research.mjs` → Vite workbench, static `/demo/`, `patterns`, `context --doc`, `audit`.

Edit the Markdown in an external editor. Use `## Heading {#stable-id}` for a stable section and `./evidence/<id>/snapshot.json` for a source link. Keep the original image and readings with their SHA-256 digests. Add a new ID for a recapture and link it to the prior snapshot with `supersedes`.

用外部编辑器维护 Markdown。章节用 `## 标题 {#stable-id}` 固定深链，出处用 `./evidence/<id>/snapshot.json`。保留原图、原始读数及其 SHA-256 摘要。补拍使用新 ID，可通过 `supersedes` 关联旧快照。

`manifest.productId` groups localized cases. The pattern defines shared dimensions and findings. Each case owns its comparisons (`observed`, `unverified`, `notApplicable`) and their section, snapshot and canvas references. See `examples/_patterns/stable-timer-position.json` and `examples/starter-showcase/pattern-memberships.json`.

`manifest.productId` 归并同产品的不同语言案例。模式定义比较维度与综合判断，案例保存各维度的观测状态及其章节、证据和画布出处。参考 Pulse 的成员关系文件与模式定义。

| Route | Example | Destination / 去向 |
| --- | --- | --- |
| `gallery` | `#/` | Case and pattern registry / 案例与模式画廊 |
| `patterns` | `#/patterns` | Gallery kind filter / 画廊模式筛选 |
| `pattern` | `#/patterns/stable-timer-position` | Shared infinite canvas + insights pane / 同源对比画布与洞察分屏 |
| `canvas` | `#/study/starter-showcase?page=overview&board=today-desktop&callout=stable-countdown` | Session-only positioning / 会话内定位 |
| `teardown` | `#/study/starter-showcase/doc?section=timer-states&snapshot=timer-paused-desktop` | Live case canvas + resizable reading pane and evidence lightbox / 活画布、可调宽阅读分屏与证据灯箱 |

`src/App.tsx` keeps `SpecimenStage` mounted for a case as canvas and teardown hashes change. `ResearchSplitPanel` hosts `SpecDocDrawer` (teardown, callout index and design system); `TeardownReader` focuses the current canvas from source links and opens `EvidenceLightbox` for original captures and readings.

案例内路由共享同一舞台实例。拆解、标注索引和规范共用非模态阅读分屏，长文出处可原位定位画板，证据灯箱展示原图与实测读数。

Gallery version or canvas Environment menu → `AboutModal` ← `src/lib/changelog.ts` → `website/src/changelog.ts`. `App` shares one local update check between workbench routes. The static Demo bundles the release notes.

画廊版本号与画布环境菜单共用关于弹窗。官网与工作台共用更新日志，本地工作台在应用层检查更新，静态演示随包提供最近版本记录。

`CanvasPageSwitcher` → `SpecimenStage.updateLayout` → `canvas.json`. Drag or use Alt/Option + ↑ or ↓ on a focused page item. Order changes are tracked in undo/redo. `?page=` continues to resolve by page ID.

页面切换器支持拖拽和键盘排序。顺序写入 `canvas.json` 并进入撤销/重做历史，深链仍按页面 ID 定位。

`CanvasNoteCard` and `CalloutOverlay` share the card toolbar and resize handles. Free note edits go through `SpecimenStage` to `canvas.json`. Anchored card edits go through the storage adapter to `callouts.json`. Undo and redo capture both files together when converting between cards.

自由说明卡和锚定拆解卡共用工具栏与缩放手柄，分别写入 `canvas.json` 和 `callouts.json`。互转在同一个撤销步骤中记录两份数据的变化。

`PatternStage` loads source documents; `buildPatternCanvas` chooses one localized member per product and projects groups, original-image nodes and dimension notes into the same `SpecimenStage`. `PatternInsights` focuses those native nodes. Comparison drafts use a local storage key scoped by pattern, language and source content.

模式按独立产品选择界面语言成员，投影为产品组、原始证据卡及维度观察卡，洞察面板聚焦对应节点。布局本地保存，依据模式、语言和来源内容隔离。

| CLI | Example / 示例 |
| --- | --- |
| `init-demo` | `craft-lab init-demo` |
| `new` | `craft-lab new sample` |
| `context` | `craft-lab context starter-showcase --doc --json` |
| `patterns` | `craft-lab patterns stable-timer-position --json` |
| `inbox` | `craft-lab inbox --json` |
| `resolve` | `craft-lab resolve starter-showcase review-id "Result"` |
| `audit` | `craft-lab audit --json` |
| `verify` | `craft-lab verify starter-showcase --markdown` |

Add `--dir ./examples` to explore the complete bilingual collection in a checkout. `scripts/build-site.mjs` stages the four public bundles and one pattern, validates their sources, and checks the emitted study assets.

仓库内可用 `--dir ./examples` 查看完整双语样本。官网构建仅复制白名单中的四个样本和一条模式，对出处和生成素材做校验。

## Review / 评审

Canvas or reader → localhost annotation API → `scripts/lib/annotation-store.mjs` → `annotations.json` → inbox and target link. CLI `resolve` uses the same locked write path. Static readers use the bundled annotation records.

画布或阅读器 → 本地批注 API → 共享文件事务 → `annotations.json` → 收件箱与目标回链。CLI `resolve` 复用同一加锁路径。静态阅读器使用随样本构建的批注。

| Anchor | Target / 目标 |
| --- | --- |
| `dom` | View and element / 视图与元素，兼容旧平铺字段 |
| `node` | Image node and coordinates / 图片节点与相对坐标 |
| `canvas` | Page and canvas coordinates / 页面与画布坐标 |
| `document` | Whole document, section, or section with a short quote / 整篇、章节或短引文 |
| `evidence` | Snapshot or normalized original-image point / 整图或原图上的相对坐标 |

Stale section, quote and evidence links retain the review item and its contents. Resolving stores the result and timestamps under the original ID.

章节、引文或证据失效时保留原批注与回查入口。处理结果及时间戳写回原记录 ID。

## Verify / 验收

`SpecDocDrawer` Verify tab → `VerifyPanel` and `VerifyStage` → `useVerifyDocument` → storage adapter → `GET/PUT /api/studies/:slug/verify` → `verify.json`. The CLI and workbench use the same parser, statistics and report format. The static demo bundles both Starter documents and keeps edits in the current workbench session.

验收分屏选择对照项及绑定画板，左侧可切换并排、叠加或滑杆。实机来源使用 `shots/` 文件名或 HTTP(S) 页面 URL。差异与待跟进项可写入 `annotations.json`，返回的批注 ID 写入核验点以便定位。静态试玩内置两份 Starter 验收记录，修改在当前工作台会话生效。

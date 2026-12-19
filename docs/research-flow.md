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
| `gallery` | `#/` | Case registry / 案例画廊 |
| `patterns` | `#/patterns` | Pattern index / 模式列表 |
| `pattern` | `#/patterns/stable-timer-position` | Comparison and source links / 并列对照与出处 |
| `canvas` | `#/study/starter-showcase?page=overview&board=today-desktop&callout=stable-countdown` | Session-only positioning / 会话内定位 |
| `teardown` | `#/study/starter-showcase/doc?section=timer-states&snapshot=timer-paused-desktop` | Article and original evidence / 长文与原始证据 |

| CLI | Example / 示例 |
| --- | --- |
| `init-demo` | `craft-lab init-demo` |
| `new` | `craft-lab new sample` |
| `context` | `craft-lab context starter-showcase --doc --json` |
| `patterns` | `craft-lab patterns stable-timer-position --json` |
| `inbox` | `craft-lab inbox --json` |
| `resolve` | `craft-lab resolve starter-showcase review-id "Result"` |
| `audit` | `craft-lab audit --json` |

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

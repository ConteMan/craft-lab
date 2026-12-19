# Craft Lab 架构

本文描述当前仓库已实现的行为。依据是 `vite.config.ts`、`src/lib/registry.ts`、`src/lib/status.ts`、`src/types.ts`、`src/App.tsx`、`src/components/SpecimenStage.tsx` 与 `scripts/`。案例字段见 [study-spec.md](./study-spec.md)。

工作台本体与研究数据分仓。开发服务器把案例目录编成虚拟模块，并把外部产品页面反代到同源路径下，使批注可以命中 iframe 内的 DOM。批注与标注通过 Vite 开发中间件原子写回 JSON。

## 双仓与研究目录解析

本体仓库包含工作台前端、Vite 插件、开发期 HTTP 中间件和 CLI。研究案例不随本体提交。`.gitignore` 忽略 `studies/*`，只保留 `studies/.gitkeep`。

`bin/craft-lab.mjs` 先按 `--dir`、`CRAFT_LAB_STUDIES_DIR`、调用目录下的 `studies`（本体根目录则沿用下述回退规则）选择研究目录，再将绝对路径通过环境变量传给 Vite 或原有 `study:*` 脚本。Vite 从本体根目录运行，使安装包里的界面和依赖可从任意目录加载。

有两份互相独立的解析函数，优先级相同，锚点不同。

| 实现 | 锚点 | 调用方 |
| --- | --- | --- |
| `vite.config.ts` 的 `resolveStudiesDir()` | `process.cwd()`，记为 `ROOT_DIR` | `pnpm dev` / `vite build` |
| `scripts/lib/studies-dir.mjs` 的 `resolveStudiesDir()` | 脚本位置上溯两级，导出为 `CRAFT_LAB_ROOT` | `study:new`、`study:context`、`study:inbox`、`study:resolve` |

`scripts/lib/studies-dir.mjs` 位于 `scripts/lib/`，上溯两级即本体仓库根目录。从仓库根目录启动 Vite 时，两份函数的锚点重合。从其他工作目录启动时，它们可以指向不同的数据目录。

三级顺序：

1. 环境变量 `CRAFT_LAB_STUDIES_DIR` 非空时，`path.resolve(锚点, CRAFT_LAB_STUDIES_DIR)`。绝对路径会覆盖锚点；相对路径相对锚点。
2. 否则，若 `<锚点>/../craft-lab-studies` 存在，使用该同级目录。
3. 否则使用 `<锚点>/studies`。

Vite 在配置加载时计算一次 `STUDIES_DIR`。`server.fs.allow` 同时放开 `ROOT_DIR` 与 `STUDIES_DIR`，因此案例可以放在仓库外并被导入。

目录名必须匹配 `/^[a-z0-9][a-z0-9-]*$/` 且含有 `manifest.json`，才会进入虚拟模块。CLI 的列表与收件箱不检查这则正则，任何带 `manifest.json` 的子目录都会出现在 `study:context` 的清单里。

## 虚拟模块与外部依赖

插件 `craft-lab-studies` 提供模块 id `virtual:craft-lab-studies`，解析结果为 `\0virtual:craft-lab-studies`。`src/vite-env.d.ts` 声明该模块导出 `studies: LoadedStudy[]`。`src/lib/registry.ts` 导入它：`getAllStudies()` 按 `manifest.updatedAt` 降序拷贝，`getStudyBySlug()` 按 `manifest.slug` 查找。

`load` 扫描 `STUDIES_DIR` 的一层子目录。对每个合格案例生成静态 import：

| 文件 | 生成结果 |
| --- | --- |
| `manifest.json` | `manifest` |
| `callouts.json` | 存在则为 `callouts`，否则 `[]` |
| `annotations.json` | 存在则为 `initialAnnotations`，否则 `[]` |
| `tokens.json` | 存在则为 `designSystem`，否则 `undefined` |
| `specimen/index.tsx` | 存在则为 `() => import(该文件)`，否则 `async () => ({ default: () => null })` |

`src/App.tsx` 用 hash 路由：`#/` 打开 `Gallery`，`#/study/<slug>` 打开 `SpecimenStage`。页面不请求案例列表 API，列表来自这次编译进包的虚拟模块。舞台挂载后再用 `/api/studies/...` 拉取可写文件的最新内容。

开发服务器监听 `STUDIES_DIR`。`add` 与 `unlink` 会失效虚拟模块并发送 `full-reload`。已有 JSON 的内容修改由 Vite 对具体 import 的监听处理，不靠这两则事件重新生成模块图。

案例源码里的裸导入（不以 `.`、`/`、`\0` 开头）在 importer 位于 `STUDIES_DIR` 之下时，改以 `src/main.tsx` 为 importer 再解析。这样 `specimen/index.tsx` 可以使用本体的 `react` 等依赖，而不必在数据仓安装 `node_modules`。

`resolve.alias` 把 `@craft-lab/types` 指到 `src/types.ts`。标本应从此别名导入 `SpecimenProps`。

插件顺序是 `react()`、`tailwindcss()`、`craftLabStudiesPlugin()`、`craftLabApiPlugin()`。开发服务器监听 `127.0.0.1:4330`（`package.json` 的 `dev` 脚本与 `vite.config.ts` 的 `server` 一致）。

## 同源挂载与写回 API

`craft-lab-api` 只注册在 `configureServer`，因此下列路径只在 `pnpm dev` 的开发服务器上存在。`vite build` 的静态产物不包含这些中间件。

slug 一律先经 `isSafeSlug`。非法 slug 在 `/_local/` 返回纯文本 `400`，在 `/api/...` 返回 JSON `400` `{ "error": "Invalid slug" }`。

### `/_local/<slug>/...`

仅 `GET`。读取该案例 `manifest.json` 的 `sourceRepo`，再相对 `ROOT_DIR` 解析成目录。无 `sourceRepo` 时 `404`。请求路径经解码后必须落在该目录内，否则 `403`。目录请求改读其中的 `index.html`。响应 `Cache-Control: no-store`。扩展名映射包括 `.html`、`.css`、`.js`、`.mjs`、`.json`、`.svg`、`.png`、`.jpg`、`.jpeg`、`.webp`、`.gif`、`.ico`、`.woff2`、`.woff`，其余为 `application/octet-stream`。

`SpecimenStage` 在视图 URL 的协议为 `file:` 时，只取路径最后一段文件名，改写成 `/_local/<slug>/<fileName>`。已经以 `/_local/` 或 `/_live/` 开头的 `liveUrl` 原样使用。

### `/_live/<slug>/...`

方法不限。`resolveLiveOrigin` 取 `manifest.liveUrl`，否则取 `views` 里第一个带 `liveUrl` 的视图，再取该 URL 的 `origin`。没有可用 origin 时 `404`。解析到 origin 后立刻把该 slug 记入 `lastLiveSlug`，再代理；记下的是这一次解析，不表示上游已经成功。代理把路径余下部分连同 query 转到该 origin，改写 `host`、`origin`、`referer`，并删除请求头 `accept-encoding`。响应删除 `x-frame-options`、`content-security-policy`、`content-security-policy-report-only`。上游失败且尚未写出响应头时返回 `502`，正文为 `craft-lab live proxy error: ...`。

若请求路径不是工作台内部路径，且 `Referer` 匹配 `/_live/<slug>`，或仍记得 `lastLiveSlug`，则把该根相对路径也转到同一 origin。内部路径是 `/`、`/index.html`，以及前缀 `/src/`、`/@`、`/node_modules/`、`/api/`、`/studies/`、`/study-shots/`。这使 live 页面里的 `/_next/`、`/files/`、`/favicon.ico` 一类请求仍走代理。

`SpecimenStage` 把 `http(s)` 的 `liveUrl` 改写成 `/_live/<slug>` 加上原路径、query 和 hash。iframe 能读到 `link[rel=icon]`（含 `shortcut icon` 与 `apple-touch-icon`）时：`http:`、`https:` 与 `data:` 使用原地址，其余相对地址改写到 `/_live/<slug>/...`。读不到图标或跨源无法访问文档时，使用 `/_live/<slug>/favicon.ico`。

### `/study-shots/<slug>/<filename>`

仅 `GET`。读取 `<STUDIES_DIR>/<slug>/shots/<filename>`。文件名不得含 `..` 或 `/`。MIME 只区分 `.png`、`.jpg`、`.jpeg`、`.webp`、`.svg`，其余（含 `.gif`）为 `application/octet-stream`。

### JSON API

`GET /api/meta/update` 返回当前版本、最新版本、安装渠道和升级命令，通过 `scripts/lib/update-check.mjs` 在请求时异步检查，版本查询缓存 24 小时，支持 `CRAFT_LAB_NO_UPDATE_CHECK=1`。

成功响应的 `Content-Type` 为 `application/json; charset=utf-8`。写文件使用 `writeJsonAtomic`：先写入 `<目标>.<时间戳>.tmp`，再 `rename` 覆盖。请求体用 `JSON.parse`；空体当 `{}`。非法 JSON 没有单独的错误 JSON，异常会冒出中间件。

| 方法 | 路径 | 行为 | 成功 |
| --- | --- | --- | --- |
| `GET` | `/api/studies/:slug/shots` | 列出 `shots/` 中 `png`、`jpg`、`jpeg`、`webp`、`gif`、`svg`。缺目录时同样成功，`shots` 为空数组 | `200` `{ shots: [{ filename, url }] }`，`url` 为 `/study-shots/:slug/:filename` |
| `POST` | `/api/studies/:slug/shots` | 接收 `{ filename, dataUrl }`，校验图片并按 SHA-256 复用同内容文件，否则写入新文件 | `201` 新文件 / `200` 去重，均返回 `{ shot, shots, deduplicated }` |
| `PATCH` | `/api/studies/:slug/manifest` | 合并写入 `status`、`statusColor`、`kind`、`version`、`liveUrl`、`sourceRepo`、`title`、`subtitle`。前六项会 `trim`，`title` 与 `subtitle` 不 trim。只要命中就重写 `updatedAt` 为当天 `YYYY-MM-DD`。文件不存在时从 `{}` 创建 | `200` `{ manifest }` |
| `GET` | `/api/studies/:slug/callouts` | 读取 `callouts.json`，缺文件为 `[]` | `200` `{ callouts }` |
| `PATCH` | `/api/studies/:slug/callouts/:id` | 按 `id` 合并 `title`、`note`、`placement`、`layer`、`layerLabel`。`title` 与 `note` 会 trim | `200` `{ callout, callouts }`；无此 id 为 `404` |
| `GET` | `/api/studies/:slug/annotations` | 读取 `annotations.json`，缺文件为 `[]` | `200` `{ annotations }` |
| `POST` | `/api/studies/:slug/annotations` | 追加一条。见下方默认值。`note` trim 后为空则拒绝 | `201` `{ annotation, annotations }`；无 note 为 `400` `{ error: "Note is required" }` |
| `PATCH` | `/api/studies/:slug/annotations/:id` | 合并 `tag`、`note`、`status`、`resolution`，并写 `updatedAt` 为 ISO 时间 | `200` `{ annotation, annotations }`；无此 id 为 `404` |
| `DELETE` | `/api/studies/:slug/annotations/:id` | 按 `id` 过滤后整表写回。id 不存在时仍写回并返回 `200` | `200` `{ annotations }` |

`POST /api/studies/:slug/annotations` 的新记录：

- `id`：`ann_` + 当前毫秒的 36 进制 + `_` + 4 位随机 36 进制。
- `view` 默认 `'main'`，`selector` 默认 `''`，`targetLabel` 默认 `''`。
- `xPct`、`yPct` 默认 `0.5`。`docX`、`docY`、`elXPct`、`elYPct`、`scrollY` 仅在请求体带有该键时写入数字。
- `tag` 默认 `'tweak'`。`status` 固定 `'pending'`，`resolution` 固定 `''`。
- `createdAt` 与 `updatedAt` 为同一次 `new Date().toISOString()`。

舞台上的调用与上表对应：进入案例时 `GET` annotations、callouts、shots；改状态时 `PATCH` manifest 且只送 `{ status }`；改标注时 `PATCH` callouts 且只送 `{ title, note }`；创建批注 `POST`；切换 pending/resolved 时 `PATCH` annotations 且只送 `{ status }`；删除为 `DELETE`。导入截图时 `POST` shots。

带 id 的 `GET /callouts/:id`、不带 id 的 `PATCH /callouts`、带 id 的 `POST /annotations`、带 id 的 `GET /annotations/:id` 都没有对应分支，请求会落到后续中间件。

`statusColor` 会被 `PATCH` 写入 `manifest.json`。当前 `src/` 没有读取该字段。界面状态色来自 `src/lib/status.ts` 的预设，未命中预设时使用 violet 样式，文案为「自定义状态」。`normalizeStatus` 只把遗留英文 `deconstructing`、`replicating`、`distilled` 映射为「拆解中」「复刻中」「已沉淀」。`StudyStatus` 的类型是 `string`。

## CLI 与跨 Agent 闭环

`package.json` 脚本：

| 脚本 | 命令 |
| --- | --- |
| `study:new` | `node scripts/study-new.mjs` |
| `study:context` | `node scripts/study-context.mjs` |
| `study:inbox` | `node scripts/study-inbox.mjs` |
| `study:resolve` | `node scripts/study-resolve.mjs` |
| `study:audit` | `node scripts/study-audit.mjs` |

这些命令都先调用 `scripts/lib/studies-dir.mjs`。人工闭环是：新建案例、在活界面或 API 留下 `pending` 批注、用 context 读取案例与 `references` 指向的标杆、改标本或 JSON、再用 resolve 写回结论。

### `study:new`

```text
pnpm study:new <slug> ["Title"] [--kind=study|upgrade] [--repo=../ceave] [--live-url=http://127.0.0.1:5173] [--ref=rex]
```

slug 会转成小写，且必须通过与 Vite 相同的正则，否则进程退出码 `1`。`--kind=upgrade` 或出现 `--upgrade` 时 `kind` 为 `upgrade`，否则为 `study`。`--ref` 按逗号拆成 `references`。标题省略时等于 slug。

目标目录已存在则退出，错误行写的是 `studies/<slug>`，这是固定文案，不是解析后的绝对路径。成功时创建 `shots/`、`specimen/`，并写入 `manifest.json`、`callouts.json`、`annotations.json`（内容为 `[]`）和 `specimen/index.tsx`。不写 `tokens.json`。脚手架字段与标本模板见 [study-spec.md](./study-spec.md)。成功日志打印解析后的绝对目录。

### `study:context`

无 slug 时列出每个含 `manifest.json` 的子目录：slug、`kind`（缺省按 `study`）、标题、状态、版本、`sourceRepo`、`pending` 条数。末尾提示 `node scripts/study-context.mjs <slug> [--json]`。这条人类可读清单可以执行。

slug 模式输出 manifest、callouts、pending 批注、已解决条数、`tokens.json`、`shots/` 图片路径、画布摘要，以及 `references` 里每个标杆的 principles、colors、radii、spacing 和精简 callouts。两种模式均可加 `--json` 输出结构化数据。

### `study:inbox`

扫描全部子目录的 `annotations.json`，收集 `status === 'pending'` 的条目。`--json` 打印 `{ count, pending }`，每条带 `slug`。人类可读输出包含 slug、tag、id、view、target 与 note。没有待处理项时打印 `No pending annotations across all studies.` 并以退出码 `0` 结束。缺文件或目录被忽略。

### `study:resolve`

```text
node scripts/study-resolve.mjs <slug> <annotationId> "<resolution>"
```

三者缺一则以退出码 `1` 结束。读到 `annotations.json` 后按 `id` 合并：`status` 设为 `resolved`，写入 `resolution`，并同时写 `resolvedAt` 与 `updatedAt`（ISO 时间）。写回方式与 API 相同，先临时文件再 `rename`。`resolvedAt` 不在 `AnnotationItem` 类型里，API 的 `PATCH` 也不会写它。找不到 id 时错误文案使用 `studies/<slug>/annotations.json`，同样不是解析后的绝对路径。

界面里把批注标为 resolved 走的是 `PATCH /api/studies/:slug/annotations/:id`，不经过这个脚本，因此不会出现 `resolvedAt`。
